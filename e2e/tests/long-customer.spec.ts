import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('wraps a long unbroken customer name on phone and laptop', async ({ page }) => {
  const name = 'LongCustomerName'.repeat(7);
  await signIn(page, 'kamal');
  await page.route('**/api/v1/customers?*', async (route) => {
    await route.fulfill({
      json: {
        data: [{ id: 'long', name, type: 'school', phone: '01711000002' }],
        meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
      },
    });
  });
  await page.route('**/api/v1/customers/long', async (route) => {
    await route.fulfill({
      json: { id: 'long', name, type: 'school', phone: '01711000002', enquiries: [], contacts: [] },
    });
  });
  for (const width of [360, 1024]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto('/customers');
    await expect(page.getByRole('link', { name })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { name })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});
