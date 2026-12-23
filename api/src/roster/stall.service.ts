import { Injectable } from '@nestjs/common';
import { and, eq, gt, lte } from 'drizzle-orm';
import { Clock } from '../common/clock';
import { Tx } from '../database/database';
import { CustomerType, rosterEntries } from '../database/schema';
import { SettingsService } from '../employees/settings.service';
import { PresenceService } from '../reassignment/presence.service';
import { pickStallOwner } from './stall.rules';

/** Who takes an enquiry that comes in at the book fair stall. */
@Injectable()
export class StallService {
  constructor(
    private readonly clock: Clock,
    private readonly presence: PresenceService,
    private readonly settings: SettingsService,
  ) {}

  /**
   * The salesperson to give it to, or null when it must wait. Call it after `PresenceService.lockSalespeople`,
   * so two enquiries at the same moment cannot both fill the last place below the cap.
   */
  async pickOwner(tx: Tx, customerType: CustomerType): Promise<string | null> {
    const onShift = await this.onShiftNow(tx);
    const atStall = (await this.presence.candidates(tx)).filter(({ id }) => onShift.has(id));
    return pickStallOwner(atStall, customerType, await this.settings.openOrdersCap(tx));
  }

  /** A shift counts from its start up to, but not including, its end. */
  private async onShiftNow(tx: Tx): Promise<Set<string>> {
    const now = this.clock.now();
    const rows = await tx
      .select({ employeeId: rosterEntries.employeeId })
      .from(rosterEntries)
      .where(
        and(
          eq(rosterEntries.place, 'book_fair_stall'),
          lte(rosterEntries.startsAt, now),
          gt(rosterEntries.endsAt, now),
        ),
      );
    return new Set(rows.map(({ employeeId }) => employeeId));
  }
}
