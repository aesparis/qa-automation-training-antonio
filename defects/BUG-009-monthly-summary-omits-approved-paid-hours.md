# BUG-002: Monthly summary omits approved/paid overtime

## Environment

TallyPay sandbox API at `http://localhost:4020`.

## Reproduction

1. Reset the sandbox with `POST /api/test/reset`.
2. Sign in as `ana.admin`.
3. Request `GET /api/monthly-summary?month=<current YYYY-MM>`.
4. Read the row for employee E104 (Liza Ramos).

## Expected

The README seed data specifies that E104 has 36 approved/paid overtime hours this month. At ₱88.75/hour with the Regular 1.25 multiplier, the monthly amount should be ₱3,993.75.

## Actual

The API returned 24 hours and ₱2,662.50 for E104. The missing 12 hours account for ₱1,331.25 of the expected monthly total.

## Impact

Payroll reporting understates E104's approved/paid overtime by 12 hours and ₱1,331.25 for the month, which can lead to incorrect reconciliation or payment review.

## Severity

High: the monthly summary is a payroll-facing total and omits already approved or paid claims, so consumers may rely on materially incomplete figures.

## Evidence

`npm run test:legacy -- --reporter=json`: `tests-legacy/monthly-summary.spec.ts` expected `{ hours: 36, amount: 3993.75 }` but received `{ hours: 24, amount: 2662.5 }`. The acceptance expectation remains in the test as an expected failure.
