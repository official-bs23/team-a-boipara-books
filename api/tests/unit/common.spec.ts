import { HttpException } from '@nestjs/common';
import { dhakaDay, dhakaInstant, dhakaIso, dhakaMonthRange, FixedClock, isDay, isMonth } from '../../src/common/clock';
import { withDhakaTimes } from '../../src/common/dhaka-time.interceptor';
import { AppError, invalid, onViolation, violatedConstraint } from '../../src/common/errors';
import { createLogger, PinoNestLogger } from '../../src/common/logging';
import { formatTaka } from '../../src/common/money';
import { orderBy, searchPattern, toPage } from '../../src/common/paging';
import { toAppError, toProblem } from '../../src/common/problem.filter';
import { countWorkingDays, isWorkingDay, nextWorkingDay, workingDaysLate } from '../../src/common/working-days';
import { loadConfig } from '../../src/config/config';

describe('Dhaka time', () => {
  it('shows times in Dhaka time', () => {
    const checkIn = new Date('2026-12-22T03:30:00Z');
    expect(dhakaIso(checkIn)).toBe('2026-12-22T09:30:00.000+06:00');
    expect(withDhakaTimes({ data: [{ at: checkIn, title: 'x', left: null }] })).toEqual({
      data: [{ at: '2026-12-22T09:30:00.000+06:00', title: 'x', left: null }],
    });
  });

  it('judges dates in Dhaka time', () => {
    expect(dhakaDay(new Date('2026-12-31T18:30:00Z'))).toBe('2027-01-01');
    expect(new FixedClock('2026-12-31T17:59:59Z').today()).toBe('2026-12-31');
    expect(dhakaInstant('2026-12-22', '09:30').toISOString()).toBe('2026-12-22T03:30:00.000Z');
  });

  it('gives the UTC limits of a Dhaka month', () => {
    expect(dhakaMonthRange('2026-12')).toEqual({
      startUtc: new Date('2026-11-30T18:00:00Z'),
      endUtc: new Date('2026-12-31T18:00:00Z'),
    });
    expect(dhakaMonthRange('2027-02').endUtc).toEqual(new Date('2027-02-28T18:00:00Z'));
  });

  it('accepts only real dates and months', () => {
    expect(['2026-12-22', '2028-02-29', '2026-02-29', '2026-13-01', '22-12-2026', 20261222].map(isDay)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
    ]);
    expect(['2026-12', '2026-13', '2026', 12].map(isMonth)).toEqual([true, false, false, false]);
  });
});

describe('working days', () => {
  it('treats Friday and Saturday as days off', () => {
    const week = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'];
    expect(week.map(isWorkingDay)).toEqual([true, true, true, true, true, false, false]);
    expect([nextWorkingDay('2026-12-22'), nextWorkingDay('2026-12-24')]).toEqual(['2026-12-23', '2026-12-27']);
  });

  it('counts both ends and skips the weekend', () => {
    expect(countWorkingDays('2026-12-20', '2026-12-24')).toBe(5);
    expect(countWorkingDays('2026-12-24', '2026-12-27')).toBe(2);
    expect(countWorkingDays('2026-12-25', '2026-12-26')).toBe(0);
    expect(countWorkingDays('2026-12-24', '2026-12-20')).toBe(0);
  });

  it('counts how many working days late a date is', () => {
    expect(workingDaysLate('2026-12-24', '2026-12-28')).toBe(2);
    expect(workingDaysLate('2026-12-24', '2026-12-27')).toBe(1);
    expect(workingDaysLate('2026-12-24', '2026-12-24')).toBe(0);
  });
});

describe('money', () => {
  it('formats taka with the sign and Bangladeshi grouping', () => {
    expect([0, 950, 120_000, 12_345_678].map(formatTaka)).toEqual(['৳ 0', '৳ 950', '৳ 1,20,000', '৳ 1,23,45,678']);
  });
});

