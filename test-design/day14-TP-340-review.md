# TP-340 Bulk Approve - Requirement Review

## 1. Ambiguities and gaps

Assumptions should be confirmed with the product owner and API owner before implementation. The defaults below are the least surprising and safest starting point.

| # | Question | Why it matters / production risk | Proposed default |
|---|---|---|---|
| 1 | If one selected claim fails a rule, should the batch approve all valid claims, reject only the invalid claim, or roll back the whole batch? | An all-or-nothing rule prevents partial/accidental approval but may block a whole month-end run for one bad claim. Partial success can leave the approver unsure what happened unless the response is explicit. | Return partial success: approve valid, eligible claims; do not approve invalid claims; report each claim's outcome. Use 207 Multi-Status or 200 OK with explicit per-ID results if the API team's convention allows it. A complete rollback is not assumed. |
| 2 | What does "N claims approved" mean when some selections fail or have already been processed? | The UI could show success for claims that were not changed, mislead the approver, or hide failures. | Count only newly approved claims. The UI must show approved, skipped/failed, and not-found/unauthorized counts separately. |
| 3 | Can a Payroll Admin approve overtime claims they personally created? | Approving one's own work may bypass segregation of duties or existing single-approval conflict rules. | Reject a self-created claim and report it as `SELF_APPROVAL_NOT_ALLOWED`, regardless of the batch size. Confirm against the existing single-approval policy. |
| 4 | What should happen when a Viewer or another unauthorized role calls the bulk endpoint? | Missing server-side authorization could allow claims to be approved and an audit breach. | Return 403 Forbidden for an authenticated Viewer or role without approve permission. Do not disclose claim existence or partial data. |
| 5 | May an authenticated user provide claim IDs belonging to another company or outside their approved tenant scope? | Cross-company processing could expose payroll data or approve someone else's claims. | Reject each foreign or inaccessible ID as `OUTSIDE_APPROVER_SCOPE`; never return a claim from another company. Process no cross-company claim. |
| 6 | How should duplicate IDs in `ids` be handled? | Duplicate IDs could cause repeated approval attempts, misleading counts, or repeated audit events. | Deduplicate input while preserving the original position; treat the duplicate as a warning or return `DUPLICATE_ID` once. Approve the claim once and count it once. |
| 7 | Is `ids` allowed to be empty, null, or contain non-integer/non-UUID values, and what payload size is supported? | Malformed input may create 500 responses, denial of service, or ambiguous batches. | Reject empty/null arrays and invalid IDs with 400 Bad Request. Propose a configurable maximum of 100 IDs per request and reject 101+ as 400 with `MAX_BATCH_SIZE_EXCEEDED`. |
| 8 | What exact HTTP status and response body should describe full success, partial success, and all-failed? | The UI and automation need stable contracts. A generic 200 response makes failure modes easy to misread. | Use 200 OK for full success; 207 Multi-Status for partial success; 422 Unprocessable Entity for an all-failed valid batch. Include `approved`, `failed`, and `batch_id` plus an item with `id`, `status`, `code`, and `message` for every requested ID. |
| 9 | If a claim is already Approved, Rejected, or otherwise no longer Submitted, what happens? | Reprocessing stale selections can produce incorrect state changes or misleading success counts. | Include each ID once in the response: return `ALREADY_APPROVED`, `ALREADY_REJECTED`, or `INVALID_STATE` and make no state change. |
| 10 | How does bulk approval interact with the employee monthly overtime cap? | Approving could exceed the payroll period or company monthly limit and produce an incorrect payroll amount. | Recalculate and enforce the same monthly cap as single approval before each claim is committed. Reject only claims that would breach the cap with `MONTHLY_CAP_EXCEEDED`, while valid claims remain eligible for partial approval. |
| 11 | What happens when two admins approve the same claim or batch at the same time? | Double-processing could create duplicate audit entries or allow approval despite stale UI state. | Use a transaction/compare-and-set state check; the first valid approval wins and later requests return `ALREADY_APPROVED` or `CONCURRENTLY_APPROVED`. No claim may be approved twice. |
| 12 | What is required in the audit trail? | A missing approver, timestamp, or reason makes disputes and compliance investigations difficult. | Create one bulk operation record plus one claim-level outcome record containing operation ID, approver ID, company ID, claim ID, prior state, new state, timestamp, action source (`API`/`UI`), and failure code where applicable. |
| 13 | Can the UI mix eligible and ineligible claims in the selection, and should it pre-filter selections? | UI-only prevention can be bypassed; stale selections can arrive after state changes. | Disable checkboxes for non-Submitted rows and remove a stale selection immediately after refresh/state change. The API must independently validate every ID. |
| 14 | Is approval atomic per claim or per batch for downstream events and notifications? | Partial database commits or notifications may disagree with the API result. | Commit state and audit data as a single transaction per claim. The batch response is returned only after all eligible claim transactions finish; failed downstream notifications must not reverse an approved claim. |
| 15 | What happens if the claims list or API request changes while the bulk action is in progress? | Stale UI data can approve claims the user no longer intended to select. | The request ID list is authoritative. The UI must display a final submitted selection and confirmation count. Re-read state inside the approval transaction and return outcome per claim. |
| 16 | What wording and accessibility behavior are required for success, warning, and failure? | Ambiguous text or inaccessible feedback could cause a wrong operational decision. | Retain `"N claims approved"` only for full or partial success, followed by failure count. Use accessible live-region feedback and a dismissible per-claim error summary. |

