import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { DemoPerson, signIn } from './support';

const PAGES: Record<string, string[]> = {
  farhana: ['/', '/enquiries', '/reports', '/late', '/leave-approvals', '/employees', '/settings'],
  nusrat: ['/', '/customers', '/enquiries/new', '/leave', '/attendance', '/roster', '/notices'],
};

/** WCAG 2.2 A and AA, and nothing wider than the window. */
async function check(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  await audit(page, path);
}

async function audit(page: Page, path: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`),
    path,
  ).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBe(0);
}

/** The page again, now with the account menu and then the notices open. */
async function checkPanels(page: Page): Promise<void> {
  await page.locator('.account-button').click();
  await audit(page, 'the account menu');
  await page.keyboard.press('Escape');
  await page.locator('.bell').click();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.notice-panel')).toBeVisible();
  await audit(page, 'the notices');
}

test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const [person, paths] of Object.entries(PAGES)) {
  test(`the pages of ${person} pass the accessibility audit on a computer`, async ({ page }) => {
    await signIn(page, person as DemoPerson);
    for (const path of paths) await check(page, path);
    await checkPanels(page);
  });

  test(`the pages of ${person} pass the accessibility audit on a small phone in Bangla`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await signIn(page, person as DemoPerson);
    await page.getByRole('button', { name: 'বাংলা' }).click();
    for (const path of paths) await check(page, path);
    await checkPanels(page);
  });
}
