import { ReactNode } from 'react';
import { ApiError } from '../lib/api';

/** A result or a refusal on the page, read out by a screen reader. */
export function Notice({ tone, children }: { tone: 'good' | 'act' | 'stop'; children: ReactNode }) {
  return (
    <div className={`notice notice-${tone}`} role={tone === 'stop' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

/** The message of a refused request. Messages about one field are shown beside the field as well. */
export function ErrorNotice({ error }: { error: ApiError | null }) {
  return error && <Notice tone="stop">{error.message}</Notice>;
}
