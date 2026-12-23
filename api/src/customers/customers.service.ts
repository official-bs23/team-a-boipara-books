import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service';
import { Clock } from '../common/clock';
import { Ctx } from '../common/context';
import { notFound } from '../common/errors';
import { orderBy, Page, pageWindow, searchPattern, toPage } from '../common/paging';
import { DATABASE, Db, inTransaction, Tx } from '../database/database';
import { contacts, customers, employees, enquiries } from '../database/schema';
import { CreateContactDto, CreateCustomerDto, CustomerQuery, UpdateCustomerDto } from './customers.dto';

type CustomerRow = typeof customers.$inferSelect;

const SORTABLE = { name: customers.name, type: customers.type, created_at: customers.createdAt };

export function customerJson(row: CustomerRow) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    phone: row.phone,
    email: row.email,
    address: row.address,
    contact_person: row.contactPerson,
    created_at: row.createdAt,
  };
}

export type CustomerJson = ReturnType<typeof customerJson>;

@Injectable()
export class CustomersService {
  constructor(
    @Inject(DATABASE) private readonly db: Db,
    private readonly clock: Clock,
    private readonly audit: AuditService,
  ) {}

  async list(query: CustomerQuery): Promise<Page<CustomerJson>> {
    const where = and(
      query.type ? eq(customers.type, query.type) : undefined,
      query.q ? this.matches(query.q) : undefined,
    );
    const { limit, offset } = pageWindow(query);
    const rows = await this.db
      .select()
      .from(customers)
      .where(where)
      .orderBy(orderBy(query.sort, SORTABLE, 'name'), customers.id)
      .limit(limit)
      .offset(offset);
    const [{ total }] = await this.db.select({ total: count() }).from(customers).where(where);
    return toPage(rows.map(customerJson), total, query);
  }

  async get(id: string) {
    const [customer] = await this.db.select().from(customers).where(eq(customers.id, id));
    if (!customer) throw notFound();
    const enquiryRows = await this.db
      .select({
        id: enquiries.id,
        title: enquiries.title,
        stage: enquiries.stage,
        estimatedValue: enquiries.estimatedValue,
        source: enquiries.source,
        ownerId: enquiries.ownerId,
        ownerName: employees.name,
        waiting: enquiries.waiting,
        createdAt: enquiries.createdAt,
      })
      .from(enquiries)
      .leftJoin(employees, eq(enquiries.ownerId, employees.id))
      .where(eq(enquiries.customerId, id))
      .orderBy(desc(enquiries.createdAt), desc(enquiries.id));
    const contactRows = await this.db
      .select({
        id: contacts.id,
        customerId: contacts.customerId,
        kind: contacts.kind,
        note: contacts.note,
        byId: contacts.byId,
        byName: employees.name,
        at: contacts.at,
      })
      .from(contacts)
      .innerJoin(employees, eq(contacts.byId, employees.id))
      .where(eq(contacts.customerId, id))
      .orderBy(desc(contacts.at), desc(contacts.id));
    return {
      ...customerJson(customer),
      enquiries: enquiryRows.map((row) => ({
        id: row.id,
        title: row.title,
        stage: row.stage,
        estimated_value: row.estimatedValue,
        currency: 'BDT' as const,
        source: row.source,
        owner: row.ownerId && row.ownerName ? { id: row.ownerId, name: row.ownerName } : null,
        waiting: row.waiting,
        created_at: row.createdAt,
      })),
      contacts: contactRows.map((row) => ({
        id: row.id,
        customer_id: row.customerId,
        kind: row.kind,
        note: row.note,
        by: { id: row.byId, name: row.byName },
        at: row.at,
      })),
    };
  }

  async create(ctx: Ctx, dto: CreateCustomerDto): Promise<CustomerJson> {
    return inTransaction(this.db, async (tx) => {
      const [row] = await tx
        .insert(customers)
        .values({
          name: dto.name,
          type: dto.type,
          phone: dto.phone,
          email: dto.email,
          address: dto.address,
          contactPerson: dto.contact_person,
          createdAt: this.clock.now(),
        })
        .returning();
      await this.audit.record(tx, {
        actorId: ctx.employeeId,
        entity: 'customer',
        entityId: row.id,
        action: 'created',
        after: { type: row.type },
      });
      return customerJson(row);
    });
  }

  async update(ctx: Ctx, id: string, dto: UpdateCustomerDto): Promise<CustomerJson> {
    return inTransaction(this.db, async (tx) => {
      const before = await this.lock(tx, id);
      const changes = {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.type !== undefined && { type: dto.type }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.email !== undefined && { email: dto.email }),
        ...(dto.address !== undefined && { address: dto.address }),
        ...(dto.contact_person !== undefined && { contactPerson: dto.contact_person }),
      };
      if (Object.keys(changes).length === 0) return customerJson(before);
      const [row] = await tx.update(customers).set(changes).where(eq(customers.id, id)).returning();
      await this.audit.record(tx, {
        actorId: ctx.employeeId,
        entity: 'customer',
        entityId: id,
        action: 'updated',
        before: { type: before.type },
        after: { type: row.type },
      });
      return customerJson(row);
    });
  }

  async addContact(ctx: Ctx, customerId: string, dto: CreateContactDto) {
    return inTransaction(this.db, async (tx) => {
      await this.lock(tx, customerId);
      const [row] = await tx
        .insert(contacts)
        .values({
          customerId,
          kind: dto.kind,
          note: dto.note,
          byId: ctx.employeeId,
          at: this.clock.now(),
        })
        .returning();
      const [actor] = await tx.select({ name: employees.name }).from(employees).where(eq(employees.id, ctx.employeeId));
      await this.audit.record(tx, {
        actorId: ctx.employeeId,
        entity: 'customer',
        entityId: customerId,
        action: 'contact_logged',
        after: { contact_id: row.id, kind: row.kind },
      });
      return {
        id: row.id,
        customer_id: row.customerId,
        kind: row.kind,
        note: row.note,
        by: { id: row.byId, name: actor.name },
        at: row.at,
      };
    });
  }

  /** By name, or by phone however either one is written: 01711000103 finds 01711-000103 and the other way round. */
  private matches(q: string) {
    const digits = /^[+\d\s-]+$/.test(q) ? q.replace(/\D/g, '').replace(/^880(?=\d)/, '0') : '';
    return or(
      ilike(customers.name, searchPattern(q)),
      digits ? sql`regexp_replace(${customers.phone}, '[^0-9]', '', 'g') like ${`%${digits}%`}` : undefined,
    );
  }

  private async lock(tx: Tx, id: string): Promise<CustomerRow> {
    const [row] = await tx.select().from(customers).where(eq(customers.id, id)).for('update');
    if (!row) throw notFound();
    return row;
  }
}
