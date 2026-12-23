import { useState } from 'react';
import { Link } from 'react-router-dom';
import { screensFor } from '../../app/screens';
import { useMe } from '../../app/session';
import { api, Page } from '../../lib/api';
import { formatClockTime, formatDay, formatTime, todayInDhaka } from '../../lib/format';
import { labelValue } from '../../lib/label-value';
import { useLanguage } from '../../lib/language';
import { useAction, useLoad } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { Icon } from '../../ui/icon';
import { Loaded } from '../../ui/loaded';
import { ErrorNotice, Notice } from '../../ui/notice';
import { Person } from '../../ui/person';
import { Stat, StatLink } from '../../ui/stat';

interface FollowUp {
  id: string;
  enquiry_id: string;
  enquiry_title: string;
  due_on: string;
}
interface CheckIn {
  attendance: Attendance;
  moved: { enquiry_id: string; title: string; customer_name: string }[];
  waiting_count: number;
}
interface Attendance {
  employee: { id: string; name: string };
  check_in_at: string;
  check_out_at: string | null;
}
async function attendanceToday(): Promise<Page<Attendance>> {
  const first = await api.get<Page<Attendance>>('/attendance?page_size=100&page=1');
  const remaining = await Promise.all(
    Array.from({ length: Math.max(0, first.meta.total_pages - 1) }, (_, index) =>
      api.get<Page<Attendance>>(`/attendance?page_size=100&page=${index + 2}`),
    ),
  );
  return { ...first, data: [first, ...remaining].flatMap((page) => page.data) };
}
interface Shift {
  id: string;
  date: string;
  start_time: string;
  end_time: string;
  place: string;
}
interface ReceivedNotice {
  id: string;
  kind: string;
  created_at: string;
  payload: { title?: string; enquiry_id?: string };
}
function thisSunday(): string {
  const date = new Date(`${todayInDhaka()}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - date.getUTCDay());
  return date.toISOString().slice(0, 10);
}

/** The first page of every role. Each unit adds its card here: check in, follow-ups due, leave to approve. */
export function TodayPage() {
  const me = useMe();
  const { language, t } = useLanguage();
  const canSeeEnquiries = me.role !== 'staff';
  const canApprove = me.role === 'manager' || me.role === 'owner';
  const followUps = useLoad(`today-followups-${me.role}`, () =>
    canSeeEnquiries ? api.get<Page<FollowUp>>('/follow-ups?due=today') : Promise.resolve(null),
  );
  const approvals = useLoad(`today-approvals-${me.role}`, () =>
    canApprove ? api.get<Page<unknown>>('/leave-requests?status=pending') : Promise.resolve(null),
  );
  const unowned = useLoad(`today-unowned-${me.role}`, () =>
    canApprove ? api.get<Page<unknown>>('/enquiries/unowned?page_size=1') : Promise.resolve(null),
  );
  const late = useLoad(`today-late-${me.role}`, () =>
    me.role === 'manager' ? api.get<Page<unknown>>('/follow-ups/late?page_size=1') : Promise.resolve(null),
  );
  const attendance = useLoad(`today-attendance-${me.role}`, () => attendanceToday());
  const report = useLoad(`today-report-${me.role}`, () =>
    me.role === 'owner'
      ? api.get<{ team: { won_count: number; lost_count: number; open_count: number } }>('/reports/enquiries')
      : Promise.resolve(null),
  );
  const roster = useLoad(`today-roster-${me.role}`, () =>
    me.role === 'staff' ? api.get<{ entries: Shift[] }>(`/roster?week=${thisSunday()}`) : Promise.resolve(null),
  );
  const balance = useLoad(`today-balance-${me.role}`, () =>
    me.role === 'staff'
      ? api.get<{ entitled: number; pending_days: number; approved_days: number; remaining: number }>(
          `/leave-balances/${me.id}`,
        )
      : Promise.resolve(null),
  );
  const received = useLoad(`today-received-${me.role}`, () =>
    me.role === 'salesperson' ? api.get<Page<ReceivedNotice>>('/notifications?page_size=100') : Promise.resolve(null),
  );
  const { error, busy, run } = useAction();
  const [checkInResult, setCheckIn] = useState<CheckIn | null>(null);
  const checkIn = () =>
    void run(async () => {
      const answer = await api.post<CheckIn>('/attendance/check-in');
      setCheckIn(answer);
      attendance.reload();
      followUps.reload();
    });
  const others = screensFor(me.role).filter((screen) => screen.path !== '/');
  return (
    <>
      <p className="eyebrow">{formatDay(todayInDhaka(), language)}</p>
      <h1>{t('today.hello', { name: me.name })}</h1>
      <div className="board">
        <section className="card check-in">
          <h2>{t('nav.attendance')}</h2>
          <ErrorNotice error={error} />
          <Loaded from={attendance}>
            {(answer) => {
              const own = checkInResult?.attendance ?? answer.data.find((record) => record.employee.id === me.id);
              return own ? (
                <p className="checked-in">
                  <Icon name="attendance" />
                  <span>{t('today.checkedInAt', { time: formatTime(own.check_in_at, language) })}</span>
                </p>
              ) : (
                <Button look="main" disabled={busy} onClick={checkIn}>
                  {t('hr.checkIn')}
                </Button>
              );
            }}
          </Loaded>
          {checkInResult && (
            <Notice tone="good">
              {t('hr.checkedIn', { waiting: checkInResult.waiting_count })}
              <ul>
                {checkInResult.moved.map((order) => (
                  <li key={order.enquiry_id}>
                    {t('hr.movedToYou', { title: order.title, customer: order.customer_name })}
                  </li>
                ))}
              </ul>
            </Notice>
          )}
        </section>
        {canApprove && (
          <div className="tiles">
            <Loaded from={approvals}>
              {(answer) =>
                answer && (
                  <StatLink to="/leave-approvals">
                    <Stat label={t('today.pendingLeave')} value={answer.meta.total} tone="act" />
                  </StatLink>
                )
              }
            </Loaded>
            <Loaded from={unowned}>
              {(answer) =>
                answer && (
                  <StatLink to="/late">
                    <Stat label={t('today.unowned')} value={answer.meta.total} tone="act" />
                  </StatLink>
                )
              }
            </Loaded>
            {me.role === 'manager' && (
              <Loaded from={late}>
                {(answer) =>
                  answer && (
                    <StatLink to="/late">
                      <Stat label={t('today.late')} value={answer.meta.total} tone="act" />
                    </StatLink>
                  )
                }
              </Loaded>
            )}
            {me.role === 'owner' && (
              <Loaded from={report}>
                {(answer) =>
                  answer && (
                    <StatLink to="/reports">
                      <Stat label={t('report.won')} value={answer.team.won_count} />
                      <Stat label={t('report.open')} value={answer.team.open_count} />
                      <Stat label={t('report.lost')} value={answer.team.lost_count} />
                    </StatLink>
                  )
                }
              </Loaded>
            )}
          </div>
        )}
        {canSeeEnquiries && (
          <section className="card">
            <h2>{t('today.followUps')}</h2>
            <Loaded from={followUps}>
              {(answer) =>
                answer &&
                (answer.data.length ? (
                  <ul className="lines">
                    {answer.data.map((item) => (
                      <li key={item.id}>
                        <Link to={`/enquiries/${item.enquiry_id}`}>{item.enquiry_title}</Link>
                        <span className={item.due_on < todayInDhaka() ? 'line-late' : undefined}>
                          {formatDay(item.due_on, language)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>{t('today.noFollowUps')}</p>
                ))
              }
            </Loaded>
          </section>
        )}
        {me.role === 'manager' && (
          <section className="card">
            <h2>{t('today.atWork')}</h2>
            <Loaded from={attendance}>
              {(answer) => {
                const active = answer?.data.filter((item) => !item.check_out_at) ?? [];
                return active.length ? (
                  <ul className="people">
                    {active.map((item, index) => (
                      <li key={index}>
                        <Person name={item.employee.name} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>{t('today.noOneAtWork')}</p>
                );
              }}
            </Loaded>
          </section>
        )}
        {me.role === 'staff' && (
          <>
            <section className="card">
              <h2>{t('today.shifts')}</h2>
              <Loaded from={roster}>
                {(answer) =>
                  answer &&
                  (answer.entries.length ? (
                    <ul className="lines">
                      {answer.entries.map((shift) => (
                        <li key={shift.id} className={shift.date === todayInDhaka() ? 'line-today' : undefined}>
                          <span>{formatDay(shift.date, language)}</span>
                          <span>
                            {formatClockTime(shift.start_time, language)}–{formatClockTime(shift.end_time, language)} (
                            {labelValue('value', shift.place, language)})
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>{t('today.noShifts')}</p>
                  ))
                }
              </Loaded>
            </section>
            <Loaded from={balance}>
              {(answer) =>
                answer && (
                  <StatLink to="/leave">
                    <Stat label={t('hr.remaining')} value={answer.remaining} />
                    <Stat label={t('value.pending')} value={answer.pending_days} />
                    <Stat label={t('value.approved')} value={answer.approved_days} />
                  </StatLink>
                )
              }
            </Loaded>
          </>
        )}
        {me.role === 'salesperson' && (
          <section className="card">
            <h2>{t('today.received')}</h2>
            <Loaded from={received}>
              {(answer) => {
                const orders =
                  answer?.data.filter(
                    (notice) =>
                      ['order_moved', 'book_fair_enquiry'].includes(notice.kind) &&
                      new Date(notice.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }) ===
                        todayInDhaka() &&
                      notice.payload.enquiry_id,
                  ) ?? [];
                return orders.length ? (
                  <ul className="lines">
                    {orders.map((notice) => (
                      <li key={notice.id}>
                        <Link to={`/enquiries/${notice.payload.enquiry_id}`}>{notice.payload.title}</Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>{t('today.noneReceived')}</p>
                );
              }}
            </Loaded>
          </section>
        )}
      </div>
      {others.length > 0 && (
        <nav className="shortcuts" aria-label={t('today.go')}>
          {others.map(
            ({ path, menu }) =>
              menu && (
                <Link key={path} to={path} className="shortcut">
                  <Icon name={menu.icon} />
                  {t(menu.label)}
                </Link>
              ),
          )}
        </nav>
      )}
    </>
  );
}
