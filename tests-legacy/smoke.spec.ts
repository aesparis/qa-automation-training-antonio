import { test, expect } from '@playwright/test';

test.beforeEach(async ({ request }) => {
  const response = await request.post('/api/test/reset');
  expect(response.status()).toBe(204);
});

test('admin can sign in', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Username').fill('ana.admin');
  await page.getByLabel('Password').fill('Train#2026');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Overtime claims' })).toBeVisible();
});

test('claims page shows the seeded submitted claim', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Username').fill('vic.viewer');
  await page.getByLabel('Password').fill('Train#2026');
  await page.getByRole('button', { name: 'Sign in' }).click();
  const claimRow = page.getByRole('row').filter({ hasText: 'OT-5001' });
  await expect(claimRow).toBeVisible();
  await expect(claimRow.getByTestId('status')).toHaveText('Submitted');
});
