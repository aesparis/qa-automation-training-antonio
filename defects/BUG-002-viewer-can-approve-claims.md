# BUG-002: Payroll Viewer can approve a claim
# Environment: http://localhost:4020/
# Sandbox version: TallyPay Overtime sandbox v1.0.0 on http://localhost:4020  (today = 2026-12-10)

**Area:** API authorization  
**Source:** `tests/api/day09-negative-authz.spec.ts` — `returns 403 for every claim mutation attempted by a Viewer`

## Reproduction

1. Authenticate as `vic.viewer`.
2. Send `POST /api/overtime-claims/OT-5001/approve` with the Viewer token.

## Expected

Return **403 Forbidden**. Payroll Viewers are read-only under `sandbox/README.md` rule 6.

## Actual

Returns **200 OK** and approves the claim. The other Viewer mutation checks in the test return 403; reading claims returns 200.

## Severity: High - because payroll viewer able to approve claim which supposed to be a read-only permission

## Run

`npm test -- tests/api/day09-negative-authz.spec.ts`