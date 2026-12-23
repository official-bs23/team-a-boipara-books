import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { App } from '../app/app';
import { Me, Role, SessionProvider } from '../app/session';
import { LanguageProvider } from '../lib/language';

export interface Call {
  method: string;
  /** The path after /api/v1, with its query. */
  path: string;
  body: unknown;
}

/** What the fake API answers: a body, or a function of the call. Use `refuse` for an error. */
type Reply = unknown | ((call: Call) => unknown);

class Refusal {
  constructor(
    readonly status: number,
    readonly body: object,
  ) {}
}

/** An error answer: `refuse(409, 'EMAIL_TAKEN', 'Another employee...')`. */
export const refuse = (status: number, code: string, message: string, errors: object[] = []) =>
  new Refusal(status, { status, code, message, errors });

/**
 * Answers fetch from a table of "METHOD /path" keys and records every call. The longest key that starts
 * the call wins, so "GET /employees" also answers "/employees?page=2".
 */
export function fakeApi(replies: Record<string, Reply>): Call[] {
  const calls: Call[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
    const { method = 'GET', body } = init;
    const path = String(input).replace('/api/v1', '');
    const call = { method, path, body: body ? (JSON.parse(String(body)) as unknown) : undefined };
    calls.push(call);
    const key = Object.keys(replies)
      .filter((start) => `${method} ${path}`.startsWith(start))
      .sort((a, b) => b.length - a.length)[0];
    const reply = key ? replies[key] : refuse(404, 'NOT_FOUND', `No fake answer for ${method} ${path}`);
    const answer = typeof reply === 'function' ? (reply as (call: Call) => unknown)(call) : reply;
    if (answer instanceof Refusal) return new Response(JSON.stringify(answer.body), { status: answer.status });
    if (answer === undefined) return new Response(null, { status: 204 });
    return new Response(JSON.stringify(answer), { status: 200 });
  });
  return calls;
}

const NAMES: Record<Role, string> = {
  owner: 'Farhana Kabir',
  manager: 'Kamal Uddin',
  salesperson: 'Rahim Mia',
  staff: 'Shirin Akter',
};

export const person = (role: Role): Me => ({
  id: `id-${role}`,
  name: NAMES[role],
  email: `${role}@boipara.test`,
  role,
  department: 'Sales',
  trained_for_schools: role === 'salesperson',
});

/** The whole app at `path`, already signed in as `role`, with the API answered by `replies`. */
export function renderApp(path: string, role: Role | null, replies: Record<string, Reply> = {}): Call[] {
  if (role) localStorage.setItem('boipara.signed-in', 'yes');
  const signedIn = role && { 'POST /auth/refresh': { access_token: 'token-1' }, 'GET /me': person(role) };
  const calls = fakeApi({ ...signedIn, ...replies });
  render(
    <MemoryRouter initialEntries={[path]}>
      <LanguageProvider>
        <SessionProvider>
          <App />
        </SessionProvider>
      </LanguageProvider>
    </MemoryRouter>,
  );
  return calls;
}

export const pageOf = <T,>(data: T[], page = 1, total_pages = 1) => ({
  data,
  meta: { page, page_size: 20, total: data.length, total_pages },
});

/** Changes the labels to the other language, from the account menu. */
export async function changeLanguage() {
  await userEvent.click(
    within(await screen.findByRole('group', { name: /Your account|আপনার অ্যাকাউন্ট/ })).getByRole('button'),
  );
  await userEvent.click(screen.getByRole('button', { name: /^(Language|ভাষা)/ }));
}
