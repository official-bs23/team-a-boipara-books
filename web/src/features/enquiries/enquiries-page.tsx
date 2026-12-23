import { FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMe } from '../../app/session';
import { api, Page, query } from '../../lib/api';
import { formatDateTime, formatDay, formatNumber, formatTaka } from '../../lib/format';
import { labelValue } from '../../lib/label-value';
import { useLanguage } from '../../lib/language';
import { useAction, useLoad } from '../../lib/use-load';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Field, Select } from '../../ui/field';
import { Dialog } from '../../ui/dialog';
import { EmptyState, Loaded } from '../../ui/loaded';
import { ErrorNotice, Notice } from '../../ui/notice';
import { Pager } from '../../ui/pager';
import { Person as PersonName } from '../../ui/person';
import { StageBadge } from '../../ui/status';
import { Table } from '../../ui/table';

interface Person {
  id: string;
  name: string;
}
interface CreatedAssignment {
  ownerName?: string;
  waiting: boolean;
}
interface Enquiry {
  id: string;
  title: string;
  customer_name: string;
  customer_id: string;
  stage: string;
  source: string;
  estimated_value: number;
  owner: Person | null;
  next_follow_up_on: string | null;
  waiting: boolean;
  lost_reason?: string | null;
  lost_note?: string | null;
}
interface FollowUp {
  id: string;
  enquiry_id: string;
  due_on: string;
  status: string;
  enquiry_title: string;
  customer_name: string;
  owner: Person | null;
  working_days_late?: number;
}
interface History {
  kind: string;
  from_owner?: Person | null;
  to_owner?: Person | null;
  reason?: string;
  actor: Person | null;
  at: string;
  before?: unknown;
  after?: unknown;
}
function historyStage(value: unknown, language: 'en' | 'bn'): string {
  const stage = (value as { stage?: string } | null)?.stage;
  return stage ? labelValue('stage', stage, language) : '—';
}
const options = (values: string[]) => values.map((value) => ({ value, label: value.replaceAll('_', ' ') }));
const stages = options(['new', 'quotation', 'won', 'lost']);
const sources = options(['shop', 'phone', 'online', 'book_fair']);
const personOptions = (people: Person[] | null, placeholder: string) => [
  { value: '', label: placeholder },
  ...(people ?? []).map((p) => ({ value: p.id, label: p.name })),
];

async function allPages<T>(path: string): Promise<T[]> {
  const first = await api.get<Page<T>>(`${path}${path.includes('?') ? '&' : '?'}page_size=100&page=1`);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.meta.total_pages - 1) }, (_, i) =>
      api.get<Page<T>>(`${path}${path.includes('?') ? '&' : '?'}page_size=100&page=${i + 2}`),
    ),
  );
  return [first, ...rest].flatMap((page) => page.data);
}

export function EnquiriesPage() {
  const { language, t } = useLanguage();
  const { state } = useLocation();
  const assignment = (state as { createdAssignment?: CreatedAssignment } | null)?.createdAssignment;
  const me = useMe();
  const [filters, setFilters] = useState({ stage: '', source: '', customer_id: '', owner_id: '', page: 1 });
  const path = `/enquiries${query(filters)}`;
  const data = useLoad(path, () => api.get<Page<Enquiry>>(path));
  const customers = useLoad('customers-options', () => allPages<Person>('/customers'));
  const people = useLoad(`people-${me.role}`, () =>
    me.role === 'salesperson' ? Promise.resolve([]) : allPages<Person>('/employees?role=salesperson&active=true'),
  );
  const change = (field: keyof typeof filters, value: string) => setFilters({ ...filters, [field]: value, page: 1 });
  return (
    <>
      <div className="page-head">
        <h1>{t('nav.enquiries')}</h1>
        <Link className="button button-main" to="/enquiries/new">
          {t('crm.newEnquiry')}
        </Link>
      </div>
      {assignment && (
        <Notice tone="good">
          {assignment.waiting
            ? t('crm.savedWaiting')
            : assignment.ownerName
              ? t('crm.savedAssigned', { name: assignment.ownerName })
              : t('crm.saved')}
        </Notice>
      )}
      <div className="filters">
        <Select
          label={t('crm.stage')}
          value={filters.stage}
          options={[
            { value: '', label: t('app.all') },
            ...stages.map((s) => ({ ...s, label: labelValue('stage', s.value, language) })),
          ]}
          onChange={(e) => change('stage', e.target.value)}
        />
        <Select
          label={t('crm.source')}
          value={filters.source}
          options={[
            { value: '', label: t('app.all') },
            ...sources.map((s) => ({ ...s, label: labelValue('value', s.value, language) })),
          ]}
          onChange={(e) => change('source', e.target.value)}
        />
        <Select
          label={t('crm.customer')}
          value={filters.customer_id}
          options={[
            { value: '', label: t('app.all') },
            ...(customers.data ?? []).map((c) => ({ value: c.id, label: c.name })),
          ]}
          onChange={(e) => change('customer_id', e.target.value)}
        />
        {me.role !== 'salesperson' && (
          <Select
            label={t('crm.owner')}
            value={filters.owner_id}
            options={[
              { value: '', label: t('app.all') },
              ...(people.data ?? []).map((p) => ({ value: p.id, label: p.name })),
            ]}
            onChange={(e) => change('owner_id', e.target.value)}
          />
        )}
      </div>
      <ErrorNotice error={customers.error || people.error} />
      <Loaded from={data}>
        {({ data: rows, meta }) =>
          rows.length ? (
            <>
              <EnquiryTable rows={rows} />
              <Pager meta={meta} onPage={(page) => setFilters({ ...filters, page })} />
            </>
          ) : (
            <EmptyState title={t('crm.noEnquiriesFound')} />
          )
        }
      </Loaded>
    </>
  );
}

