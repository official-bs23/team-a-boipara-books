import { useState } from 'react';
import { api, Page } from '../../lib/api';
import { useLanguage } from '../../lib/language';
import { useAction, useLoad } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { EmptyState, Loaded } from '../../ui/loaded';
import { ErrorNotice } from '../../ui/notice';
import { Pager } from '../../ui/pager';
import { markAllRead, markRead, mayHaveUnread, NoticeRow, useNoticesChanged } from './notice';
import { NoticeItem } from './notice-item';

export function NoticesPage() {
  const { t } = useLanguage();
  const [page, setPage] = useState(1);
  const notices = useLoad(`notices-${page}`, () => api.get<Page<NoticeRow>>(`/notifications?page=${page}`));
  const { error, busy, run } = useAction();
  useNoticesChanged(notices.reload);
  return (
    <>
      <div className="page-head">
        <h1>{t('notices.title')}</h1>
        <Button disabled={busy || !mayHaveUnread(notices.data)} onClick={() => void run(markAllRead)}>
          {t('notices.readAll')}
        </Button>
      </div>
      <ErrorNotice error={error} />
      <Loaded from={notices}>
        {({ data, meta }) =>
          data.length ? (
            <>
              <ul className="notices card">
                {data.map((notice) => (
                  <NoticeItem key={notice.id} notice={notice}>
                    {!notice.read_at && (
                      <Button look="quiet" disabled={busy} onClick={() => void run(() => markRead(notice.id))}>
                        {t('notices.read')}
                      </Button>
                    )}
                  </NoticeItem>
                ))}
              </ul>
              <Pager meta={meta} onPage={setPage} />
            </>
          ) : (
            <EmptyState title={t('notices.empty')} />
          )
        }
      </Loaded>
    </>
  );
}
