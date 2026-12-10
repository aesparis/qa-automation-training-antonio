import { test, expect, type APIRequestContext } from '@playwright/test';
import { getToken } from './helpers.ts';

const authHeaders = (token: string) => ({ Authorization: `Bearer ${token}` });

type ClaimInput = {
  employeeId?: string;
  date?: string;
  hours?: number;
  type?: string;
  note?: string;
};

function offsetDate(today: string, days: number): string {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function getToday(request: APIRequestContext): Promise<string> {
  const response = await request.get('/api/health');
  expect(response.status()).toBe(200);
  const body: unknown = await response.json();
  if (
    typeof body !== 'object' ||
    body === null ||
    !('today' in body) ||
    typeof body.today !== 'string'
  ) {
    throw new Error('Health response did not contain today');
  }
  return body.today;
}

function createClaim(
  request: APIRequestContext,
  token: string,
  data: ClaimInput,
) {
  return request.post('/api/overtime-claims', {
    headers: authHeaders(token),
    data,
  });
}

test.beforeEach(async ({ request }) => {
  const reset = await request.post('/api/test/reset');
  expect(reset.status()).toBe(204);
});

test('requires a valid token', async ({ request }) => {
  test.fail(true, 'defects/BUG-001-invalid-token-returns-500.md');
  const missingToken = await request.get('/api/me');
  expect.soft(missingToken.status()).toBe(401);

  const invalidToken = await request.get('/api/me', {
    headers: authHeaders('not-a-valid-token'),
  });
  expect.soft(invalidToken.status()).toBe(401);
});

test('returns 403 for every claim mutation attempted by a Viewer', async ({ request }) => {
  test.fail(true, 'defects/BUG-002-viewer-can-approve-claims.md');
  const today = await getToday(request);
  const viewerToken = await getToken(request, 'vic.viewer');
  const headers = authHeaders(viewerToken);

  const create = await request.post('/api/overtime-claims', {
    headers,
    data: { employeeId: 'E101', date: today, hours: 2, type: 'Regular' },
  });
  expect.soft(create.status()).toBe(403);

  const approve = await request.post('/api/overtime-claims/OT-5001/approve', { headers });
  expect.soft(approve.status()).toBe(403);

  const reject = await request.post('/api/overtime-claims/OT-5002/reject', {
    headers,
    data: { reason: 'Not authorized' },
  });
  expect.soft(reject.status()).toBe(403);

  const pay = await request.post('/api/overtime-claims/OT-5003/pay', { headers });
  expect.soft(pay.status()).toBe(403);

  const read = await request.get('/api/overtime-claims', { headers });
  expect(read.status()).toBe(200);
});

test('isolates claims and employees by company', async ({ request }) => {
  test.fail(true, 'defects/BUG-003-cross-company-claim-lookup.md');
  const anaToken = await getToken(request, 'ana.admin');
  const headers = authHeaders(anaToken);
  const today = await getToday(request);

  const ownEmployee = await request.get('/api/employees/E101', { headers });
  expect(ownEmployee.status()).toBe(200);

  const otherCompanyEmployee = await request.get('/api/employees/E201', { headers });
  expect.soft(otherCompanyEmployee.status()).toBe(404);

  const createForOtherCompanyEmployee = await createClaim(request, anaToken, {
    employeeId: 'E201',
    date: today,
    hours: 2,
    type: 'Regular',
  });
  expect.soft(createForOtherCompanyEmployee.status()).toBe(404);

  const ownClaim = await request.get('/api/overtime-claims/OT-5001', { headers });
  expect(ownClaim.status()).toBe(200);

  const otherCompanyClaim = await request.get('/api/overtime-claims/OT-5012', { headers });
  expect.soft(otherCompanyClaim.status()).toBe(404);

  const claimList = await request.get('/api/overtime-claims', { headers });
  expect(claimList.status()).toBe(200);
  const claims = await claimList.json();
  expect(claims.every((claim: { companyId: string }) => claim.companyId === 'C1')).toBe(true);
  expect(claims.some((claim: { id: string }) => claim.id === 'OT-5012')).toBe(false);
});

test('prevents a claim creator from approving or rejecting their own claim', async ({ request }) => {
  test.fail(true, 'defects/BUG-004-claim-creator-can-approve-own-claim.md');
  const anaToken = await getToken(request, 'ana.admin');
  const benToken = await getToken(request, 'ben.admin');

  const anaApprove = await request.post('/api/overtime-claims/OT-5001/approve', {
    headers: authHeaders(anaToken),
  });
  expect.soft(anaApprove.status()).toBe(403);

  const anaReject = await request.post('/api/overtime-claims/OT-5001/reject', {
    headers: authHeaders(anaToken),
    data: { reason: 'Own claim' },
  });
  expect.soft(anaReject.status()).toBe(403);

  const benApprove = await request.post('/api/overtime-claims/OT-5002/approve', {
    headers: authHeaders(benToken),
  });
  expect.soft(benApprove.status()).toBe(403);

  const benReject = await request.post('/api/overtime-claims/OT-5002/reject', {
    headers: authHeaders(benToken),
    data: { reason: 'Own claim' },
  });
  expect.soft(benReject.status()).toBe(403);
});

test('validates claim hours, dates, employee status and type', async ({ request }) => {
  test.fail(true, 'defects/BUG-005-invalid-claim-data.md');
  const token = await getToken(request, 'ana.admin');
  const today = await getToday(request);
  const base: ClaimInput = { employeeId: 'E101', date: today, hours: 2, type: 'Regular' };

  for (const hours of [0.5, 12]) {
    const response = await createClaim(request, token, { ...base, hours });
    expect.soft(response.status(), `${hours} hours should be accepted`).toBe(201);
  }

  for (const hours of [0, 0.4, 12.5, 1.25]) {
    const response = await createClaim(request, token, { ...base, hours });
    expect.soft(response.status(), `${hours} hours should be rejected`).toBe(400);
  }

  const day30 = offsetDate(today, -30);
  const day31 = offsetDate(today, -31);
  const tomorrow = offsetDate(today, 1);
  const hireDate = offsetDate(today, -10);
  const beforeHireDate = offsetDate(today, -11);

  for (const date of [today, day30, hireDate]) {
    const employeeId = date === hireDate ? 'E107' : 'E101';
    const response = await createClaim(request, token, { ...base, employeeId, date });
    expect.soft(response.status(), `${date} should be accepted`).toBe(201);
  }

  const invalidDates: Array<[string, string]> = [
    ['malformed date', 'not-a-date'],
    ['future date', tomorrow],
    ['31 days ago', day31],
    ['before hire date', beforeHireDate],
  ];
  for (const [label, date] of invalidDates) {
    const employeeId = label === 'before hire date' ? 'E107' : 'E101';
    const response = await createClaim(request, token, { ...base, employeeId, date });
    expect.soft(response.status(), `${label} should be rejected`).toBe(400);
  }

  const missingEmployee = await createClaim(request, token, { ...base, employeeId: undefined });
  expect.soft(missingEmployee.status()).toBe(400);

  const unknownEmployee = await createClaim(request, token, { ...base, employeeId: 'E999' });
  expect.soft(unknownEmployee.status()).toBe(404);

  const terminatedEmployee = await createClaim(request, token, { ...base, employeeId: 'E106' });
  expect.soft(terminatedEmployee.status()).toBe(422);

  const missingType = await createClaim(request, token, { ...base, type: undefined });
  expect.soft(missingType.status()).toBe(400);

  const invalidType = await createClaim(request, token, { ...base, type: 'Overtime' });
  expect.soft(invalidType.status()).toBe(400);
});

test('calculates claim amounts for each supported type', async ({ request }) => {
  test.fail(true, 'defects/BUG-006-claim-amount-calculation.md; defects/BUG-007-claim-type-calculation.md');
  const token = await getToken(request, 'ana.admin');
  const today = await getToday(request);
  const cases = [
    { type: 'Regular', hours: 0.5, amount: 59.38 },
    { type: 'RestDay', hours: 2, amount: 247 },
    { type: 'Holiday', hours: 2, amount: 380 },
  ];

  for (const claim of cases) {
    const response = await createClaim(request, token, {
      employeeId: 'E101',
      date: today,
      hours: claim.hours,
      type: claim.type,
    });
    expect.soft(response.status(), `${claim.type} claim status`).toBe(201);
    if (response.status() === 201) {
      const body = await response.json();
      expect.soft(body.amount, `${claim.type} amount`).toBe(claim.amount);
      expect.soft(body.status, `${claim.type} starts Submitted`).toBe('Submitted');
    }
  }
});

test('enforces the monthly cap, counting submitted, approved and paid but not rejected claims', async ({ request }) => {
  test.fail(true, 'defects/BUG-008-monthly-cap-enforcement.md');
  const anaToken = await getToken(request, 'ana.admin');
  const benToken = await getToken(request, 'ben.admin');
  const today = await getToday(request);

  const reaches40 = await createClaim(request, anaToken, {
    employeeId: 'E104',
    date: today,
    hours: 4,
    type: 'Regular',
  });
  expect.soft(reaches40.status()).toBe(201);
  const reaches40Body = reaches40.status() === 201 ? await reaches40.json() : null;

  const exceeds40 = await createClaim(request, anaToken, {
    employeeId: 'E104',
    date: today,
    hours: 0.5,
    type: 'Regular',
  });
  expect.soft(exceeds40.status()).toBe(422);

  if (reaches40Body !== null) {
    const rejectAtCap = await request.post(
      `/api/overtime-claims/${reaches40Body.id}/reject`,
      { headers: authHeaders(benToken), data: { reason: 'Rejected for cap test' } },
    );
    expect.soft(rejectAtCap.status()).toBe(200);

    const afterRejected = await createClaim(request, anaToken, {
      employeeId: 'E104',
      date: today,
      hours: 4,
      type: 'Regular',
    });
    expect.soft(afterRejected.status()).toBe(201);

    const exceedsAfterRejected = await createClaim(request, anaToken, {
      employeeId: 'E104',
      date: today,
      hours: 0.5,
      type: 'Regular',
    });
    expect.soft(exceedsAfterRejected.status()).toBe(422);
  }

  const reaches40WithSubmittedClaims = await createClaim(request, anaToken, {
    employeeId: 'E105',
    date: today,
    hours: 4,
    type: 'Regular',
  });
  expect.soft(reaches40WithSubmittedClaims.status()).toBe(201);

  const exceedsSubmittedCap = await createClaim(request, anaToken, {
    employeeId: 'E105',
    date: today,
    hours: 0.5,
    type: 'Regular',
  });
  expect.soft(exceedsSubmittedCap.status()).toBe(422);
});

test('enforces valid status transitions and requires a rejection reason', async ({ request }) => {
  const anaToken = await getToken(request, 'ana.admin');
  const benToken = await getToken(request, 'ben.admin');
  const today = await getToday(request);
  const claim = await createClaim(request, anaToken, {
    employeeId: 'E101',
    date: today,
    hours: 2,
    type: 'Regular',
  });
  expect(claim.status()).toBe(201);
  const claimId = (await claim.json()).id as string;
  const path = `/api/overtime-claims/${claimId}`;
  const benHeaders = authHeaders(benToken);

  const paySubmitted = await request.post(`${path}/pay`, { headers: benHeaders });
  expect.soft(paySubmitted.status()).toBe(409);

  const approve = await request.post(`${path}/approve`, { headers: benHeaders });
  expect.soft(approve.status()).toBe(200);
  if (approve.status() === 200) {
    expect.soft((await approve.json()).status).toBe('Approved');
  }

  const approveAgain = await request.post(`${path}/approve`, { headers: benHeaders });
  expect.soft(approveAgain.status()).toBe(409);

  const pay = await request.post(`${path}/pay`, { headers: benHeaders });
  expect.soft(pay.status()).toBe(200);
  if (pay.status() === 200) {
    expect.soft((await pay.json()).status).toBe('Paid');
  }

  const payAgain = await request.post(`${path}/pay`, { headers: benHeaders });
  expect.soft(payAgain.status()).toBe(409);

  const rejectPaid = await request.post(`${path}/reject`, {
    headers: benHeaders,
    data: { reason: 'Paid claims are final' },
  });
  expect.soft(rejectPaid.status()).toBe(409);

  const rejectedClaim = await createClaim(request, anaToken, {
    employeeId: 'E102',
    date: today,
    hours: 2,
    type: 'Regular',
  });
  expect(rejectedClaim.status()).toBe(201);
  const rejectedPath = `/api/overtime-claims/${(await rejectedClaim.json()).id}`;

  const missingReason = await request.post(`${rejectedPath}/reject`, {
    headers: benHeaders,
    data: { reason: '   ' },
  });
  expect.soft(missingReason.status()).toBe(400);

  const reject = await request.post(`${rejectedPath}/reject`, {
    headers: benHeaders,
    data: { reason: 'Insufficient details' },
  });
  expect.soft(reject.status()).toBe(200);
  if (reject.status() === 200) {
    expect.soft((await reject.json()).status).toBe('Rejected');
  }

  for (const action of ['approve', 'reject', 'pay']) {
    const response = await request.post(`${rejectedPath}/${action}`, {
      headers: benHeaders,
      data: action === 'reject' ? { reason: 'Already rejected' } : undefined,
    });
    expect.soft(response.status(), `${action} after rejection`).toBe(409);
  }
});
