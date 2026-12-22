import { FormEvent, useState } from 'react';
import { Role } from '../../app/session';
import { api } from '../../lib/api';
import { useLanguage } from '../../lib/language';
import { useAction } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { Dialog } from '../../ui/dialog';
import { Checkbox, Field, Select } from '../../ui/field';
import { ErrorNotice } from '../../ui/notice';
import { Employee, roleOptions } from './employee';

interface Props {
  /** The employee to change, or null to add one. */
  employee: Employee | null;
  onClose(): void;
  onSaved(employee: Employee): void;
}

const NEW_EMPLOYEE = {
  name: '',
  department: '',
  role: 'salesperson' as Role,
  email: '',
  trained_for_schools: false,
  yearly_leave_days: '20',
  password: '',
};

function startWith(employee: Employee | null): typeof NEW_EMPLOYEE {
  if (!employee) return NEW_EMPLOYEE;
  const { name, department, role, email, trained_for_schools, yearly_leave_days } = employee;
  return {
    ...NEW_EMPLOYEE,
    name,
    department,
    role,
    email,
    trained_for_schools,
    yearly_leave_days: `${yearly_leave_days}`,
  };
}

export function EmployeeForm({ employee, onClose, onSaved }: Props) {
  const { t } = useLanguage();
  const { error, busy, run } = useAction();
  const [form, setForm] = useState(() => startWith(employee));
  const refusal = (field: string) => error?.forField(field);
  const set = (change: Partial<typeof form>) => setForm({ ...form, ...change });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const { password, ...rest } = form;
    const body = {
      ...rest,
      trained_for_schools: form.role === 'salesperson' && form.trained_for_schools,
      yearly_leave_days: Number(form.yearly_leave_days),
    };
    void run(async () => {
      const saved = employee
        ? await api.patch<Employee>(`/employees/${employee.id}`, body)
        : await api.post<Employee>('/employees', { ...body, password });
      onSaved(saved);
    });
  };

  return (
    <Dialog title={employee ? `${t('employees.edit')}: ${employee.name}` : t('employees.add')} onClose={onClose}>
      <form onSubmit={submit} className="stack">
        <ErrorNotice error={error} />
        <div className="columns">
          <Field
            label={t('employees.name')}
            required
            maxLength={120}
            value={form.name}
            error={refusal('name')}
            onChange={(event) => set({ name: event.target.value })}
          />
          <Field
            label={t('employees.department')}
            required
            maxLength={60}
            value={form.department}
            error={refusal('department')}
            onChange={(event) => set({ department: event.target.value })}
          />
          <Select
            label={t('employees.role')}
            options={roleOptions(t)}
            value={form.role}
            error={refusal('role')}
            onChange={(event) => set({ role: event.target.value as Role })}
          />
          <Field
            label={t('employees.leaveDays')}
            type="number"
            min={0}
            max={40}
            required
            value={form.yearly_leave_days}
            error={refusal('yearly_leave_days')}
            onChange={(event) => set({ yearly_leave_days: event.target.value })}
          />
          <Field
            label={t('signIn.email')}
            type="email"
            required
            value={form.email}
            error={refusal('email')}
            onChange={(event) => set({ email: event.target.value })}
          />
          {!employee && (
            <Field
              label={t('signIn.password')}
              hint="At least 10 characters. Give it to the person yourself."
              type="password"
              autoComplete="new-password"
              minLength={10}
              required
              value={form.password}
              error={refusal('password')}
              onChange={(event) => set({ password: event.target.value })}
            />
          )}
        </div>
        {form.role === 'salesperson' && (
          <Checkbox
            label={t('employees.trained')}
            checked={form.trained_for_schools}
            error={refusal('trained_for_schools')}
            onChange={(event) => set({ trained_for_schools: event.target.checked })}
          />
        )}
        <div className="actions">
          <Button onClick={onClose}>{t('app.cancel')}</Button>
          <Button type="submit" look="main" disabled={busy}>
            {t('app.save')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
