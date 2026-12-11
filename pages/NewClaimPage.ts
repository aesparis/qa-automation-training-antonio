import type { Locator, Page } from '@playwright/test';

export interface ClaimDetails {
  employeeId: string;
  date: string;
  hours: string;
  type: 'Regular' | 'RestDay' | 'Holiday';
  note?: string;
}

export class NewClaimPage {
  readonly heading: Locator;
  readonly employee: Locator;
  readonly date: Locator;
  readonly hours: Locator;
  readonly type: Locator;
  readonly note: Locator;
  readonly submitButton: Locator;
  readonly backToClaimsLink: Locator;
  readonly message: Locator;
  readonly error: Locator;
  readonly submitClaimButton: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'New overtime claim' });
    this.employee = page.getByLabel('Employee');
    this.date = page.getByLabel('Date');
    this.hours = page.getByLabel('Hours');
    this.type = page.getByLabel('Type');
    this.note = page.getByLabel('Note');
    this.submitButton = page.getByRole('button', { name: 'Submit claim' });
    this.backToClaimsLink = page.getByRole('link', { name: 'Back to claims' });
    this.message = page.getByRole('status');
    this.error = page.getByRole('alert');
    this.submitClaimButton = this.submitButton;
  }

  async submitClaim(claim: ClaimDetails): Promise<void> {
    await this.employee.selectOption(claim.employeeId);
    await this.date.fill(claim.date);
    await this.hours.fill(claim.hours);
    await this.type.selectOption(claim.type);
    if (claim.note !== undefined) {
      await this.note.fill(claim.note);
    }
    await this.submitButton.click();
  }

  async submit(claim: ClaimDetails): Promise<void> {
    await this.submitClaim(claim);
  }
}
