# Day 14 Findings

## Part 1 - The sign-off count is not a sign-off check

The count checks only the number of transfer records. It does not check coverage against the payslips, account destinations, duplicate lines, or each employee's net-pay calculation. Therefore, wrong amounts can coexist with exactly 12 transfer rows and 12 payslip records.

### 1(a) Transfer amount differs from net pay

Query:

```sql
WITH net_pay AS (
  SELECT employee_id,
         SUM(CASE WHEN kind = 'EARNING' THEN amount ELSE -amount END) AS net_pay
  FROM payslip_lines
  WHERE pay_run_id = 2
  GROUP BY employee_id
)
SELECT e.id AS employee_id, e.full_name, t.amount AS transfer_amount,
       n.net_pay, ROUND(t.amount - n.net_pay, 2) AS transfer_minus_net
FROM bank_transfers t
JOIN net_pay n ON n.employee_id = t.employee_id
JOIN employees e ON e.id = t.employee_id
WHERE t.pay_run_id = 2
  AND ABS(t.amount - n.net_pay) > 0.005
ORDER BY e.id;
```

Rows:

| employee_id | full_name | transfer_amount | net_pay | transfer_minus_net |
|---|---|---:|---:|---:|
| 101 | Maria Santos | PHP 21,658.45 | PHP 21,408.45 | PHP +250.00 |

Impact: Maria is over-paid PHP 250.00.

Next: hold Maria's bank credit, recalculate her run-2 payslip and transfer, then issue the approved correction.

### 1(b) Duplicate line type

Query:

```sql
SELECT pay_run_id, employee_id, line_type, COUNT(*) AS line_count
FROM payslip_lines
WHERE pay_run_id = 2
GROUP BY pay_run_id, employee_id, line_type
HAVING COUNT(*) > 1
ORDER BY employee_id, line_type;
```

Rows:

| pay_run_id | employee_id | line_type | line_count |
|---|---:|---|---:|
| 2 | 104 | OVERTIME | 2 |

Impact: Liza Ramos (employee 104) has two identical OVERTIME lines of PHP 1,661.93 each. The line duplicate adds PHP 1,661.93 to her net pay and is likely an over-payment.

Next: confirm whether the overtime entry was duplicated in the source/time system, remove or de-duplicate the intended line, and recalculate both payslip and transfer.

### 1(c) Payslip/transfer coverage

Query:

```sql
WITH payslip_employees AS (
  SELECT DISTINCT employee_id FROM payslip_lines WHERE pay_run_id = 2
),
transfer_employees AS (
  SELECT DISTINCT employee_id FROM bank_transfers WHERE pay_run_id = 2
)
SELECT 'Missing transfer' AS issue, e.id AS employee_id, e.full_name
FROM payslip_employees p
JOIN employees e ON e.id = p.employee_id
WHERE NOT EXISTS (
  SELECT 1 FROM transfer_employees t WHERE t.employee_id = p.employee_id
)
UNION ALL
SELECT 'Missing payslip' AS issue, e.id AS employee_id, e.full_name
FROM transfer_employees t
JOIN employees e ON e.id = t.employee_id
WHERE NOT EXISTS (
  SELECT 1 FROM payslip_employees p WHERE p.employee_id = t.employee_id
)
ORDER BY issue, employee_id;
```

Rows: 0.

Impact: every payslip employee has a transfer and every transfer has a payslip. No missing-payment or orphan-transfer impact was found.

Next: retain this coverage check in the sign-off process.

### 1(d) Wrong destination account

Query:

```sql
SELECT e.id AS employee_id, e.full_name,
       t.bank_account AS sent_account,
       e.bank_account AS account_on_file,
       t.amount
FROM bank_transfers t
JOIN employees e ON e.id = t.employee_id
WHERE t.pay_run_id = 2
  AND t.bank_account <> e.bank_account
ORDER BY e.id;
```

Rows: 0.

Impact: no transfer was sent to the wrong account in run 2.

Next: retain the account comparison in pre-bank-file validation.

## Part 2 - The active-employee dashboard

### Headcount comparison

Dashboard query:

```sql
SELECT COUNT(*) AS dashboard_active_count
FROM employees
WHERE company_id = 'C1'
  AND status = 'Active';
```

