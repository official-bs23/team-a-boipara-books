import { expect, test } from '@playwright/test';
import { signIn, signOut } from './support';

test('a salesperson previews and requests leave', async ({ page }) => {
  await signIn(page, 'tanvir');
  await page.goto('/leave');
  await page.getByLabel('Start date').fill('2026-12-27');
  await page.getByLabel('End date').fill('2026-12-31');
  await expect(page.getByText('5 working days (Sunday to Thursday)')).toBeVisible();
  await page.getByLabel('Reason', { exact: true }).fill('Family visit');
  await page.getByRole('button', { name: 'Request leave' }).click();
  await expect(page.getByRole('row', { name: /Family visit/ })).toBeVisible();
});

test('the owner can approve leave but cannot request it', async ({ page }) => {
  await signIn(page, 'farhana');
  await page.goto('/leave');
  await expect(page.getByRole('heading', { name: 'You are not allowed to view this page.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Request leave' })).toHaveCount(0);
  await page.goto('/leave-approvals');
  await expect(page.getByRole('heading', { name: 'Leave to approve' })).toBeVisible();
});

test('moves a school order only to a colleague trained for school accounts', async ({ page }) => {
  await signIn(page, 'kamal');
  await page.goto('/leave-approvals');
  const request = page.getByRole('row', { name: /Nusrat Jahan/ });
  await expect(request).toBeVisible();
  await request.getByRole('button', { name: 'Approve' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByRole('status')).toContainText('orders moved');
  await expect(page.getByRole('listitem').filter({ hasText: '300 class-six textbooks' })).toContainText('Rahim Mia');
  await test.step('gives the colleague a notice and a follow-up due the next working day', async () => {
    await signOut(page);
    await signIn(page, 'rahim');
    await page.goto('/notices');
    await page.getByRole('link', { name: 'Order assigned: 300 class-six textbooks' }).click();
    await expect(page.getByText('Due Wed, 23 Dec 2026')).toBeVisible();
  });
});

test('offers to cancel leave only until it is over', async ({ page }) => {
  await signIn(page, 'nusrat');
  await page.goto('/leave');
  const over = page.getByRole('row', { name: /Moving to a new flat/ });
  await expect(over.getByRole('link', { name: 'Leave letter' })).toBeVisible();
  await expect(over.getByRole('button', { name: 'Cancel leave' })).toHaveCount(0);
});
