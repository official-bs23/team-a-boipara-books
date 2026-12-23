import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('sends a book fair enquiry to the person at the stall', async ({ page }) => {
  await signIn(page, 'kamal');
  await page.goto('/enquiries/new');
  await page.getByLabel('Customer').selectOption({ label: 'Udayan School (demo)' });
  await page.getByLabel('Title').fill('Sunday school fair order');
  await page.getByLabel('Estimated value (taka)').fill('6000');
  await page.getByLabel('Source').selectOption('book_fair');
  await page.getByRole('button', { name: 'Save enquiry' }).click();
  await expect(page.getByRole('heading', { name: 'Sunday school fair order' })).toBeVisible();
  await expect(page.getByRole('main').getByText('Rahim Mia', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Due Mon, 28 Dec 2026')).toBeVisible();
});
