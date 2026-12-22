import { Injectable } from '@nestjs/common';
import { Tx } from '../database/database';
import { attendance, leaveRequests } from '../database/schema';
import { MovedOrder, WaitingOrder } from './ownership.service';

export type LeaveRow = typeof leaveRequests.$inferSelect;
export type AttendanceRow = typeof attendance.$inferSelect;

export interface MoveResult {
  moved: MovedOrder[];
  waiting: WaitingOrder[];
}

/**
 * Orders are never left with someone who is away. The leave and attendance modules call these two methods
 * inside their own transaction. Until steps 15 to 18 of the core plan are done, nothing moves.
 */
@Injectable()
export class ReassignmentService {
  /** After leave is approved: each open order of the person goes to a colleague at work, or waits. */
  async onLeaveApproved(_tx: Tx, _leave: LeaveRow): Promise<MoveResult> {
    return { moved: [], waiting: [] };
  }

  /** After a check-in: orders held by someone on leave today start waiting, then waiting orders move. */
  async onCheckIn(_tx: Tx, _attendance: AttendanceRow): Promise<MoveResult> {
    return { moved: [], waiting: [] };
  }
}
