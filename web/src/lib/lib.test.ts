import { describe, expect, it } from 'vitest';
import { fakeApi, refuse } from '../test/render-app';
import { api, ApiError, query, session } from './api';
import {
  formatClockTime,
  formatDay,
  formatMonthShort,
  formatNumber,
  formatPercent,
  formatShort,
  formatTaka,
  formatTime,
  todayInDhaka,
} from './format';

describe('format', () => {
  it('shows taka, days and times the Bangladeshi way', () => {
    expect(formatTaka(120_000)).toBe('৳ 1,20,000');
    expect(formatTaka(120_000, 'bn')).toBe('৳ ১,২০,০০০');
    expect(formatNumber(0, 'bn')).toBe('০');
    expect([63_800, 120_000, 2].map((value) => formatShort(value))).toEqual(['63.8K', '1.2L', '2']);
    expect(formatShort(63_800, 'bn')).toBe('৬৩.৮ হা');
    expect(formatPercent(0.625)).toBe('62.5%');
    expect(formatMonthShort('2026-12')).toBe('Dec');
    expect(formatClockTime('09:00', 'bn')).toBe('০৯:০০');
    expect(formatDay('2026-12-22')).toBe('Tue, 22 Dec 2026');
    expect(formatDay('2026-12-22', 'bn')).toContain('২২');
    expect(formatTime('2026-12-22T03:30:00Z')).toBe('09:30');
    expect(todayInDhaka(new Date('2026-12-31T18:30:00Z'))).toBe('2027-01-01');
  });
});

describe('api client', () => {
  it('leaves empty values out of a query', () => {
    expect([query({ q: 'বই', page: 2, role: '', x: undefined }), query({})]).toEqual([
      '?q=%E0%A6%AC%E0%A6%87&page=2',
      '',
    ]);
  });

  it('gets a new token once when several calls find the old one expired', async () => {
    let expired = true;
    const calls = fakeApi({
      'POST /auth/login': { access_token: 'old' },
      'POST /auth/refresh': () => {
        expired = false;
        return { access_token: 'new' };
      },
      'GET /customers': () => (expired ? refuse(401, 'UNAUTHENTICATED', 'Please sign in again.') : { ok: true }),
      'DELETE /roster-entries': undefined,
    });
    await session.signIn('rahim@boipara.test', 'demo-password-1');
    expect(await Promise.all([api.get('/customers'), api.get('/customers')])).toEqual([{ ok: true }, { ok: true }]);
    expect(calls.filter((call) => call.path === '/auth/refresh')).toHaveLength(1);
    expect(await api.delete('/roster-entries/1')).toBeUndefined();
  });

  it('gives refusals their code, message and fields', async () => {
    fakeApi({
      'POST /customers': refuse(422, 'VALIDATION_FAILED', 'Some fields need fixing.', [
        { field: 'name', code: 'REQUIRED', message: 'This field is required.' },
      ]),
    });
    const error = await api.post('/customers', {}).catch((reason: ApiError) => reason);
    expect(error).toMatchObject({ status: 422, code: 'VALIDATION_FAILED', message: 'Some fields need fixing.' });
    expect((error as ApiError).forField('name')).toBe('This field is required.');
    expect((error as ApiError).forField('phone')).toBeUndefined();
  });
});
