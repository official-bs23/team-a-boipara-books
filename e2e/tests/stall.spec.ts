import { expect, test } from '@playwright/test';
import { signIn, signOut } from './support';

/** In the demo it is Tuesday 22 December 2026, 11:00, and Rahim is checked in for the stall shift. */
test('sends a book fair enquiry to the person at the stall', async ({ page }) => {
  const title = 'Twenty novels from the fair';
  await signIn(page, 'kamal');
  await page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name: 'Enquiries' }).click();
  await page.getByRole('link', { name: 'New enquiry' }).click();
  await expect(page.getByRole('heading', { name: 'New enquiry' })).toBeVisible();
  await page.getByLabel('Customer').selectOption('Udayan School (demo)');
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Estimated value (taka)').fill('6000');
  await page.getByLabel('Source').selectOption('book_fair');
  await page.getByRole('button', { name: 'Save enquiry' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByRole('main').getByText('Rahim Mia', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Due Wed, 23 Dec 2026')).toBeVisible();

  await signOut(page);
  await signIn(page, 'rahim');
  await page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name: 'Enquiries' }).click();
  const row = page.getByRole('row', { name: new RegExp(title) });
  await expect(row).toContainText('Rahim Mia');
  await expect(row).toContainText('Wed, 23 Dec 2026');
});