function EnquiryTable({ rows }: { rows: Enquiry[] }) {
  const { language, t } = useLanguage();
  return (
    <Table
      caption={t('nav.enquiries')}
      rows={rows}
      rowKey={(e) => e.id}
      columns={[
        { header: t('crm.enquiry'), cell: (e) => <Link to={`/enquiries/${e.id}`}>{e.title}</Link> },
        { header: t('crm.customer'), cell: (e) => e.customer_name },
        { header: t('crm.stage'), cell: (e) => <StageBadge stage={e.stage} /> },
        { header: t('crm.value'), kind: 'short', cell: (e) => formatTaka(e.estimated_value, language) },
        {
          header: t('crm.owner'),
          cell: (e) => (e.owner ? <PersonName name={e.owner.name} /> : <Badge tone="act">{t('crm.waiting')}</Badge>),
        },
        {
          header: t('crm.nextFollowUp'),
          kind: 'short',
          cell: (e) => (e.next_follow_up_on ? formatDay(e.next_follow_up_on, language) : '—'),
        },
      ]}
    />
  );
}

export function NewEnquiryPage() {
  const { language, t } = useLanguage();
  const me = useMe();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    customer_id: params.get('customer_id') ?? '',
    title: '',
    estimated_value: '0',
    source: 'shop',
    first_follow_up_on: '',
    owner_id: '',
  });
  const customers = useLoad('customer-options', () => allPages<Person>('/customers'));
  const people = useLoad(`owner-options-${me.role}`, () =>
    me.role === 'salesperson' ? Promise.resolve([]) : allPages<Person>('/employees?role=salesperson&active=true'),
  );
  const { error, busy, run } = useAction();
  const change = (key: keyof typeof form, value: string) => setForm({ ...form, [key]: value });
  const chooseOwner = me.role !== 'salesperson' && form.source !== 'book_fair';
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const body = {
        customer_id: form.customer_id,
        title: form.title,
        estimated_value: Number(form.estimated_value),
        source: form.source,
        ...(form.source !== 'book_fair' ? { first_follow_up_on: form.first_follow_up_on } : {}),
        ...(chooseOwner ? { owner_id: form.owner_id } : {}),
      };
      const created = await api.post<Enquiry>('/enquiries', body);
      if (form.source === 'book_fair' && me.role === 'salesperson' && created.owner?.id !== me.id) {
        navigate('/enquiries', {
          replace: true,
          state: { createdAssignment: { ownerName: created.owner?.name, waiting: created.waiting } },
        });
      } else {
        navigate(`/enquiries/${created.id}`);
      }
    });
  };
  return (
    <>
      <h1>{t('crm.newEnquiry')}</h1>
      <ErrorNotice error={customers.error || people.error} />
      <form className="card stack narrow" onSubmit={submit}>
        <ErrorNotice error={error} />
        <Select
          label={t('crm.customer')}
          required
          value={form.customer_id}
          error={error?.forField('customer_id')}
          options={personOptions(customers.data, t('hr.selectOne'))}
          onChange={(e) => change('customer_id', e.target.value)}
        />
        <Field
          label={t('crm.title')}
          required
          maxLength={200}
          value={form.title}
          error={error?.forField('title')}
          onChange={(e) => change('title', e.target.value)}
        />
        <Field
          label={t('crm.estimatedValue')}
          type="number"
          required
          min={0}
          value={form.estimated_value}
          error={error?.forField('estimated_value')}
          onChange={(e) => change('estimated_value', e.target.value)}
        />
        <Select
          label={t('crm.source')}
          options={sources.map((s) => ({ ...s, label: labelValue('value', s.value, language) }))}
          value={form.source}
          onChange={(e) => change('source', e.target.value)}
        />
        {form.source !== 'book_fair' && (
          <Field
            label={t('crm.firstDate')}
            type="date"
            required
            value={form.first_follow_up_on}
            error={error?.forField('first_follow_up_on')}
            onChange={(e) => change('first_follow_up_on', e.target.value)}
          />
        )}
        {chooseOwner && (
          <Select
            label={t('crm.salesperson')}
            required
            value={form.owner_id}
            error={error?.forField('owner_id')}
            options={personOptions(people.data, t('hr.selectOne'))}
            onChange={(e) => change('owner_id', e.target.value)}
          />
        )}
        <Button look="main" type="submit" disabled={busy || !customers.data || (chooseOwner && !people.data)}>
          {t('crm.saveEnquiry')}
        </Button>
      </form>
    </>
  );
}

