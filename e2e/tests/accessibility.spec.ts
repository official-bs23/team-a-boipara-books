import { expect, test } from '@playwright/test';
import { signIn } from './support';

test('hides CRM screens from staff', async ({ page }) => {
  await signIn(page, 'shirin');
  await page.goto('/enquiries');
  await expect(page.getByRole('heading', { name: 'You are not allowed to view this page.' })).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name: 'Enquiries' }),
  ).toHaveCount(0);
});

test('switches the main labels to Bangla', async ({ page }) => {
  await signIn(page, 'rahim');
  await page.getByRole('button', { name: 'বাংলা' }).click();
  await expect(
    page.getByRole('navigation', { name: 'প্রধান মেনু' }).getByRole('link', { name: 'অনুসন্ধান' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('navigation', { name: 'প্রধান মেনু' }).getByRole('link', { name: 'অনুসন্ধান' }),
  ).toBeVisible();
});

test('fits the enquiry list on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signIn(page, 'rahim');
  await page.goto('/enquiries');
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByRole('row').nth(1)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
  expect(
    await page
      .getByRole('row')
      .nth(1)
      .evaluate((row) => getComputedStyle(row).display),
  ).toBe('block');
});

test('signs in and opens follow-ups with the keyboard only', async ({ page }) => {
  await page.goto('/sign-in');
  await expect(page.getByLabel('Email')).toBeVisible();
  for (let i = 0; i < 10 && !(await page.getByLabel('Email').evaluate((el) => el === document.activeElement)); i++)
    await page.keyboard.press('Tab');
  await expect(page.getByLabel('Email')).toBeFocused();
  await page.keyboard.type('rahim@boipara.test');
  await page.keyboard.press('Tab');
  await page.keyboard.type('demo-password-1');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Hello, Rahim Mia' })).toBeVisible();
  const followUp = page.getByRole('link', { name: 'Library shelf refill' }).first();
  await expect(followUp).toBeVisible();
  for (let i = 0; i < 40 && !(await followUp.evaluate((el) => el === document.activeElement)); i++)
    await page.keyboard.press('Tab');
  await expect(followUp).toBeFocused();
  expect(await followUp.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Library shelf refill' })).toBeVisible();
});

test('checks in once a day', async ({ page }) => {
  await signIn(page, 'shirin');
  await page.getByRole('button', { name: 'Check in', exact: true }).click();
  await expect(page.getByText('Checked in at 11:00')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Checked in at 11:00')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check in', exact: true })).toHaveCount(0);
});
