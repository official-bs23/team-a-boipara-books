import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { pageOf, refuse, renderApp } from '../../test/render-app';

const DAYS = { start_on: '2026-12-24', end_on: '2026-12-28' };
const notice = (id: string, kind: string, payload: object, read_at: string | null = null) => ({
  id,
  kind,
  payload,
  read_at,
  created_at: '2026-12-22T05:00:00Z',
});
const nusratAsks = notice('n', 'leave_requested', {
  leave_id: 'l',
  employee_id: 'nusrat',
  employee_name: 'Nusrat Jahan',
  ...DAYS,
});

describe('the notice bell', () => {
  it('opens the newest notices from the bell and marks the opened one read', async () => {
    let unread = 1;
    const calls = renderApp('/notices-elsewhere', 'manager', {
      'GET /notifications/unread-count': () => ({ unread_count: unread }),
      'GET /notifications?page_size=5': pageOf([nusratAsks]),
      'GET /leave-requests': pageOf([]),
      'POST /notifications/n/read': () => {
        unread = 0;
        return undefined;
      },
    });
    const bell = await screen.findByRole('button', { name: 'Notices: 1 unread' });
    expect(bell).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(bell);
    expect(bell).toHaveAttribute('aria-expanded', 'true');
    const panel = screen.getByRole('region', { name: 'Newest notices' });
    await userEvent.click(
      await within(panel).findByRole('link', {
        name: 'Nusrat Jahan asks for leave: Thu, 24 Dec 2026 to Mon, 28 Dec 2026',
      }),
    );
    expect(await screen.findByRole('heading', { name: 'Leave to approve' })).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Newest notices' })).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Notices: 0 unread' })).toBeVisible();
    expect(calls.filter(({ method, path }) => method === 'POST' && path.startsWith('/notifications'))).toHaveLength(1);
  });

  it('marks all notices read from the bell and closes with Escape', async () => {
    let read: string | null = null;
    renderApp('/notices', 'manager', {
      'GET /notifications/unread-count': () => ({ unread_count: read ? 0 : 1 }),
      'GET /notifications': () => pageOf([{ ...nusratAsks, read_at: read }]),
      'POST /notifications/read-all': () => {
        read = '2026-12-22T06:00:00Z';
        return undefined;
      },
    });
    const bell = await screen.findByRole('button', { name: 'Notices: 1 unread' });
    await userEvent.click(bell);
    const panel = screen.getByRole('region', { name: 'Newest notices' });
    await within(panel).findByRole('listitem');
    const button = within(panel).getByRole('button', { name: 'Mark all as read' });
    await userEvent.click(button);
    await waitFor(() => expect(bell).toHaveAccessibleName('Notices: 0 unread'));
    // The list behind the panel follows too.
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Mark read' })).not.toBeInTheDocument());
    expect(button).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(panel).not.toBeInTheDocument();
    expect(bell).toHaveFocus();
  });

  it('closes the panel with a click elsewhere, and says when there is nothing to show', async () => {
    renderApp('/notices', 'staff', {
      'GET /notifications/unread-count': { unread_count: 0 },
      'GET /notifications': pageOf([]),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Notices: 0 unread' }));
    const panel = screen.getByRole('region', { name: 'Newest notices' });
    expect(await within(panel).findByText('No notices')).toBeVisible();
    expect(within(panel).getByRole('button', { name: 'Mark all as read' })).toBeDisabled();
    await userEvent.click(screen.getByRole('heading', { level: 1 }));
    expect(panel).not.toBeInTheDocument();
  });

  it('counts again when I come back to the page, and says that a notice came', async () => {
    let unread = 0;
    renderApp('/notices', 'staff', {
      'GET /notifications/unread-count': () => ({ unread_count: unread }),
      'GET /notifications': () => (unread ? pageOf([nusratAsks]) : pageOf([])),
    });
    await screen.findByRole('button', { name: 'Notices: 0 unread' });
    await screen.findByText('No notices');
    unread = 1;
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(await screen.findByRole('button', { name: 'Notices: 1 unread' })).toBeVisible();
    expect(await screen.findByText(/Nusrat Jahan asks for leave/)).toBeVisible();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    unread = 2;
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(screen.getByRole('button', { name: 'Notices: 1 unread' })).toBeVisible();
  });
});

describe('what a notice says', () => {
  it('says whose leave a notice is about and opens the right page', async () => {
    renderApp('/notices', 'manager', {
      'GET /notifications': pageOf([
        notice('a', 'leave_decided', { ...nusratAsks.payload, status: 'cancelled' }),
        notice('b', 'leave_decided', {
          ...DAYS,
          end_on: DAYS.start_on,
          leave_id: 'own',
          employee_id: 'id-manager',
          employee_name: 'Kamal Uddin',
          status: 'approved',
        }),
      ]),
    });
    expect(await screen.findByRole('link', { name: /^Nusrat Jahan cancelled leave: Thu, 24 Dec/ })).toHaveAttribute(
      'href',
      '/leave-approvals',
    );
    expect(screen.getByRole('link', { name: 'Your leave was approved: Thu, 24 Dec 2026' })).toHaveAttribute(
      'href',
      '/leave',
    );
  });

  it('says why an order came to me, and shows a refusal of the server', async () => {
    renderApp('/notices', 'salesperson', {
      'GET /notifications': pageOf([
        notice('o', 'order_moved', { enquiry_id: 'e', title: 'Books', reason: 'leave_approved' }),
        notice('f', 'book_fair_enquiry', { enquiry_id: 'g', title: 'Atlas' }, '2026-12-22T06:00:00Z'),
      ]),
      'POST /notifications/read-all': refuse(500, 'INTERNAL', 'Something went wrong on our side.'),
    });
    expect(await screen.findByRole('link', { name: 'Order assigned: Books' })).toHaveAttribute('href', '/enquiries/e');
    expect(screen.getByText('A colleague is going on leave.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Book fair enquiry: Atlas' })).toHaveAttribute('href', '/enquiries/g');
    await userEvent.click(screen.getByRole('button', { name: 'Mark all as read' }));
    expect(await screen.findByText('Something went wrong on our side.')).toBeVisible();
  });
});
