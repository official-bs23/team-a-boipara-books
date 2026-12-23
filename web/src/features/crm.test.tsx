import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { pageOf, refuse, renderApp } from '../test/render-app';

describe('CRM pages', () => {
  it('requires an explicit stage choice and confirmation before marking won', async () => {
    const calls = renderApp('/enquiries/e1', 'salesperson', {
      'GET /enquiries/e1/history': { data: [] },
      'GET /enquiries/e1': {
        id: 'e1',
        title: 'Books',
        customer_id: 'c',
        customer_name: 'School',
        stage: 'quotation',
        estimated_value: 200,
        owner: { name: 'Rahim' },
      },
      'GET /follow-ups': pageOf([]),
      'PATCH /enquiries/e1/stage': {},
    });
    const stage = await screen.findByLabelText('New stage');
    expect(stage).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Update stage' })).toBeDisabled();
    await userEvent.selectOptions(stage, 'won');
    await userEvent.click(screen.getByRole('button', { name: 'Update stage' }));
    expect(screen.getByRole('dialog')).toBeVisible();
    expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ stage: 'won' }));
  });

  it('shows stage changes and owner reasons as readable text', async () => {
    renderApp('/enquiries/e1', 'salesperson', {
      'GET /enquiries/e1/history': {
        data: [
          {
            kind: 'stage_changed',
            before: { stage: 'new' },
            after: { stage: 'quotation' },
            actor: { name: 'Rahim' },
            at: '2026-12-22',
          },
          {
            kind: 'owner_changed',
            from_owner: null,
            to_owner: { name: 'Rahim' },
            reason: 'leave_approved',
            actor: { name: 'Kamal' },
            at: '2026-12-22',
          },
        ],
      },
      'GET /enquiries/e1': {
        id: 'e1',
        title: 'Books',
        customer_id: 'c',
        customer_name: 'School',
        stage: 'quotation',
        estimated_value: 200,
        owner: { name: 'Rahim' },
      },
      'GET /follow-ups': pageOf([]),
    });
    expect(await screen.findByText(/New to Quotation/)).toBeVisible();
    expect(screen.getByText(/Leave approved/)).toBeVisible();
  });
  it('lets a salesperson find customers', async () => {
    renderApp('/customers', 'salesperson', {
      'GET /customers': pageOf([{ id: '1', name: 'Udayan School', type: 'school', phone: '01711000001' }]),
    });
    expect(await screen.findByRole('link', { name: 'Udayan School' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add customer' })).toBeVisible();
  });

  it('opens the customer form in a dialog', async () => {
    renderApp('/customers', 'salesperson', { 'GET /customers': pageOf([]) });
    await userEvent.click(await screen.findByRole('button', { name: 'Add customer' }));
    expect(screen.getByRole('dialog', { name: 'Add customer' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('translates customer form labels and types into Bangla', async () => {
    renderApp('/customers', 'salesperson', { 'GET /customers': pageOf([]) });
    await userEvent.click(await screen.findByRole('button', { name: 'বাংলা' }));
    await userEvent.click(screen.getByRole('button', { name: 'ক্রেতা যোগ করুন' }));
    expect(screen.getByLabelText('ক্রেতার ধরন')).toBeVisible();
    expect(within(screen.getByRole('dialog')).getByRole('option', { name: 'স্কুল' })).toBeVisible();
  });

  it('assigns a waiting enquiry from the unowned list', async () => {
    const calls = renderApp('/late', 'manager', {
      'GET /follow-ups/late': pageOf([]),
      'GET /enquiries/unowned': pageOf([
        {
          id: 'e',
          title: 'Waiting books',
          customer: { id: 'c', name: 'School' },
          stage: 'new',
          next_follow_up_on: null,
        },
      ]),
      'GET /employees': pageOf([{ id: 'p', name: 'Rahim' }]),
      'PATCH /enquiries/e/owner': {},
    });
    await screen.findByRole('option', { name: 'Rahim' });
    await userEvent.selectOptions(screen.getByLabelText('Give Waiting books to'), 'p');
    await userEvent.click(screen.getByRole('button', { name: 'Give to' }));
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ owner_id: 'p' }));
  });

  it('shows the salesperson field only for manager non-book-fair enquiries', async () => {
    renderApp('/enquiries/new', 'manager', {
      'GET /customers': pageOf([{ id: '1', name: 'Udayan School' }]),
      'GET /employees': pageOf([{ id: '2', name: 'Rahim' }]),
    });
    expect(await screen.findByLabelText('Salesperson')).toBeVisible();
    await userEvent.selectOptions(screen.getByLabelText('Source'), 'book_fair');
    expect(screen.queryByLabelText('Salesperson')).not.toBeInTheDocument();
  });

  it('hides the salesperson field from salespeople', async () => {
    renderApp('/enquiries/new', 'salesperson', { 'GET /customers': pageOf([]) });
    expect(await screen.findByRole('heading', { name: 'New enquiry' })).toBeVisible();
    expect(screen.queryByLabelText('Salesperson')).not.toBeInTheDocument();
  });

  it.each([
    [{ id: 'e1', owner: { id: 'other', name: 'Nusrat' }, waiting: false }, 'Enquiry saved and assigned to Nusrat.'],
    [{ id: 'e1', owner: null, waiting: true }, 'Enquiry saved and waiting for an owner.'],
  ])('returns to the list with the book fair assignment when it is not mine', async (created, message) => {
    const calls = renderApp('/enquiries/new', 'salesperson', {
      'GET /customers': pageOf([{ id: 'c', name: 'School' }]),
      'POST /enquiries': created,
      'GET /enquiries': pageOf([]),
      'GET /enquiries/e1': refuse(404, 'NOT_FOUND', 'We could not find that.'),
    });
    await screen.findByRole('option', { name: 'School' });
    await userEvent.selectOptions(screen.getByLabelText('Customer'), 'c');
    await userEvent.type(screen.getByLabelText('Title'), 'Books');
    await userEvent.selectOptions(screen.getByLabelText('Source'), 'book_fair');
    await userEvent.click(screen.getByRole('button', { name: 'Save enquiry' }));
    expect(await screen.findByRole('heading', { name: 'Enquiries' })).toBeVisible();
    expect(await screen.findByText(message)).toBeVisible();
    expect(calls.some((call) => call.method === 'GET' && call.path === '/enquiries/e1')).toBe(false);
  });

  it('opens a book fair enquiry when it is assigned to the signed-in salesperson', async () => {
    const enquiry = {
      id: 'e1',
      title: 'Books',
      customer_id: 'c',
      customer_name: 'School',
      stage: 'new',
      estimated_value: 0,
      owner: { id: 'id-salesperson', name: 'Rahim Mia' },
      waiting: false,
    };
    const calls = renderApp('/enquiries/new', 'salesperson', {
      'GET /customers': pageOf([{ id: 'c', name: 'School' }]),
      'POST /enquiries': enquiry,
      'GET /enquiries/e1/history': { data: [] },
      'GET /enquiries/e1': enquiry,
      'GET /follow-ups': pageOf([]),
    });
    await screen.findByRole('option', { name: 'School' });
    await userEvent.selectOptions(screen.getByLabelText('Customer'), 'c');
    await userEvent.type(screen.getByLabelText('Title'), 'Books');
    await userEvent.selectOptions(screen.getByLabelText('Source'), 'book_fair');
    await userEvent.click(screen.getByRole('button', { name: 'Save enquiry' }));
    expect(await screen.findByRole('heading', { name: 'Books' })).toBeVisible();
    expect(calls.some((call) => call.method === 'GET' && call.path === '/enquiries/e1')).toBe(true);
  });

  it('omits the owner and date when a manager creates a book fair enquiry', async () => {
    const calls = renderApp('/enquiries/new', 'manager', {
      'GET /customers': pageOf([{ id: '1', name: 'Udayan School' }]),
      'GET /employees': pageOf([{ id: '2', name: 'Rahim' }]),
      'POST /enquiries': { id: 'new' },
      'GET /enquiries/new': {},
      'GET /follow-ups': pageOf([]),
    });
    await screen.findByRole('option', { name: 'Udayan School' });
    await userEvent.selectOptions(screen.getByLabelText('Customer'), '1');
    await userEvent.type(screen.getByLabelText('Title'), 'Books');
    await userEvent.selectOptions(screen.getByLabelText('Source'), 'book_fair');
    await userEvent.click(screen.getByRole('button', { name: 'Save enquiry' }));
    await waitFor(() =>
      expect(calls.find((call) => call.method === 'POST' && call.path === '/enquiries')?.body).toEqual({
        customer_id: '1',
        title: 'Books',
        estimated_value: 0,
        source: 'book_fair',
      }),
    );
  });

  it('shows late and waiting enquiries to a manager', async () => {
    renderApp('/late', 'manager', {
      'GET /follow-ups/late': pageOf([
        {
          id: 'f',
          enquiry_id: 'e',
          enquiry_title: 'Late books',
          customer_name: 'School',
          owner: null,
          due_on: '2026-12-17',
          working_days_late: 2,
        },
      ]),
      'GET /enquiries/unowned': pageOf([
        {
          id: 'e',
          title: 'Waiting books',
          customer: { id: 'c', name: 'School' },
          stage: 'new',
          next_follow_up_on: '2026-12-17',
        },
      ]),
    });
    expect(await screen.findByRole('link', { name: 'Late books' })).toBeVisible();
    expect(await screen.findByRole('link', { name: 'Waiting books' })).toBeVisible();
  });

  it('creates a customer and searches the list', async () => {
    const calls = renderApp('/customers', 'salesperson', {
      'GET /customers': pageOf([]),
      'POST /customers': { id: 'new' },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Add customer' }));
    await userEvent.type(screen.getByLabelText('Name'), 'New school');
    await userEvent.selectOptions(screen.getByLabelText('Customer type'), 'school');
    await userEvent.type(screen.getByLabelText('Phone'), '01711000001');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(calls.find((call) => call.method === 'POST' && call.path === '/customers')?.body).toEqual({
        name: 'New school',
        type: 'school',
        phone: '01711000001',
      }),
    );
    await userEvent.type(screen.getByLabelText('Search'), 'school');
    await waitFor(() => expect(calls.some((call) => call.path.includes('q=school'))).toBe(true));
  });

  it('shows customer history and logs a contact', async () => {
    const calls = renderApp('/customers/c1', 'salesperson', {
      'GET /customers/c1': {
        id: 'c1',
        name: 'School',
        type: 'school',
        phone: '01711000001',
        enquiries: [{ id: 'e1', title: 'Books', stage: 'new', estimated_value: 20, owner: null }],
        contacts: [{ id: 'c2', kind: 'call', note: 'Earlier call', by: { name: 'Rahim' }, at: '2026-12-22' }],
      },
      'POST /customers/c1/contacts': {},
    });
    expect(await screen.findByRole('link', { name: 'Books' })).toBeVisible();
    expect(screen.getByText(/Earlier call/)).toBeVisible();
    await userEvent.type(screen.getByLabelText('Note'), 'Called again');
    await userEvent.click(screen.getByRole('button', { name: 'Save contact' }));
    await waitFor(() =>
      expect(calls.find((call) => call.method === 'POST' && call.path === '/customers/c1/contacts')?.body).toEqual({
        kind: 'call',
        note: 'Called again',
      }),
    );
  });

  it('lets a manager assign a salesperson on a new enquiry', async () => {
    const calls = renderApp('/enquiries/new', 'manager', {
      'GET /customers': pageOf([{ id: 'c', name: 'School' }]),
      'GET /employees': pageOf([{ id: 'p', name: 'Rahim' }]),
      'POST /enquiries': { id: 'created' },
    });
    await screen.findByRole('option', { name: 'School' });
    await screen.findByRole('option', { name: 'Rahim' });
    await userEvent.selectOptions(screen.getByLabelText('Customer'), 'c');
    await userEvent.selectOptions(screen.getByLabelText('Salesperson'), 'p');
    await userEvent.type(screen.getByLabelText('Title'), 'Books');
    await userEvent.type(screen.getByLabelText('First follow-up date'), '2026-12-27');
    await userEvent.click(screen.getByRole('button', { name: 'Save enquiry' }));
    await waitFor(() =>
      expect(calls.find((call) => call.method === 'POST' && call.path === '/enquiries')?.body).toMatchObject({
        owner_id: 'p',
        first_follow_up_on: '2026-12-27',
        source: 'shop',
      }),
    );
  });

  it('completes a follow-up and shows the owner history', async () => {
    const calls = renderApp('/enquiries/e1', 'salesperson', {
      'GET /enquiries/e1/history': {
        data: [
          {
            kind: 'owner_changed',
            from_owner: null,
            to_owner: { id: 'p', name: 'Rahim' },
            actor: { name: 'Kamal' },
            reason: 'created',
            at: '2026-12-22',
          },
        ],
      },
      'GET /enquiries/e1': {
        id: 'e1',
        title: 'Books',
        customer_id: 'c',
        customer_name: 'School',
        stage: 'new',
        estimated_value: 200,
        owner: { name: 'Rahim' },
      },
      'GET /follow-ups': pageOf([{ id: 'f1', enquiry_id: 'e1', status: 'pending', due_on: '2026-12-23' }]),
      'POST /follow-ups/f1/complete': {},
      'PATCH /enquiries/e1/stage': {},
    });
    expect(await screen.findByText(/Owner: None/)).toBeVisible();
    await userEvent.type(await screen.findByLabelText('Outcome'), 'Sent list');
    await userEvent.type(screen.getByLabelText('Next follow-up date'), '2026-12-27');
    await userEvent.click(screen.getByRole('button', { name: 'Complete follow-up' }));
    await waitFor(() =>
      expect(calls.find((call) => call.path === '/follow-ups/f1/complete')?.body).toEqual({
        outcome: 'Sent list',
        next_follow_up_on: '2026-12-27',
      }),
    );
    await userEvent.selectOptions(screen.getByLabelText('New stage'), 'quotation');
    await userEvent.click(screen.getByRole('button', { name: 'Update stage' }));
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ stage: 'quotation' }));
  });

  it('sends cleared customer address and contact person when editing', async () => {
    const calls = renderApp('/customers/c1', 'salesperson', {
      'GET /customers/c1': {
        id: 'c1',
        name: 'School',
        type: 'school',
        phone: '01711000001',
        address: 'Dhaka',
        contact_person: 'Teacher',
        enquiries: [],
        contacts: [],
      },
      'PATCH /customers/c1': {},
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Edit customer' }));
    await userEvent.clear(screen.getByLabelText('Address'));
    await userEvent.clear(screen.getByLabelText('Contact person'));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(calls.find((call) => call.method === 'PATCH')?.body).toMatchObject({ address: '', contact_person: '' }),
    );
  });

  it('does not send a quotation value when marking an enquiry lost', async () => {
    const calls = renderApp('/enquiries/e1', 'salesperson', {
      'GET /enquiries/e1/history': { data: [] },
      'GET /enquiries/e1': {
        id: 'e1',
        title: 'Books',
        customer_id: 'c',
        customer_name: 'School',
        stage: 'new',
        estimated_value: 200,
        owner: { name: 'Rahim' },
      },
      'GET /follow-ups': pageOf([]),
      'PATCH /enquiries/e1/stage': {},
    });
    await userEvent.selectOptions(await screen.findByLabelText('New stage'), 'quotation');
    await userEvent.type(screen.getByLabelText('Estimated value (optional)'), '300');
    await userEvent.selectOptions(screen.getByLabelText('New stage'), 'lost');
    expect(screen.getByLabelText('Lost reason')).toHaveValue('');
    await userEvent.selectOptions(screen.getByLabelText('Lost reason'), 'price');
    await userEvent.click(screen.getByRole('button', { name: 'Update stage' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() =>
      expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ stage: 'lost', lost_reason: 'price' }),
    );
  });

  it('shows the reason and note on a lost enquiry', async () => {
    renderApp('/enquiries/e1', 'salesperson', {
      'GET /enquiries/e1/history': { data: [] },
      'GET /enquiries/e1': {
        id: 'e1',
        title: 'Books',
        customer_id: 'c',
        customer_name: 'School',
        stage: 'lost',
        estimated_value: 200,
        owner: { name: 'Rahim' },
        lost_reason: 'other',
        lost_note: 'Delivery was too slow',
      },
      'GET /follow-ups': pageOf([]),
    });
    expect(await screen.findByText(/Lost reason: Other/)).toHaveTextContent('Lost note: Delivery was too slow');
  });
});
