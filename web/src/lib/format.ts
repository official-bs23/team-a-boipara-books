import { Language } from './labels';

const TIME_ZONE = 'Asia/Dhaka';
const LOCALES: Record<Language, string> = { en: 'en-GB', bn: 'bn-BD' };
export function formatNumber(value: number, language: Language = 'en'): string {
  return new Intl.NumberFormat(language === 'bn' ? 'bn-BD' : 'en-IN', { maximumFractionDigits: 0 }).format(value);
}

/** Localize the digits in a displayed time while preserving its leading zero and punctuation. */
export function formatClockTime(value: string, language: Language = 'en'): string {
  return language === 'bn' ? value.replace(/[0-9]/g, (digit) => '০১২৩৪৫৬৭৮৯'[Number(digit)]) : value;
}

/** 120000 becomes "৳ 1,20,000". */
export function formatTaka(amount: number, language: Language = 'en'): string {
  return `৳ ${formatNumber(amount, language)}`;
}

/** "2026-12-22" becomes "Tue, 22 Dec 2026". */
export function formatDay(day: string, language: Language = 'en'): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(LOCALES[language], {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonth(month: string, language: Language = 'en'): string {
  return new Intl.DateTimeFormat(LOCALES[language], { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
}

/** An instant becomes its time in Dhaka, such as "09:30", wherever the browser is. */
export function formatTime(iso: string, language: Language = 'en'): string {
  return new Date(iso).toLocaleTimeString(LOCALES[language], {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/** A timestamp shown as a date and time in Dhaka. */
export function formatDateTime(iso: string, language: Language = 'en'): string {
  return new Intl.DateTimeFormat(LOCALES[language], {
    timeZone: TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

/** Today's date in Dhaka as YYYY-MM-DD. */
export function todayInDhaka(now = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone: TIME_ZONE });
}
