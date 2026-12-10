import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

async function signIn(page: Page, username: string, password = 'Train#2026'): Promise<void> {
  await page.goto('/');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test.beforeEach(async ({ request }) => {
  await request.post('/api/test/reset');
});

test('TODO 1: a wrong password shows "Invalid username or password" and stays on the sign-in page', async ({ page }) => {

  await signIn(page, 'ana.admin', 'Train#2026xx');
  await expect(page.getByRole('alert')).toHaveText('Invalid username or password');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('TODO 2: a Payroll Viewer does not see the "New claim" link or any Approve button', async ({ page }) => {

  await signIn(page, 'vic.viewer');
  await expect(page.getByTestId('status').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'New claim' })).toBeHidden();
  await expect(page.getByRole('button', { name: /Approve/ })).toHaveCount(0);
});

test('TODO 3: the Status filter "Submitted" shows only Submitted claims', async ({ page }) => {

  await signIn(page, 'ana.admin');
  await page.getByLabel('Status').selectOption('Submitted');
  const statuses = page.getByTestId('status');
  await expect(statuses.first()).toBeVisible();
  await expect(statuses.filter({ hasNotText: 'Submitted' })).toHaveCount(0);
});
