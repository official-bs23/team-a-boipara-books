import { expect, test } from '@playwright/test';
import { signIn, signOut } from './support';

test('gives the colleague a notice and a follow-up due the next working day', async ({ page }) => {
  await signIn(page, 'kamal');
  await page.goto('/leave-approvals');
  await page
    .getByRole('row', { name: /Nusrat Jahan/ })
    .getByRole('button', { name: 'Approve' })
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: '300 class-six textbooks' })).toContainText('Rahim Mia');
  await signOut(page);
  await signIn(page, 'rahim');
  await page.goto('/notices');
  await page.getByRole('link', { name: 'Order assigned: 300 class-six textbooks' }).click();
  await expect(page.getByText('Due Sun, 27 Dec 2026')).toBeVisible();
});
