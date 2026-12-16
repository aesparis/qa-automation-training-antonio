import { test, expect, type APIRequestContext } from '@playwright/test';
import { getToken } from './helpers.ts';

const authHeaders = (token: string) => ({ Authorization: `Bearer ${token}` });

interface ClaimInput {
  employeeId: string;
  date: string;
  hours: number;
  type: string;
  note: string;
}

async function getClaimInput(request: APIRequestContext): Promise<ClaimInput> {
  const health = await request.get('/api/health');
  expect(health.status()).toBe(200);
  const { today } = (await health.json()) as { today: string };

  return {
    employeeId: 'E104',
    date: today,
    hours: 4,
    type: 'Holiday',
    note: 'API test claim',
  };
}

async function createClaim(
  request: APIRequestContext,
  token: string,
  claimInput: ClaimInput,
): Promise<string> {
  const response = await request.post('/api/overtime-claims', {
    headers: authHeaders(token),
    data: claimInput,
  });
  expect(response.status()).toBe(201);
  const created: { id: string } = await response.json();
  expect(created.id).toMatch(/^OT-\d+$/);
  return created.id;
}

test.describe('overtime claims API', () => {
  test.beforeEach(async ({ request }) => {
    const reset = await request.post('/api/test/reset');
    expect(reset.status()).toBe(204);
  });

  test('creates a claim and returns its stored state', async ({ request }) => {
    const claimInput = await getClaimInput(request);
    const creatorToken = await getToken(request, 'ana.admin');
    const claimId = await createClaim(request, creatorToken, claimInput);

    const storedResponse = await request.get(`/api/overtime-claims/${claimId}`, {
      headers: authHeaders(creatorToken),
    });
    expect(storedResponse.status()).toBe(200);
    expect(await storedResponse.json()).toMatchObject({
      id: claimId,
      ...claimInput,
      employeeName: 'Liza Ramos',
      amount: 710.00, // 88.75/h x 4 h x 2.00 (Holiday)
      status: 'Submitted',
      createdBy: 'ana.admin',
      approvedBy: null,
      rejectedBy: null,
      rejectReason: null,
      createdAt: expect.any(String),
    });
  });

  test('a second admin approves and pays a claim, which is stored as Paid', async ({ request }) => {
    const claimInput = await getClaimInput(request);
    const creatorToken = await getToken(request, 'ana.admin');
    const approverToken = await getToken(request, 'ben.admin');
    const claimId = await createClaim(request, creatorToken, claimInput);
    const claimPath = `/api/overtime-claims/${claimId}`;

    const approveResponse = await request.post(`${claimPath}/approve`, {
      headers: authHeaders(approverToken),
    });
    expect(approveResponse.status()).toBe(200);
    expect(await approveResponse.json()).toMatchObject({
      id: claimId,
      status: 'Approved',
      approvedBy: 'ben.admin',
    });

    const payResponse = await request.post(`${claimPath}/pay`, {
      headers: authHeaders(approverToken),
    });
    expect(payResponse.status()).toBe(200);
    expect(await payResponse.json()).toMatchObject({ id: claimId, status: 'Paid' });

    const storedResponse = await request.get(claimPath, {
      headers: authHeaders(creatorToken),
    });
    expect(storedResponse.status()).toBe(200);
    expect(await storedResponse.json()).toMatchObject({ id: claimId, status: 'Paid' });
  });

  test('rejects invalid claim state moves with 409', async ({ request }) => {
    const claimInput = await getClaimInput(request);
    const creatorToken = await getToken(request, 'ana.admin');
    const approverToken = await getToken(request, 'ben.admin');
    const claimId = await createClaim(request, creatorToken, claimInput);
    const claimPath = `/api/overtime-claims/${claimId}`;
    const headers = authHeaders(approverToken);

    const payBeforeApproval = await request.post(`${claimPath}/pay`, { headers });
    expect(payBeforeApproval.status()).toBe(409);

    const approveResponse = await request.post(`${claimPath}/approve`, { headers });
    expect(approveResponse.status()).toBe(200);

    const approveAgain = await request.post(`${claimPath}/approve`, { headers });
    expect(approveAgain.status()).toBe(409);

    const payResponse = await request.post(`${claimPath}/pay`, { headers });
    expect(payResponse.status()).toBe(200);

    const payAgain = await request.post(`${claimPath}/pay`, { headers });
    expect(payAgain.status()).toBe(409);
  });

  test('filters claims by status', async ({ request }) => {
    const claimInput = await getClaimInput(request);
    const creatorToken = await getToken(request, 'ana.admin');
    const approverToken = await getToken(request, 'ben.admin');
    const paidClaimId = await createClaim(request, creatorToken, claimInput);
    const submittedClaimId = await createClaim(request, creatorToken, claimInput);

    const approveResponse = await request.post(`/api/overtime-claims/${paidClaimId}/approve`, {
      headers: authHeaders(approverToken),
    });
    expect(approveResponse.status()).toBe(200);
    const payResponse = await request.post(`/api/overtime-claims/${paidClaimId}/pay`, {
      headers: authHeaders(approverToken),
    });
    expect(payResponse.status()).toBe(200);

    const paidClaimsResponse = await request.get('/api/overtime-claims?status=Paid', {
      headers: authHeaders(creatorToken),
    });
    expect(paidClaimsResponse.status()).toBe(200);
    const paidClaims: { id: string; status: string }[] = await paidClaimsResponse.json();
    expect(paidClaims.some((claim) => claim.id === paidClaimId)).toBe(true);
    expect(paidClaims.every((claim) => claim.status === 'Paid')).toBe(true);

    const submittedClaimsResponse = await request.get('/api/overtime-claims?status=Submitted', {
      headers: authHeaders(creatorToken),
    });
    expect(submittedClaimsResponse.status()).toBe(200);
    const submittedClaims: { id: string; status: string }[] = await submittedClaimsResponse.json();
    expect(submittedClaims.some((claim) => claim.id === submittedClaimId)).toBe(true);
    expect(submittedClaims.some((claim) => claim.id === paidClaimId)).toBe(false);
    expect(submittedClaims.every((claim) => claim.status === 'Submitted')).toBe(true);
  });
});
