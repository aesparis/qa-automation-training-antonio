# BUG-004: Claim creators can approve their own claims
# Environment: http://localhost:4020/
# Sandbox version: TallyPay Overtime sandbox v1.0.0 on http://localhost:4020  (today = 2026-12-10)

**Area:** API authorization / claim workflow  
**Source:** `tests/api/day09-negative-authz.spec.ts` — `prevents a claim creator from approving or rejecting their own claim`

## Reproduction

1. Authenticate as `ana.admin` and send `POST /api/overtime-claims/OT-5001/approve` (OT-5001 was created by Ana).
2. Authenticate as `ben.admin` and send `POST /api/overtime-claims/OT-5002/approve` (OT-5002 was created by Ben).

## Expected

Both requests return **403 Forbidden**. A second Payroll Admin must approve a claim, per `sandbox/README.md` rule 6.

## Actual

Both requests return **200 OK** and approve the creator's own claim. The corresponding self-rejection requests return 403.

## Severity: High - it violates Rule #6 which needs a second admin to approve a claim

## Run

`npm test -- tests/api/day09-negative-authz.spec.ts`
