import { existsSync } from 'node:fs';
import { test, expect, type APIRequestContext } from '@playwright/test';
import { getToken } from './helpers.ts';

const authHeaders = (token: string) => ({ Authorization: `Bearer ${token}` });
const defectReports = {
  invalidToken: 'defects/BUG-002-invalid-token-returns-500.md',
  viewerApproval: 'defects/BUG-003-viewer-can-approve-claims.md',
  crossCompanyClaim: 'defects/BUG-004-cross-company-claim-lookup.md',
  selfApproval: 'defects/BUG-005-claim-creator-can-approve-own-claim.md',
  hoursLimit: 'defects/BUG-006-claim-accepts-more-than-12-hours.md',
  unsupportedType: 'defects/BUG-007-unsupported-claim-type-returns-500.md',
  restDayMultiplier: 'defects/BUG-008-rest-day-amount-uses-wrong-multiplier.md',
} as const;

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

function createClaim(request: APIRequestContext, token: string, data: ClaimInput) {
  return request.post('/api/overtime-claims', {
    headers: authHeaders(token),
    data,
  });
}

async function expectClaimStatus(
  request: APIRequestContext,
  data: ClaimInput,
  expectedStatus: number,
): Promise<void> {
  const token = await getToken(request, 'ana.admin');
  const response = await createClaim(request, token, data);
  expect(response.status()).toBe(expectedStatus);
}

test.beforeEach(async ({ request }) => {
  const reset = await request.post('/api/test/reset');
  expect(reset.status()).toBe(204);
});

test.describe('authentication, authorization, and company isolation', () => {
  test('rejects requests without a token', async ({ request }) => {
    const response = await request.get('/api/me');
    expect(response.status()).toBe(401);
  });

  test('a Viewer cannot create claims', async ({ request }) => {
    const token = await getToken(request, 'vic.viewer');
    const today = await getToday(request);
    const response = await createClaim(request, token, {
      employeeId: 'E101',
      date: today,
      hours: 2,
      type: 'Regular',
    });
    expect(response.status()).toBe(403);
  });

  test('a Viewer cannot reject claims', async ({ request }) => {
    const token = await getToken(request, 'vic.viewer');
    const response = await request.post('/api/overtime-claims/OT-5002/reject', {
      headers: authHeaders(token),
      data: { reason: 'Not authorized' },
    });
    expect(response.status()).toBe(403);
  });

  test('a Viewer cannot pay claims', async ({ request }) => {
    const token = await getToken(request, 'vic.viewer');
    const response = await request.post('/api/overtime-claims/OT-5003/pay', {
      headers: authHeaders(token),
    });
    expect(response.status()).toBe(403);
  });

  test('a Viewer can read claims', async ({ request }) => {
    const token = await getToken(request, 'vic.viewer');
    const response = await request.get('/api/overtime-claims', {
      headers: authHeaders(token),
    });
    expect(response.status()).toBe(200);
  });

  test('a company admin can read an employee in their company', async ({ request }) => {
    const token = await getToken(request, 'ana.admin');
    const response = await request.get('/api/employees/E101', {
      headers: authHeaders(token),
    });
    expect(response.status()).toBe(200);
  });

  test('a company admin cannot read another company employee', async ({ request }) => {
    const token = await getToken(request, 'ana.admin');
    const response = await request.get('/api/employees/E201', {
      headers: authHeaders(token),
    });
    expect(response.status()).toBe(404);
  });

  test('a company admin cannot create a claim for another company employee', async ({ request }) => {
    const token = await getToken(request, 'ana.admin');
    const today = await getToday(request);
    const response = await createClaim(request, token, {
      employeeId: 'E201',
      date: today,
      hours: 2,
      type: 'Regular',
    });
    expect(response.status()).toBe(404);
  });

  test('a company admin can read their company claim', async ({ request }) => {
    const token = await getToken(request, 'ana.admin');
    const response = await request.get('/api/overtime-claims/OT-5001', {
      headers: authHeaders(token),
    });
    expect(response.status()).toBe(200);
  });

  test("claim lists contain only the admin's company claims", async ({ request }) => {
    const token = await getToken(request, 'ana.admin');
    const response = await request.get('/api/overtime-claims', {
      headers: authHeaders(token),
    });
    expect(response.status()).toBe(200);
    const claims: { companyId: string; id: string }[] = await response.json();
    expect(claims.every((claim) => claim.companyId === 'C1')).toBe(true);
    expect(claims.some((claim) => claim.id === 'OT-5012')).toBe(false);
  });

  test('a creator cannot reject their own claim', async ({ request }) => {
    const token = await getToken(request, 'ana.admin');
    const response = await request.post('/api/overtime-claims/OT-5001/reject', {
      headers: authHeaders(token),
      data: { reason: 'Own claim' },
    });
    expect(response.status()).toBe(403);
  });

  test('another creator cannot reject their own claim', async ({ request }) => {
    const token = await getToken(request, 'ben.admin');
    const response = await request.post('/api/overtime-claims/OT-5002/reject', {
      headers: authHeaders(token),
      data: { reason: 'Own claim' },
    });
    expect(response.status()).toBe(403);
  });
});

