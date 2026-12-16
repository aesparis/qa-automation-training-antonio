# BUG-004: Claim lookup exposes another company's claim
# Environment: http://localhost:4020/
# Sandbox version: TallyPay Overtime sandbox v1.0.0 on http://localhost:4020  (today = 2026-12-10)

**Area:** API company isolation  
**Source:** `tests/api/day09-negative-authz.spec.ts` — `isolates claims and employees by company`

## Reproduction

1. Authenticate as `ana.admin` from company C1.
2. Send `GET /api/overtime-claims/OT-5012`, where OT-5012 belongs to company C2.

## Expected

Return **404 Not Found**, as specified in `sandbox/README.md` rule 6.

## Actual

Returns **200 OK** with the C2 claim. The cross-company employee lookup and create controls in the same test return 404.

## Impact

A user in one company can read another company's claim, exposing cross-tenant payroll information such as employee, amount, date, and claim status. The report demonstrates unauthorized read access, not a cross-company claim modification.

## Severity

**High** — The defect breaks company-level data isolation and exposes sensitive payroll records across tenants.

## Evidence

Can be found at: defects\evidence\BUG-004-cross-company-claim-lookup.png

## Run

`npm test -- tests/api/day09-negative-authz.spec.ts`
