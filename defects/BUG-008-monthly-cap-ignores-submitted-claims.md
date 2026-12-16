# BUG-008: Monthly cap ignores Submitted claims
# Environment: http://localhost:4020/
# Sandbox version: TallyPay Overtime sandbox v1.0.0 on http://localhost:4020  (today = 2026-12-10)

**Area:** Monthly overtime cap  
**Source:** `tests/api/day09-negative-authz.spec.ts` — `enforces the monthly cap, counting submitted, approved and paid but not rejected claims`

## Reproduction

After reset, create claims for an employee already at 36 hours in the month:

- E104 has 36 hours in Approved/Paid claims.
- E105 has 36 hours in Submitted claims.

For either employee, submit 4 hours to reach exactly 40, then attempt an additional 0.5 hours.

## Expected

The 4-hour claim returns **201 Created**; the additional 0.5-hour claim returns **422 Unprocessable Entity**. Submitted, Approved, and Paid claims count toward the cap; Rejected claims do not (rule 5 of `sandbox/README.md`).

## Actual

The over-cap requests return **201 Created**. The implementation does not include Submitted claims in the monthly usage total.

## Severity: Medium - because the max hour claim is accepted only the over-cap hour is not accepted

## Run

`npm test -- tests/api/day09-negative-authz.spec.ts`
