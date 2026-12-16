# BUG-006: Claim creation accepts 12.5 hours
# Environment: http://localhost:4020/
# Sandbox version: TallyPay Overtime sandbox v1.0.0 on http://localhost:4020  (today = 2026-12-10)

**Area:** Claim validation  
**Source:** `tests/api/day09-negative-authz.spec.ts` — `validates claim hours, dates, employee status and type`

## Reproduction

Create a claim for an active employee using a valid date and type, with `hours: 12.5`.

## Expected

Return **400 Bad Request**. Rule 3 of `sandbox/README.md` sets the inclusive maximum to 12 hours. The 12-hour boundary control is accepted.

## Actual

Returns **201 Created** and accepts the 12.5-hour claim.

## Impact

The API accepts an overtime claim above the 12-hour limit, allowing an invalid claim and a higher amount than the business rule permits. If approved, it can also contribute to overtime beyond the monthly cap.

## Severity

**Medium** — The defect can cause excess payable hours and weaken validation, but the report covers a bounded input-validation case rather than a broad authorization or availability failure.

## Run

`npm test -- tests/api/day09-negative-authz.spec.ts`
