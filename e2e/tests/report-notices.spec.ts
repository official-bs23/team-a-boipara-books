import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('an owner opens and prints the monthly report', async ({ page }) => {
  await signIn(page, 'farhana');
  await page.goto('/reports');
  await page.getByLabel('Month').fill('2026-12');
  await expect(page.getByRole('row', { name: /Team total/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print' })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: 'Print' })).toBeHidden();
});

test('an employee can open their notices', async ({ page }) => {
  await signIn(page, 'rahim');
  await page.getByRole('link', { name: /Notices/ }).click();
  await expect(page.getByRole('heading', { name: 'Notices' })).toBeVisible();
});