function LostFields({
  reason,
  note,
  setReason,
  setNote,
}: {
  reason: string;
  note: string;
  setReason(value: string): void;
  setNote(value: string): void;
}) {
  const { language, t } = useLanguage();
  return (
    <>
      <Select
        label={t('crm.lostReason')}
        required
        value={reason}
        options={[
          { value: '', label: t('hr.selectOne') },
          ...options(['price', 'bought_elsewhere', 'no_response', 'not_available', 'other']).map((o) => ({
            ...o,
            label: labelValue('value', o.value, language),
          })),
        ]}
        onChange={(event) => setReason(event.target.value)}
      />
      {reason === 'other' && (
        <Field label={t('crm.lostNote')} required value={note} onChange={(event) => setNote(event.target.value)} />
      )}
    </>
  );
}

function LostDetails({ enquiry }: { enquiry: Enquiry }) {
  const { language, t } = useLanguage();
  if (enquiry.stage !== 'lost') return null;
  return (
    <p>
      {t('crm.lostReason')}: {enquiry.lost_reason ? labelValue('value', enquiry.lost_reason, language) : '—'}
      {enquiry.lost_note && (
        <>
          {' '}
          · {t('crm.lostNote')}: {enquiry.lost_note}
        </>
      )}
    </p>
  );
}

