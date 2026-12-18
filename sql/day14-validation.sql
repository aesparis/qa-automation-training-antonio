-- Day 14 - Payroll data validation
-- Read-only SELECT statements for pay run 2 (C1, August 2026)

-- Part 1.1 - Amount mismatch: should return 0 rows when correct
WITH net_pay AS (
  SELECT
    employee_id,
    SUM(CASE WHEN kind = 'EARNING' THEN amount ELSE -amount END) AS net_pay
  FROM payslip_lines
  WHERE pay_run_id = 2
  GROUP BY employee_id
)
SELECT
  e.id AS employee_id,
  e.full_name,
  t.amount AS transfer_amount,
  n.net_pay,
  ROUND(t.amount - n.net_pay, 2) AS transfer_minus_net
FROM bank_transfers AS t
JOIN net_pay AS n
  ON n.employee_id = t.employee_id
JOIN employees AS e
  ON e.id = t.employee_id
WHERE t.pay_run_id = 2
  AND ABS(t.amount - n.net_pay) > 0.005
ORDER BY e.id;

-- Part 1.2 - Duplicate line type: should return 0 rows when correct
SELECT
  pay_run_id,
  employee_id,
  line_type,
  COUNT(*) AS line_count
FROM payslip_lines
WHERE pay_run_id = 2
GROUP BY pay_run_id, employee_id, line_type
HAVING COUNT(*) > 1
ORDER BY employee_id, line_type;

-- Part 1.3 - Missing transfer or missing payslip: should return 0 rows
WITH payslip_employees AS (
  SELECT DISTINCT employee_id
  FROM payslip_lines
  WHERE pay_run_id = 2
),
transfer_employees AS (
  SELECT DISTINCT employee_id
  FROM bank_transfers
  WHERE pay_run_id = 2
)
SELECT 'Missing transfer' AS issue, e.id AS employee_id, e.full_name
FROM payslip_employees AS p
JOIN employees AS e
  ON e.id = p.employee_id
WHERE NOT EXISTS (
  SELECT 1
  FROM transfer_employees AS t
  WHERE t.employee_id = p.employee_id
)

UNION ALL

SELECT 'Missing payslip' AS issue, e.id AS employee_id, e.full_name
FROM transfer_employees AS t
JOIN employees AS e
  ON e.id = t.employee_id
WHERE NOT EXISTS (
  SELECT 1
  FROM payslip_employees AS p
  WHERE p.employee_id = t.employee_id
)
ORDER BY issue, employee_id;

-- Part 1.4 - Wrong destination account: should return 0 rows
SELECT
  e.id AS employee_id,
  e.full_name,
  t.bank_account AS sent_account,
  e.bank_account AS account_on_file,
  t.amount
FROM bank_transfers AS t
JOIN employees AS e
  ON e.id = t.employee_id
WHERE t.pay_run_id = 2
  AND t.bank_account <> e.bank_account
ORDER BY e.id;

-- Part 2.1 - Dashboard-style exact status count
SELECT COUNT(*) AS dashboard_active_count
FROM employees
WHERE company_id = 'C1'
  AND status = 'Active';

-- HR-style count with status casing normalized
SELECT COUNT(*) AS hr_active_count
FROM employees
WHERE company_id = 'C1'
  AND LOWER(TRIM(status)) = 'active';

-- Employees excluded by the exact status filter
SELECT
  id AS employee_id,
  full_name,
  status
FROM employees
WHERE company_id = 'C1'
  AND LOWER(TRIM(status)) = 'active'
  AND status <> 'Active'
ORDER BY id;

-- Confirm C1 status values and counts
SELECT status, COUNT(*) AS employee_count
FROM employees
WHERE company_id = 'C1'
GROUP BY status
ORDER BY status;

-- Part 3.1 - Bank file total
SELECT ROUND(SUM(amount), 2) AS bank_file_total
FROM bank_transfers
WHERE pay_run_id = 2;

-- Payroll register net-pay total
SELECT
  ROUND(
    SUM(CASE WHEN kind = 'EARNING' THEN amount ELSE -amount END),
    2
  ) AS payroll_net_total
FROM payslip_lines
WHERE pay_run_id = 2;

-- Per-employee net pay and transfer difference
SELECT
  e.id AS employee_id,
  e.full_name,
  ROUND(
    SUM(CASE WHEN p.kind = 'EARNING' THEN p.amount ELSE -p.amount END),
    2
  ) AS net_pay,
  ROUND(t.amount, 2) AS transfer_amount,
  ROUND(
    t.amount -
    SUM(CASE WHEN p.kind = 'EARNING' THEN p.amount ELSE -p.amount END),
    2
  ) AS transfer_minus_net
FROM payslip_lines AS p
JOIN employees AS e
  ON e.id = p.employee_id
LEFT JOIN bank_transfers AS t
  ON t.pay_run_id = p.pay_run_id
 AND t.employee_id = p.employee_id
WHERE p.pay_run_id = 2
GROUP BY e.id, e.full_name, t.amount
ORDER BY e.id;
