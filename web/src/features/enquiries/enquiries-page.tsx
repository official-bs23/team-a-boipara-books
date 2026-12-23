import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMe } from '../../app/session';
import { api, Page, query } from '../../lib/api';
import { formatDateTime, formatTaka } from '../../lib/format';
import { LABELS, LabelKey } from '../../lib/labels';
import { useLanguage } from '../../lib/language';
import { useAction, useLoad } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { Field, Select } from '../../ui/field';
import { Dialog } from '../../ui/dialog';
import { EmptyState, Loaded } from '../../ui/loaded';
import { ErrorNotice } from '../../ui/notice';
import { Pager } from '../../ui/pager';
import { Table } from '../../ui/table';

interface Person {
  id: string;
  name: string;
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
function historyLabel(prefix: string, value: string, language: 'en' | 'bn'): string {
  const key = `${prefix}.${value}` as LabelKey;
  return key in LABELS ? LABELS[key][language] : value.replaceAll('_', ' ');
}
function historyStage(value: unknown, language: 'en' | 'bn'): string {
  const stage = (value as { stage?: string } | null)?.stage;
  return stage ? historyLabel('stage', stage, language) : '—';
}
const options = (values: string[]) => values.map((value) => ({ value, label: value.replaceAll('_', ' ') }));
const stages = options(['new', 'quotation', 'won', 'lost']);
const sources = options(['shop', 'phone', 'online', 'book_fair']);
const empty = { value: '', label: 'Select one' };
const personOptions = (people: Person[] | null) => [
  empty,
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
        <h1>Enquiries</h1>
        <Link className="button button-main" to="/enquiries/new">
          New enquiry
        </Link>
      </div>
      <div className="filters">
        <Select
          label="Stage"
          value={filters.stage}
          options={[{ value: '', label: 'All' }, ...stages]}
          onChange={(e) => change('stage', e.target.value)}
        />
        <Select
          label="Source"
          value={filters.source}
          options={[{ value: '', label: 'All' }, ...sources]}
          onChange={(e) => change('source', e.target.value)}
        />
        <Select
          label="Customer"
          value={filters.customer_id}
          options={[
            { value: '', label: 'All' },
            ...(customers.data ?? []).map((c) => ({ value: c.id, label: c.name })),
          ]}
          onChange={(e) => change('customer_id', e.target.value)}
        />
        {me.role !== 'salesperson' && (
          <Select
            label="Owner"
            value={filters.owner_id}
            options={[{ value: '', label: 'All' }, ...(people.data ?? []).map((p) => ({ value: p.id, label: p.name }))]}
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
            <EmptyState title="No enquiries found." />
          )
        }
      </Loaded>
    </>
  );
}

function EnquiryTable({ rows }: { rows: Enquiry[] }) {
  return (
    <Table
      caption="Enquiries"
      rows={rows}
      rowKey={(e) => e.id}
      columns={[
        { header: 'Enquiry', cell: (e) => <Link to={`/enquiries/${e.id}`}>{e.title}</Link> },
        { header: 'Customer', cell: (e) => e.customer_name },
        { header: 'Stage', cell: (e) => e.stage },
        { header: 'Value', cell: (e) => formatTaka(e.estimated_value) },
        { header: 'Owner', cell: (e) => e.owner?.name ?? 'Waiting' },
        { header: 'Next follow-up', cell: (e) => e.next_follow_up_on ?? '—' },
      ]}
    />
  );
}

