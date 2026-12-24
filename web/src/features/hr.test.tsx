import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pageOf, renderApp } from '../test/render-app';

describe('leave, attendance and roster', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('lets a salesperson preview working days before requesting leave', async () => {
    const calls = renderApp('/leave', 'salesperson', {
      'GET /leave-requests': pageOf([]),
      'GET /leave-balances/id-salesperson': { entitled: 20, pending_days: 0, approved_days: 0, remaining: 20 },
      'POST /leave-requests': {},
    });
    await userEvent.type(await screen.findByLabelText('Start date'), '2026-12-27');
    await userEvent.type(screen.getByLabelText('End date'), '2026-12-31');
    expect(screen.getByText(/5 working days/)).toBeVisible();
    await userEvent.type(screen.getByLabelText('Reason'), 'Family');
    await userEvent.click(screen.getByRole('button', { name: 'Request leave' }));
    await waitFor(() =>
      expect(calls.find((c) => c.path === '/leave-requests' && c.method === 'POST')?.body).toEqual({
        start_on: '2026-12-27',
        end_on: '2026-12-31',
        reason: 'Family',
      }),
    );
  });

  it('does not give the owner a leave request page', async () => {
    renderApp('/leave', 'owner');
    expect(await screen.findByRole('heading', { name: 'You are not allowed to view this page.' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Request leave' })).not.toBeInTheDocument();
  });

  it('loads the balance for the selected leave year and shows decision notes', async () => {
    const calls = renderApp('/leave', 'salesperson', {
      'GET /leave-requests': pageOf([
        {
          id: 'l',
          employee: { id: 'id-salesperson', name: 'Rahim' },
          start_on: '2027-01-03',
          end_on: '2027-01-03',
          days: 1,
          status: 'refused',
          reason: 'Family',
          note: 'Please choose another day',
        },
      ]),
      'GET /leave-balances/id-salesperson': { entitled: 20, pending_days: 0, approved_days: 0, remaining: 20 },
    });
    expect(await screen.findByText('Please choose another day')).toBeVisible();
    await userEvent.type(screen.getByLabelText('Start date'), '2027-01-03');
    await waitFor(() =>
      expect(calls.some((c) => c.path.includes('/leave-balances/id-salesperson?year=2027'))).toBe(true),
    );
  });

  it('does not offer a manager approval of another manager', async () => {
    renderApp('/leave-approvals', 'manager', {
      'GET /leave-requests': pageOf([
        {
          id: 'l',
          employee: { id: 'm', name: 'Other manager' },
          start_on: '2026-12-27',
          end_on: '2026-12-28',
          days: 2,
          status: 'pending',
          reason: 'Family',
        },
      ]),
      'GET /employees': pageOf([{ id: 'm', role: 'manager' }]),
    });
    expect(await screen.findByText('Other manager')).toBeVisible();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument());
  });

  it('checks in and shows reassigned orders', async () => {
    const calls = renderApp('/attendance', 'salesperson', {
      'GET /attendance': pageOf([]),
      'POST /attendance/check-in': {
        attendance: {},
        moved: [{ enquiry_id: 'e', title: 'Books', customer_name: 'School' }],
        waiting_count: 1,
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Check in' }));
    expect(await screen.findByText(/School/)).toBeVisible();
    expect(calls.some((c) => c.path === '/attendance/check-in' && c.method === 'POST')).toBe(true);
  });

  it('shows a weekly roster', async () => {
    renderApp('/roster', 'staff', {
      'GET /roster': {
        week: '2026-12-20',
        entries: [
          {
            id: 'r',
            employee: { id: 'p', name: 'Rahim' },
            date: '2026-12-21',
            start_time: '10:00',
            end_time: '14:00',
            place: 'book_fair_stall',
          },
        ],
      },
    });
    expect(await screen.findByText('Rahim')).toBeVisible();
    expect(screen.getByText('Book fair stall')).toBeVisible();
  });

  it('shows moved and waiting orders after approving leave', async () => {
    const calls = renderApp('/leave-approvals', 'manager', {
      'GET /leave-requests': pageOf([
        {
          id: 'l',
          employee: { id: 'p', name: 'Nusrat' },
          start_on: '2026-12-27',
          end_on: '2026-12-28',
          days: 2,
          status: 'pending',
          reason: 'Family',
        },
      ]),
      'GET /employees': pageOf([{ id: 'p', role: 'salesperson' }]),
      'POST /leave-requests/l/approve': {
        moved: [{ enquiry_id: 'e1', title: 'School books', customer_name: 'School', to_name: 'Rahim' }],
        waiting: [{ enquiry_id: 'e2', title: 'Waiting order', customer_name: 'Shop' }],
        removed_shifts: [{ id: 's1', date: '2026-12-27', start_time: '10:00', end_time: '14:00', place: 'shop' }],
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Sun, 27 Dec 2026 to Mon, 28 Dec 2026');
    await userEvent.type(screen.getByLabelText('Decision note (optional)'), 'Approved for family');
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Approve' }));
    expect(await screen.findByText(/School books/)).toBeVisible();
    expect(screen.getByText(/Waiting order/)).toBeVisible();
    expect(screen.getByText(/10:00–14:00/)).toBeVisible();
    expect(calls.some((c) => c.path === '/leave-requests/l/approve' && c.method === 'POST')).toBe(true);
    expect(calls.find((c) => c.path === '/leave-requests/l/approve')?.body).toEqual({ note: 'Approved for family' });
  });

  it('confirms before cancelling leave', async () => {
    // Only leave that is not over yet can be cancelled, so this test has its own today.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-22T11:00:00+06:00') });
    const calls = renderApp('/leave', 'salesperson', {
      'GET /leave-requests': pageOf([
        {
          id: 'l',
          employee: { id: 'id-salesperson', name: 'Rahim' },
          start_on: '2026-12-27',
          end_on: '2026-12-28',
          days: 2,
          status: 'approved',
          reason: 'Family',
        },
      ]),
      'GET /leave-balances/id-salesperson': { entitled: 20, pending_days: 0, approved_days: 2, remaining: 18 },
      'POST /leave-requests/l/cancel': {},
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel leave' }));
    expect(calls.some((c) => c.method === 'POST' && c.path === '/leave-requests/l/cancel')).toBe(false);
    expect(screen.getByText(/This cannot be undone/)).toBeVisible();
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel leave' }));
    await waitFor(() =>
      expect(calls.some((c) => c.method === 'POST' && c.path === '/leave-requests/l/cancel')).toBe(true),
    );
  });

  it('lets a manager create and remove a roster shift', async () => {
    const calls = renderApp('/roster', 'manager', {
      'GET /employees': pageOf([{ id: 'p', name: 'Rahim' }]),
      'GET /roster': {
        week: '2026-12-20',
        entries: [
          {
            id: 'r',
            employee: { id: 'p', name: 'Rahim' },
            date: '2026-12-27',
            start_time: '10:00',
            end_time: '14:00',
            place: 'shop',
          },
        ],
      },
      'POST /roster-entries': {},
      'DELETE /roster-entries/r': undefined,
    });
    await screen.findByRole('option', { name: 'Rahim' });
    await userEvent.selectOptions(screen.getByLabelText('Employee'), 'p');
    await userEvent.type(screen.getByLabelText('Shift date'), '2026-12-27');
    await userEvent.selectOptions(screen.getByLabelText('Place'), 'book_fair_stall');
    await userEvent.click(screen.getByRole('button', { name: 'Add shift' }));
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'POST' && c.path === '/roster-entries')?.body).toMatchObject({
        employee_id: 'p',
        place: 'book_fair_stall',
      }),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove shift' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/roster-entries/r')).toBe(true));
  });
});
