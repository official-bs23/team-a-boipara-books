import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMe } from '../../app/session';
import { api, Page } from '../../lib/api';
import { formatClockTime, formatDay, formatNumber, todayInDhaka } from '../../lib/format';
import { labelValue } from '../../lib/label-value';
import { useLanguage } from '../../lib/language';
import { useAction, useLoad } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { Dialog } from '../../ui/dialog';
import { Field, Select } from '../../ui/field';
import { EmptyState, Loaded } from '../../ui/loaded';
import { ErrorNotice, Notice } from '../../ui/notice';
import { Pager } from '../../ui/pager';
import { Person } from '../../ui/person';
import { Stat } from '../../ui/stat';
import { LeaveBadge } from '../../ui/status';
import { Table } from '../../ui/table';

interface Leave {
  id: string;
  employee: { id: string; name: string };
  start_on: string;
  end_on: string;
  days: number;
  status: string;
  reason: string;
  note?: string | null;
}
interface Balance {
  entitled: number;
  pending_days: number;
  approved_days: number;
  remaining: number;
}
interface Order {
  enquiry_id: string;
  title: string;
  customer_name: string;
  to_name?: string;
}
interface Approval {
  moved: Order[];
  waiting: Order[];
  removed_shifts: { id: string; date: string; start_time: string; end_time: string; place: string }[];
}
interface EmployeeRole {
  id: string;
  role: string;
}
async function employeeRoles(): Promise<EmployeeRole[]> {
  const first = await api.get<Page<EmployeeRole>>('/employees?page_size=100&page=1');
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.meta.total_pages - 1) }, (_, i) =>
      api.get<Page<EmployeeRole>>(`/employees?page_size=100&page=${i + 2}`),
    ),
  );
  return [first, ...rest].flatMap((page) => page.data);
}

/** Leave that is over stays as it is, like leave that was refused or cancelled before. */
const mayCancel = ({ status, end_on: end }: { status: string; end_on: string }) =>
  status === 'pending' || (status === 'approved' && end >= todayInDhaka());

/** Count Sunday–Thursday using calendar dates, without local time zone or DST shifts. */
export function workingDays(start: string, end: string): number | null {
  if (!start || !end || end < start || start.slice(0, 4) !== end.slice(0, 4)) return null;
  const from = Date.parse(`${start}T00:00:00Z`);
  const to = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
  let count = 0;
  for (let day = from; day <= to; day += 86_400_000) if (![5, 6].includes(new Date(day).getUTCDay())) count++;
  return count;
}