export function NewEnquiryPage() {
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
      navigate(`/enquiries/${created.id}`);
    });
  };
  return (
    <>
      <h1>New enquiry</h1>
      <ErrorNotice error={customers.error || people.error} />
      <form className="card stack narrow" onSubmit={submit}>
        <ErrorNotice error={error} />
        <Select
          label="Customer"
          required
          value={form.customer_id}
          error={error?.forField('customer_id')}
          options={personOptions(customers.data)}
          onChange={(e) => change('customer_id', e.target.value)}
        />
        <Field
          label="Title"
          required
          maxLength={200}
          value={form.title}
          error={error?.forField('title')}
          onChange={(e) => change('title', e.target.value)}
        />
        <Field
          label="Estimated value (taka)"
          type="number"
          required
          min={0}
          value={form.estimated_value}
          error={error?.forField('estimated_value')}
          onChange={(e) => change('estimated_value', e.target.value)}
        />
        <Select
          label="Source"
          options={sources}
          value={form.source}
          onChange={(e) => change('source', e.target.value)}
        />
        {form.source !== 'book_fair' && (
          <Field
            label="First follow-up date"
            type="date"
            required
            value={form.first_follow_up_on}
            error={error?.forField('first_follow_up_on')}
            onChange={(e) => change('first_follow_up_on', e.target.value)}
          />
        )}
        {chooseOwner && (
          <Select
            label="Salesperson"
            required
            value={form.owner_id}
            error={error?.forField('owner_id')}
            options={personOptions(people.data)}
            onChange={(e) => change('owner_id', e.target.value)}
          />
        )}
        <Button look="main" type="submit" disabled={busy || !customers.data || (chooseOwner && !people.data)}>
          Save enquiry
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
  return (
    <>
      <Select
        label="Lost reason"
        value={reason}
        options={options(['price', 'bought_elsewhere', 'no_response', 'not_available', 'other'])}
        onChange={(event) => setReason(event.target.value)}
      />
      {reason === 'other' && (
        <Field label="Lost note" required value={note} onChange={(event) => setNote(event.target.value)} />
      )}
    </>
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
  const [reason, setReason] = useState('price');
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
            <p>
              <Link to={`/customers/${e.customer_id}`}>{e.customer_name}</Link> · {e.stage} ·{' '}
              {formatTaka(e.estimated_value)} · {e.owner?.name ?? 'Waiting for an owner'}
            </p>
            <ErrorNotice error={error} />
            {open && (
              <form className="card stack narrow" onSubmit={changeStage}>
                <h2>Change stage</h2>
                <Select
                  label="New stage"
                  required
                  value={target}
                  options={[
                    { value: '', label: t('stage.select') },
                    ...stages
                      .filter(
                        (s) => s.value === 'lost' || (e.stage === 'new' ? s.value === 'quotation' : s.value === 'won'),
                      )
                      .map((s) => ({ ...s, label: historyLabel('stage', s.value, language) })),
                  ]}
                  onChange={(event) => setStage(event.target.value)}
                />
                {target === 'quotation' && (
                  <Field
                    label="Estimated value (optional)"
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
                  Update stage
                </Button>
              </form>
            )}
            {confirmStage && (
              <Dialog title={t('stage.confirm')} onClose={() => setConfirmStage(false)}>
                <p>{t('stage.finalWarning')}</p>
                <Button onClick={saveStage} disabled={busy} look="danger">
                  {t('app.confirm')}
                </Button>{' '}
                <Button onClick={() => setConfirmStage(false)}>{t('app.cancel')}</Button>
              </Dialog>
            )}
            {open && me.role !== 'salesperson' && (
              <form className="card stack narrow" onSubmit={changeOwner}>
                <h2>Change owner</h2>
                <ErrorNotice error={people.error} />
                <Select
                  label="New owner"
                  required
                  value={owner}
                  options={personOptions(people.data)}
                  onChange={(event) => setOwner(event.target.value)}
                />
                <Button type="submit" disabled={busy || !people.data}>
                  Change owner
                </Button>
              </form>
            )}
            {open && (
              <Loaded from={followUps}>
                {() =>
                  pending ? (
                    <form className="card stack narrow" onSubmit={(event) => complete(event, pending.id)}>
                      <h2>Complete follow-up</h2>
                      <p>Due {pending.due_on}</p>
                      <Field
                        label="Outcome"
                        required
                        maxLength={1000}
                        value={outcome}
                        error={error?.forField('outcome')}
                        onChange={(event) => setOutcome(event.target.value)}
                      />
                      <Field
                        label="Next follow-up date"
                        type="date"
                        required
                        value={next}
                        error={error?.forField('next_follow_up_on')}
                        onChange={(event) => setNext(event.target.value)}
                      />
                      <Button type="submit" disabled={busy}>
                        Complete follow-up
                      </Button>
                    </form>
                  ) : (
                    <p>No pending follow-up available.</p>
                  )
                }
              </Loaded>
            )}
            <h2>History</h2>
            <Loaded from={history}>
              {({ data }) =>
                data.length ? (
                  <ul>
                    {data.map((item, index) => (
                      <li key={`${item.at}-${index}`}>
                        {formatDateTime(item.at)} —{' '}
                        {item.kind === 'owner_changed'
                          ? `Owner: ${item.from_owner?.name ?? 'None'} → ${item.to_owner?.name ?? 'None'} (${historyLabel('reason', item.reason ?? '', language)})`
                          : `Stage changed: ${historyStage(item.before, language)} to ${historyStage(item.after, language)}`}{' '}
                        by {item.actor?.name ?? 'System'}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState title="No history yet." />
                )
              }
            </Loaded>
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
export function LatePage() {
  const [latePage, setLatePage] = useState(1);
  const [unownedPage, setUnownedPage] = useState(1);
  const late = useLoad(`late-${latePage}`, () => api.get<Page<FollowUp>>(`/follow-ups/late?page=${latePage}`));
  const unowned = useLoad(`unowned-${unownedPage}`, () =>
    api.get<Page<Unowned>>(`/enquiries/unowned?page=${unownedPage}`),
  );
  return (
    <>
      <h1>Late and unowned</h1>
      <h2>Late follow-ups</h2>
      <Loaded from={late}>
        {({ data, meta }) =>
          data.length ? (
            <>
              <Table
                caption="Late follow-ups"
                rows={data}
                rowKey={(f) => f.id}
                columns={[
                  { header: 'Enquiry', cell: (f) => <Link to={`/enquiries/${f.enquiry_id}`}>{f.enquiry_title}</Link> },
                  { header: 'Customer', cell: (f) => f.customer_name },
                  { header: 'Owner', cell: (f) => f.owner?.name ?? 'Waiting' },
                  { header: 'Due', cell: (f) => f.due_on },
                  { header: 'Working days late', cell: (f) => f.working_days_late },
                ]}
              />
              <Pager meta={meta} onPage={setLatePage} />
            </>
          ) : (
            <EmptyState title="No late follow-ups." />
          )
        }
      </Loaded>
      <h2>Waiting for an owner</h2>
      <Loaded from={unowned}>
        {({ data, meta }) =>
          data.length ? (
            <>
              <Table
                caption="Unowned enquiries"
                rows={data}
                rowKey={(e) => e.id}
                columns={[
                  { header: 'Enquiry', cell: (e) => <Link to={`/enquiries/${e.id}`}>{e.title}</Link> },
                  { header: 'Customer', cell: (e) => e.customer.name },
                  { header: 'Stage', cell: (e) => e.stage },
                  { header: 'Next follow-up', cell: (e) => e.next_follow_up_on ?? '—' },
                ]}
              />
              <Pager meta={meta} onPage={setUnownedPage} />
            </>
          ) : (
            <EmptyState title="No enquiries are waiting for an owner." />
          )
        }
      </Loaded>
    </>
  );
}