describe('errors', () => {
  it('names the field and its message in the problem body', () => {
    expect(toProblem(new AppError(422, 'NOT_A_WORKING_DAY', 'next_follow_up_on'), 'r-1')).toEqual({
      type: 'https://boipara.example/problems/not-a-working-day',
      title: 'Unprocessable content',
      status: 422,
      code: 'NOT_A_WORKING_DAY',
      message: 'Choose a working day, Sunday to Thursday.',
      errors: [
        {
          field: 'next_follow_up_on',
          code: 'NOT_A_WORKING_DAY',
          message: 'Choose a working day, Sunday to Thursday.',
        },
      ],
      request_id: 'r-1',
    });
    expect(invalid({ field: 'week', code: 'NOT_A_SUNDAY' })).toMatchObject({ status: 422, code: 'VALIDATION_FAILED' });
  });

  it('maps framework and unknown errors without details', () => {
    expect(toAppError(new HttpException('teapot', 418))).toMatchObject({ status: 418, code: 'MALFORMED_REQUEST' });
    expect(toAppError(new HttpException('bad gateway', 502))).toMatchObject({ code: 'INTERNAL_ERROR' });
    expect(toAppError(new Error('secret detail'))).toMatchObject({ status: 500, code: 'INTERNAL_ERROR' });
  });

  it('turns a broken database rule into its refusal', () => {
    const broken = { cause: { code: '23505', constraint: 'uq_x' } };
    const refusal = new AppError(409, 'EMAIL_TAKEN');
    expect(violatedConstraint(new Error('other'))).toBeUndefined();
    expect(() => onViolation('uq_x', refusal)(broken)).toThrow(refusal);
    expect(() => onViolation('uq_y', refusal)(new Error('other'))).toThrow('other');
  });
});

describe('lists', () => {
  it('counts pages, escapes wildcards and refuses an unknown sort field', () => {
    expect(toPage([1], 41, { page: 3, page_size: 20 }).meta).toEqual({
      page: 3,
      page_size: 20,
      total: 41,
      total_pages: 3,
    });
    expect(searchPattern('50%_off')).toBe('%50\\%\\_off%');
    expect(() => orderBy('constructor', {}, 'name')).toThrow('VALIDATION_FAILED');
  });
});

describe('logs', () => {
  it('hides private values wherever they appear', () => {
    const lines: string[] = [];
    const logger = createLogger('trace', { write: (line: string) => lines.push(line) });
    logger.info({ password: 'pw-1', body: { phone: '01711000000', customer: { name: 'Udayan School' } } });
    const nest = new PinoNestLogger(logger);
    nest.log('started', 'App');
    nest.warn('careful');
    nest.error('failed');
    nest.debug('detail');
    nest.verbose('more');
    expect(lines).toHaveLength(6);
    expect(lines.join('')).not.toMatch(/pw-1|01711000000|Udayan/);
  });
});

describe('config', () => {
  const base = { DATABASE_URL: 'pglite', JWT_SECRET: 'a-test-secret-of-length' };

  it('reads settings with defaults', () => {
    expect(loadConfig({ ...base, CORS_ORIGINS: 'http://a.test, http://b.test' })).toEqual({
      port: 3000,
      corsOrigins: ['http://a.test', 'http://b.test'],
      databaseUrl: 'pglite',
      jwtSecret: 'a-test-secret-of-length',
      accessTokenTtlSeconds: 900,
      refreshTokenTtlDays: 7,
      cookieSecure: false,
      logLevel: 'info',
    });
  });

  it('refuses a bad config', () => {
    expect(() => loadConfig({ DATABASE_URL: 'pglite' })).toThrow('JWT_SECRET');
    expect(() => loadConfig({ ...base, JWT_SECRET: 'short' })).toThrow('16');
    expect(() => loadConfig({ ...base, PORT: 'abc' })).toThrow('PORT');
  });
});
