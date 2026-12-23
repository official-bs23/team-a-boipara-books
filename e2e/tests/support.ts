import { expect, Page } from '@playwright/test';

/** The demo people; each signs in with the same invented password. */
export type DemoPerson = 'farhana' | 'kamal' | 'nusrat' | 'rahim' | 'tanvir' | 'shirin';

export async function signIn(page: Page, person: DemoPerson): Promise<void> {
  await page.goto('/');
  await page.getByLabel('Email').fill(`${person}@boipara.test`);
  await page.getByLabel('Password').fill('demo-password-1');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('group', { name: 'Your account' })).toBeVisible();
}

export async function signOut(page: Page): Promise<void> {
  await page.getByRole('group', { name: 'Your account' }).getByRole('button').first().click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
}