Dashboard result: 8.

Normalized HR-style query:

```sql
SELECT COUNT(*) AS hr_active_count
FROM employees
WHERE company_id = 'C1'
  AND LOWER(TRIM(status)) = 'active';
```

HR-style result: 10.

Employees responsible for the difference:

```sql
SELECT id AS employee_id, full_name, status
FROM employees
WHERE company_id = 'C1'
  AND LOWER(TRIM(status)) = 'active'
  AND status <> 'Active'
ORDER BY id;
```

| employee_id | full_name | status |
|---:|---|---|
| 109 | Leo Fernandez | active |
| 111 | Mark Aquino | ACTIVE |

HR is right. C1 has 10 active records when status casing is normalized. The dashboard's exact `status = 'Active'` filter misses Leo and Mark.

Status breakdown query:

```sql
SELECT status, COUNT(*) AS employee_count
FROM employees
WHERE company_id = 'C1'
GROUP BY status
ORDER BY status;
```

Result: `ACTIVE` 1, `Active` 8, `Terminated` 2, `active` 1.

### Bug report

- **Title:** Dashboard undercounts C1 active employees by 2 due to case-sensitive status filtering
- **Environment:** TallyPay payroll practice database, `sql/payroll.db`; Harbor Foods PH, company C1
- **Steps or query:**
  1. Count C1 employees with `WHERE status = 'Active'`.
  2. Repeat with `LOWER(TRIM(status)) = 'active'`.
  3. Inspect employees 109 and 111.
- **Expected:** Dashboard should show 10 active C1 employees, regardless of status casing.
- **Actual:** Dashboard shows 8.
- **Severity:** High - headcount reporting could delay or misinform payroll decisions and reconciliation.
- **Evidence:** Employee 109, Leo Fernandez, has status `active`; employee 111, Mark Aquino, has status `ACTIVE`. Both should be active under normalized rules.

### Payroll lead message

The run-2 validation found 12 transfer records and 12 payslip employees, but not every employee was paid correctly. Maria Santos was overpaid PHP 250.00 because her transfer was PHP 250.00 above net pay. Liza Ramos has a duplicated OVERTIME line worth PHP 1,661.93, which has likely overpaid her and needs approval before correction. The bank and payslip totals do not match; the bank total is PHP 250.00 higher, explained entirely by Maria's mismatch. The dashboard also undercounts Harbor Foods PH by two: Leo Fernandez and Mark Aquino have valid active statuses using casing variations, but the exact `Active` filter excludes them. No missing transfer/payslip or wrong account was found.

## Part 3 - Totals are not sufficient

### 3.1 Totals

Bank file total:

```sql
SELECT ROUND(SUM(amount), 2) AS bank_file_total
FROM bank_transfers
WHERE pay_run_id = 2;
```

Result: PHP 297,371.09.

Payroll net total:

```sql
SELECT ROUND(
  SUM(CASE WHEN kind = 'EARNING' THEN amount ELSE -amount END),
  2
) AS payroll_net_total
FROM payslip_lines
WHERE pay_run_id = 2;
```

Result: PHP 297,121.09.

The totals do not match. The bank file is PHP 250.00 higher. Maria Santos is the only employee-level mismatch: PHP 21,658.45 transferred versus PHP 21,408.45 net pay, a PHP 250.00 over-payment. Therefore, she explains the full PHP 250.00 aggregate difference.

### 3.2 Totals can match even when an employee is wrong

Yes. Totals are aggregates and do not prove per-employee correctness.

Run 2 contains a concrete structural example for Liza Ramos (employee 104): her payslip has the OVERTIME line twice, at PHP 1,661.93 for each copy. Her net pay is PHP 21,258.86 and the transfer is also PHP 21,258.86, so the employee-level transfer/net check passes despite the duplicate. Both totals include the duplicated earning, because each side uses the same incorrect payslip net; correcting/removing the duplicate would reduce both the payroll net total and the transfer total by PHP 1,661.93, and the totals could still match while Liza would still not have been paid the correct amount.

Next: do not approve a pay run from totals alone. Run all four employee-level checks, reconcile the status normalization defect, obtain approval for corrected overtime duplication, and rerun totals and per-employee validations after corrections.