## 2. Proposed acceptance criteria

### AC1 - Selection controls

**Given** a Payroll Admin opens the claims list for their authorized company  
**When** a claim is in `Submitted` state  
**Then** the row displays an enabled checkbox and can be added to the selection.

**Given** a row is in any state other than `Submitted`  
**When** the claims list renders it  
**Then** the row has no enabled checkbox and no enabled selection control.

**Given** one or more eligible rows are selected  
**When** the selection is displayed  
**Then** an enabled `Approve selected` action is shown.

**Given** no eligible row is selected  
**When** the selection is displayed  
**Then** `Approve selected` is disabled and no bulk API request is sent.

### AC2 - Authorization

**Given** an authenticated user is a Viewer or lacks bulk approval permission  
**When** they call `POST /api/overtime-claims/bulk-approve` with a valid ID list  
**Then** the API returns 403 Forbidden and changes no claim or audit state.

**Given** a Payroll Admin request includes only claims inside their authorized company and scope  
**When** the API processes the request  
**Then** the eligible claims may be approved.

**Given** a request includes one or more claims outside the approver's company or scope  
**When** the API processes the request  
**Then** it returns the foreign IDs as unauthorized/out-of-scope failures without approving or revealing claim details.

### AC3 - Batch processing

**Given** a valid batch containing only claims that pass every approval rule  
**When** the Payroll Admin confirms approval  
**Then** the API changes every claim from `Submitted` to `Approved`, creates one bulk operation record and one claim-level audit record per change, and returns 200 OK.

**Given** a batch contains both eligible claims and one or more claims that fail an approval rule  
**When** the API processes the batch  
**Then** eligible claims are approved and failed claims remain unchanged, with the response identifying every failure and a count of newly approved claims.

**Given** every claim in a valid batch fails or cannot be changed  
**When** the API processes the batch  
**Then** no claim state changes and the API returns 422 Unprocessable Entity with one outcome per requested claim.

**Given** a claim has changed from `Submitted` since it was selected  
**When** the batch is processed  
**Then** the API rejects it with `INVALID_STATE` and does not approve it.

### AC4 - Single-approval rules

**Given** a selected claim is self-created, would exceed the monthly overtime cap, or fails another single-approval rule  
**When** it is included in a bulk batch  
**Then** it receives the same failure rule/code as single approval and is not changed.

### AC5 - API contract and validation

`POST /api/overtime-claims/bulk-approve`

**Given** a request body is `{ "ids": [validClaimIds] }`  
**When** the number of IDs is within the configured maximum and all values are valid unique IDs  
**Then** the API processes the batch.

**Given** `ids` is empty, null, contains a non-ID value, or exceeds the batch maximum  
**When** the API receives the request  
**Then** it returns 400 Bad Request and changes no claims.

