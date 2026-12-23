import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, Page, query } from '../../lib/api';
import { formatDateTime, formatTaka } from '../../lib/format';
import { labelValue } from '../../lib/label-value';
import { useLanguage } from '../../lib/language';
import { useAction, useLoad } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { Field, Select } from '../../ui/field';
import { Dialog } from '../../ui/dialog';
import { EmptyState, Loaded } from '../../ui/loaded';
import { ErrorNotice } from '../../ui/notice';
import { Pager } from '../../ui/pager';
import { Person } from '../../ui/person';
import { StageBadge } from '../../ui/status';
import { Table } from '../../ui/table';

interface Customer {
  id: string;
  name: string;
  type: string;
  phone: string;
  email?: string;
  address?: string;
  contact_person?: string;
}
interface Detail extends Customer {
  enquiries: { id: string; title: string; stage: string; estimated_value: number; owner: { name: string } | null }[];
  contacts: { id: string; kind: string; note: string; by: { name: string }; at: string }[];
}
const types = (language: 'en' | 'bn') =>
  ['school', 'shop', 'person'].map((value) => ({ value, label: labelValue('value', value, language) }));

export function CustomersPage() {
  const { language, t } = useLanguage();
  const [filters, setFilters] = useState({ q: '', type: '', page: 1 });
  const [adding, setAdding] = useState(false);
  const path = `/customers${query(filters)}`;
  const customers = useLoad(path, () => api.get<Page<Customer>>(path));
  return (
    <>
      <div className="page-head">
        <h1>{t('nav.customers')}</h1>
        <Button look="main" onClick={() => setAdding(true)}>
          {t('crm.addCustomer')}
        </Button>
      </div>
      {adding && (
        <CustomerForm
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            customers.reload();
          }}
        />
      )}
      <div className="filters" role="search">
        <Field
          label={t('app.search')}
          type="search"
          value={filters.q}
          onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
        />
        <Select
          label={t('crm.type')}
          options={[{ value: '', label: t('app.all') }, ...types(language)]}
          value={filters.type}
          onChange={(e) => setFilters({ ...filters, type: e.target.value, page: 1 })}
        />
      </div>
      <Loaded from={customers}>
        {({ data, meta }) =>
          data.length ? (
            <>
              <Table
                caption={t('nav.customers')}
                rows={data}
                rowKey={(c) => c.id}
                columns={[
                  { header: t('crm.name'), cell: (c) => <Link to={`/customers/${c.id}`}>{c.name}</Link> },
                  { header: t('crm.type'), cell: (c) => labelValue('value', c.type, language) },
                  { header: t('crm.phone'), cell: (c) => c.phone },
                ]}
              />
              <Pager meta={meta} onPage={(page) => setFilters({ ...filters, page })} />
            </>
          ) : (
            <EmptyState title={t('crm.noCustomers')} />
          )
        }
      </Loaded>
    </>
  );
}

function customerValues(customer?: Customer) {
  return {
    name: customer?.name ?? '',
    type: customer?.type ?? 'person',
    phone: customer?.phone ?? '',
    email: customer?.email ?? '',
    address: customer?.address ?? '',
    contact_person: customer?.contact_person ?? '',
  };
}

