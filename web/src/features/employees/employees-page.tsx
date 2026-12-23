import { useState } from 'react';
import { useMe } from '../../app/session';
import { api, Page, query } from '../../lib/api';
import { formatNumber } from '../../lib/format';
import { useLanguage } from '../../lib/language';
import { useLoad } from '../../lib/use-load';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Field, Select } from '../../ui/field';
import { EmptyState, Loaded } from '../../ui/loaded';
import { Notice } from '../../ui/notice';
import { Pager } from '../../ui/pager';
import { Person } from '../../ui/person';
import { Column, Table } from '../../ui/table';
import { DeactivateDialog } from './deactivate-dialog';
import { Employee, roleOptions } from './employee';
import { EmployeeForm } from './employee-form';

type OpenDialog = { kind: 'add' } | { kind: 'edit' | 'deactivate'; employee: Employee } | null;

/** The page to copy: filters, a table that becomes cards, dialogs for changes, and a word on what happened. */
export function EmployeesPage() {
  const me = useMe();
  const { language, t } = useLanguage();
  const [filters, setFilters] = useState({ q: '', role: '', active: 'true', page: 1 });
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [result, setResult] = useState('');
  const path = `/employees${query(filters)}`;
  const employees = useLoad(path, () => api.get<Page<Employee>>(path));

  const filter = (change: Partial<typeof filters>) => setFilters({ ...filters, page: 1, ...change });
  const close = () => setDialog(null);
  const finish = (message: string) => {
    close();
    setResult(message);
    employees.reload();
  };

  const columns: Column<Employee>[] = [
    { header: t('employees.name'), cell: (person) => <Person name={person.name} /> },
    { header: t('employees.department'), kind: 'words', cell: (person) => person.department },
    {
      header: t('employees.role'),
      cell: (person) => (
        <span className="badges">
          {t(`role.${person.role}`)}
          {person.trained_for_schools && <Badge tone="info">{t('employees.trained')}</Badge>}
        </span>
      ),
    },
    {
      header: t('employees.leaveDays'),
      kind: 'number',
      cell: (person) => formatNumber(person.yearly_leave_days, language),
    },
    {
      header: t('employees.status'),
      cell: (person) => (
        <Badge tone={person.active ? 'good' : 'quiet'}>
          {t(person.active ? 'employees.active' : 'employees.inactive')}
        </Badge>
      ),
    },
    {
      header: t('hr.actions'),
      kind: 'actions',
      cell: (person) =>
        person.active && (
          <>
            <Button
              aria-label={`${t('employees.edit')} ${person.name}`}
              onClick={() => setDialog({ kind: 'edit', employee: person })}
            >
              {t('employees.edit')}
            </Button>
            {person.id !== me.id && (
              <Button
                look="quiet"
                aria-label={`${t('employees.deactivate')} ${person.name}`}
                onClick={() => setDialog({ kind: 'deactivate', employee: person })}
              >
                {t('employees.deactivate')}
              </Button>
            )}
          </>
        ),
    },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('nav.employees')}</h1>
          <p className="lead">{t('employees.lead')}</p>
        </div>
        <Button look="main" onClick={() => setDialog({ kind: 'add' })}>
          {t('employees.add')}
        </Button>
      </div>

      <div className="filters" role="search">
        <Field
          label={t('app.search')}
          type="search"
          value={filters.q}
          onChange={(event) => filter({ q: event.target.value })}
        />
        <Select
          label={t('employees.role')}
          options={[{ value: '', label: t('app.all') }, ...roleOptions(t)]}
          value={filters.role}
          onChange={(event) => filter({ role: event.target.value })}
        />
        <Select
          label={t('employees.status')}
          options={[
            { value: 'true', label: t('employees.active') },
            { value: 'false', label: t('employees.inactive') },
            { value: '', label: t('app.all') },
          ]}
          value={filters.active}
          onChange={(event) => filter({ active: event.target.value })}
        />
      </div>

      {result && <Notice tone="good">{result}</Notice>}
      <Loaded from={employees}>
        {({ data, meta }) =>
          data.length === 0 ? (
            <EmptyState title={t('employees.noMatches')}>
              <Button onClick={() => filter({ q: '', role: '', active: '' })}>{t('employees.showEveryone')}</Button>
            </EmptyState>
          ) : (
            <>
              <Table caption={t('nav.employees')} columns={columns} rows={data} rowKey={(person) => person.id} />
              <Pager meta={meta} onPage={(page) => filter({ page })} />
            </>
          )
        }
      </Loaded>

      {dialog?.kind === 'deactivate' && (
        <DeactivateDialog
          employee={dialog.employee}
          onClose={close}
          onDone={({ name }) => finish(`${name} is deactivated.`)}
        />
      )}
      {(dialog?.kind === 'add' || dialog?.kind === 'edit') && (
        <EmployeeForm
          employee={dialog.kind === 'edit' ? dialog.employee : null}
          onClose={close}
          onSaved={({ name }) => finish(`${name} is saved.`)}
        />
      )}
    </>
  );
}
