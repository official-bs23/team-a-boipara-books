import { Injectable } from '@nestjs/common';
import { Clock } from '../common/clock';
import { Tx } from '../database/database';
import { auditEvents } from '../database/schema';

export interface AuditEvent {
  actorId: string;
  entity: 'employee' | 'setting' | 'customer' | 'enquiry' | 'follow_up' | 'leave_request' | 'roster_entry';
  /** Left out for a setting, which has a name instead of an id. */
  entityId?: string;
  /** What happened, in the past tense: created, updated, approved, stage_changed. */
  action: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
}

/**
 * The history of key changes. Call `record` in the same transaction as the change.
 * Pass ids and values only: no names, phone numbers, emails or notes.
 */
@Injectable()
export class AuditService {
  constructor(private readonly clock: Clock) {}

  async record(tx: Tx, event: AuditEvent): Promise<void> {
    await tx.insert(auditEvents).values({ ...event, at: this.clock.now() });
  }
}
