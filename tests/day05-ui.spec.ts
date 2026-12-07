// Day 5 — your first three UI tests. Replace each `test.fixme` with `test` when you write it.
// `test.fixme` means "known to be unfinished": Playwright skips it, so the suite stays green until you start.
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ request }) => {
  await request.post('/api/test/reset');
});

test('TODO 1: a wrong password shows "Invalid username or password" and stays on the sign-in page', async ({ page }) => {
  // Steps: open '/', fill Username = ana.admin and a wrong Password, click Sign in.
  // Assert: the alert (getByRole('alert')) has the exact text, and the "Sign in" heading is still visible.
await page.goto('/');
  // Locate elements the way a user finds them: by label, role and visible name. Avoid CSS paths.
  await page.getByLabel('Username').fill('ana.admin');
  await page.getByLabel('Password').fill('Train#2026xx');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Invalid username or password')).toBeVisible();
});

test('TODO 2: a Payroll Viewer does not see the "New claim" link or any Approve button', async ({ page }) => {
  // Sign in as vic.viewer. Assert the heading is visible first (so you know the page loaded),
  // then that getByRole('link', { name: 'New claim' }) is hidden and there are 0 buttons named /Approve/.
  await page.goto('/');
  // Locate elements the way a user finds them: by label, role and visible name.
  await page.getByLabel('Username').fill('vic.viewer');
  await page.getByLabel('Password').fill('Train#2026');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByRole('heading', { name: 'Overtime claims' })).toBeVisible();
  await expect(page.getByText('Signed in as vic.viewer (Payroll Viewer)')).toBeVisible();
  await expect(page.getByRole('link', { name: 'New claim' })).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve' })).toHaveCount(0);
});

test('TODO 3: the Status filter "Submitted" shows only Submitted claims', async ({ page }) => {
  // Sign in as ana.admin, choose "Submitted" in the Status filter (getByLabel('Status').selectOption(...)).
  // Assert every status cell (getByTestId('status')) has the text "Submitted", and that there is at least one row.
  // Hint: await expect(page.getByTestId('status')).toHaveText([...]) needs the exact list; think about
  // what you can assert that does not depend on the exact number of rows.
  await page.goto('/');
  await page.getByLabel('Username').fill('ana.admin');
  await page.getByLabel('Password').fill('Train#2026');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Status').selectOption('Submitted');
  const statuses = page.getByTestId('status');
  await expect(statuses.first()).toBeVisible();
  const statusCount = await statuses.count();
  await expect(statuses).toHaveText(Array(statusCount).fill('Submitted'));
});
