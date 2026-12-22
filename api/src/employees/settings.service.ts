import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service';
import { Clock } from '../common/clock';
import { Ctx } from '../common/context';
import { DATABASE, Db, inTransaction, Tx } from '../database/database';
import { settings } from '../database/schema';

const OPEN_ORDERS_CAP = 'open_orders_cap';
/** Decision D-1 in the SRS: 15 open orders is about a week of follow-ups for one person. */
export const DEFAULT_OPEN_ORDERS_CAP = 15;

export interface SettingsJson {
  open_orders_cap: number;
}

@Injectable()
export class SettingsService {
  constructor(
    @Inject(DATABASE) private readonly db: Db,
    private readonly clock: Clock,
    private readonly audit: AuditService,
  ) {}

  async get(): Promise<SettingsJson> {
    return { open_orders_cap: await this.openOrdersCap(this.db) };
  }

  /** The most open orders one person may hold before a moved order goes to the manager. */
  async openOrdersCap(tx: Db | Tx): Promise<number> {
    const [row] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, OPEN_ORDERS_CAP));
    return row?.value ?? DEFAULT_OPEN_ORDERS_CAP;
  }

  async update(ctx: Ctx, change: SettingsJson): Promise<SettingsJson> {
    return inTransaction(this.db, async (tx) => {
      const before = await this.openOrdersCap(tx);
      const value = change.open_orders_cap;
      const updatedAt = this.clock.now();
      await tx
        .insert(settings)
        .values({ key: OPEN_ORDERS_CAP, value, updatedAt })
        .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt } });
      await this.audit.record(tx, {
        actorId: ctx.employeeId,
        entity: 'setting',
        action: 'updated',
        before: { open_orders_cap: before },
        after: { open_orders_cap: value },
      });
      return { open_orders_cap: value };
    });
  }
}
