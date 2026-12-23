import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { person, refuse, renderApp } from '../test/render-app';

const menu = () => screen.findByRole('navigation', { name: 'Main menu' });

describe('signing in', () => {
  it('signs in and opens the page that was asked for', async () => {
    const calls = renderApp('/settings', null, {
      'POST /auth/login': { access_token: 'token-1' },
      'GET /me': person('owner'),
      'GET /settings': { open_orders_cap: 15 },
    });
    await userEvent.type(await screen.findByLabelText('Email'), 'farhana@boipara.test');
    await userEvent.type(screen.getByLabelText('Password'), 'demo-password-1{Enter}');
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeVisible();
    expect(calls[0]).toEqual({
      method: 'POST',
      path: '/auth/login',
      body: { email: 'farhana@boipara.test', password: 'demo-password-1' },
    });
  });

  it('shows why a sign-in was refused', async () => {
    renderApp('/', null, { 'POST /auth/login': refuse(401, 'INVALID_CREDENTIALS', 'Email or password is wrong.') });
    await userEvent.type(await screen.findByLabelText('Email'), 'x@boipara.test');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is wrong.');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  it('returns to the sign-in page when the session is over, and after signing out', async () => {
    renderApp('/', 'staff', { 'POST /auth/refresh': refuse(401, 'UNAUTHENTICATED', 'Please sign in again.') });
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
  });

  it('signs out', async () => {
    const calls = renderApp('/', 'staff', { 'POST /auth/logout': undefined });
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
    expect(calls.some((call) => call.method === 'POST' && call.path === '/auth/logout')).toBe(true);
    expect(localStorage.getItem('boipara.signed-in')).toBeNull();
  });
});

describe('the frame', () => {
  it('hides CRM screens from staff', async () => {
    renderApp('/enquiries', 'staff');
    expect(await screen.findByRole('heading', { name: 'You are not allowed to view this page.' })).toBeVisible();
    expect(
      within(await menu())
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Today', 'Leave', 'Attendance', 'Roster']);
  });

  it('switches the main labels to Bangla and remembers it', async () => {
    renderApp('/', 'owner');
    await userEvent.click(await screen.findByRole('button', { name: 'বাংলা' }));
    const links = within(screen.getByRole('navigation', { name: 'প্রধান মেনু' })).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'আজ',
      'ক্রেতা',
      'অনুসন্ধান',
      'মাসিক প্রতিবেদন',
      'বিলম্বিত ও মালিকহীন',
      'অনুমোদনের ছুটি',
      'হাজিরা',
      'রোস্টার',
      'কর্মী তালিকা',
      'সেটিংস',
    ]);
    expect(document.documentElement.lang).toBe('bn');
    await waitFor(() => expect(localStorage.getItem('boipara.language')).toBe('bn'));
    await userEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(await menu()).toBeVisible();
  });
});

describe('settings', () => {
  it('saves the open orders cap and shows a refusal beside the field', async () => {
    const calls = renderApp('/settings', 'owner', {
      'GET /settings': { open_orders_cap: 15 },
      'PATCH /settings': ({ body }: { body: unknown }) =>
        (body as { open_orders_cap: number }).open_orders_cap === 10
          ? { open_orders_cap: 10 }
          : refuse(422, 'VALIDATION_FAILED', 'Some fields need fixing.', [
              { field: 'open_orders_cap', code: 'OUT_OF_RANGE', message: 'This value is out of range.' },
            ]),
    });
    const cap = await screen.findByLabelText('Open orders one person may hold');
    await userEvent.clear(cap);
    await userEvent.type(cap, '10');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
    expect(calls.find((call) => call.method === 'PATCH' && call.path === '/settings')?.body).toEqual({
      open_orders_cap: 10,
    });
    await userEvent.type(cap, '0');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('This value is out of range.')).toBeVisible();
    expect(cap).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('the account', () => {
  it('stands at the foot of the side rail on a computer', async () => {
    renderApp('/', 'manager');
    const account = within(await screen.findByRole('group', { name: 'Your account' }));
    expect(account.getByText('Kamal Uddin')).toBeVisible();
    expect(account.getByText('Manager')).toBeVisible();
    expect(screen.getAllByRole('button', { name: 'Sign out' })).toEqual([
      account.getByRole('button', { name: 'Sign out' }),
    ]);
  });

  it('stands in the bar on a phone', async () => {
    const phone = Object.assign(new EventTarget(), { matches: true }) as MediaQueryList;
    vi.spyOn(window, 'matchMedia').mockReturnValue(phone);
    renderApp('/', 'manager');
    const bar = within(await screen.findByRole('region', { name: 'Notices and language' }));
    expect(bar.getByText('Kamal Uddin')).toBeVisible();
    expect(bar.getByRole('button', { name: 'Sign out' })).toBeVisible();
    expect(screen.queryByRole('group', { name: 'Your account' })).not.toBeInTheDocument();
  });
});
