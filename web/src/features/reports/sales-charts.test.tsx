import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Call, refuse, renderApp } from '../../test/render-app';
import { monthsUpTo } from './report';

const none = { won_count: 0, won_value: 0, lost_count: 0, lost_by_reason: {}, open_count: 0 };
const december = { won_count: 2, won_value: 63_800, lost_count: 1, lost_by_reason: { price: 1 }, open_count: 5 };
const november = { won_count: 1, won_value: 34_000, lost_count: 0, lost_by_reason: {}, open_count: 0 };
const BY_MONTH: Record<string, typeof none> = { '2026-12': december, '2026-11': november };

const report =
  (forTeam: boolean) =>
  ({ path }: Call) => {
    const month = path.split('month=')[1];
    if (!month) return refuse(422, 'VALIDATION_FAILED', 'Some fields need correction.');
    const numbers = BY_MONTH[month] ?? none;
    return {
      month,
      rows: [{ employee: { id: 'r', name: 'Rahim Mia' }, ...numbers }],
      unowned: forTeam ? none : null,
      team: forTeam ? numbers : null,
    };
  };
const chart = async () =>
  within((await screen.findByRole('heading', { name: 'Orders won in six months' })).closest('section')!);

describe('sales charts', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-22T05:00:00Z') }));
  afterEach(() => vi.useRealTimers());

  it('shows six months, and changes every chart to the month that is chosen', async () => {
    const calls = renderApp('/', 'owner', { 'GET /reports/enquiries': report(true) });
    const sales = await chart();
    const months = await sales.findByRole('group', { name: 'Choose a month' });
    expect(within(months).getAllByRole('radio')).toHaveLength(6);
    expect(within(months).getByRole('radio', { name: 'December 2026: ৳ 63,800' })).toBeChecked();
    expect(sales.getByText('so far in December 2026')).toBeVisible();
    expect(sales.getByText('62.5%')).toBeVisible();

    await userEvent.click(within(months).getByRole('radio', { name: 'November 2026: ৳ 34,000' }));
    expect(sales.getByText('in November 2026')).toBeVisible();
    expect(sales.getByText('100%')).toBeVisible();
    await userEvent.click(sales.getByRole('radio', { name: 'Orders' }));
    expect(within(months).getByRole('radio', { name: 'November 2026: 1 won' })).toBeChecked();
    await userEvent.click(within(months).getByRole('radio', { name: 'July 2026: 0 won' }));
    expect(sales.getByText('No enquiries in this month.')).toBeVisible();
    expect(calls.filter((call) => call.path.startsWith('/reports'))).toHaveLength(6);
  });

  it('shows a salesperson only their own numbers', async () => {
    renderApp('/', 'salesperson', { 'GET /reports/enquiries': report(false) });
    const sales = await chart();
    expect(await sales.findByText('so far in December 2026')).toBeVisible();
    expect(sales.queryByText('Won by each salesperson')).not.toBeInTheDocument();
  });

  it('shows staff no sales', async () => {
    const calls = renderApp('/', 'staff');
    expect(await screen.findByRole('heading', { name: /Hello/ })).toBeVisible();
    expect(screen.queryByText('Orders won in six months')).not.toBeInTheDocument();
    expect(calls.some((call) => call.path.startsWith('/reports'))).toBe(false);
  });

  it('highlights a part of the ring, and hides the number box with Escape', async () => {
    renderApp('/', 'owner', { 'GET /reports/enquiries': report(true) });
    const sales = await chart();
    const open = (await sales.findByText('Open')).closest('li')!;
    fireEvent.pointerEnter(open);
    expect(sales.getAllByText('62.5%')).toHaveLength(2);
    fireEvent.pointerLeave(open.closest('.ring')!);
    expect(sales.getAllByText('62.5%')).toHaveLength(1);

    const months = sales.getByRole('group', { name: 'Choose a month' });
    const july = within(months).getAllByRole('radio')[0];
    fireEvent.keyDown(july, { key: 'Escape' });
    expect(months).toHaveClass('tip-off');
    fireEvent.pointerEnter(july.closest('label')!);
    expect(months).not.toHaveClass('tip-off');
  });

  it('moves the six months back when the report asks for an older month', async () => {
    const calls = renderApp('/reports', 'manager', { 'GET /reports/enquiries': report(true) });
    fireEvent.change(await screen.findByLabelText('Month'), { target: { value: '2026-02' } });
    expect(await screen.findByRole('radio', { name: 'September 2025: ৳ 0' })).toBeVisible();
    expect(screen.getByRole('radio', { name: 'February 2026: ৳ 0' })).toBeChecked();
    await waitFor(() => expect(calls.some((call) => call.path.endsWith('2025-09'))).toBe(true));
    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '' } });
    expect(await screen.findByRole('radio', { name: 'July 2026: ৳ 0' })).toBeVisible();
  });

  it('counts months back across a new year', () => {
    expect(monthsUpTo('2026-01', 3)).toEqual(['2025-11', '2025-12', '2026-01']);
  });
});
