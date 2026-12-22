import { Request, Response } from 'express';
import { Session } from './auth.service';

const NAME = 'boipara_refresh';
/** The browser sends the cookie to the sign-in endpoints only, never to the rest of the API. */
const PATH = '/api/v1/auth';

export function readRefreshCookie(request: Request): string | undefined {
  const pair = (request.headers.cookie ?? '').split(/; */).find((part) => part.startsWith(`${NAME}=`));
  return pair?.slice(NAME.length + 1);
}

/** httpOnly keeps the token away from scripts; SameSite=Strict keeps it away from other sites. */
export function setRefreshCookie(response: Response, session: Session, secure: boolean): void {
  response.cookie(NAME, session.refreshToken, {
    httpOnly: true,
    sameSite: 'strict',
    secure,
    path: PATH,
    expires: session.refreshExpiresAt,
  });
}

export function clearRefreshCookie(response: Response, secure: boolean): void {
  response.clearCookie(NAME, { httpOnly: true, sameSite: 'strict', secure, path: PATH });
}
