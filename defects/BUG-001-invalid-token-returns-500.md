# BUG-001: Invalid bearer token returns 500 instead of 401
# Environment: http://localhost:4020/
# Sandbox version: TallyPay Overtime sandbox v1.0.0 on http://localhost:4020  (today = 2026-12-10)

**Area:** API authentication  
**Source:** `tests/api/day09-negative-authz.spec.ts` — `requires a valid token`

## Reproduction

Send `GET /api/me` with `Authorization: Bearer not-a-valid-token`.

## Expected

Return **401 Unauthorized** for an invalid token, as specified in `sandbox/README.md` rule 6.

## Actual

Returns **500 Internal Server Error**. The missing-token control in the same test returns 401.

## Terminal Sandbox log line
TallyPay Overtime sandbox v1.0.0 on http://localhost:4020  (today = 2026-12-10)
POST /api/test/reset -> 204 (0 ms)
GET /api/me -> 401 (0 ms)
500: Cannot read properties of undefined (reading 'username')
GET /api/me -> 500 (1 ms)


## Severity: Critical - because the server returns an internal error

## Run

`npm test -- tests/api/day09-negative-authz.spec.ts` 