export function EnquiryDetailPage() {
  const { id = '' } = useParams();
  const me = useMe();
  const { language, t } = useLanguage();
  const enquiry = useLoad(id, () => api.get<Enquiry>(`/enquiries/${id}`));
  const history = useLoad(`${id}-history`, () => api.get<{ data: History[] }>(`/enquiries/${id}/history`));
  const followUps = useLoad(`${id}-followups`, () => allPages<FollowUp>('/follow-ups'));
  const people = useLoad(`owners-${me.role}`, () =>
    me.role === 'salesperson' ? Promise.resolve([]) : allPages<Person>('/employees?role=salesperson&active=true'),
  );
  const { error, busy, run } = useAction();
  const [stage, setStage] = useState('');
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [owner, setOwner] = useState('');
  const [outcome, setOutcome] = useState('');
  const [next, setNext] = useState('');
  const [confirmStage, setConfirmStage] = useState(false);
  const refresh = () => {
    enquiry.reload();
    history.reload();
    followUps.reload();
  };
  const saveStage = () => {
    void run(async () => {
      const target = stage;
      await api.patch(`/enquiries/${id}/stage`, {
        stage: target,
        ...(target === 'quotation' && value ? { estimated_value: Number(value) } : {}),
        ...(target === 'lost' ? { lost_reason: reason, ...(reason === 'other' ? { lost_note: note } : {}) } : {}),
      });
      setStage('');
      setValue('');
      setReason('');
      setNote('');
      setConfirmStage(false);
      refresh();
    });
  };
  const changeStage = (event: FormEvent) => {
    event.preventDefault();
    if (!stage) return;
    if (stage === 'won' || stage === 'lost') setConfirmStage(true);
    else saveStage();
  };
  const changeOwner = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api.patch(`/enquiries/${id}/owner`, { owner_id: owner });
      setOwner('');
      refresh();
    });
  };
  const complete = (event: FormEvent, followUpId: string) => {
    event.preventDefault();
    void run(async () => {
      await api.post(`/follow-ups/${followUpId}/complete`, { outcome, next_follow_up_on: next });
      setOutcome('');
      setNext('');
      refresh();
    });
  };
  return (
    <Loaded from={enquiry}>
      {(e) => {
        const pending = followUps.data?.find((f) => f.enquiry_id === id && f.status === 'pending');
        const open = e.stage === 'new' || e.stage === 'quotation';
        const target = stage;
        return (
          <>
            <h1>{e.title}</h1>
            <ul className="facts">
              <li>
                <Link to={`/customers/${e.customer_id}`}>{e.customer_name}</Link>
              </li>
              <li>
                <StageBadge stage={e.stage} />
              </li>
              <li>
                <strong>{formatTaka(e.estimated_value, language)}</strong>
              </li>
              <li>{e.owner ? <PersonName name={e.owner.name} /> : t('crm.waitingOwner')}</li>
            </ul>
            <LostDetails enquiry={e} />
            <ErrorNotice error={error} />
            <div className={open ? 'split' : undefined}>
              {open && (
                <div className="stack">
                  <form className="card stack" onSubmit={changeStage}>
                    <h2>{t('crm.changeStage')}</h2>
                    <Select
                      label={t('crm.newStage')}
                      required
                      value={target}
                      options={[
                        { value: '', label: t('stage.select') },
                        ...stages
                          .filter(
                            (s) =>
                              s.value === 'lost' || (e.stage === 'new' ? s.value === 'quotation' : s.value === 'won'),
                          )
                          .map((s) => ({ ...s, label: labelValue('stage', s.value, language) })),
                      ]}
                      onChange={(event) => setStage(event.target.value)}
                    />
                    {target === 'quotation' && (
                      <Field
                        label={t('crm.optionalValue')}
                        type="number"
                        min={0}
                        value={value}
                        error={error?.forField('estimated_value')}
                        onChange={(event) => setValue(event.target.value)}
                      />
                    )}
                    {target === 'lost' && (
                      <LostFields reason={reason} note={note} setReason={setReason} setNote={setNote} />
                    )}
                    <Button type="submit" disabled={busy || !stage}>
                      {t('crm.updateStage')}
                    </Button>
                  </form>
                  {me.role !== 'salesperson' && (
                    <form className="card stack" onSubmit={changeOwner}>
                      <h2>{t('crm.changeOwner')}</h2>
                      <ErrorNotice error={people.error} />
                      <Select
                        label={t('crm.newOwner')}
                        required
                        value={owner}
                        options={personOptions(people.data, t('hr.selectOne'))}
                        onChange={(event) => setOwner(event.target.value)}
                      />
                      <Button type="submit" disabled={busy || !people.data}>
                        {t('crm.changeOwner')}
                      </Button>
                    </form>
                  )}
                  <Loaded from={followUps}>
                    {() =>
                      pending ? (
                        <form className="card stack" onSubmit={(event) => complete(event, pending.id)}>
                          <h2>{t('crm.completeFollowup')}</h2>
                          <p>{t('crm.due', { date: formatDay(pending.due_on, language) })}</p>
                          <Field
                            label={t('crm.outcome')}
                            required
                            maxLength={1000}
                            value={outcome}
                            error={error?.forField('outcome')}
                            onChange={(event) => setOutcome(event.target.value)}
                          />
                          <Field
                            label={t('crm.nextDate')}
                            type="date"
                            required
                            value={next}
                            error={error?.forField('next_follow_up_on')}
                            onChange={(event) => setNext(event.target.value)}
                          />
                          <Button type="submit" disabled={busy}>
                            {t('crm.completeFollowup')}
                          </Button>
                        </form>
                      ) : (
                        <p>{t('crm.noFollowup')}</p>
                      )
                    }
                  </Loaded>
                </div>
              )}
              {confirmStage && (
                <Dialog title={t('stage.confirm')} onClose={() => setConfirmStage(false)}>
                  <p>{t('stage.finalWarning')}</p>
                  <ErrorNotice error={error} />
                  <Button onClick={saveStage} disabled={busy} look="danger">
                    {t('app.confirm')}
                  </Button>{' '}
                  <Button onClick={() => setConfirmStage(false)}>{t('app.cancel')}</Button>
                </Dialog>
              )}
              <section className="card stack">
                <h2>{t('crm.history')}</h2>
                <Loaded from={history}>
                  {({ data }) =>
                    data.length ? (
                      <ul className="timeline">
                        {data.map((item, index) => (
                          <li key={`${item.at}-${index}`}>
                            <span className="timeline-when">{formatDateTime(item.at, language)}</span>
                            {t('crm.historyBy', {
                              change:
                                item.kind === 'owner_changed'
                                  ? t('crm.ownerHistory', {
                                      from: item.from_owner?.name ?? t('crm.none'),
                                      to: item.to_owner?.name ?? t('crm.none'),
                                      reason: labelValue('reason', item.reason ?? '', language),
                                    })
                                  : t('crm.stageHistory', {
                                      from: historyStage(item.before, language),
                                      to: historyStage(item.after, language),
                                    }),
                              actor: item.actor?.name ?? t('crm.system'),
                            })}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <EmptyState title={t('crm.noHistory')} />
                    )
                  }
                </Loaded>
              </section>
            </div>
          </>
        );
      }}
    </Loaded>
  );
}

interface Unowned {
  id: string;
  title: string;
  customer: Person;
  stage: string;
  next_follow_up_on: string | null;
}
function GiveTo({ order, people, onDone }: { order: Unowned; people: Person[]; onDone(): void }) {
  const { t } = useLanguage();
  const [owner, setOwner] = useState('');
  const { error, busy, run } = useAction();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api.patch(`/enquiries/${order.id}/owner`, { owner_id: owner });
      setOwner('');
      onDone();
    });
  };
  return (
    <form onSubmit={submit} className="stack">
      <ErrorNotice error={error} />
      <Select
        label={t('crm.giveOrderTo', { title: order.title })}
        required
        value={owner}
        options={personOptions(people, t('hr.selectOne'))}
        onChange={(event) => setOwner(event.target.value)}
      />
      <Button type="submit" disabled={busy || !owner}>
        {t('crm.giveTo')}
      </Button>
    </form>
  );
}
export function LatePage() {
  const { language, t } = useLanguage();
  const [latePage, setLatePage] = useState(1);
  const [unownedPage, setUnownedPage] = useState(1);
  const late = useLoad(`late-${latePage}`, () => api.get<Page<FollowUp>>(`/follow-ups/late?page=${latePage}`));
  const unowned = useLoad(`unowned-${unownedPage}`, () =>
    api.get<Page<Unowned>>(`/enquiries/unowned?page=${unownedPage}`),
  );
  const people = useLoad('late-owners', () => allPages<Person>('/employees?role=salesperson&active=true'));
  return (
    <>
      <h1>{t('nav.late')}</h1>
      <h2>{t('crm.lateFollowups')}</h2>
      <Loaded from={late}>
        {({ data, meta }) =>
          data.length ? (
            <>
              <Table
                caption={t('crm.lateFollowups')}
                rows={data}
                rowKey={(f) => f.id}
                columns={[
                  {
                    header: t('crm.enquiry'),
                    cell: (f) => <Link to={`/enquiries/${f.enquiry_id}`}>{f.enquiry_title}</Link>,
                  },
                  { header: t('crm.customer'), cell: (f) => f.customer_name },
                  {
                    header: t('crm.owner'),
                    cell: (f) =>
                      f.owner ? <PersonName name={f.owner.name} /> : <Badge tone="act">{t('crm.waiting')}</Badge>,
                  },
                  { header: t('crm.dueHeader'), kind: 'short', cell: (f) => formatDay(f.due_on, language) },
                  {
                    header: t('crm.daysLate'),
                    cell: (f) =>
                      f.working_days_late === undefined ? '—' : formatNumber(f.working_days_late, language),
                  },
                ]}
              />
              <Pager meta={meta} onPage={setLatePage} />
            </>
          ) : (
            <EmptyState title={t('crm.noLate')} />
          )
        }
      </Loaded>
      <h2>{t('crm.waitingOwner')}</h2>
      <ErrorNotice error={people.error} />
      <Loaded from={unowned}>
        {({ data, meta }) =>
          data.length ? (
            <>
              <Table
                caption={t('crm.waitingOwner')}
                rows={data}
                rowKey={(e) => e.id}
                columns={[
                  { header: t('crm.enquiry'), cell: (e) => <Link to={`/enquiries/${e.id}`}>{e.title}</Link> },
                  { header: t('crm.customer'), cell: (e) => e.customer.name },
                  { header: t('crm.stage'), cell: (e) => <StageBadge stage={e.stage} /> },
                  {
                    header: t('crm.nextFollowUp'),
                    kind: 'short',
                    cell: (e) => (e.next_follow_up_on ? formatDay(e.next_follow_up_on, language) : '—'),
                  },
                  {
                    header: t('crm.giveTo'),
                    kind: 'actions',
                    cell: (e) => <GiveTo order={e} people={people.data ?? []} onDone={unowned.reload} />,
                  },
                ]}
              />
              <Pager meta={meta} onPage={setUnownedPage} />
            </>
          ) : (
            <EmptyState title={t('crm.noUnowned')} />
          )
        }
      </Loaded>
    </>
  );
}