export function LeavePage() {
  const me = useMe();
  const { language, t } = useLanguage();
  const [page, setPage] = useState(1);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [reason, setReason] = useState('');
  const [cancelId, setCancelId] = useState<string | null>(null);
  const requests = useLoad(`own-leave-${page}`, () =>
    api.get<Page<Leave>>(`/leave-requests?employee_id=${me.id}&page=${page}`),
  );
  const year = start ? start.slice(0, 4) : '';
  const balance = useLoad(`balance-${me.id}-${year}`, () =>
    api.get<Balance>(`/leave-balances/${me.id}${year ? `?year=${year}` : ''}`),
  );
  const { error, busy, run } = useAction();
  const days = workingDays(start, end);
  const refresh = () => {
    requests.reload();
    balance.reload();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api.post('/leave-requests', { start_on: start, end_on: end, reason });
      setStart('');
      setEnd('');
      setReason('');
      refresh();
    });
  };
  const cancel = (id: string) =>
    void run(async () => {
      await api.post(`/leave-requests/${id}/cancel`);
      setCancelId(null);
      refresh();
    });
  return (
    <>
      <h1>{t('nav.leave')}</h1>
      <Loaded from={balance}>
        {(b) => (
          <div className="card stat-row">
            <Stat label={t('hr.remaining')} value={b.remaining} />
            <Stat label={t('value.pending')} value={b.pending_days} />
            <Stat label={t('value.approved')} value={b.approved_days} />
            <Stat label={t('hr.entitled')} value={b.entitled} />
          </div>
        )}
      </Loaded>
      <form className="card stack narrow" onSubmit={submit}>
        <h2>{t('hr.requestLeave')}</h2>
        <ErrorNotice error={error} />
        <Field
          label={t('hr.startDate')}
          type="date"
          required
          value={start}
          error={error?.forField('start_on')}
          onChange={(e) => setStart(e.target.value)}
        />
        <Field
          label={t('hr.endDate')}
          type="date"
          required
          value={end}
          error={error?.forField('end_on')}
          onChange={(e) => setEnd(e.target.value)}
        />
        {days !== null && <p>{t('hr.workingDays', { days })}</p>}
        {start && end && days === null && <p>{t('hr.invalidDates')}</p>}
        <Field
          label={t('hr.reason')}
          required
          maxLength={500}
          value={reason}
          error={error?.forField('reason')}
          onChange={(e) => setReason(e.target.value)}
        />
        <Button type="submit" look="main" disabled={busy || days === null || days === 0}>
          {t('hr.requestLeave')}
        </Button>
      </form>
      <h2>{t('hr.myRequests')}</h2>
      <Loaded from={requests}>
        {({ data, meta }) =>
          data.length ? (
            <>
              <Table
                caption={t('hr.myLeaveRequests')}
                rows={data}
                rowKey={(r) => r.id}
                columns={[
                  { header: t('hr.start'), kind: 'words', cell: (r) => formatDay(r.start_on, language) },
                  { header: t('hr.end'), kind: 'words', cell: (r) => formatDay(r.end_on, language) },
                  { header: t('hr.days'), cell: (r) => formatNumber(r.days, language) },
                  { header: t('hr.status'), cell: (r) => <LeaveBadge status={r.status} /> },
                  { header: t('hr.reason'), cell: (r) => r.reason },
                  { header: t('hr.decision'), cell: (r) => r.note ?? '—' },
                  {
                    header: t('letter.title'),
                    cell: (r) =>
                      r.status === 'approved' ? <Link to={`/leave/${r.id}/letter`}>{t('letter.open')}</Link> : '—',
                  },
                  {
                    header: t('hr.actions'),
                    kind: 'actions',
                    cell: (r) =>
                      mayCancel(r) && (
                        <Button disabled={busy} onClick={() => setCancelId(r.id)}>
                          {t('hr.cancelLeave')}
                        </Button>
                      ),
                  },
                ]}
              />
              <Pager meta={meta} onPage={setPage} />
            </>
          ) : (
            <EmptyState title={t('hr.noLeave')} />
          )
        }
      </Loaded>
      {cancelId && (
        <Dialog title={t('hr.cancelLeave')} onClose={() => setCancelId(null)}>
          <p>{t('hr.cancelConfirm')}</p>
          <ErrorNotice error={error} />
          <Button look="danger" disabled={busy} onClick={() => cancel(cancelId)}>
            {t('hr.cancelLeave')}
          </Button>{' '}
          <Button onClick={() => setCancelId(null)}>{t('app.cancel')}</Button>
        </Dialog>
      )}
    </>
  );
}

