import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMe } from '../../app/session';
import { api, Page } from '../../lib/api';
import { formatDay, formatDateTime } from '../../lib/format';
import { labelValue } from '../../lib/label-value';
import { useLanguage } from '../../lib/language';
import { useAction, useLoad } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { EmptyState, Loaded } from '../../ui/loaded';
import { ErrorNotice } from '../../ui/notice';
import { Pager } from '../../ui/pager';

type Notice = {
  id: string;
  kind: string;
  payload: {
    title?: string;
    enquiry_id?: string;
    leave_id?: string;
    start_on?: string;
    end_on?: string;
    status?: string;
    enquiries?: { enquiry_id: string; title: string }[];
  };
  read_at: string | null;
  created_at: string;
};
export function NoticesPage() {
  const { language, t } = useLanguage();
  const me = useMe();
  const [page, setPage] = useState(1);
  const notices = useLoad(`notices-${page}`, () => api.get<Page<Notice>>(`/notifications?page=${page}`));
  const { error, busy, run } = useAction();
  const read = (id: string) =>
    void run(async () => {
      await api.post(`/notifications/${id}/read`);
      notices.reload();
      window.dispatchEvent(new Event('notices-changed'));
    });
  function description(n: Notice) {
    const p = n.payload;
    if (n.kind === 'order_moved') return t('notices.orderMoved', { title: p.title ?? '' });
    if (n.kind === 'book_fair_enquiry') return t('notices.bookFair', { title: p.title ?? '' });
    if (n.kind === 'orders_waiting') return t('notices.waiting');
    const dates = {
      start: p.start_on ? formatDay(p.start_on, language) : '',
      end: p.end_on ? formatDay(p.end_on, language) : '',
    };
    if (n.kind === 'leave_requested') return t('notices.leaveRequested', dates);
    if (n.kind === 'leave_decided')
      return t('notices.leaveDecided', { ...dates, status: labelValue('value', p.status ?? '', language) });
    return n.kind;
  }
  return (
    <>
      <h1>{t('notices.title')}</h1>
      <ErrorNotice error={error} />
      <Loaded from={notices}>
        {({ data, meta }) =>
          data.length ? (
            <>
              <ul className="stack notices">
                {data.map((n) => {
                  const destination = n.payload.enquiry_id
                    ? `/enquiries/${n.payload.enquiry_id}`
                    : n.kind === 'orders_waiting' && (me.role === 'manager' || me.role === 'owner')
                      ? '/late'
                      : n.payload.leave_id
                        ? me.role === 'owner' || n.kind === 'leave_requested'
                          ? '/leave-approvals'
                          : '/leave'
                        : null;
                  return (
                    <li key={n.id} className={n.read_at ? 'card' : 'card notice-new'}>
                      <p>{destination ? <Link to={destination}>{description(n)}</Link> : description(n)}</p>
                      {n.kind === 'orders_waiting' && n.payload.enquiries && (
                        <ul>
                          {n.payload.enquiries.map((order) => (
                            <li key={order.enquiry_id}>{order.title}</li>
                          ))}
                        </ul>
                      )}
                      <p className="timeline-when">{formatDateTime(n.created_at, language)}</p>
                      {!n.read_at && (
                        <Button disabled={busy} onClick={() => read(n.id)}>
                          {t('notices.read')}
                        </Button>
                      )}
                    </li>
                  );
                })}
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
