import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { pageOf, renderApp } from '../test/render-app';

const numbers = { won_count: 2, won_value: 150000, lost_count: 1, lost_by_reason: { price: 1 }, open_count: 3 };

describe('report, leave letter and notices', () => {
  it('prints the monthly report with Bangla names', async () => {
    renderApp('/reports', 'owner', {
      'GET /reports/enquiries': {
        month: '2026-12',
        rows: [{ employee: { id: 'r', name: 'নুসরাত জাহান' }, ...numbers }],
        unowned: { ...numbers, open_count: 1 },
        team: numbers,
      },
    });
    const table = await screen.findByRole('table');
    expect(within(table).getByText('নুসরাত জাহান')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'December 2026' })).toBeVisible();
    expect(screen.getAllByText('৳ 1,50,000').length).toBeGreaterThan(0);
    expect(screen.getByText('Team total')).toBeVisible();
    expect(within(table).getByText('Unowned')).toBeVisible();
    expect(screen.getAllByText('Price: 1').length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: 'বাংলা' }));
    expect(screen.getAllByText('৳ ১,৫০,০০০').length).toBeGreaterThan(0);
    expect(screen.getAllByText('মূল্য: ১').length).toBeGreaterThan(0);
  });

  it('prints a leave letter with a Bangla name', async () => {
    renderApp('/leave/l/letter', 'salesperson', {
      'GET /leave-requests/l': {
        employee: { name: 'নুসরাত জাহান' },
        start_on: '2026-12-27',
        end_on: '2026-12-28',
        days: 2,
        status: 'approved',
      },
    });
    expect(await screen.findByText(/নুসরাত জাহান/)).toBeVisible();
    expect(screen.getByText('Boipara Books', { selector: 'strong' })).toBeVisible();
    expect(screen.getByText(/Authorised signature/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'বাংলা' }));
    expect(screen.getByText(/২ কর্মদিবস/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'প্রিন্ট করুন' })).toBeVisible();
  });

  it('prints a letter only for approved leave', async () => {
    renderApp('/leave/l/letter', 'staff', {
      'GET /leave-requests/l': {
        employee: { name: 'Name' },
        start_on: '2026-12-27',
        end_on: '2026-12-28',
        days: 2,
        status: 'pending',
      },
    });
    expect(await screen.findByText('This leave is not approved.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Print' })).not.toBeInTheDocument();
  });

  it('marks a notice read and refreshes the unread count', async () => {
    let unread = true;
    const calls = renderApp('/notices', 'salesperson', {
      'GET /notifications/unread-count': () => ({ unread_count: unread ? 1 : 0 }),
      'GET /notifications': () =>
        pageOf([
          {
            id: 'n',
            kind: 'order_moved',
            payload: { enquiry_id: 'e', title: 'Books' },
            read_at: unread ? null : '2026-12-22T05:00:00Z',
            created_at: '2026-12-22T05:00:00Z',
          },
        ]),
      'POST /notifications/n/read': () => {
        unread = false;
        return undefined;
      },
    });
    expect(await screen.findByRole('button', { name: 'Notices: 1 unread' })).toBeVisible();
    const listItem = (await screen.findByText('Order assigned: Books')).closest('li')!;
    await userEvent.click(within(listItem).getByRole('button', { name: 'Mark read' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Notices: 0 unread' })).toBeVisible());
    expect(calls.some((c) => c.method === 'POST' && c.path === '/notifications/n/read')).toBe(true);
  });

  it('lists the titles of all waiting orders in a notice', async () => {
    renderApp('/notices', 'owner', {
      'GET /notifications': pageOf([
        {
          id: 'waiting',
          kind: 'orders_waiting',
          payload: {
            enquiries: [
              { enquiry_id: 'a', title: '300 class-six textbooks' },
              { enquiry_id: 'b', title: 'School dictionaries' },
            ],
          },
          read_at: null,
          created_at: '2026-12-22T05:00:00Z',
        },
      ]),
    });
    const notice = (await screen.findByText('Orders are waiting for an owner')).closest('li')!;
    expect(within(notice).getByText('300 class-six textbooks')).toBeVisible();
    expect(within(notice).getByText('School dictionaries')).toBeVisible();
    expect(within(notice).getByRole('link', { name: 'Orders are waiting for an owner' })).toHaveAttribute(
      'href',
      '/late',
    );
  });

  it('shows Bangla digits for unread counts, check-in results and shift times', async () => {
    renderApp('/', 'staff', {
      'GET /notifications/unread-count': { unread_count: 0 },
      'GET /attendance': pageOf([]),
      'POST /attendance/check-in': {
        attendance: {
          employee: { id: 'id-staff', name: 'Shirin' },
          check_in_at: '2026-12-22T03:00:00Z',
          check_out_at: null,
        },
        moved: [],
        waiting_count: 0,
      },
      'GET /roster': {
        entries: [{ id: 's', date: '2026-12-27', start_time: '09:00', end_time: '15:00', place: 'shop' }],
      },
      'GET /leave-balances/id-staff': { entitled: 20, pending_days: 0, approved_days: 1, remaining: 19 },
    });
    await screen.findByText(/09:00–15:00/);
    await userEvent.click(screen.getByRole('button', { name: 'বাংলা' }));
    expect(await screen.findByRole('button', { name: 'বিজ্ঞপ্তি: ০ অপঠিত' })).toBeVisible();
    expect(screen.getByText(/০৯:০০–১৫:০০/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'উপস্থিতি জানান' }));
    expect(await screen.findByText(/০টি অর্ডার এখনও অপেক্ষমাণ/)).toBeVisible();
  });

  it('shows the manager the work that needs attention today', async () => {
    renderApp('/', 'manager', {
      'GET /notifications/unread-count': { unread_count: 0 },
      'GET /follow-ups/late': pageOf([{ id: 'late' }]),
      'GET /follow-ups': pageOf([{ id: 'f', enquiry_id: 'e', enquiry_title: 'School books', due_on: '2026-12-22' }]),
      'GET /leave-requests': pageOf([{ id: 'l' }]),
      'GET /enquiries/unowned': pageOf([{ id: 'u' }]),
      'GET /attendance': pageOf([
        { employee: { name: 'Rahim' }, check_out_at: null },
        { employee: { name: 'Tanvir' }, check_out_at: '2026-12-22T05:00:00Z' },
      ]),
    });
    expect(await screen.findByRole('link', { name: /School books/ })).toBeVisible();
    expect(await screen.findByRole('link', { name: /^Unowned orders ?: ?1$/ })).toBeVisible();
    expect(await screen.findByRole('link', { name: /^Late follow-ups ?: ?1$/ })).toBeVisible();
    expect(await screen.findByText('Rahim')).toBeVisible();
    expect(screen.queryByText('Tanvir')).not.toBeInTheDocument();
  });

  it('shows staff their shifts and leave balance on Today', async () => {
    renderApp('/', 'staff', {
      'GET /roster': {
        entries: [{ id: 's', date: '2026-12-27', start_time: '10:00', end_time: '14:00', place: 'shop' }],
      },
      'GET /leave-balances/id-staff': { entitled: 20, pending_days: 0, approved_days: 1, remaining: 19 },
    });
    expect(await screen.findByText(/10:00–14:00/)).toBeVisible();
    expect(await screen.findByRole('link', { name: /19/ })).toBeVisible();
  });

  it('shows the saved check-in time after loading Today', async () => {
    renderApp('/', 'salesperson', {
      'GET /attendance': pageOf([
        { employee: { id: 'id-salesperson', name: 'Rahim' }, check_in_at: '2026-12-22T03:15:00Z', check_out_at: null },
      ]),
      'GET /follow-ups': pageOf([]),
      'GET /notifications': pageOf([]),
    });
    expect(await screen.findByText('Checked in at 09:15')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Check in' })).not.toBeInTheDocument();
  });

  it('finds the signed-in manager on a later attendance page', async () => {
    renderApp('/', 'manager', {
      'GET /attendance': ({ path }: { path: string }) =>
        path.includes('page=2')
          ? pageOf(
              [
                {
                  employee: { id: 'id-manager', name: 'Kamal' },
                  check_in_at: '2026-12-22T03:15:00Z',
                  check_out_at: null,
                },
              ],
              2,
              2,
            )
          : pageOf(
              [{ employee: { id: 'other', name: 'Rahim' }, check_in_at: '2026-12-22T03:00:00Z', check_out_at: null }],
              1,
              2,
            ),
    });
    expect(await screen.findByText('Checked in at 09:15')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Check in' })).not.toBeInTheDocument();
  });
});
