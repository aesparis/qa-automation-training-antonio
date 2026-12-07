# BUG-001: Rejected claim row displays Approved
# Environment: http://localhost:4020/
# Sandbox version: TallyPay Overtime sandbox v1.0.0 on http://localhost:4020  (today = 2026-12-07)

## Reproduction

1. Reset the sandbox data.
2. Sign in as `ben.admin`.
3. Reject `OT-5001` with a non-empty reason.

## Expected

The claim row status displays `Rejected`, as specified in `sandbox/README.md` section 10.

## Actual

The claim row status displays `Approved`.

## Severity: High

## Evidence: Can be found in https://workdrive.zoho.com/folder/drjku825e69db8bea4c41be8e7f74e709399b
