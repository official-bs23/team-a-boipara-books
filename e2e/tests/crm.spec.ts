import { expect, Page, test } from '@playwright/test';
import { signIn } from './support';

async function createOwnEnquiry(page: Page, title: string) {
  await signIn(page, 'rahim');
  await page.goto('/enquiries/new');
  await page.getByLabel('Customer').selectOption({ label: 'Udayan School (demo)' });
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Estimated value (taka)').fill('120000');
  await page.getByLabel('First follow-up date').fill('2026-12-27');
  await page.getByRole('button', { name: 'Save enquiry' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
}

test('creates an enquiry owned by me with one pending follow-up', async ({ page }) => {
  await createOwnEnquiry(page, 'School textbooks browser test');
  await expect(page.getByText(/Rahim Mia/).last()).toBeVisible();
  await expect(page.getByText('Due Sun, 27 Dec 2026')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Complete follow-up' })).toHaveCount(1);
});

test('completes a follow-up and creates the next one', async ({ page }) => {
  await createOwnEnquiry(page, 'Follow-up browser test');
  await page.getByLabel('Outcome').fill('Sent price list');
  await page.getByLabel('Next follow-up date').fill('2026-12-28');
  await page.getByRole('button', { name: 'Complete follow-up' }).click();
  await expect(page.getByText('Due Mon, 28 Dec 2026')).toBeVisible();
});

test('a salesperson creates and finds a customer', async ({ page }) => {
  await signIn(page, 'rahim');
  await page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name: 'Customers' }).click();
  await page.getByRole('button', { name: 'Add customer' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Browser Test School');
  await page.getByLabel('Customer type').selectOption('school');
  await page.getByLabel('Phone').fill('01711000002');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByLabel('Search').fill('Browser Test School');
  await page.getByRole('link', { name: 'Browser Test School' }).click();
  await expect(page.getByRole('heading', { name: 'Browser Test School' })).toBeVisible();
  await page.getByLabel('Note').fill('Called about books');
  await page.getByRole('button', { name: 'Save contact' }).click();
  await expect(page.getByText(/Called about books/)).toBeVisible();
});

test('the manager sees the salesperson field except for book fair enquiries', async ({ page }) => {
  await signIn(page, 'kamal');
  await page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name: 'Enquiries' }).click();
  await page.getByRole('link', { name: 'New enquiry' }).click();
  await expect(page.getByLabel('Salesperson')).toBeVisible();
  await page.getByLabel('Source').selectOption('book_fair');
  await expect(page.getByLabel('Salesperson')).toHaveCount(0);
  await expect(page.getByLabel('First follow-up date')).toHaveCount(0);
});

test('a salesperson sees who received a book fair enquiry', async ({ page }) => {
  await signIn(page, 'tanvir');
  await page.goto('/enquiries/new');
  await page.getByLabel('Customer').selectOption({ label: 'Udayan School (demo)' });
  await page.getByLabel('Title').fill('Book fair follow-up');
  await page.getByLabel('Source').selectOption('book_fair');
  await page.getByRole('button', { name: 'Save enquiry' }).click();
  await expect(page).toHaveURL(/\/enquiries$/);
  await expect(page.getByText('Enquiry saved and assigned to Rahim Mia.')).toBeVisible();
});
