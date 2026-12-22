import { Injectable } from '@nestjs/common';
import { Clock } from '../common/clock';
import { Tx } from '../database/database';
import { notifications } from '../database/schema';

/** What each kind of notice carries: enough for one line on the screen and a link. */
export type Notice = { recipientId: string } & (
  | { kind: 'order_moved'; payload: { enquiry_id: string; title: string; reason: string } }
  | { kind: 'book_fair_enquiry'; payload: { enquiry_id: string; title: string } }
  | { kind: 'orders_waiting'; payload: { enquiries: { enquiry_id: string; title: string }[] } }
  | { kind: 'leave_requested'; payload: { leave_id: string; start_on: string; end_on: string; days: number } }
  | { kind: 'leave_decided'; payload: { leave_id: string; status: string; start_on: string; end_on: string } }
);

/** In-app notices. `notify` saves one in the transaction of the event, so both are saved or neither. */
@Injectable()
export class NotificationsService {
  constructor(private readonly clock: Clock) {}

  async notify(tx: Tx, notice: Notice): Promise<void> {
    await tx.insert(notifications).values({ ...notice, createdAt: this.clock.now() });
  }
}
