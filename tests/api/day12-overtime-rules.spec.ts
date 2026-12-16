import { test, expect, type APIRequestContext } from '@playwright/test';

type ClaimInput = {
    employeeId?: string;
    date?: string;
    hours?: number;
    type?: string;
};

const authHeaders = (token: string) => ({ Authorization: `Bearer ${token}` });

async function getToken(request: APIRequestContext, username: string): Promise<string> {
    const response = await request.post('/api/auth/login', {
        data: { username, password: 'Train#2026' },
    });
    expect(response.status(), `Login for ${username}`).toBe(200);
    const body: unknown = await response.json();
    if (
        typeof body !== 'object' ||
        body === null ||
        !('token' in body) ||
        typeof body.token !== 'string'
    ) {
        throw new Error(`Login response for ${username} did not include a token`);
    }
    return body.token;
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

function offsetDate(today: string, days: number): string {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

function createClaim(request: APIRequestContext, token: string, data: ClaimInput) {
    return request.post('/api/overtime-claims', {
        headers: authHeaders(token),
        data,
    });
}

test.beforeEach(async ({ request }) => {
    const response = await request.post('/api/test/reset');
    expect(response.status()).toBe(204);
});

const hourCases = [
    { id: 'H-01', hours: 0, expectedStatus: 400 },
    { id: 'H-02', hours: 0.5, expectedStatus: 201 },
    { id: 'H-03', hours: 1, expectedStatus: 201 },
    { id: 'H-04', hours: 1.25, expectedStatus: 400 },
    { id: 'H-05', hours: 12, expectedStatus: 201 },
    { id: 'H-06', hours: 12.5, expectedStatus: 400, defectReport: 'defects/BUG-006-claim-accepts-more-than-12-hours.md' },
];

for (const row of hourCases) {
    test(`${row.id}: ${row.hours} hours -> HTTP ${row.expectedStatus}`, async ({ request }) => {
        if ('defectReport' in row) test.fail(true, row.defectReport);
        const token = await getToken(request, 'ana.admin');
        const today = await getToday(request);
        const response = await createClaim(request, token, {
            employeeId: 'E101',
            date: today,
            hours: row.hours,
            type: 'Regular',
        });
        expect(response.status()).toBe(row.expectedStatus);
    });
}

const dateCases = [
    { id: 'D-01', label: 'T-30 days', date: (today: string) => offsetDate(today, -30), expectedStatus: 201 },
    { id: 'D-02', label: 'T-31 days', date: (today: string) => offsetDate(today, -31), expectedStatus: 400 },
    { id: 'D-03', label: 'today (T)', date: (today: string) => today, expectedStatus: 201 },
    { id: 'D-04', label: 'T+1 day', date: (today: string) => offsetDate(today, 1), expectedStatus: 400 },
    { id: 'D-05', label: 'malformed 2026-02-30', date: (_today: string) => '2026-02-30', expectedStatus: 400 },
];

for (const row of dateCases) {
    test(`${row.id}: ${row.label} -> HTTP ${row.expectedStatus}`, async ({ request }) => {
        const token = await getToken(request, 'ana.admin');
        const today = await getToday(request);
        const response = await createClaim(request, token, {
            employeeId: 'E101',
            date: row.date(today),
            hours: 2,
            type: 'Regular',
        });
        expect(response.status()).toBe(row.expectedStatus);
    });
}

const hireDateCases = [
    { id: 'HD-01', label: 'on hire date H (T-10)', dateOffset: -10, expectedStatus: 201 },
    { id: 'HD-02', label: 'one day before hire date H-1', dateOffset: -11, expectedStatus: 400 },
];

for (const row of hireDateCases) {
    test(`${row.id}: E107 ${row.label} -> HTTP ${row.expectedStatus}`, async ({ request }) => {
        const token = await getToken(request, 'ana.admin');
        const today = await getToday(request);
        const response = await createClaim(request, token, {
            employeeId: 'E107',
            date: offsetDate(today, row.dateOffset),
            hours: 2,
            type: 'Regular',
        });
        expect(response.status()).toBe(row.expectedStatus);
    });
}

const monthlyCapCases = [
    { id: 'MC-01', input: 'E104 existing 36h + 3.5h = 39.5h', employeeId: 'E104', hours: 3.5, expectedStatus: 201 },
    { id: 'MC-02', input: 'E104 existing 36h + 4h = 40h', employeeId: 'E104', hours: 4, expectedStatus: 201, smoke: true },
    { id: 'MC-03', input: 'E104 existing 36h + 4.5h = 40.5h', employeeId: 'E104', hours: 4.5, expectedStatus: 422, smoke: true },
    { id: 'MC-04', input: 'E104 at 40h + 0.5h', employeeId: 'E104', hours: 0.5, expectedStatus: 422, setup: 'reach-40', defectReport: 'defects/BUG-009-monthly-cap-ignores-submitted-claims.md' },
    { id: 'MC-05', input: 'E104 at 39.5h + 0.5h = 40h', employeeId: 'E104', hours: 0.5, expectedStatus: 201, setup: 'reach-39.5' },
    { id: 'MC-06', input: 'E105 submitted 36h + rejected 4h + 0.5h = 36.5h', employeeId: 'E105', hours: 0.5, expectedStatus: 201, setup: 'reject-submitted' },
];

for (const row of monthlyCapCases) {
    const smokeTag = row.smoke ? ' @smoke' : '';
    test(`${row.id}: ${row.input} -> HTTP ${row.expectedStatus}${smokeTag}`, async ({ request }) => {
        if ('defectReport' in row) test.fail(true, row.defectReport);
        const anaToken = await getToken(request, 'ana.admin');
        const today = await getToday(request);

        if (row.setup === 'reach-40' || row.setup === 'reach-39.5') {
            const setupHours = row.setup === 'reach-40' ? 4 : 3.5;
            const setupResponse = await createClaim(request, anaToken, {
                employeeId: 'E104',
                date: today,
                hours: setupHours,
                type: 'Regular',
            });
            expect(setupResponse.status()).toBe(201);
        }

        if (row.setup === 'reject-submitted') {
            const benToken = await getToken(request, 'ben.admin');
            const setupResponse = await createClaim(request, anaToken, {
                employeeId: 'E105',
                date: today,
                hours: 4,
                type: 'Regular',
            });
            expect(setupResponse.status()).toBe(201);
            const setupClaim: { id: string } = await setupResponse.json();
            const rejectResponse = await request.post(`/api/overtime-claims/${setupClaim.id}/reject`, {
                headers: authHeaders(benToken),
                data: { reason: 'Rejected for cap test' },
            });
            expect(rejectResponse.status()).toBe(200);
        }

        const response = await createClaim(request, anaToken, {
            employeeId: row.employeeId,
            date: today,
            hours: row.hours,
            type: 'Regular',
        });
        expect(response.status()).toBe(row.expectedStatus);
    });
}

const otherRuleCases = [
    { id: 'EP-01', input: 'unknown employee E999', employeeId: 'E999', expectedStatus: 404 },
    { id: 'EP-02', input: 'terminated employee E106', employeeId: 'E106', expectedStatus: 422 },
    { id: 'EP-03', input: 'unsupported type NightShift', employeeId: 'E101', type: 'NightShift', expectedStatus: 400, defectReport: 'defects/BUG-007-unsupported-claim-type-returns-500.md' },
];

for (const row of otherRuleCases) {
    test(`${row.id}: ${row.input} -> HTTP ${row.expectedStatus}`, async ({ request }) => {
        if ('defectReport' in row) test.fail(true, row.defectReport);
        const token = await getToken(request, 'ana.admin');
        const today = await getToday(request);
        const response = await createClaim(request, token, {
            employeeId: row.employeeId,
            date: today,
            hours: 2,
            type: row.type ?? 'Regular',
        });
        expect(response.status()).toBe(row.expectedStatus);
    });
}

const authenticationCases = [
    { id: 'EG-01', input: 'invalid bearer token', expectedStatus: 401, defectReport: 'defects/BUG-002-invalid-token-returns-500.md' },
];

for (const row of authenticationCases) {
    test(`${row.id}: ${row.input} -> HTTP ${row.expectedStatus}`, async ({ request }) => {
        test.fail(true, row.defectReport);
        const response = await request.get('/api/me', {
            headers: authHeaders('not-a-valid-token'),
        });
        expect(response.status()).toBe(row.expectedStatus);
    });
}

const approvalCases = [
    { id: 'R1', input: 'C1 admin reads C2 claim OT-5012', username: 'ana.admin', method: 'GET', path: '/api/overtime-claims/OT-5012', expectedStatus: 404, smoke: true, defectReport: 'defects/BUG-004-cross-company-claim-lookup.md' },
    { id: 'R2', input: 'Viewer approves same-company claim OT-5001', username: 'vic.viewer', method: 'POST', path: '/api/overtime-claims/OT-5001/approve', expectedStatus: 403, defectReport: 'defects/BUG-003-viewer-can-approve-claims.md' },
    { id: 'R3', input: 'creator approves own claim OT-5001', username: 'ana.admin', method: 'POST', path: '/api/overtime-claims/OT-5001/approve', expectedStatus: 403, smoke: true, defectReport: 'defects/BUG-005-claim-creator-can-approve-own-claim.md' },
    { id: 'R4', input: 'second admin approves Submitted claim OT-5001', username: 'ben.admin', method: 'POST', path: '/api/overtime-claims/OT-5001/approve', expectedStatus: 200 },
    { id: 'R5', input: 'admin approves already Approved claim OT-5003', username: 'ben.admin', method: 'POST', path: '/api/overtime-claims/OT-5003/approve', expectedStatus: 409 },
];

for (const row of approvalCases) {
    const smokeTag = row.smoke ? ' @smoke' : '';
    test(`${row.id}: ${row.input} -> HTTP ${row.expectedStatus}${smokeTag}`, async ({ request }) => {
        if ('defectReport' in row) test.fail(true, row.defectReport);
        const token = await getToken(request, row.username);
        const response = row.method === 'GET'
            ? await request.get(row.path, { headers: authHeaders(token) })
            : await request.post(row.path, { headers: authHeaders(token) });
        expect(response.status()).toBe(row.expectedStatus);
    });
}

const amountCases = [
    { id: 'AM-01', employeeId: 'E101', rate: 95, type: 'Regular', multiplier: 1.25, expectedAmount: 237.5 },
    { id: 'AM-02', employeeId: 'E104', rate: 88.75, type: 'Regular', multiplier: 1.25, expectedAmount: 221.88, smoke: true },
    { id: 'AM-03', employeeId: 'E101', rate: 95, type: 'RestDay', multiplier: 1.3, expectedAmount: 247, defectReport: 'defects/BUG-008-rest-day-amount-uses-wrong-multiplier.md' },
    { id: 'AM-04', employeeId: 'E104', rate: 88.75, type: 'RestDay', multiplier: 1.3, expectedAmount: 230.75, defectReport: 'defects/BUG-008-rest-day-amount-uses-wrong-multiplier.md' },
    { id: 'AM-05', employeeId: 'E101', rate: 95, type: 'Holiday', multiplier: 2, expectedAmount: 380 },
    { id: 'AM-06', employeeId: 'E104', rate: 88.75, type: 'Holiday', multiplier: 2, expectedAmount: 355 },
];

for (const row of amountCases) {
    const smokeTag = row.smoke ? ' @smoke' : '';
    test(`${row.id}: ${row.employeeId} at ₱${row.rate}/h, 2h ${row.type} -> ₱${row.expectedAmount.toFixed(2)}${smokeTag}`, async ({ request }) => {
        if ('defectReport' in row) test.fail(true, row.defectReport);
        const token = await getToken(request, 'ana.admin');
        const today = await getToday(request);
        const response = await createClaim(request, token, {
            employeeId: row.employeeId,
            date: today,
            hours: 2,
            type: row.type,
        });
        expect(response.status()).toBe(201);
        const claim: { amount: number } = await response.json();
        expect(claim.amount).toBe(row.expectedAmount);
    });
}