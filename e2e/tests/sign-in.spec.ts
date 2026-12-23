import { expect, test } from '@playwright/test';
import { signIn, signOut } from './support';

test('signs in with email and password', async ({ page, context }) => {
  const login = page.waitForResponse(
    (response) => response.url().endsWith('/api/v1/auth/login') && response.status() === 200,
  );
  await signIn(page, 'farhana');
  const response = await login;
  expect((await response.json()).access_token).toBeTruthy();
  expect((await context.cookies()).some((cookie) => cookie.httpOnly)).toBe(true);
});

test('the owner signs in, stays signed in after a reload and signs out', async ({ page }) => {
  await signIn(page, 'farhana');
  await expect(page.getByRole('heading', { name: 'Hello, Farhana Kabir' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Hello, Farhana Kabir' })).toBeVisible();
  await signOut(page);
  await page.goto('/employees');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('the owner edits an employee with the keyboard and the focus comes back', async ({ page }) => {
  await signIn(page, 'farhana');
  await page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name: 'Employees' }).click();
  const edit = page.getByRole('button', { name: 'Edit Tanvir Ahmed' });
  await edit.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Edit: Tanvir Ahmed' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(edit).toBeFocused();
  await edit.press('Enter');
  await page.getByLabel('Leave days a year').fill('22');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toHaveText('Tanvir Ahmed is saved.');
  await expect(page.getByRole('row', { name: /Tanvir Ahmed/ })).toContainText('22');
});

test('the pages fit a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.goto('/sign-in');
  expect(await overflow()).toBe(0);
  await signIn(page, 'farhana');
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name: 'Employees' }).click();
  await expect(page.getByRole('row', { name: /Rahim Mia/ })).toBeVisible();
  expect(await overflow()).toBe(0);
});
