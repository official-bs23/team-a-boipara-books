import { FormEvent, useState } from 'react';
import { useMe } from '../../app/session';
import { api, Page } from '../../lib/api';
import { formatClockTime, formatDay, todayInDhaka } from '../../lib/format';
import { labelValue } from '../../lib/label-value';
import { useLanguage } from '../../lib/language';
import { useAction, useLoad } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { Badge } from '../../ui/badge';
import { Dialog } from '../../ui/dialog';
import { Field, Select } from '../../ui/field';
import { EmptyState, Loaded } from '../../ui/loaded';
import { ErrorNotice } from '../../ui/notice';
import { Person as PersonName } from '../../ui/person';
import { Table } from '../../ui/table';

interface Person {
  id: string;
  name: string;
}
interface Shift {
  id: string;
  employee: Person;
  date: string;
  start_time: string;
  end_time: string;
  place: string;
}
interface Week {
  week: string;
  entries: Shift[];
}
function moveDay(day: string, amount: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}
function sunday(day: string): string {
  return moveDay(day, -new Date(`${day}T00:00:00Z`).getUTCDay());
}
async function employees(): Promise<Person[]> {
  const first = await api.get<Page<Person>>('/employees?active=true&page_size=100&page=1');
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.meta.total_pages - 1) }, (_, i) =>
      api.get<Page<Person>>(`/employees?active=true&page_size=100&page=${i + 2}`),
    ),
  );
  return [first, ...rest].flatMap((page) => page.data);
}
export function RosterPage() {
  const me = useMe();
  const { language, t } = useLanguage();
  const canManage = me.role === 'manager' || me.role === 'owner';
  const [week, setWeek] = useState(() => sunday(todayInDhaka()));
  const [remove, setRemove] = useState<Shift | null>(null);
  const [form, setForm] = useState({
    employee_id: '',
    date: '',
    start_time: '10:00',
    end_time: '14:00',
    place: 'shop',
  });
  const roster = useLoad(`roster-${week}`, () => api.get<Week>(`/roster?week=${week}`));
  const people = useLoad(`roster-people-${canManage}`, () => (canManage ? employees() : Promise.resolve([])));
  const { error, busy, run } = useAction();
  const change = (key: keyof typeof form, value: string) => setForm({ ...form, [key]: value });
  const add = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api.post('/roster-entries', form);
      setWeek(sunday(form.date));
      roster.reload();
    });
  };
  const confirmRemove = () => {
    if (remove)
      void run(async () => {
        await api.delete(`/roster-entries/${remove.id}`);
        setRemove(null);
        roster.reload();
      });
  };
  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('nav.roster')}</h1>
          <p className="lead">{t('hr.weekStarting', { date: formatDay(week, language) })}</p>
        </div>
        <div>
          <Button onClick={() => setWeek(moveDay(week, -7))}>{t('hr.previousWeek')}</Button>{' '}
          <Button onClick={() => setWeek(moveDay(week, 7))}>{t('hr.nextWeek')}</Button>
        </div>
      </div>
      <ErrorNotice error={error} />
      <Loaded from={roster}>
        {({ entries }) =>
          entries.length ? (
            <Table
              caption={t('hr.weeklyRoster')}
              rows={entries}
              rowKey={(r) => r.id}
              columns={[
                { header: t('hr.date'), kind: 'short', cell: (r) => formatDay(r.date, language) },
                { header: t('hr.employee'), cell: (r) => <PersonName name={r.employee.name} /> },
                { header: t('hr.start'), kind: 'short', cell: (r) => formatClockTime(r.start_time, language) },
                { header: t('hr.end'), kind: 'short', cell: (r) => formatClockTime(r.end_time, language) },
                {
                  header: t('hr.place'),
                  cell: (r) =>
                    r.place === 'book_fair_stall' ? (
                      <Badge tone="info">{labelValue('value', r.place, language)}</Badge>
                    ) : (
                      labelValue('value', r.place, language)
                    ),
                },
                {
                  header: t('hr.actions'),
                  kind: 'actions',
                  cell: (r) =>
                    canManage && (
                      <Button look="quiet" onClick={() => setRemove(r)}>
                        {t('hr.remove')}
                      </Button>
                    ),
                },
              ]}
            />
          ) : (
            <EmptyState title={t('hr.noShifts')} />
          )
        }
      </Loaded>
      {canManage && (
        <form className="card stack narrow" onSubmit={add}>
          <h2>{t('hr.addShift')}</h2>
          <ErrorNotice error={people.error} />
          <Select
            label={t('hr.employee')}
            required
            value={form.employee_id}
            options={[
              { value: '', label: t('hr.selectOne') },
              ...(people.data ?? []).map((p) => ({ value: p.id, label: p.name })),
            ]}
            onChange={(e) => change('employee_id', e.target.value)}
          />
          <Field
            label={t('hr.shiftDate')}
            type="date"
            required
            value={form.date}
            error={error?.forField('date')}
            onChange={(e) => change('date', e.target.value)}
          />
          <Field
            label={t('hr.startTime')}
            type="time"
            step={1800}
            required
            value={form.start_time}
            error={error?.forField('start_time')}
            onChange={(e) => change('start_time', e.target.value)}
          />
          <Field
            label={t('hr.endTime')}
            type="time"
            step={1800}
            required
            value={form.end_time}
            error={error?.forField('end_time')}
            onChange={(e) => change('end_time', e.target.value)}
          />
          <Select
            label={t('hr.place')}
            value={form.place}
            options={[
              { value: 'shop', label: labelValue('value', 'shop', language) },
              { value: 'book_fair_stall', label: labelValue('value', 'book_fair_stall', language) },
            ]}
            onChange={(e) => change('place', e.target.value)}
          />
          <Button type="submit" look="main" disabled={busy || !people.data}>
            {t('hr.addShift')}
          </Button>
        </form>
      )}
      {remove && (
        <Dialog title={t('hr.removeShift')} onClose={() => setRemove(null)}>
          <p>{t('hr.removeQuestion', { name: remove.employee.name, date: formatDay(remove.date, language) })}</p>
          <ErrorNotice error={error} />
          <Button look="danger" disabled={busy} onClick={confirmRemove}>
            {t('hr.removeShift')}
          </Button>{' '}
          <Button onClick={() => setRemove(null)}>{t('app.cancel')}</Button>
        </Dialog>
      )}
    </>
  );
}
