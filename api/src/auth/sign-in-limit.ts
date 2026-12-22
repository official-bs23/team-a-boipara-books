import { Injectable } from '@nestjs/common';
import { Clock } from '../common/clock';
import { AppError } from '../common/errors';

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60_000;

/**
 * After 5 failed sign-ins for one email within 15 minutes, further tries answer 429 until the 15 minutes pass.
 * Kept in memory: the shop runs one API process, and a restart only forgives old failures.
 */
@Injectable()
export class SignInLimit {
  private readonly failures = new Map<string, number[]>();

  constructor(private readonly clock: Clock) {}

  /** Counts the try as failed before the password is checked, so tries sent side by side are counted too. */
  start(email: string): void {
    const now = this.clock.now().getTime();
    this.forgetOld(now);
    const recent = this.failures.get(email) ?? [];
    if (recent.length >= MAX_FAILURES) throw new AppError(429, 'TOO_MANY_REQUESTS');
    this.failures.set(email, [...recent, now]);
  }

  succeeded(email: string): void {
    this.failures.delete(email);
  }

  private forgetOld(now: number): void {
    for (const [email, times] of this.failures) {
      const recent = times.filter((time) => now - time < WINDOW_MS);
      if (recent.length === 0) this.failures.delete(email);
      else this.failures.set(email, recent);
    }
  }
}
