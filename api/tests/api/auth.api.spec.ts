import { eq } from 'drizzle-orm';
import { employees } from '../../src/database/schema';
import { createEmployee, Person, TEST_PASSWORD } from '../support/builders';
import { createTestApp, DEFAULT_NOW, TestApp } from '../support/test-app';

describe('C1 Sign in', () => {
  let t: TestApp;
  let rahim: Person;

  beforeAll(async () => {
    t = await createTestApp();
    rahim = await createEmployee(t, 'salesperson', { name: 'Rahim Mia', trained: true });
  });
  afterAll(() => t.close());

  const login = (email: string, password = TEST_PASSWORD) =>
    t.http.post('/api/v1/auth/login').send({ email, password });
  const refresh = (cookie: string) => t.http.post('/api/v1/auth/refresh').set('Cookie', cookie);
  /** The name=value part of the refresh cookie in an answer. */
  const cookieOf = (res: { headers: Record<string, unknown> }) =>
    String((res.headers['set-cookie'] as string[])[0]).split(';')[0];

  it('signs in with email and password', async () => {
    const res = await login(` ${rahim.email.toUpperCase()} `);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ access_token: expect.any(String), token_type: 'Bearer', expires_in: 900 });
    expect(res.headers['set-cookie'][0]).toMatch(
      /^boipara_refresh=.+; Path=\/api\/v1\/auth; .*HttpOnly; SameSite=Strict/,
    );
    const me = await t.http.get('/api/v1/me').set('Authorization', `Bearer ${res.body.access_token}`);
    expect(me.body).toMatchObject({ id: rahim.id, name: 'Rahim Mia', role: 'salesperson', trained_for_schools: true });
  });

  it('answers 401 with one message for any failed sign-in', async () => {
    const wrongPassword = await login(rahim.email, 'not-the-password');
    const unknownEmail = await login('nobody@boipara.test');
    expect([wrongPassword.status, unknownEmail.status]).toEqual([401, 401]);
    expect(unknownEmail.body.message).toBe(wrongPassword.body.message);
    expect(wrongPassword.headers).not.toHaveProperty('set-cookie');
  });

  it('refuses sign-in to a deactivated employee', async () => {
    const former = await createEmployee(t, 'staff', { active: false });
    const res = await login(former.email);
    expect([res.status, res.body.code]).toEqual([401, 'INVALID_CREDENTIALS']);
    expect((await t.http.get('/api/v1/me').set(former.auth)).status).toBe(401);
  });

  it('answers 401 without a valid token', async () => {
    const headers = ['', 'Bearer', 'Basic abc', 'Bearer not-a-token', `Bearer ${t.tokenFor(rahim.id, -1)}`];
    const answers = await Promise.all(headers.map((value) => t.http.get('/api/v1/me').set('Authorization', value)));
    expect(answers.map((res) => res.status)).toEqual([401, 401, 401, 401, 401]);
    expect((await t.http.get('/api/v1/me').set('Authorization', `Bearer ${t.tokenFor('someone')}`)).status).toBe(401);
  });

  it('limits repeated failed sign-ins', async () => {
    const email = 'guessed@boipara.test';
    const tries = await Promise.all([1, 2, 3, 4, 5].map((n) => login(email, `guess-${n}`)));
    expect(tries.map((res) => res.status)).toEqual([401, 401, 401, 401, 401]);
    const sixth = await login(email, 'guess-6');
    expect([sixth.status, sixth.body.code]).toEqual([429, 'TOO_MANY_REQUESTS']);
    expect((await login(rahim.email)).status).toBe(200);
    t.clock.set('2026-12-22T11:15:00+06:00');
    expect((await login(email, 'guess-7')).status).toBe(401);
    t.clock.set(DEFAULT_NOW);
  });

  it('swaps the refresh token each time and signs everyone out when an old one is used', async () => {
    const first = cookieOf(await login(rahim.email));
    const swapped = await refresh(first);
    expect(swapped.status).toBe(200);
    const second = cookieOf(swapped);
    expect(second).not.toBe(first);
    expect((await refresh(first)).status).toBe(401);
    expect((await refresh(second)).status).toBe(401);
    expect((await t.http.post('/api/v1/auth/refresh')).status).toBe(401);
  });

  it('stops the refresh token at sign-out, after 7 days and on deactivation', async () => {
    const signedOut = cookieOf(await login(rahim.email));
    const out = await t.http.post('/api/v1/auth/logout').set(rahim.auth).set('Cookie', signedOut);
    expect(out.status).toBe(204);
    expect(out.headers['set-cookie'][0]).toContain('Expires=Thu, 01 Jan 1970');
    expect((await refresh(signedOut)).status).toBe(401);
    expect((await t.http.post('/api/v1/auth/logout').set(rahim.auth)).status).toBe(204);

    const old = cookieOf(await login(rahim.email));
    t.clock.set('2026-12-29T11:00:00+06:00');
    expect((await refresh(old)).status).toBe(401);
    t.clock.set(DEFAULT_NOW);

    const leaver = await createEmployee(t, 'staff');
    const held = cookieOf(await login(leaver.email));
    await t.db.update(employees).set({ active: false }).where(eq(employees.id, leaver.id));
    expect((await refresh(held)).status).toBe(401);
  });
});
