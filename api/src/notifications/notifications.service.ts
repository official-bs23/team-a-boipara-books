import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, isNull, sql } from 'drizzle-orm';
import { Clock } from '../common/clock';
import { Ctx } from '../common/context';
import { notFound } from '../common/errors';
import { orderBy, Page, PageQuery, pageWindow, toPage } from '../common/paging';
import { DATABASE, Db, Tx } from '../database/database';
import { notifications } from '../database/schema';

/** Whose leave it is, and when. */
type AboutLeave = {
  leave_id: string;
  employee_id: string;
  employee_name: string;
  start_on: string;
  end_on: string;
};

/** What each kind of notice carries: enough for one line on the screen and a link. */
export type Notice = { recipientId: string } & (
  | { kind: 'order_moved'; payload: { enquiry_id: string; title: string; reason: string } }
  | { kind: 'book_fair_enquiry'; payload: { enquiry_id: string; title: string } }
  | { kind: 'orders_waiting'; payload: { enquiries: { enquiry_id: string; title: string }[] } }
  | { kind: 'leave_requested'; payload: AboutLeave & { days: number } }
  | { kind: 'leave_decided'; payload: AboutLeave & { status: string } }
);

const SORTABLE = { created_at: notifications.createdAt };

const noticeJson = (row: typeof notifications.$inferSelect) => ({
  id: row.id,
  kind: row.kind,
  payload: row.payload,
  read_at: row.readAt,
  created_at: row.createdAt,
});

export type NoticeJson = ReturnType<typeof noticeJson>;

/** In-app notices. `notify` saves one in the transaction of the event, so both are saved or neither. */
@Injectable()
export class NotificationsService {
  constructor(
    @Inject(DATABASE) private readonly db: Db,
    private readonly clock: Clock,
  ) {}

  async notify(tx: Tx, notice: Notice): Promise<void> {
    await tx.insert(notifications).values({ ...notice, createdAt: this.clock.now() });
  }

  /** The caller's own notices, newest first. */
  async list(ctx: Ctx, query: PageQuery): Promise<Page<NoticeJson>> {
    const own = eq(notifications.recipientId, ctx.employeeId);
    const { limit, offset } = pageWindow(query);
    const rows = await this.db
      .select()
      .from(notifications)
      .where(own)
      .orderBy(orderBy(query.sort, SORTABLE, '-created_at'), desc(notifications.id))
      .limit(limit)
      .offset(offset);
    const [{ total }] = await this.db.select({ total: count() }).from(notifications).where(own);
    return toPage(rows.map(noticeJson), total, query);
  }

  async unreadCount(ctx: Ctx): Promise<{ unread_count: number }> {
    const unread = and(eq(notifications.recipientId, ctx.employeeId), isNull(notifications.readAt));
    return { unread_count: await this.db.$count(notifications, unread) };
  }

  /** Reading a notice again keeps the time it was first read. */
  async markRead(ctx: Ctx, id: string): Promise<void> {
    const rows = await this.db
      .update(notifications)
      .set({ readAt: sql`coalesce(${notifications.readAt}, ${this.clock.now().toISOString()}::timestamptz)` })
      .where(and(eq(notifications.id, id), eq(notifications.recipientId, ctx.employeeId)))
      .returning({ id: notifications.id });
    if (rows.length === 0) throw notFound();
  }

  /** Marks every unread notice of the caller. Notices read before keep their time. */
  async markAllRead(ctx: Ctx): Promise<void> {
    await this.db
      .update(notifications)
      .set({ readAt: this.clock.now() })
      .where(and(eq(notifications.recipientId, ctx.employeeId), isNull(notifications.readAt)));
  }
}
