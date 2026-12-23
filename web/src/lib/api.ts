/** A refused request: the API's stable code, a message to show, and the fields it named. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: { field: string; code: string; message: string }[] = [],
  ) {
    super(message);
  }

  /** The message for one field, for showing beside its input. */
  forField(field: string): string | undefined {
    return this.fields.find((entry) => entry.field === field)?.message;
  }
}

export interface Page<T> {
  data: T[];
  meta: { page: number; page_size: number; total: number; total_pages: number };
}

const BASE = '/api/v1';
/** Says that this browser has a refresh cookie, which scripts cannot see. It holds no secret. */
const SIGNED_IN = 'boipara.signed-in';

/** The access token lives in memory only, so nothing a script leaves behind can be stolen. */
let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
let whenSignedOut: () => void = () => undefined;

function start(token: string): void {
  accessToken = token;
  localStorage.setItem(SIGNED_IN, 'yes');
}

function forget(): void {
  accessToken = null;
  localStorage.removeItem(SIGNED_IN);
}

function send(method: string, path: string, body?: unknown): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }).catch(
    () => {
      throw new ApiError(0, 'OFFLINE', 'We could not reach the server. Check your connection and try again.');
    },
  );
}

/** The refresh cookie works once, so tabs take turns and calls in one tab share the answer. */
async function swapCookie(): Promise<boolean> {
  const swap = async () => {
    const response = await send('POST', '/auth/refresh');
    if (response.ok) start(((await response.json()) as { access_token: string }).access_token);
    else forget();
    return response.ok;
  };
  return navigator.locks ? navigator.locks.request('boipara.refresh', swap) : swap();
}

function refresh(): Promise<boolean> {
  refreshing ??= swapCookie().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function toError(response: Response): Promise<ApiError> {
  const problem = (await response.json().catch(() => ({}))) as Partial<{
    code: string;
    message: string;
    errors: ApiError['fields'];
  }>;
  const { code = 'UNKNOWN', message = 'Something went wrong. Please try again.', errors } = problem;
  return new ApiError(response.status, code, message, errors);
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response = await send(method, path, body);
  if (response.status === 401 && accessToken) {
    if (await refresh()) response = await send(method, path, body);
    else whenSignedOut();
  }
  if (!response.ok) throw await toError(response);
  if (method !== 'GET') window.dispatchEvent(new Event('notices-changed'));
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
};

export const session = {
  /** True when an earlier sign-in still counts. */
  resume: async (): Promise<boolean> => localStorage.getItem(SIGNED_IN) !== null && refresh(),
  signIn: async (email: string, password: string): Promise<void> => {
    const { access_token } = await api.post<{ access_token: string }>('/auth/login', { email, password });
    start(access_token);
  },
  signOut: async (): Promise<void> => {
    await api.post('/auth/logout').catch(() => undefined);
    forget();
  },
  /** Runs when the API no longer accepts this sign-in. */
  onSignedOut: (listener: () => void): void => {
    whenSignedOut = listener;
  },
};

/** Builds "?q=...&page=2", leaving out empty values. */
export function query(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}
