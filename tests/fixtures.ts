import { test as base, expect } from '@playwright/test';

const SANDBOX_PASSWORD = 'Train#2026';

interface LoginResponse {
  token: string;
  username: string;
  role: string;
  companyId: string;
  displayName: string;
}

interface TestFixtures {
  resetSandbox: void;
  loginAs: (username: string) => Promise<void>;
}

export const test = base.extend<TestFixtures>({
  resetSandbox: [
    async ({ request }, use) => {
      const response = await request.post('/api/test/reset');
      if (response.status() !== 204) {
        throw new Error(`Sandbox reset failed: received HTTP ${response.status()}`);
      }
      await use();
    },
    { auto: true },
  ],
  loginAs: async ({ page, request }, use) => {
    await use(async (username: string) => {
      const response = await request.post('/api/auth/login', {
        data: { username, password: SANDBOX_PASSWORD },
      });
      if (!response.ok()) {
        throw new Error(`API login failed for "${username}": received HTTP ${response.status()}`);
      }

      const session = (await response.json()) as LoginResponse;
      await page.addInitScript(
        ({ token, user }: { token: string; user: LoginResponse }) => {
          sessionStorage.setItem('tp_token', token);
          sessionStorage.setItem('tp_me', JSON.stringify(user));
        },
        { token: session.token, user: session },
      );
      await page.goto('/claims.html');
    });
  },
});

export { expect };
