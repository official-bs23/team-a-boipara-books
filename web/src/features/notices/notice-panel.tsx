import { Link } from 'react-router-dom';
import { api, Page } from '../../lib/api';
import { useLanguage } from '../../lib/language';
import { useAction, useLoad } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { EmptyState, Loaded } from '../../ui/loaded';
import { ErrorNotice } from '../../ui/notice';
import { markAllRead, mayHaveUnread, NoticeRow, useNoticesChanged } from './notice';
import { NoticeItem } from './notice-item';

/** The newest notices, under the bell. */
export function NoticePanel({ id, onClose }: { id: string; onClose(): void }) {
  const { t } = useLanguage();
  const notices = useLoad('newest-notices', () => api.get<Page<NoticeRow>>('/notifications?page_size=5'));
  const { error, busy, run } = useAction();
  useNoticesChanged(notices.reload);
  return (
    <section id={id} className="notice-panel" aria-label={t('notices.newest')}>
      <div className="notice-panel-head">
        <h2>{t('notices.title')}</h2>
        <Button look="quiet" disabled={busy || !mayHaveUnread(notices.data)} onClick={() => void run(markAllRead)}>
          {t('notices.readAll')}
        </Button>
      </div>
      <ErrorNotice error={error} />
      <Loaded from={notices}>
        {({ data }) =>
          data.length ? (
            <ul className="notices">
              {data.map((notice) => (
                <NoticeItem key={notice.id} notice={notice} onOpen={onClose} />
              ))}
            </ul>
          ) : (
            <EmptyState title={t('notices.empty')} />
          )
        }
      </Loaded>
      <Link to="/notices" className="notice-panel-all" onClick={onClose}>
        {t('notices.all')}
      </Link>
    </section>
  );
}
