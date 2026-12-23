import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('prints the monthly report with Bangla names', async ({ page }) => {
  await signIn(page, 'farhana');
  await page.route('**/api/v1/reports/enquiries?*', async (route) => {
    await route.fulfill({
      json: {
        month: '2026-12',
        currency: 'BDT',
        rows: [
          {
            employee: { id: 'p', name: 'নুসরাত জাহান', role: 'salesperson' },
            won_count: 2,
            won_value: 150000,
            lost_count: 0,
            lost_by_reason: {},
            open_count: 0,
          },
        ],
        unowned: null,
        team: null,
      },
    });
  });
  await page.goto('/reports');
  await page.getByLabel('Month').fill('2026-12');
  await expect(page.getByRole('heading', { name: 'December 2026' })).toBeVisible();
  await expect(page.getByRole('row', { name: /নুসরাত জাহান/ })).toContainText('৳ 1,50,000');
  await expect(page.getByRole('button', { name: 'Print' })).toBeVisible();
  const month = await page.getByLabel('Month').boundingBox();
  const print = await page.getByRole('button', { name: 'Print' }).boundingBox();
  expect(month).not.toBeNull();
  expect(print).not.toBeNull();
  expect(month!.width).toBeLessThan(500);
  expect(print!.x).toBeGreaterThan(month!.x + month!.width);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: 'Print' })).toBeHidden();
});

test('chooses a month in the sales chart with the keyboard', async ({ page }) => {
  await signIn(page, 'farhana');
  const months = page.getByRole('group', { name: 'Choose a month' });
  const last = months.getByRole('radio').last();
  await expect(last).toBeChecked();
  await last.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(months.getByRole('radio').nth(4)).toBeChecked();
  await expect(page.locator('.headline')).toContainText('৳ 58,500');
  await expect(months.locator('.column').nth(4).locator('.tip')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(months.locator('.column').nth(4).locator('.tip')).toBeHidden();
});

test('prints a leave letter with a Bangla name', async ({ page }) => {
  await signIn(page, 'rahim');
  await page.route('**/api/v1/leave-requests/letter-test', async (route) => {
    await route.fulfill({
      json: {
        employee: { name: 'নুসরাত জাহান' },
        start_on: '2026-12-27',
        end_on: '2026-12-28',
        days: 2,
        status: 'approved',
      },
    });
  });
  await page.goto('/leave/letter-test/letter');
  await page.getByRole('button', { name: 'বাংলা' }).click();
  await expect(page.locator('main').getByText('বইপাড়া বুকস')).toBeVisible();
  await expect(page.getByText(/নুসরাত জাহান/)).toContainText('২ কর্মদিবস');
  await expect(page.locator('main p').filter({ hasText: 'অনুমোদিত স্বাক্ষর' })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: 'প্রিন্ট করুন' })).toBeHidden();
});

test('an employee can open their notices', async ({ page }) => {
  await signIn(page, 'rahim');
  await page.getByRole('link', { name: /Notices/ }).click();
  await expect(page.getByRole('heading', { name: 'Notices' })).toBeVisible();
});
