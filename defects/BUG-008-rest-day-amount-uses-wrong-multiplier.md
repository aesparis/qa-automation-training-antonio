# BUG-008: RestDay claims use the Regular multiplier
# Environment: http://localhost:4020/
# Sandbox version: TallyPay Overtime sandbox v1.0.0 on http://localhost:4020  (today = 2026-12-10)

**Area:** Claim amount calculation  
**Source:** `tests/api/day09-negative-authz.spec.ts` — `calculates claim amounts for each supported type`

## Reproduction

Create a RestDay claim for Maria Santos (E101, ₱95/hour) for 2 hours.

## Expected

Amount is **₱247.00**: `95 × 2 × 1.30`, per `sandbox/README.md` rule 4.

## Actual

Amount is **₱237.50**, which uses the Regular multiplier of 1.25. Regular and Holiday amount controls pass.

## Impact

Every affected `RestDay` claim is calculated using the lower Regular multiplier. In the reproduced example, the employee receives ₱237.50 instead of ₱247.00, an underpayment of ₱9.50; the discrepancy can accumulate across claims.

## Severity

**High** — This is a systematic payroll calculation error that can lead to incorrect employee payments for all affected RestDay claims.

## Run

`npm test -- tests/api/day09-negative-authz.spec.ts`