export function LeaveApprovalsPage() {
  const me = useMe();
  const { language, t } = useLanguage();
  const [page, setPage] = useState(1);
  const [note, setNote] = useState('');
  const [decision, setDecision] = useState<{ request: Leave; action: 'approve' | 'refuse' } | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [status, setStatus] = useState('pending');
  const [result, setResult] = useState<Approval | null>(null);
  const roles = useLoad(`approval-roles-${me.role}`, () =>
    me.role === 'manager' ? employeeRoles() : Promise.resolve([]),
  );
  const requests = useLoad(`approvals-${status}-${page}`, () =>
    api.get<Page<Leave>>(`/leave-requests?status=${status}&page=${page}`),
  );
  const { error, busy, run } = useAction();
  const decide = (id: string, decision: 'approve' | 'refuse') =>
    void run(async () => {
      const answer = await api.post<Approval>(`/leave-requests/${id}/${decision}`, note ? { note } : {});
      setResult(decision === 'approve' ? answer : null);
      setNote('');
      setDecision(null);
      requests.reload();
    });
  const cancel = (id: string) =>
    void run(async () => {
      await api.post(`/leave-requests/${id}/cancel`);
      setCancelId(null);
      requests.reload();
    });
  return (
    <>
      <h1>{t('nav.leaveApprovals')}</h1>
      <ErrorNotice error={error} />
      {result && (
        <Notice tone="good">
          {t('hr.approvalSummary', {
            moved: result.moved.length,
            waiting: result.waiting.length,
            shifts: result.removed_shifts.length,
          })}
          <ul>
            {result.moved.map((o) => (
              <li key={o.enquiry_id}>{t('hr.orderMoved', { title: o.title, name: o.to_name ?? '' })}</li>
            ))}
            {result.waiting.map((o) => (
              <li key={o.enquiry_id}>{t('hr.orderWaiting', { title: o.title })}</li>
            ))}
          </ul>
          {result.removed_shifts.map((shift) => (
            <span key={shift.id}>
              {' '}
              {t('hr.removedShift', {
                date: formatDay(shift.date, language),
                start: formatClockTime(shift.start_time, language),
                end: formatClockTime(shift.end_time, language),
                place: labelValue('value', shift.place, language),
              })}
            </span>
          ))}
        </Notice>
      )}
      <div className="filters">
        <Select
          label={t('hr.status')}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          options={['pending', 'approved'].map((value) => ({ value, label: labelValue('value', value, language) }))}
        />
      </div>
      <ErrorNotice error={roles.error} />
      <Loaded from={requests}>
        {({ data, meta }) =>
          data.length ? (
            <>
              <Table
                caption={t('hr.approvalList')}
                rows={data}
                rowKey={(r) => r.id}
                columns={[
                  { header: t('hr.employee'), cell: (r) => <Person name={r.employee.name} /> },
                  { header: t('hr.start'), kind: 'words', cell: (r) => formatDay(r.start_on, language) },
                  { header: t('hr.end'), kind: 'words', cell: (r) => formatDay(r.end_on, language) },
                  { header: t('hr.days'), cell: (r) => formatNumber(r.days, language) },
                  { header: t('hr.reason'), cell: (r) => r.reason },
                  {
                    header: t('hr.actions'),
                    kind: 'actions',
                    cell: (r) =>
                      r.employee.id !== me.id &&
                      (me.role === 'owner' ||
                        ['salesperson', 'staff'].includes(
                          roles.data?.find((person) => person.id === r.employee.id)?.role ?? '',
                        )) &&
                      (r.status === 'pending' ? (
                        <>
                          <Button
                            look="main"
                            disabled={busy}
                            onClick={() => {
                              setNote('');
                              setDecision({ request: r, action: 'approve' });
                            }}
                          >
                            {t('hr.approve')}
                          </Button>{' '}
                          <Button
                            disabled={busy}
                            onClick={() => {
                              setNote('');
                              setDecision({ request: r, action: 'refuse' });
                            }}
                          >
                            {t('hr.refuse')}
                          </Button>
                        </>
                      ) : (
                        mayCancel(r) && (
                          <Button disabled={busy} onClick={() => setCancelId(r.id)}>
                            {t('hr.cancelLeave')}
                          </Button>
                        )
                      )),
                  },
                ]}
              />
              <Pager meta={meta} onPage={setPage} />
            </>
          ) : (
            <EmptyState title={t('hr.noApprovals')} />
          )
        }
      </Loaded>
      {decision && (
        <Dialog title={t(decision.action === 'approve' ? 'hr.approve' : 'hr.refuse')} onClose={() => setDecision(null)}>
          <p>
            {decision.request.employee.name}:{' '}
            {t('app.dateRange', {
              start: formatDay(decision.request.start_on, language),
              end: formatDay(decision.request.end_on, language),
            })}
          </p>
          <Field label={t('hr.decisionNote')} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          <ErrorNotice error={error} />
          <Button look="main" disabled={busy} onClick={() => decide(decision.request.id, decision.action)}>
            {t(decision.action === 'approve' ? 'hr.approve' : 'hr.refuse')}
          </Button>{' '}
          <Button onClick={() => setDecision(null)}>{t('app.cancel')}</Button>
        </Dialog>
      )}
      {cancelId && (
        <Dialog title={t('hr.cancelLeave')} onClose={() => setCancelId(null)}>
          <p>{t('hr.cancelConfirm')}</p>
          <ErrorNotice error={error} />
          <Button look="danger" disabled={busy} onClick={() => cancel(cancelId)}>
            {t('hr.cancelLeave')}
          </Button>{' '}
          <Button onClick={() => setCancelId(null)}>{t('app.cancel')}</Button>
        </Dialog>
      )}
    </>
  );
}
