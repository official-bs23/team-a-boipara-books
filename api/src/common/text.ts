import { Transform } from 'class-transformer';

/** Trims and NFC-normalises incoming strings so English and Bangla compare as typed. */
export const NormalizeText = (): PropertyDecorator =>
  Transform(({ value }) => (typeof value === 'string' ? value.normalize('NFC').trim() : value));

/** Emails are compared and saved in lower case. */
export const NormalizeEmail = (): PropertyDecorator =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value));
