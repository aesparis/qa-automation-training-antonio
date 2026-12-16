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
    this.claimRow(claimId).getByRole('button', { name: `Approve ${claimId}`, exact: true });
  readonly rejectButton = (claimId: string): Locator =>
    this.claimRow(claimId).getByRole('button', { name: `Reject ${claimId}`, exact: true });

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
    await this.approveButton(claimId).click();
  }

  async reject(claimId: string, reason: string): Promise<void> {
    const row = this.claimRow(claimId);
    await this.rejectButton(claimId).click();
    await row.getByLabel(`Reject reason for ${claimId}`).fill(reason);
    await row.getByRole('button', { name: 'Confirm reject' }).click();
  }
}
