import { expect, type APIRequestContext } from '@playwright/test';

const SANDBOX_PASSWORD = 'Train#2026';

export async function getToken(
  request: APIRequestContext,
  username: string,
): Promise<string> {
  const response = await request.post('/api/auth/login', {
    data: { username, password: SANDBOX_PASSWORD },
  });
  expect(response.status(), `Login failed for ${username}`).toBe(200);

  const body: unknown = await response.json();
  if (
    typeof body !== 'object' ||
    body === null ||
    !('token' in body) ||
    typeof body.token !== 'string' ||
    body.token.length === 0
  ) {
    throw new Error(`Login response for ${username} did not contain a token`);
  }

  return body.token;
}