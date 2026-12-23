import { useState } from 'react';
import { useMe } from '../../app/session';
import { api, Page } from '../../lib/api';
import { formatDay, formatTime, todayInDhaka } from '../../lib/format';
import { useLanguage } from '../../lib/language';
import { useAction, useLoad } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { Field } from '../../ui/field';
import { EmptyState, Loaded } from '../../ui/loaded';
import { ErrorNotice, Notice } from '../../ui/notice';
import { Pager } from '../../ui/pager';
import { Person } from '../../ui/person';
import { Table } from '../../ui/table';

interface Attendance {
  id: string;
  employee: { id: string; name: string };
  date: string;
  check_in_at: string;
  check_out_at: string | null;
}
interface CheckIn {
  moved: { enquiry_id: string; title: string; customer_name: string }[];
  waiting_count: number;
}

function Records({ rows }: { rows: Attendance[] }) {
  const { language, t } = useLanguage();
  return (
    <Table
      caption={t('nav.attendance')}
      rows={rows}
      rowKey={(r) => r.id}
      columns={[
        { header: t('hr.employee'), cell: (r) => <Person name={r.employee.name} /> },
        { header: t('hr.date'), kind: 'short', cell: (r) => formatDay(r.date, language) },
        { header: t('hr.checkIn'), kind: 'short', cell: (r) => formatTime(r.check_in_at, language) },
        {
          header: t('hr.checkOut'),
          kind: 'short',
          cell: (r) => (r.check_out_at ? formatTime(r.check_out_at, language) : '—'),
        },
      ]}
    />
  );
}

export function AttendancePage() {
  const me = useMe();
  const { t } = useLanguage();
  const [date, setDate] = useState(todayInDhaka());
  const [page, setPage] = useState(1);
  const [missingPage, setMissingPage] = useState(1);
  const [result, setResult] = useState<CheckIn | null>(null);
  const [checkedOut, setCheckedOut] = useState(false);
  const records = useLoad(`attendance-${date}-${page}`, () =>
    api.get<Page<Attendance>>(`/attendance?date=${date}&page=${page}`),
  );
  const canManage = me.role === 'owner' || me.role === 'manager';
  const missing = useLoad(`missing-${missingPage}-${canManage}`, () =>
    canManage ? api.get<Page<Attendance>>(`/attendance/missing-check-outs?page=${missingPage}`) : Promise.resolve(null),
  );
  const { error, busy, run } = useAction();
  const checkIn = () =>
    void run(async () => {
      setResult(await api.post<CheckIn>('/attendance/check-in'));
      setCheckedOut(false);
      records.reload();
    });
  const checkOut = () =>
    void run(async () => {
      await api.post('/attendance/check-out');
      setResult(null);
      setCheckedOut(true);
      records.reload();
    });
  return (
    <>
      <h1>{t('nav.attendance')}</h1>
      <ErrorNotice error={error} />
      <div>
        <Button look="main" disabled={busy} onClick={checkIn}>
          {t('hr.checkIn')}
        </Button>{' '}
        <Button disabled={busy} onClick={checkOut}>
          {t('hr.checkOut')}
        </Button>
      </div>
      {result && (
        <Notice tone="good">
          {t('hr.checkedIn', { waiting: result.waiting_count })}{' '}
          {result.moved.map((o) => (
            <span key={o.enquiry_id}> {t('hr.movedToYou', { title: o.title, customer: o.customer_name })}</span>
          ))}
        </Notice>
      )}
      {checkedOut && <Notice tone="good">{t('hr.checkedOut')}</Notice>}
      <div className="filters">
        <Field
          label={t('hr.date')}
          type="date"
          required
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setPage(1);
          }}
        />
      </div>
      <Loaded from={records}>
        {({ data, meta }) =>
          data.length ? (
            <>
              <Records rows={data} />
              <Pager meta={meta} onPage={setPage} />
            </>
          ) : (
            <EmptyState title={t('hr.noAttendance')} />
          )
        }
      </Loaded>
      {canManage && (
        <>
          <h2>{t('hr.missingCheckouts')}</h2>
          <Loaded from={missing}>
            {(answer) =>
              answer &&
              (answer.data.length ? (
                <>
                  <Records rows={answer.data} />
                  <Pager meta={answer.meta} onPage={setMissingPage} />
                </>
              ) : (
                <EmptyState title={t('hr.noMissing')} />
              ))
            }
          </Loaded>
        </>
      )}
    </>
  );
}
