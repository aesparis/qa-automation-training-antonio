-- D13.01
SELECT id, full_name, status
FROM employees
WHERE company_id = 'C2';
-- Result: 4 rows

-- D13.02
SELECT company_id, COUNT(*) AS employee_count
FROM employees
GROUP BY company_id;
-- Result: 2 rows

-- D13.03
SELECT status, COUNT(*) AS employee_count
FROM employees
GROUP BY status
ORDER BY status;
-- Result: 4 rows
-- Notice: There are 3 active status with different spellings: 'Active', 'active', 'ACTIVE'. The data should be cleaned up to have only one spelling.

-- D13.04
SELECT *
FROM employees
WHERE hire_date >= '2022-01-01'
ORDER BY hire_date DESC;
-- Result: 6 rows

-- D13.05
SELECT id, period_start, period_end, pay_date
FROM pay_runs
WHERE company_id = 'C1'
ORDER BY period_start;
-- Result: 4 rows

-- D13.06
SELECT line_type, COUNT(*) AS line_count
FROM payslip_lines
WHERE pay_run_id = 1
GROUP BY line_type
ORDER BY line_type;
-- Result: 7 rows

-- D13.07
SELECT SUM(amount) AS total_earnings
FROM payslip_lines
WHERE pay_run_id = 1
  AND kind = 'EARNING';
-- Result: 301224.43

-- D13.08
SELECT e.id,
       e.full_name,
       SUM(CASE
             WHEN p.kind = 'EARNING' THEN p.amount
             ELSE -p.amount
           END) AS net_pay
FROM employees AS e
JOIN payslip_lines AS p ON p.employee_id = e.id
WHERE p.pay_run_id = 1
GROUP BY e.id, e.full_name
ORDER BY net_pay DESC;
-- Result: 11 rows

-- D13.09
SELECT e.full_name, p.amount
FROM payslip_lines AS p
JOIN employees AS e ON e.id = p.employee_id
WHERE p.pay_run_id = 1
  AND p.line_type = 'OVERTIME';
-- Result: 6 rows

-- D13.10
SELECT e.id, e.full_name
FROM employees AS e
JOIN bank_transfers AS b
  ON b.employee_id = e.id
 AND b.pay_run_id = 1
WHERE e.company_id = 'C1'
  AND NOT EXISTS (
    SELECT 1
    FROM payslip_lines AS p
    WHERE p.pay_run_id = 1
      AND p.employee_id = e.id
      AND p.line_type = 'OVERTIME'
  );
-- Result: 5 rows

-- D13.11
SELECT company_id,
       ROUND(AVG(monthly_basic), 2) AS average_monthly_basic
FROM employees
GROUP BY company_id;
-- Result: 2 rows

-- D13.12
SELECT e.id, e.full_name, e.monthly_basic
FROM employees AS e
WHERE e.monthly_basic > (
  SELECT AVG(e2.monthly_basic)
  FROM employees AS e2
  WHERE e2.company_id = e.company_id
);
-- Result: 6 rows

-- D13.13
SELECT b.pay_run_id,
       SUM(b.amount) AS total_bank_transfers
FROM bank_transfers AS b
JOIN pay_runs AS r ON r.id = b.pay_run_id
WHERE r.company_id = 'C2'
GROUP BY b.pay_run_id
ORDER BY b.pay_run_id;
-- Result: 4 rows

-- D13.14
SELECT e.full_name, b.amount, r.pay_date
FROM bank_transfers AS b
JOIN employees AS e ON e.id = b.employee_id
JOIN pay_runs AS r ON r.id = b.pay_run_id
WHERE b.pay_run_id = 5;
-- Result: 3 rows

-- D13.15
-- SQLite
SELECT e.id,
       e.full_name,
       SUM(CASE
             WHEN p.kind = 'EARNING' THEN p.amount
             ELSE -p.amount
           END) AS net_pay
FROM employees AS e
JOIN payslip_lines AS p ON p.employee_id = e.id
WHERE p.pay_run_id = 1
GROUP BY e.id, e.full_name
ORDER BY net_pay DESC
LIMIT 3;
-- Result: 3 rows
-- 108, Nina Bautista, 42540.75
-- 103, Andrea Cruz, 37286.2
-- 112, Celia Domingo, 25183.03

-- SQL Server
-- TOP 3 replaces SQLite's LIMIT 3.
SELECT TOP 3
       e.id,
       e.full_name,
       SUM(CASE
             WHEN p.kind = 'EARNING' THEN p.amount
             ELSE -p.amount
           END) AS net_pay
FROM employees AS e
JOIN payslip_lines AS p ON p.employee_id = e.id
WHERE p.pay_run_id = 1
GROUP BY e.id, e.full_name
ORDER BY net_pay DESC;
