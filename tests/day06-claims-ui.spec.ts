import { test, expect, type Page } from '@playwright/test';

async function signInAs(page: Page, username: string) {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Username' }).fill(username);
  await page.getByRole('textbox', { name: 'Password' }).fill('Train#2026');
  await page.getByRole('textbox', { name: 'Password' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Overtime claims' })).toBeVisible();
}

function claimRow(page: Page, claimId: string) {
  return page.getByRole('row').filter({ hasText: claimId });
}

test.beforeEach(async ({ request }) => {
  const response = await request.post('/api/test/reset');
  expect(response.status()).toBe(204);
});

test('admin creates a Regular claim and sees the amount in the success message', async ({ page, request }) => {
  const healthResponse = await request.get('/api/health');
  expect(healthResponse.ok()).toBe(true);
  const { today } = await healthResponse.json();

  await signInAs(page, 'ana.admin');
  await page.getByRole('link', { name: 'New claim' }).click();
  await page.getByLabel('Employee').selectOption({ label: 'Maria Santos (E101)' });
  await page.getByLabel('Date').fill(today);
  await page.getByLabel('Hours').fill('3');
  await page.getByLabel('Note').fill('Test');
  await page.getByRole('button', { name: 'Submit claim' }).click();

  const expected = 95 * 3 * 1.25;
  await expect(page.getByRole('status')).toContainText(`amount ₱${expected.toFixed(2)}`);
  await expect(page.getByRole('status')).not.toHaveText(/Claim OT-\d+ submitted.*amount ₱[\d,]+\.\d{2}/);
});

test('second admin approves OT-5001', async ({ page }) => {
  await signInAs(page, 'ben.admin');
  const row = claimRow(page, 'OT-5001');

  await row.getByRole('button', { name: 'Approve OT-5001' }).click();
  await expect(row.getByTestId('status')).toHaveText('Approved');
});

test('creator does not see an Approve button on their own claim', async ({ page }) => {
  await signInAs(page, 'ana.admin');
  const row = claimRow(page, 'OT-5001');

  await expect(row.getByTestId('status')).toHaveText('Submitted');
  await expect(row.getByRole('button', { name: 'Approve OT-5001' })).toHaveCount(0);
});

test('second admin rejects OT-5001 with a reason', async ({ page }) => {
  test.fail(true, 'defects/BUG-001-rejection-row-status.md');

  await signInAs(page, 'ben.admin');
  const row = claimRow(page, 'OT-5001');

  await row.getByRole('button', { name: 'Reject OT-5001' }).click();
  await page.getByRole('textbox', { name: 'Reject reason for OT-5001' }).fill('Missing manager approval');
  await row.getByRole('button', { name: 'Confirm reject' }).click();
  await expect(page.getByRole('status')).toHaveText('OT-5001 rejected');
  await expect(row.getByTestId('status')).toHaveText('Rejected', { timeout: 2000 });
});

test('claim form refuses 12.5 hours', async ({ page, request }) => {
  const { today } = await (await request.get('/api/health')).json();
  await signInAs(page, 'ana.admin');
  await page.getByRole('link', { name: 'New claim' }).click();
  await page.getByLabel('Employee').selectOption({ label: 'Maria Santos (E101)' });
  await page.getByLabel('Date').fill(today);
  const hours = page.getByLabel('Hours');
  await hours.fill('12.5');
  await page.getByLabel('Type').selectOption('Regular');
  await page.getByRole('button', { name: 'Submit claim' }).click();

  const rangeOverflow = await hours.evaluate((input) => (input as HTMLInputElement).validity.rangeOverflow);
  expect(rangeOverflow).toBe(true);
  await expect(page).toHaveURL(/\/new-claim\.html$/);
  await expect(page.getByRole('status')).toBeEmpty();
  // The claim API is not tested here; this assertion covers client-side validation.
  await expect(page.getByRole('alert')).toBeEmpty();
});
