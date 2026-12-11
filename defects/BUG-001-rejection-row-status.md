# BUG-001: Rejected claim row displays Approved
# Environment: http://localhost:4020/
# Sandbox version: TallyPay Overtime sandbox v1.0.0 on http://localhost:4020  (today = 2026-12-10)

## Reproduction

1. Reset the sandbox data.
2. Sign in as `ben.admin`.
3. Reject `OT-5001` with a reason "Missing manager approval".
4. Click Confirm Reject button

## Expected

1. The claim row status displays `Rejected`, as specified in `sandbox/README.md` section 10.
2. A message "OT-5001 rejected" shows
3. GET request /api/overtime-claims/OT-5001 should show "Rejected" status

## Actual

1. Incorrect: The claim row status displays `Approved`.
2. Correct: A message "OT-5001 rejected" shows
3. Correct: GET request /api/overtime-claims/OT-5001 should show "Rejected" status (See screenshot in the evidence)
Test reference on tests/day06-claims-ui.spec.ts, line 53: test 'second admin rejects OT-5001 with a reason'
4. When the page is reloaded, the claim row status now displays "Rejected" which is the correct status

## Impact: Low - It is only a UI issue, it recovers when the page is reloaded.
## Severity: Low - Only a UI issue, the status in the database is correct and workaround is to reload the page.

## Evidence: Can be found in defects\evidence