function CustomerForm({ customer, onClose, onSaved }: { customer?: Customer; onClose(): void; onSaved(): void }) {
  const { language, t } = useLanguage();
  const [values, setValues] = useState(() => customerValues(customer));
  const { error, busy, run } = useAction();
  const change = (key: keyof typeof values, value: string) => setValues({ ...values, [key]: value });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const body = Object.fromEntries(
        Object.entries(values).filter(
          ([key, value]) => value !== '' || (customer && (key === 'address' || key === 'contact_person')),
        ),
      );
      if (customer) await api.patch(`/customers/${customer.id}`, body);
      else await api.post('/customers', body);
      onSaved();
    });
  };
  return (
    <Dialog title={t(customer ? 'crm.editCustomer' : 'crm.addCustomer')} onClose={onClose}>
      <form className="stack narrow" onSubmit={submit}>
        <ErrorNotice error={error} />
        <Field
          label={t('crm.name')}
          required
          maxLength={120}
          value={values.name}
          error={error?.forField('name')}
          onChange={(e) => change('name', e.target.value)}
        />
        <Select
          label={t('crm.customerType')}
          options={types(language)}
          value={values.type}
          onChange={(e) => change('type', e.target.value)}
        />
        <Field
          label={t('crm.phone')}
          required
          maxLength={20}
          value={values.phone}
          error={error?.forField('phone')}
          onChange={(e) => change('phone', e.target.value)}
        />
        <Field
          label={t('crm.email')}
          type="email"
          required={Boolean(customer?.email)}
          hint={customer?.email ? t('crm.emailHint') : undefined}
          value={values.email}
          error={error?.forField('email')}
          onChange={(e) => change('email', e.target.value)}
        />
        <Field
          label={t('crm.address')}
          maxLength={300}
          value={values.address}
          error={error?.forField('address')}
          onChange={(e) => change('address', e.target.value)}
        />
        <Field
          label={t('crm.contactPerson')}
          maxLength={120}
          value={values.contact_person}
          onChange={(e) => change('contact_person', e.target.value)}
        />
        <div>
          <Button type="submit" look="main" disabled={busy}>
            {t('app.save')}
          </Button>{' '}
          <Button onClick={onClose}>{t('app.cancel')}</Button>
        </div>
      </form>
    </Dialog>
  );
}

export function CustomerDetailPage() {
  const { language, t } = useLanguage();
  const { id = '' } = useParams();
  const customer = useLoad(id, () => api.get<Detail>(`/customers/${id}`));
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState('call');
  const [note, setNote] = useState('');
  const { error, busy, run } = useAction();
  const navigate = useNavigate();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api.post(`/customers/${id}/contacts`, { kind, note });
      setNote('');
      customer.reload();
    });
  };
  return (
    <Loaded from={customer}>
      {(c) => (
        <>
          <div className="page-head">
            <h1>{c.name}</h1>
            <Button onClick={() => setEditing(true)}>{t('crm.editCustomer')}</Button>
          </div>
          {editing && (
            <CustomerForm
              customer={c}
              onClose={() => setEditing(false)}
              onSaved={() => {
                setEditing(false);
                customer.reload();
              }}
            />
          )}
          <p>
            {labelValue('value', c.type, language)} · {c.phone} {c.email && `· ${c.email}`}{' '}
            {c.address && `· ${c.address}`}
          </p>
          <h2>{t('nav.enquiries')}</h2>
          {c.enquiries.length ? (
            <Table
              caption={t('crm.customerEnquiries')}
              rows={c.enquiries}
              rowKey={(e) => e.id}
              columns={[
                { header: t('crm.enquiry'), cell: (e) => <Link to={`/enquiries/${e.id}`}>{e.title}</Link> },
                { header: t('crm.stage'), cell: (e) => <StageBadge stage={e.stage} /> },
                { header: t('crm.value'), kind: 'short', cell: (e) => formatTaka(e.estimated_value, language) },
                { header: t('crm.owner'), cell: (e) => (e.owner ? <Person name={e.owner.name} /> : t('crm.waiting')) },
              ]}
            />
          ) : (
            <EmptyState title={t('crm.noEnquiries')} />
          )}
          <Button className="start" onClick={() => navigate(`/enquiries/new?customer_id=${id}`)}>
            {t('crm.newEnquiry')}
          </Button>
          <h2>{t('crm.contacts')}</h2>
          {c.contacts.length ? (
            <ul className="card timeline">
              {c.contacts.map((contact) => (
                <li key={contact.id}>
                  <span className="timeline-when">
                    {formatDateTime(contact.at, language)}, {contact.by.name}
                  </span>
                  {labelValue('value', contact.kind, language)}: {contact.note}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={t('crm.noContacts')} />
          )}
          <form className="card stack narrow" onSubmit={submit}>
            <h2>{t('crm.logContact')}</h2>
            <ErrorNotice error={error} />
            <Select
              label={t('crm.contactKind')}
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              options={['call', 'visit', 'email', 'book_fair'].map((value) => ({
                value,
                label: labelValue('value', value, language),
              }))}
            />
            <Field
              label={t('crm.note')}
              required
              maxLength={1000}
              value={note}
              error={error?.forField('note')}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button type="submit" look="main" disabled={busy}>
              {t('crm.saveContact')}
            </Button>
          </form>
        </>
      )}
    </Loaded>
  );
}
