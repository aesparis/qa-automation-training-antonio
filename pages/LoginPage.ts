import type { Locator, Page } from '@playwright/test';

export class LoginPage {
  private readonly page: Page;
  readonly username: Locator;
  readonly password: Locator;
  readonly signInButton: Locator;
  readonly heading: Locator;
  readonly error: Locator;

  constructor(page: Page) {
    this.page = page;
    this.username = page.getByLabel('Username');
    this.password = page.getByLabel('Password');
    this.signInButton = page.getByRole('button', { name: 'Sign in' });
    this.heading = page.getByRole('heading', { name: 'Sign in' });
    this.error = page.getByRole('alert');
  }

  async login(username: string, password: string): Promise<void> {
    await this.page.goto('/');
    await this.username.fill(username);
    await this.password.fill(password);
    await this.signInButton.click();
  }
}
