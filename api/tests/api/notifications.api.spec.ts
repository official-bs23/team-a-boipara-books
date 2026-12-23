import { randomUUID } from 'node:crypto';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { createEmployee, Person } from '../support/builders';
import { createTestApp, TestApp } from '../support/test-app';

interface Listed {
  id: string;
  read_at: string | null;
}

describe('G3 Read my notices', () => {
  let t: TestApp;
  let rahim: Person;
  let tanvir: Person;

  beforeAll(async () => {
    t = await createTestApp();
    rahim = await createEmployee(t, 'salesperson');
    tanvir = await createEmployee(t, 'staff');
    for (const [minute, title] of [
      ['01', 'First order'],
      ['02', 'বাংলা বইয়ের অর্ডার'],
    ]) {
      t.clock.set(`2026-12-22T11:${minute}:00+06:00`);
      await t.tx((tx) =>
        t.get(NotificationsService).notify(tx, {
          recipientId: rahim.id,
          kind: 'order_moved',
          payload: { enquiry_id: randomUUID(), title, reason: 'leave_approved' },
        }),
      );
    }
  });
  afterAll(() => t.close());

  const list = async (by: Person, query = {}) =>
    (await t.http.get('/api/v1/notifications').query(query).set(by.auth).expect(200)).body;
  const unread = async (by: Person) =>
    (await t.http.get('/api/v1/notifications/unread-count').set(by.auth).expect(200)).body;
  const markRead = (id: string, by: Person) => t.http.post(`/api/v1/notifications/${id}/read`).set(by.auth);

  it('lists only my notices, newest first and in pages', async () => {
    const { data, meta } = await list(rahim, { page_size: 1 });
    expect(meta).toEqual({ page: 1, page_size: 1, total: 2, total_pages: 2 });
    expect(data).toEqual([
      {
        id: expect.any(String),
        kind: 'order_moved',
        payload: { enquiry_id: expect.any(String), title: 'বাংলা বইয়ের অর্ডার', reason: 'leave_approved' },
        read_at: null,
        created_at: '2026-12-22T11:02:00.000+06:00',
      },
    ]);
    expect((await list(tanvir)).data).toEqual([]);
    expect((await t.http.get('/api/v1/notifications')).status).toBe(401);
  });

  it('marks a notice read and updates the unread count', async () => {
    const [notice] = (await list(rahim)).data;
    expect(await unread(rahim)).toEqual({ unread_count: 2 });
    t.clock.set('2026-12-22T11:10:00+06:00');
    expect((await markRead(notice.id, rahim)).status).toBe(204);
    expect(await unread(rahim)).toEqual({ unread_count: 1 });

    t.clock.set('2026-12-22T11:20:00+06:00');
    expect((await markRead(notice.id, rahim)).status).toBe(204);
    const [again] = (await list(rahim)).data;
    expect(again.read_at).toBe('2026-12-22T11:10:00.000+06:00');
    expect(await unread(rahim)).toEqual({ unread_count: 1 });
  });

  it("answers 404 for someone else's notice", async () => {
    const other = (await list(rahim)).data[1];
    expect((await markRead(other.id, tanvir)).status).toBe(404);
    expect((await markRead(randomUUID(), rahim)).status).toBe(404);
    expect((await list(rahim)).data[1].read_at).toBeNull();
  });

  it("marks all my notices read and nobody else's", async () => {
    const [unreadOne, readBefore] = (await list(rahim)).data.reverse();
    for (const person of [rahim, tanvir]) {
      await t.tx((tx) =>
        t.get(NotificationsService).notify(tx, {
          recipientId: person.id,
          kind: 'book_fair_enquiry',
          payload: { enquiry_id: randomUUID(), title: 'Fair order' },
        }),
      );
    }
    t.clock.set('2026-12-22T11:30:00+06:00');
    const readAll = (by: Person) => t.http.post('/api/v1/notifications/read-all').set(by.auth);
    expect((await readAll(rahim)).status).toBe(204);
    expect(await unread(rahim)).toEqual({ unread_count: 0 });
    expect(await unread(tanvir)).toEqual({ unread_count: 1 });
    const readAt = Object.fromEntries((await list(rahim)).data.map((n: Listed) => [n.id, n.read_at]));
    expect(readAt[unreadOne.id]).toBe('2026-12-22T11:30:00.000+06:00');
    expect(readAt[readBefore.id]).toBe('2026-12-22T11:10:00.000+06:00');
    expect((await readAll(rahim)).status).toBe(204);
    expect((await t.http.post('/api/v1/notifications/read-all')).status).toBe(401);
  });
});
