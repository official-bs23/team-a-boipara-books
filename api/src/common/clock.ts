import { Injectable } from '@nestjs/common';

/** A calendar date in Dhaka, written as YYYY-MM-DD. */
export type Day = string;
/** A calendar month in Dhaka, written as YYYY-MM. */
export type Month = string;

export const TIME_ZONE = 'Asia/Dhaka';

/** Bangladesh has no daylight saving, so Dhaka is always six hours ahead of UTC. */
const DHAKA_OFFSET = '+06:00';
const DHAKA_OFFSET_MS = 6 * 3_600_000;
const DAY_MS = 86_400_000;

/** The calendar date in Dhaka at an instant. */
export function dhakaDay(instant: Date): Day {
  return new Date(instant.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

/** An instant as ISO 8601 with the Dhaka offset, such as 2026-12-22T09:30:00.000+06:00. */
export function dhakaIso(instant: Date): string {
  return new Date(instant.getTime() + DHAKA_OFFSET_MS).toISOString().replace('Z', DHAKA_OFFSET);
}

/** The instant of a wall-clock time in Dhaka, such as ("2026-12-22", "09:30"). */
export function dhakaInstant(day: Day, time = '00:00'): Date {
  return new Date(`${day}T${time}:00${DHAKA_OFFSET}`);
}

export function addDays(day: Day, days: number): Day {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 0 for Sunday to 6 for Saturday. */
export function weekday(day: Day): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay();
}

/** True for a real calendar date; "2026-02-30" is not one. */
export function isDay(value: unknown): value is Day {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

export function isMonth(value: unknown): value is Month {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** The UTC instants where a Dhaka month starts (included) and ends (not included). */
export function dhakaMonthRange(month: Month): { startUtc: Date; endUtc: Date } {
  const firstDay = `${month}-01`;
  const nextMonth = addDays(firstDay, 31).slice(0, 7);
  return { startUtc: dhakaInstant(firstDay), endUtc: dhakaInstant(`${nextMonth}-01`) };
}

/** The only source of "now" and "today". Tests and demos can replace it with a fixed clock. */
export abstract class Clock {
  abstract now(): Date;

  today(): Day {
    return dhakaDay(this.now());
  }
}

@Injectable()
export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}

/** A clock that stays where it is set. */
export class FixedClock extends Clock {
  private instant: Date;

  constructor(iso: string) {
    super();
    this.instant = new Date(iso);
  }

  now(): Date {
    return new Date(this.instant);
  }

  set(iso: string): void {
    this.instant = new Date(iso);
  }
}
