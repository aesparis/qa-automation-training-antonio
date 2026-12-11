import type { Locator, Page } from '@playwright/test';

export class ClaimsPage {
  readonly heading: Locator;
  readonly newClaimLink: Locator;
  readonly statusFilter: Locator;
  readonly message: Locator;
  readonly error: Locator;
  readonly table: Locator;
  readonly rows: Locator;
  readonly approveButton = (claimId: string): Locator =>
    this.page.getByRole('button', { name: `Approve ${claimId}`, exact: true });
  readonly rejectButton = (claimId: string): Locator =>
    this.page.getByRole('button', { name: `Reject ${claimId}`, exact: true });

  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Overtime claims' });
    this.newClaimLink = page.getByRole('link', { name: 'New claim' });
    this.statusFilter = page.getByLabel('Status');
    this.message = page.getByRole('status');
    this.error = page.getByRole('alert');
    this.table = page.getByRole('table', { name: 'Overtime claims' });
    this.rows = page.getByRole('row');
  }

  claimRow(claimId: string): Locator {
    return this.rows.filter({ hasText: claimId });
  }

  async approve(claimId: string): Promise<void> {
    await this.page
      .getByRole('button', { name: `Approve ${claimId}`, exact: true })
      .click();
  }

  async reject(claimId: string, reason: string): Promise<void> {
    await this.page
      .getByRole('button', { name: `Reject ${claimId}`, exact: true })
      .click();
    await this.page
      .getByLabel(`Reject reason for ${claimId}`)
      .fill(reason);
    await this.page.getByRole('button', { name: 'Confirm reject' }).click();
  }
}