**Given** the ID list contains duplicates  
**When** the API receives the request  
**Then** it processes that claim once and returns one outcome for the unique claim ID, or rejects the request as 400 if the API convention is to disallow duplicate IDs. The implementation must document and test the selected behavior.

The response for any processed batch must include:

```json
{
  "batch_id": "operation-id",
  "approved": 0,
  "failed": 0,
  "results": [
    {
      "id": "claim-id",
      "status": "approved",
      "code": null,
      "message": "Claim approved"
    }
  ]
}
```

**Given** a partial-success batch  
**When** the UI receives the response  
**Then** it shows `"N claims approved"` plus the number and details of failed claims, rather than claiming that every selected claim succeeded.

### AC6 - Concurrency and audit

**Given** two admins submit overlapping approval requests  
**When** both requests target the same claim  
**Then** only the first valid transaction changes it and creates its audit record; the other request reports `ALREADY_APPROVED` or `CONCURRENTLY_APPROVED`.

**Given** an eligible claim is approved  
**When** the approval transaction completes  
**Then** its audit record identifies the bulk operation ID, approver, company, claim, source (`API` or `UI`), old state, new state, timestamp, and outcome.

## 3. Where each check belongs

| API test | UI test | Manual or exploratory |
|---|---|---|
| Verify only valid Submitted claims are changed and invalid states remain unchanged: **API** | Select two eligible Submitted rows and verify the success feedback and both states refresh correctly: **UI** | Explore month-end usability with 20-100 realistic claims and observe whether selection and feedback remain understandable: **Manual** |
| Verify partial success returns approved/failed counts and one result per ID: **API** | Mock or run a mixed batch and verify approved count plus the per-claim failure summary: **UI** | Assess whether the partial-success wording is clear enough for payroll operations: **Manual** |
| Verify a batch containing only invalid/stale claims returns all-failed 422 and changes nothing: **API** | Verify stale-selected claims are removed or shown as non-selected after refresh: **UI** | Investigate stale tabs and refresh timing during month-end activity: **Manual** |
| Verify Viewer/unauthorized role returns 403 and no claim changes: **API** | Hide or disable bulk approval for unauthorized UI roles and verify no action is available: **UI** | Exploratory role/route check, including direct bookmark or browser navigation: **Manual** |
| Verify IDs from another company or outside scope return scoped failures and disclose no foreign data: **API** | Verify the UI cannot expose foreign claims through pasted/stale IDs or filters: **UI** | Use test accounts and company switching to assess real-world tenant isolation: **Manual** |
| Verify duplicate IDs are deduplicated once or rejected consistently; no claim is counted twice: **API** | Verify duplicate selection cannot produce duplicate UI results or double counts: **UI** | Exploratory review of copy/paste or integration-generated selection payloads: **Manual** |
| Verify empty/null/invalid arrays and batch sizes above the limit return 400 without side effects: **API** | Verify disabled action and clear client validation for invalid/oversized selections: **UI** | Boundary and negative testing beyond the UI limit: **Manual** |
| Verify self-created claims receive the same conflict-of-interest rejection as single approval: **API** | Verify no misleading approval success is shown for a self-created claim in a mixed batch: **UI** | Review single-approval policy and interview domain experts for edge cases: **Manual** |
| Verify monthly cap and every single-approval rule are enforced per claim before state change: **API** | Verify failure details identify a cap or rule failure for the affected claim: **UI** | Validate cap interpretation against payroll policy examples and year/period boundaries: **Manual** |
| Verify concurrent requests approve a claim once and the loser reports an already-approved/concurrency code: **API** | Verify two browser/admin sessions do not show conflicting success and stale state: **UI** | Exploratory concurrency with synchronized browser/API actions and network delay: **Manual** |
| Verify audit operation and claim-level records contain required fields and one record per actual state change: **API** | Verify successful bulk action provides a traceable operation link or visible confirmation ID where required: **UI** | Review audit records with compliance or operations for retention, privacy, and readability: **Manual** |
| Verify malformed input never returns 500 and no transaction is partially committed: **API** | Verify UI preserves the batch and offers retry/correction after an API failure: **UI** | Fault injection using network loss, timeouts, retries, and admin session expiry: **Manual** |