import { expect, test } from '@playwright/test';
import { signIn } from './support';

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
  await expect(page.getByRole('heading', { name: /Hello, Farhana/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Request leave' })).toHaveCount(0);
  await page.goto('/leave-approvals');
  await expect(page.getByRole('heading', { name: 'Leave to approve' })).toBeVisible();
});

test('a manager approves leave and sees the reassignment result', async ({ page }) => {
  await signIn(page, 'kamal');
  await page.goto('/leave-approvals');
  const request = page.getByRole('row', { name: /Nusrat Jahan/ });
  await expect(request).toBeVisible();
  await request.getByRole('button', { name: 'Approve' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByRole('status')).toContainText('orders moved');
});
