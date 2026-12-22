import { ReactNode } from 'react';
import { useLanguage } from '../lib/language';
import { Loaded as LoadedState } from '../lib/use-load';
import { Button } from './button';
import { ErrorNotice } from './notice';

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {children}
    </div>
  );
}

/** The loading and error states every page needs; `children` draws the data once it is there. */
export function Loaded<T>({ from, children }: { from: LoadedState<T>; children(data: T): ReactNode }) {
  const { t } = useLanguage();
  if (from.error) {
    return (
      <div className="stack">
        <ErrorNotice error={from.error} />
        <Button onClick={from.reload}>{t('app.tryAgain')}</Button>
      </div>
    );
  }
  if (from.data === null) {
    return (
      <div className="loading" role="status">
        <span className="for-screen-readers">{t('app.loading')}</span>
        <span className="loading-line" />
        <span className="loading-line" />
        <span className="loading-line" />
      </div>
    );
  }
  return children(from.data);
}