test.describe('claim input validation controls', () => {
  test('accepts the minimum valid hours', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      employeeId: 'E101',
      date: today,
      hours: 0.5,
      type: 'Regular',
    }, 201);
  });

  test('accepts the maximum valid hours', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      employeeId: 'E101',
      date: today,
      hours: 12,
      type: 'Regular',
    }, 201);
  });

  test('rejects zero hours', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      employeeId: 'E101',
      date: today,
      hours: 0,
      type: 'Regular',
    }, 400);
  });

  test('rejects hours below the minimum', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      employeeId: 'E101',
      date: today,
      hours: 0.4,
      type: 'Regular',
    }, 400);
  });

  test('rejects hours outside half-hour increments', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      employeeId: 'E101',
      date: today,
      hours: 1.25,
      type: 'Regular',
    }, 400);
  });

  test('accepts today as a claim date', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      employeeId: 'E101',
      date: today,
      hours: 2,
      type: 'Regular',
    }, 201);
  });

  test('accepts a claim dated 30 days ago', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      employeeId: 'E101',
      date: offsetDate(today, -30),
      hours: 2,
      type: 'Regular',
    }, 201);
  });

  test('accepts a claim on the employee hire date', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      employeeId: 'E107',
      date: offsetDate(today, -10),
      hours: 2,
      type: 'Regular',
    }, 201);
  });

  test('rejects a malformed claim date', async ({ request }) => {
    await expectClaimStatus(request, {
      employeeId: 'E101',
      date: 'not-a-date',
      hours: 2,
      type: 'Regular',
    }, 400);
  });

  test('rejects a future claim date', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      employeeId: 'E101',
      date: offsetDate(today, 1),
      hours: 2,
      type: 'Regular',
    }, 400);
  });

  test('rejects a claim dated 31 days ago', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      employeeId: 'E101',
      date: offsetDate(today, -31),
      hours: 2,
      type: 'Regular',
    }, 400);
  });

  test('rejects a claim dated before the employee hire date', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      employeeId: 'E107',
      date: offsetDate(today, -11),
      hours: 2,
      type: 'Regular',
    }, 400);
  });

  test('rejects a claim without an employee ID', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      date: today,
      hours: 2,
      type: 'Regular',
    }, 400);
  });

  test('returns not found for an unknown employee', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      employeeId: 'E999',
      date: today,
      hours: 2,
      type: 'Regular',
    }, 404);
  });

  test('rejects claims for a terminated employee', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      employeeId: 'E106',
      date: today,
      hours: 2,
      type: 'Regular',
    }, 422);
  });

  test('rejects a claim without a type', async ({ request }) => {
    const today = await getToday(request);
    await expectClaimStatus(request, {
      employeeId: 'E101',
      date: today,
      hours: 2,
    }, 400);
  });
});

test.describe('reported API defects (expected failures)', () => {
  test.beforeAll(() => {
    for (const reportPath of Object.values(defectReports)) {
      const reportUrl = new URL(`../../${reportPath}`, import.meta.url);
      expect(existsSync(reportUrl), `Defect report does not exist: ${reportPath}`).toBe(true);
    }
  });

  test('rejects an invalid bearer token with 401', async ({ request }) => {
    test.fail(true, defectReports.invalidToken);
    const response = await request.get('/api/me', {
      headers: authHeaders('not-a-valid-token'),
    });
    expect(response.status()).toBe(401);
  });

  test('a Viewer cannot approve a claim', async ({ request }) => {
    test.fail(true, defectReports.viewerApproval);
    const token = await getToken(request, 'vic.viewer');
    const response = await request.post('/api/overtime-claims/OT-5001/approve', {
      headers: authHeaders(token),
    });
    expect(response.status()).toBe(403);
  });

  test('a company admin cannot retrieve another company claim', async ({ request }) => {
    test.fail(true, defectReports.crossCompanyClaim);
    const token = await getToken(request, 'ana.admin');
    const response = await request.get('/api/overtime-claims/OT-5012', {
      headers: authHeaders(token),
    });
    expect(response.status()).toBe(404);
  });

  test('a claim creator cannot approve their own claim', async ({ request }) => {
    test.fail(true, defectReports.selfApproval);
    const token = await getToken(request, 'ana.admin');
    const response = await request.post('/api/overtime-claims/OT-5001/approve', {
      headers: authHeaders(token),
    });
    expect(response.status()).toBe(403);
  });

  test('rejects claim hours above the maximum with 400', async ({ request }) => {
    test.fail(true, defectReports.hoursLimit);
    const today = await getToday(request);
    const token = await getToken(request, 'ana.admin');
    const response = await createClaim(request, token, {
      employeeId: 'E101',
      date: today,
      hours: 12.5,
      type: 'Regular',
    });
    expect(response.status()).toBe(400);
  });

  test('rejects an unsupported claim type with 400', async ({ request }) => {
    test.fail(true, defectReports.unsupportedType);
    const today = await getToday(request);
    const token = await getToken(request, 'ana.admin');
    const response = await createClaim(request, token, {
      employeeId: 'E101',
      date: today,
      hours: 2,
      type: 'Overtime',
    });
    expect(response.status()).toBe(400);
  });

  test('calculates the RestDay amount using the 1.30 multiplier', async ({ request }) => {
    test.fail(true, defectReports.restDayMultiplier);
    const today = await getToday(request);
    const token = await getToken(request, 'ana.admin');
    const response = await createClaim(request, token, {
      employeeId: 'E101',
      date: today,
      hours: 2,
      type: 'RestDay',
    });
    expect(response.status()).toBe(201);
    expect((await response.json()).amount).toBe(247);
  });
});

