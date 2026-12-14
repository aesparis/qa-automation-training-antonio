import { test, expect } from './fixtures.js';
import { ClaimsPage } from '../pages/ClaimsPage.js';
import { LoginPage } from '../pages/LoginPage.js';
import { NewClaimPage } from '../pages/NewClaimPage.js';

test('admin creates a Regular claim and sees the amount in the success message', async ({ page, request }) => {
  const healthResponse = await request.get('/api/health');
  expect(healthResponse.ok()).toBe(true);
  const { today } = await healthResponse.json();

  const loginPage = new LoginPage(page);
  await loginPage.login('ana.admin', 'Train#2026');

  const claimsPage = new ClaimsPage(page);
  await claimsPage.newClaimLink.click();

  const newClaimPage = new NewClaimPage(page);
  await newClaimPage.submitClaim({
    employeeId: 'E101',
    date: today,
    hours: '3',
    type: 'Regular',
    note: 'Test',
  });

  const expected = 95 * 3 * 1.25;
  await expect(newClaimPage.message).toContainText(`amount ₱${expected.toFixed(2)}`);
  await expect(newClaimPage.message).toHaveText(/Claim OT-\d+ submitted.*amount ₱[\d,]+\.\d{2}/);
});

test('second admin approves OT-5001', async ({ page, loginAs }) => {
  await loginAs('ben.admin');
  const claimsPage = new ClaimsPage(page);

  await claimsPage.approve('OT-5001');
  await expect(claimsPage.claimRow('OT-5001').getByTestId('status')).toHaveText('Approved');
});

test('creator does not see an Approve button on their own claim', async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.login('ana.admin', 'Train#2026');

  const claimsPage = new ClaimsPage(page);
  const row = claimsPage.claimRow('OT-5001');

  await expect(row.getByTestId('status')).toHaveText('Submitted');
  await expect(claimsPage.approveButton('OT-5001')).toHaveCount(0);
});

test('second admin rejects OT-5001 with a reason', async ({ page, loginAs }) => {
  test.fail(true, 'defects/BUG-001-rejection-row-status.md');

  await loginAs('ben.admin');
  const claimsPage = new ClaimsPage(page);

  await claimsPage.reject('OT-5001', 'Missing manager approval');
  await expect(claimsPage.message).toHaveText('OT-5001 rejected');
  await expect(claimsPage.claimRow('OT-5001').getByTestId('status')).toHaveText('Rejected', {
    timeout: 2000,
  });
});

test('claim form refuses 12.5 hours', async ({ page, request, loginAs }) => {
  const healthResponse = await request.get('/api/health');
  expect(healthResponse.ok()).toBe(true);
  const { today } = await healthResponse.json();

  await loginAs('ana.admin');
  const claimsPage = new ClaimsPage(page);
  await claimsPage.newClaimLink.click();

  const newClaimPage = new NewClaimPage(page);
  await newClaimPage.submitClaim({
    employeeId: 'E101',
    date: today,
    hours: '12.5',
    type: 'Regular',
  });

  const rangeOverflow = await newClaimPage.hours.evaluate(
    (input) => (input as HTMLInputElement).validity.rangeOverflow,
  );
  expect(rangeOverflow).toBe(true);
  await expect(newClaimPage.heading).toBeVisible();
  await expect(newClaimPage.message).toBeEmpty();
  // The claim API is not tested here; this assertion covers client-side validation.
  await expect(newClaimPage.error).toBeEmpty();
});
