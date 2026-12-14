import { test, expect } from './fixtures.js';
import { ClaimsPage } from '../pages/ClaimsPage.js';
import { LoginPage } from '../pages/LoginPage.js';
import { NewClaimPage } from '../pages/NewClaimPage.js';

test('a wrong password shows an error and stays on the sign-in page', async ({ page }) => {
  const loginPage = new LoginPage(page);

  await loginPage.login('ana.admin', 'Train#2026xx');
  await expect(loginPage.error).toHaveText('Invalid username or password');
  await expect(loginPage.heading).toBeVisible();
});

test('a Payroll Viewer does not see the New claim link or any Approve button', async ({ page, loginAs }) => {
  await loginAs('vic.viewer');
  const claimsPage = new ClaimsPage(page);

  await expect(claimsPage.table.getByTestId('status').first()).toBeVisible();
  await expect(claimsPage.newClaimLink).toBeHidden();
  await expect(claimsPage.table.getByRole('button', { name: /Approve/ })).toHaveCount(0);
});

test('the Submitted status filter shows only Submitted claims', async ({ page, loginAs }) => {
  await loginAs('ana.admin');
  const claimsPage = new ClaimsPage(page);

  await claimsPage.statusFilter.selectOption('Submitted');
  const statuses = claimsPage.table.getByTestId('status');
  await expect(statuses.first()).toBeVisible();
  await expect(statuses.filter({ hasNotText: 'Submitted' })).toHaveCount(0);
});

test('a Payroll Admin can open the new claim form', async ({ page, loginAs }) => {
  await loginAs('ana.admin');
  const claimsPage = new ClaimsPage(page);

  await claimsPage.newClaimLink.click();

  const newClaimPage = new NewClaimPage(page);
  await expect(newClaimPage.heading).toBeVisible();
  await expect(newClaimPage.employee).toBeVisible();
  await expect(newClaimPage.date).toBeVisible();
  await expect(newClaimPage.hours).toBeVisible();
  await expect(newClaimPage.type).toBeVisible();
  await expect(newClaimPage.submitButton).toBeVisible();
});
