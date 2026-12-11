# BUG-005: Claim creation accepts 12.5 hours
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

## Severity: High - because it accepted beyond the 12 hour boundary limit which could affect the claim amount

## Run

`npm test -- tests/api/day09-negative-authz.spec.ts`
