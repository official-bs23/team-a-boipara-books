import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, Page, query } from '../../lib/api';
import { formatDateTime, formatTaka } from '../../lib/format';
import { useAction, useLoad } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { Field, Select } from '../../ui/field';
import { EmptyState, Loaded } from '../../ui/loaded';
import { ErrorNotice } from '../../ui/notice';
import { Pager } from '../../ui/pager';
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
const types = ['school', 'shop', 'person'].map((value) => ({ value, label: value }));

export function CustomersPage() {
  const [filters, setFilters] = useState({ q: '', type: '', page: 1 });
  const [adding, setAdding] = useState(false);
  const path = `/customers${query(filters)}`;
  const customers = useLoad(path, () => api.get<Page<Customer>>(path));
  return (
    <>
      <div className="page-head">
        <h1>Customers</h1>
        <Button look="main" onClick={() => setAdding(true)}>
          Add customer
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
          label="Search"
          type="search"
          value={filters.q}
          onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
        />
        <Select
          label="Type"
          options={[{ value: '', label: 'All' }, ...types]}
          value={filters.type}
          onChange={(e) => setFilters({ ...filters, type: e.target.value, page: 1 })}
        />
      </div>
      <Loaded from={customers}>
        {({ data, meta }) =>
          data.length ? (
            <>
              <Table
                caption="Customers"
                rows={data}
                rowKey={(c) => c.id}
                columns={[
                  { header: 'Name', cell: (c) => <Link to={`/customers/${c.id}`}>{c.name}</Link> },
                  { header: 'Type', cell: (c) => c.type },
                  { header: 'Phone', cell: (c) => c.phone },
                ]}
              />
              <Pager meta={meta} onPage={(page) => setFilters({ ...filters, page })} />
            </>
          ) : (
            <EmptyState title="No customers found." />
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
    <form className="card stack narrow" onSubmit={submit}>
      <h2>{customer ? 'Edit customer' : 'Add customer'}</h2>
      <ErrorNotice error={error} />
      <Field
        label="Name"
        required
        maxLength={120}
        value={values.name}
        error={error?.forField('name')}
        onChange={(e) => change('name', e.target.value)}
      />
      <Select
        label="Customer type"
        options={types}
        value={values.type}
        onChange={(e) => change('type', e.target.value)}
      />
      <Field
        label="Phone"
        required
        maxLength={20}
        value={values.phone}
        error={error?.forField('phone')}
        onChange={(e) => change('phone', e.target.value)}
      />
      <Field
        label="Email"
        type="email"
        required={Boolean(customer?.email)}
        hint={customer?.email ? 'An existing email address cannot be removed; enter a replacement.' : undefined}
        value={values.email}
        error={error?.forField('email')}
        onChange={(e) => change('email', e.target.value)}
      />
      <Field
        label="Address"
        maxLength={300}
        value={values.address}
        error={error?.forField('address')}
        onChange={(e) => change('address', e.target.value)}
      />
      <Field
        label="Contact person"
        maxLength={120}
        value={values.contact_person}
        onChange={(e) => change('contact_person', e.target.value)}
      />
      <div>
        <Button type="submit" look="main" disabled={busy}>
          Save
        </Button>{' '}
        <Button onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}

export function CustomerDetailPage() {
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
            <Button onClick={() => setEditing(true)}>Edit customer</Button>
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
            {c.type} · {c.phone} {c.email && `· ${c.email}`} {c.address && `· ${c.address}`}
          </p>
          <h2>Enquiries</h2>
          {c.enquiries.length ? (
            <Table
              caption="Customer enquiries"
              rows={c.enquiries}
              rowKey={(e) => e.id}
              columns={[
                { header: 'Enquiry', cell: (e) => <Link to={`/enquiries/${e.id}`}>{e.title}</Link> },
                { header: 'Stage', cell: (e) => e.stage },
                { header: 'Value', cell: (e) => formatTaka(e.estimated_value) },
                { header: 'Owner', cell: (e) => e.owner?.name ?? 'Waiting' },
              ]}
            />
          ) : (
            <EmptyState title="No enquiries yet." />
          )}
          <Button onClick={() => navigate(`/enquiries/new?customer_id=${id}`)}>New enquiry</Button>
          <h2>Contacts</h2>
          {c.contacts.length ? (
            <ul>
              {c.contacts.map((contact) => (
                <li key={contact.id}>
                  {contact.kind}: {contact.note} — {contact.by.name}, {formatDateTime(contact.at)}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No contacts yet." />
          )}
          <form className="card stack narrow" onSubmit={submit}>
            <h2>Log a contact</h2>
            <ErrorNotice error={error} />
            <Select
              label="Contact kind"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              options={['call', 'visit', 'email', 'book_fair'].map((value) => ({ value, label: value }))}
            />
            <Field
              label="Note"
              required
              maxLength={1000}
              value={note}
              error={error?.forField('note')}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button type="submit" look="main" disabled={busy}>
              Save contact
            </Button>
          </form>
        </>
      )}
    </Loaded>
  );
}
