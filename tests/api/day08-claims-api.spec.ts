import { test, expect } from '@playwright/test';
import { getToken } from './helpers.js';

const authHeaders = (token: string) => ({ Authorization: `Bearer ${token}` });

test('creates, stores, approves, and pays a claim through the API', async ({ request }) => {
  const reset = await request.post('/api/test/reset');
  expect(reset.status()).toBe(204);

  const health = await request.get('/api/health');
  expect(health.status()).toBe(200);
  const { today } = (await health.json()) as { today: string };

  const creatorToken = await getToken(request, 'ana.admin');
  const approverToken = await getToken(request, 'ben.admin');
  const claimInput = {
    employeeId: 'E101',
    date: today,
    hours: 2,
    type: 'Regular',
    note: 'API test claim',
  };

  const createResponse = await request.post('/api/overtime-claims', {
    headers: authHeaders(creatorToken),
    data: claimInput,
  });
  expect(createResponse.status()).toBe(201);
  const created = await createResponse.json();
  expect(created).toMatchObject({
    companyId: 'C1',
    employeeId: claimInput.employeeId,
    employeeName: 'Maria Santos',
    date: today,
    hours: claimInput.hours,
    type: claimInput.type,
    amount: 237.5,
    status: 'Submitted',
    note: claimInput.note,
    createdBy: 'ana.admin',
    approvedBy: null,
    rejectedBy: null,
    rejectReason: null,
    createdAt: expect.any(String),
  });
  expect(created.id).toMatch(/^OT-\d+$/);
  const claimId = created.id as string;
  const claimPath = `/api/overtime-claims/${claimId}`;

  const storedResponse = await request.get(claimPath, {
    headers: authHeaders(creatorToken),
  });
  expect(storedResponse.status()).toBe(200);
  expect(await storedResponse.json()).toMatchObject({
    id: claimId,
    ...claimInput,
    amount: 237.5,
    status: 'Submitted',
    createdBy: 'ana.admin',
  });

  const payBeforeApproval = await request.post(`${claimPath}/pay`, {
    headers: authHeaders(approverToken),
  });
  expect(payBeforeApproval.status()).toBe(409);

  const approveResponse = await request.post(`${claimPath}/approve`, {
    headers: authHeaders(approverToken),
  });
  expect(approveResponse.status()).toBe(200);
  expect(await approveResponse.json()).toMatchObject({
    id: claimId,
    status: 'Approved',
    approvedBy: 'ben.admin',
  });

  const approveAgain = await request.post(`${claimPath}/approve`, {
    headers: authHeaders(approverToken),
  });
  expect(approveAgain.status()).toBe(409);

  const payResponse = await request.post(`${claimPath}/pay`, {
    headers: authHeaders(approverToken),
  });
  expect(payResponse.status()).toBe(200);
  expect(await payResponse.json()).toMatchObject({ id: claimId, status: 'Paid' });

  const paidClaimResponse = await request.get(claimPath, {
    headers: authHeaders(creatorToken),
  });
  expect(paidClaimResponse.status()).toBe(200);
  expect(await paidClaimResponse.json()).toMatchObject({ id: claimId, status: 'Paid' });

  const payAgain = await request.post(`${claimPath}/pay`, {
    headers: authHeaders(approverToken),
  });
  expect(payAgain.status()).toBe(409);

  const paidClaimsResponse = await request.get('/api/overtime-claims?status=Paid', {
    headers: authHeaders(creatorToken),
  });
  expect(paidClaimsResponse.status()).toBe(200);
  const paidClaims = await paidClaimsResponse.json();
  expect(paidClaims.some((claim: { id: string }) => claim.id === claimId)).toBe(true);
  expect(paidClaims.every((claim: { status: string }) => claim.status === 'Paid')).toBe(true);

  const submittedClaimsResponse = await request.get('/api/overtime-claims?status=Submitted', {
    headers: authHeaders(creatorToken),
  });
  expect(submittedClaimsResponse.status()).toBe(200);
  const submittedClaims = await submittedClaimsResponse.json();
  expect(submittedClaims.some((claim: { id: string }) => claim.id === claimId)).toBe(false);
  expect(submittedClaims.every((claim: { status: string }) => claim.status === 'Submitted')).toBe(true);
});