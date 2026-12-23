import { expect, test } from '@playwright/test';
import { signIn, signOut } from './support';

test('moves a waiting order at the next eligible check-in', async ({ page }) => {
  // Leave this until the other stall tests have used the seeded check-in.
  await signIn(page, 'rahim');
  await page.goto('/attendance');
  await page.getByRole('button', { name: 'Check out' }).click();
  await expect(page.getByText('Checked out.')).toBeVisible();
  await signOut(page);

  await signIn(page, 'farhana');
  await page.goto('/employees');
  await page.getByRole('button', { name: 'Edit Nusrat Jahan' }).click();
  await page.getByLabel('Trained for schools').check();
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Nusrat Jahan is saved.')).toBeVisible();
  await signOut(page);

  await signIn(page, 'kamal');
  await page.goto('/enquiries/new');
  await page.getByLabel('Customer').selectOption({ label: 'Udayan School (demo)' });
  await page.getByLabel('Title').fill('Waiting school order browser test');
  await page.getByLabel('Estimated value (taka)').fill('6000');
  await page.getByLabel('Source').selectOption('book_fair');
  await page.getByRole('button', { name: 'Save enquiry' }).click();
  await expect(page.getByRole('heading', { name: 'Waiting school order browser test' })).toBeVisible();
  await expect(page.getByText(/Waiting for an owner/)).toBeVisible();
  await signOut(page);

  await signIn(page, 'nusrat');
  await page.getByRole('button', { name: 'Check in', exact: true }).click();
  await expect(page.getByText(/Waiting school order browser test.*moved to you/)).toBeVisible();
  await page.goto('/notices');
  await page.getByRole('link', { name: 'Order assigned: Waiting school order browser test' }).click();
  await expect(page.getByText('Due Wed, 23 Dec 2026')).toBeVisible();
});
