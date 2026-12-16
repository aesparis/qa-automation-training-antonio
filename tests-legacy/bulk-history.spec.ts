import { test, expect } from '@playwright/test';

test('claims list handles a long history (25 claims)', async ({ page, request }) => {
  const reset = await request.post('/api/test/reset');
  expect(reset.status()).toBe(204);
  const today = (await (await request.get('/api/health')).json()).today;

  const login = await request.post('/api/auth/login', {
    data: { username: 'ana.admin', password: 'Train#2026' },
  });
  expect(login.status()).toBe(200);
  const { token }: { token: string } = await login.json();
  const headers = { Authorization: `Bearer ${token}` };

  const initialClaimsResponse = await request.get('/api/overtime-claims', { headers });
  expect(initialClaimsResponse.status()).toBe(200);
  const initialClaims: unknown[] = await initialClaimsResponse.json();
  const createdClaimIds: string[] = [];
  for (let i = 0; i < 25; i++) {
    const response = await request.post('/api/overtime-claims', {
      headers,
      data: { employeeId: 'E103', date: today, hours: 0.5, type: 'Regular' },
    });
    expect(response.status()).toBe(201);
    const claim: { id: string } = await response.json();
    createdClaimIds.push(claim.id);
  }

  await page.goto('/');
  await page.getByLabel('Username').fill('ana.admin');
  await page.getByLabel('Password').fill('Train#2026');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.goto('/claims.html');
  await expect(page.getByRole('row')).toHaveCount(initialClaims.length + createdClaimIds.length + 1);
  for (const claimId of createdClaimIds) {
    await expect(page.getByRole('row').filter({ hasText: claimId })).toHaveCount(1);
  }
});
