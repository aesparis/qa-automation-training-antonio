# HTTP Status Codes

| Code | Meaning | TallyPay request that returns it |
|---|---|---|
| 200 | OK — the request succeeded. | From Day 8: `GET /api/health`, `GET /api/overtime-claims/{claimId}`, valid `POST /api/overtime-claims/{claimId}/approve` or `/pay`, and filtered `GET /api/overtime-claims?status=Paid` or `?status=Submitted`. |
| 201 | Created — the request successfully created a resource, not updated one. | Day 8: `POST /api/overtime-claims` with a valid claim body. |
| 204 | No Content — the request succeeded and returns no response body. | Day 8 `beforeEach`: `POST /api/test/reset`. |
| 400 | Bad Request — the request contains invalid input. | README scenario: `POST /api/overtime-claims` with hours outside 0.5–12, or `POST /api/overtime-claims/{id}/reject` without a reason. |
| 401 | Unauthorized — authentication is missing or invalid. | README scenario: `GET /api/me` without a valid bearer token, or `POST /api/auth/login` with invalid credentials. |
| 403 | Forbidden — the user is authenticated but not allowed to perform the action. | README scenario: `POST /api/overtime-claims/OT-5001/approve` as `ana.admin`, who created OT-5001. |
| 404 | Not Found — the requested resource does not exist or is not visible to the user. | README scenario: `GET /api/overtime-claims/OT-5012` as a C1 user; OT-5012 belongs to C2. |
| 409 | Conflict — the requested action conflicts with the resource's current state. | Day 8: pay a `Submitted` claim, approve it a second time, or pay it a second time using `POST /api/overtime-claims/{claimId}/pay` or `/approve`. |
| 422 | Unprocessable Content — the input is validly formed but violates a business rule. | README scenario: `POST /api/overtime-claims` for terminated employee E106. |
| 500 | Internal Server Error — an unexpected server failure prevented the request from completing. | No deterministic request is specified in the README; 500 is only for an unexpected server failure. |
