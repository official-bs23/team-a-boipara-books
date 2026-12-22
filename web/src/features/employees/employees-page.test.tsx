import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { pageOf, refuse, renderApp } from '../../test/render-app';
import { Employee } from './employee';

const RAHIM: Employee = {
  id: 'id-rahim',
  name: 'Rahim Mia',
  department: 'Sales',
  role: 'salesperson',
  email: 'rahim@boipara.test',
  trained_for_schools: true,
  yearly_leave_days: 20,
  active: true,
  created_at: '2026-12-22T11:00:00.000+06:00',
};
const OWNER: Employee = { ...RAHIM, id: 'id-owner', name: 'Farhana Kabir', role: 'owner', trained_for_schools: false };

describe('employees page', () => {
  it('lists employees and searches, filters and pages', async () => {
    const calls = renderApp('/employees', 'owner', { 'GET /employees': pageOf([OWNER, RAHIM], 1, 2) });
    const row = await screen.findByRole('row', { name: /Rahim Mia/ });
    expect(within(row).getByText('Trained for schools')).toBeVisible();
    const own = screen.getByRole('row', { name: /Farhana Kabir/ });
    expect(within(own).queryByRole('button', { name: /Deactivate/ })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(calls.at(-1)?.path).toBe('/employees?active=true&page=2'));
    await userEvent.selectOptions(screen.getByLabelText('Role'), 'staff');
    await userEvent.type(screen.getByLabelText('Search'), 'R');
    await waitFor(() => expect(calls.at(-1)?.path).toBe('/employees?q=R&role=staff&active=true&page=1'));
  });

  it('adds an employee and shows a refusal in the form', async () => {
    let taken = true;
    const calls = renderApp('/employees', 'owner', {
      'GET /employees': pageOf([OWNER]),
      'POST /employees': () =>
        taken ? refuse(409, 'EMAIL_TAKEN', 'Another employee already signs in with this email.') : RAHIM,
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Add employee' }));
    const form = within(screen.getByRole('dialog', { name: 'Add employee' }));
    await userEvent.type(form.getByLabelText('Name'), 'Rahim Mia');
    await userEvent.type(form.getByLabelText('Department'), 'Sales');
    await userEvent.type(form.getByLabelText('Email'), 'rahim@boipara.test');
    await userEvent.type(form.getByLabelText('Password'), 'a-long-password');
    await userEvent.click(form.getByLabelText('Trained for schools'));
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByRole('alert')).toHaveTextContent('Another employee');
    taken = false;
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Rahim Mia is saved.')).toBeVisible();
    expect(calls.findLast((call) => call.method === 'POST')?.body).toEqual({
      name: 'Rahim Mia',
      department: 'Sales',
      role: 'salesperson',
      email: 'rahim@boipara.test',
      password: 'a-long-password',
      trained_for_schools: true,
      yearly_leave_days: 20,
    });
  });

  it('changes a salesperson to staff without the school training', async () => {
    const calls = renderApp('/employees', 'owner', {
      'GET /employees': pageOf([RAHIM]),
      'PATCH /employees/id-rahim': { ...RAHIM, role: 'staff' },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Rahim Mia' }));
    const form = within(screen.getByRole('dialog'));
    expect(form.queryByLabelText('Password')).toBeNull();
    await userEvent.selectOptions(form.getByLabelText('Role'), 'staff');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    await screen.findByText('Rahim Mia is saved.');
    expect(calls.find((call) => call.method === 'PATCH')?.body).toMatchObject({
      role: 'staff',
      trained_for_schools: false,
    });
  });

  it('asks before deactivating and explains a refusal', async () => {
    renderApp('/employees', 'owner', {
      'GET /employees': pageOf([RAHIM]),
      'POST /employees/id-rahim/deactivate': refuse(
        409,
        'HAS_OPEN_ENQUIRIES',
        'This salesperson still has open enquiries. Give them to a colleague first.',
      ),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Deactivate Rahim Mia' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Deactivate: Rahim Mia' }));
    await userEvent.click(dialog.getByRole('button', { name: 'Deactivate' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('still has open enquiries');
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('has an empty state and an error state with a way on', async () => {
    let broken = true;
    renderApp('/employees', 'owner', {
      'GET /employees': () => (broken ? refuse(500, 'INTERNAL_ERROR', 'Something went wrong.') : pageOf([])),
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong.');
    broken = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Nobody matches these filters.')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Show everyone' }));
    expect(screen.getByLabelText('Status')).toHaveValue('');
  });
});