test.describe('verified Regular and Holiday claim amounts', () => {
  test('calculates the Regular amount correctly', async ({ request }) => {
    const today = await getToday(request);
    const token = await getToken(request, 'ana.admin');
    const response = await createClaim(request, token, {
      employeeId: 'E101',
      date: today,
      hours: 0.5,
      type: 'Regular',
    });
    expect(response.status()).toBe(201);
    expect((await response.json()).amount).toBe(59.38);
  });

  test('calculates the Holiday amount correctly', async ({ request }) => {
    const today = await getToday(request);
    const token = await getToken(request, 'ana.admin');
    const response = await createClaim(request, token, {
      employeeId: 'E101',
      date: today,
      hours: 2,
      type: 'Holiday',
    });
    expect(response.status()).toBe(201);
    expect((await response.json()).amount).toBe(380);
  });
});

test('counts Approved and Paid claims toward the monthly cap', async ({ request }) => {
  const today = await getToday(request);
  const response = await createClaim(request, await getToken(request, 'ana.admin'), {
    employeeId: 'E104',
    date: today,
    hours: 4.5,
    type: 'Regular',
  });
  expect(response.status()).toBe(422);
});

test('does not count Rejected claims toward the monthly cap', async ({ request }) => {
  const today = await getToday(request);
  const anaToken = await getToken(request, 'ana.admin');
  const benToken = await getToken(request, 'ben.admin');
  const reaches40 = await createClaim(request, anaToken, {
    employeeId: 'E104',
    date: today,
    hours: 4,
    type: 'Regular',
  });
  expect(reaches40.status()).toBe(201);
  const reaches40Body = await reaches40.json();

  const rejectAtCap = await request.post(
    `/api/overtime-claims/${reaches40Body.id}/reject`,
    { headers: authHeaders(benToken), data: { reason: 'Rejected for cap test' } },
  );
  expect(rejectAtCap.status()).toBe(200);

  const afterRejected = await createClaim(request, anaToken, {
    employeeId: 'E104',
    date: today,
    hours: 4,
    type: 'Regular',
  });
  expect(afterRejected.status()).toBe(201);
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
  expect(paySubmitted.status()).toBe(409);

  const approve = await request.post(`${path}/approve`, { headers: benHeaders });
  expect(approve.status()).toBe(200);
  expect((await approve.json()).status).toBe('Approved');

  const approveAgain = await request.post(`${path}/approve`, { headers: benHeaders });
  expect(approveAgain.status()).toBe(409);

  const pay = await request.post(`${path}/pay`, { headers: benHeaders });
  expect(pay.status()).toBe(200);
  expect((await pay.json()).status).toBe('Paid');

  const payAgain = await request.post(`${path}/pay`, { headers: benHeaders });
  expect(payAgain.status()).toBe(409);

  const rejectPaid = await request.post(`${path}/reject`, {
    headers: benHeaders,
    data: { reason: 'Paid claims are final' },
  });
  expect(rejectPaid.status()).toBe(409);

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
  expect(missingReason.status()).toBe(400);

  const reject = await request.post(`${rejectedPath}/reject`, {
    headers: benHeaders,
    data: { reason: 'Insufficient details' },
  });
  expect(reject.status()).toBe(200);
  expect((await reject.json()).status).toBe('Rejected');

  for (const action of ['approve', 'reject', 'pay']) {
    const response = await request.post(`${rejectedPath}/${action}`, {
      headers: benHeaders,
      data: action === 'reject' ? { reason: 'Already rejected' } : undefined,
    });
    expect(response.status(), `${action} after rejection`).toBe(409);
  }
});
