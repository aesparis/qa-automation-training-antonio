# BUG-007: Unsupported claim type returns 500 instead of 400
# Environment: http://localhost:4020/
# Sandbox version: TallyPay Overtime sandbox v1.0.0 on http://localhost:4020  (today = 2026-12-10)

**Area:** Claim validation  
**Source:** `tests/api/day09-negative-authz.spec.ts` — `validates claim hours, dates, employee status and type`

## Reproduction

Create a claim with otherwise valid fields and `type: "Overtime"`.

## Expected

Return **400 Bad Request** for an unsupported type, as specified in `sandbox/README.md` rule 4.

## Actual

Returns **500 Internal Server Error** instead of a client-validation response.

## Terminal Sandbox log line
POST /api/test/reset -> 204 (0 ms)
POST /api/auth/login -> 200 (0 ms)
GET /api/health -> 200 (0 ms)
POST /api/overtime-claims -> 201 (1 ms)
POST /api/overtime-claims -> 201 (1 ms)
POST /api/overtime-claims -> 400 (0 ms)
POST /api/overtime-claims -> 400 (0 ms)
POST /api/overtime-claims -> 201 (0 ms)
POST /api/overtime-claims -> 400 (1 ms)
POST /api/overtime-claims -> 201 (0 ms)
POST /api/overtime-claims -> 201 (0 ms)
POST /api/overtime-claims -> 201 (0 ms)
POST /api/overtime-claims -> 400 (0 ms)
POST /api/overtime-claims -> 400 (0 ms)
POST /api/overtime-claims -> 400 (0 ms)
POST /api/overtime-claims -> 400 (0 ms)
POST /api/overtime-claims -> 400 (1 ms)
POST /api/overtime-claims -> 404 (0 ms)
POST /api/overtime-claims -> 422 (0 ms)
POST /api/overtime-claims -> 400 (1 ms)
500: multiplier lookup failed for type Overtime
POST /api/overtime-claims -> 500 (0 ms)


## Impact

An unsupported claim type is reported as an internal server failure instead of a client validation error. API clients cannot handle it as a correctable input problem, and the server records unnecessary error noise. The report does not show that an invalid claim is created.

## Severity

**Low** — The failure is limited to invalid type input and does not demonstrate bad claim data, unauthorized access, or disruption to valid requests; the incorrect 500 response still reduces diagnosability.

## Run

`npm test -- tests/api/day09-negative-authz.spec.ts`
