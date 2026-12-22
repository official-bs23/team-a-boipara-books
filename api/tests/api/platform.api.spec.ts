import { Logger } from '@nestjs/common';
import { EmployeesService } from '../../src/employees/employees.service';
import { createEmployee, Person, TEST_PASSWORD } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

describe('errors and logs', () => {
  let t: TestApp;
  let owner: Person;

  beforeAll(async () => {
    t = await createTestApp();
    owner = await createEmployee(t, 'owner');
  });
  afterAll(() => t.close());

  it('answers 422 naming every bad field without a stack trace', async () => {
    const res = await t.http.post('/api/v1/auth/login').send({ email: 'not-an-email', extra: 'ignored' });
    expect(res.status).toBe(422);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toEqual({
      type: 'https://boipara.example/problems/validation-failed',
      title: 'Unprocessable content',
      status: 422,
      code: 'VALIDATION_FAILED',
      message: 'Some fields need fixing.',
      errors: [
        { field: 'email', code: 'INVALID', message: 'This value is not valid.' },
        { field: 'password', code: 'REQUIRED', message: 'This field is required.' },
      ],
      request_id: res.headers['x-request-id'],
    });
  });

  it('hides internal errors behind a request id', async () => {
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(t.get(EmployeesService), 'list').mockRejectedValueOnce(new Error('secret detail at line 12'));
    const res = await t.http.get('/api/v1/employees').set(owner.auth);
    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ code: 'INTERNAL_ERROR', request_id: expect.any(String), errors: [] });
    expect(JSON.stringify(res.body)).not.toMatch(/secret|line 12|stack/);
    expect(logged).toHaveBeenCalledWith(expect.stringContaining(res.body.request_id));
  });

  it('answers problem+json for broken JSON, a large body and an unknown path', async () => {
    const post = (body: string) => t.http.post('/api/v1/auth/login').set('Content-Type', 'application/json').send(body);
    const answers = [await post('{"email":'), await post(JSON.stringify({ email: 'x'.repeat(200_000) }))];
    answers.push(await t.http.get('/api/v1/nothing-here').set(owner.auth));
    expect(answers.map((res) => [res.status, res.body.code])).toEqual([
      [400, 'MALFORMED_REQUEST'],
      [413, 'MALFORMED_REQUEST'],
      [404, 'NOT_FOUND'],
    ]);
  });

  it('keeps passwords and personal data out of the logs', async () => {
    t.logLines.length = 0;
    const id = '0194f000-0000-7000-8000-000000000001';
    await t.http
      .post('/api/v1/employees')
      .set(owner.auth)
      .set('X-Request-Id', id)
      .send({ name: 'Private Name', email: 'private@boipara.test', password: TEST_PASSWORD, phone: '01711000000' });
    await t.http.get('/api/v1/employees?q=Private').set(owner.auth);
    const logs = t.logLines.join('');
    expect(JSON.parse(t.logLines[0])).toMatchObject({ request_id: id, method: 'POST', status: 422 });
    expect(logs).not.toMatch(/Private|private@|01711000000|Bearer/);
    expect(logs).not.toContain(TEST_PASSWORD);
  });

  it('reports its health without a token', async () => {
    const res = await t.http.get('/api/v1/health');
    expect(res.body).toEqual({ status: 'ok', database: 'up' });
  });
});
