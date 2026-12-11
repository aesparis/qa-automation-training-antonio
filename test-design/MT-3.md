# MT-3 (Day 10) --- Payslip Email Release

## 1. Partitions and boundaries

### A. Email release date and time (AC1)

Requirement: Payslips must be emailed at exactly 08:00 AM on the pay
date, using Asia/Manila time.

Assume the pay date is December 15, 2026.

  -----------------------------------------------------------------------
  Test condition                      Expected behavior
  ----------------------------------- -----------------------------------
  December 14, 2026, 07:59 AM         Do not send

  December 14, 2026, 08:00 AM         Do not send

  December 15, 2026, 07:59 AM         Do not send

  December 15, 2026, 08:00 AM         Send payslips

  December 15, 2026, 08:01 AM         Release should already have
                                      occurred

  December 16, 2026, 08:00 AM         Do not initiate another automatic
                                      release
  -----------------------------------------------------------------------

**Time-zone testing**

Verify that the system uses Asia/Manila (UTC+8), regardless of the
server's configured time zone.

-   Manila: 08:00 AM
-   UTC: 00:00 (midnight)
-   Singapore: 08:00 AM

**Expected result:** The email release must follow Manila time, not the
server's local time.

### B. Employee eligibility (AC2)

Requirement: Only Active employees with verified email addresses receive
payslips.

  Employee status   Email verification   Expected result
  ----------------- -------------------- ------------------------
  Active            Verified             Send payslip
  Active            Not verified         Not sent
  Active            Missing email        Not sent
  Inactive          Verified             Not sent
  Inactive          Not verified         Not sent
  Terminated        Verified             Not sent
  On leave          Verified             Requires clarification

**Additional boundary conditions**

-   Employee becomes Active immediately before the pay date.
-   Employee becomes Inactive immediately before the pay date.
-   Email verification changes from unverified to verified before
    release.
-   Email verification changes after the release.
-   Employee has multiple email addresses.
-   Employee has an invalid or malformed email address.

**Expected result:** Only employees satisfying both eligibility
conditions should receive payslips.

### C. Resend limit (AC3)

Requirement: Payroll Admin can resend one employee's payslip at most
three times per pay run.

    Resend count Expected behavior
  -------------- ----------------------------------
               0 First resend allowed
               1 Second resend allowed
               2 Third resend allowed
               3 Fourth resend rejected
               4 Further resend attempts rejected

**Boundary testing**

-   Test the first resend.
-   Test the third resend.
-   Test the fourth resend.
-   Verify the count is tracked separately for each employee.
-   Verify the count resets for a new pay run.
-   Verify simultaneous resend requests cannot exceed the limit.

**Role-based testing**

  User role        Resend permission
  ---------------- ---------------------------
  Payroll Admin    Allowed, subject to limit
  Payroll Viewer   Not allowed

**Expected result:** Payroll Viewer must not be able to resend a
payslip, including by attempting to access the resend functionality
directly.

### D. Payslip PDF password protection (AC4)

Requirement: The payslip must be attached as a password-protected PDF.
Password format is employee date of birth (YYYYMMDD).

Assume employee date of birth is January 5, 1990.

  Test data                                 Expected password
  ----------------------------------------- -------------------
  January 5, 1990                           `19900105`
  December 15, 1985                         `19851215`
  February 9, 2000                          `20000209`
  February 29, 2000 (leap-day birth date)   `20000229`

**Additional test scenarios**

-   Password must use YYYYMMDD format.
-   Single-digit months and days must contain leading zeros.
-   PDF must require a password to open.
-   Correct password must successfully open the PDF.
-   Incorrect password must not open the PDF.
-   PDF contents must belong to the correct employee.
-   PDF must not be corrupted or empty.
-   Password must not be exposed in the email body or attachment
    filename.

------------------------------------------------------------------------

## 2. Three expected results computed independently

Assumptions for the sample payroll data:

-   Pay date: December 15, 2026.
-   Release time: 08:00 AM, Asia/Manila.
-   Total employees: 100.
-   Payroll Admin: authorized to resend.
-   Resend limit: 3 per employee per pay run.

### Expected result 1: Scheduled email release time

**Test scenario:** Verify that the system triggers the payslip email
release at 08:00 AM Manila time.

Time-zone calculation:

`08:00 AM Manila - 8 hours = 00:00 UTC`

Expected result: - Manila time: 08:00 AM, December 15, 2026. - UTC time:
12:00 AM (midnight), December 15, 2026.

**Expected release: 08:00 AM Manila time.**

The system must trigger the release according to Asia/Manila time,
regardless of the server's time zone.

### Expected result 2: Eligible employees and Not sent list

**Test scenario:** Verify that only eligible employees receive payslips.

  Employee category                  Employee count
  -------------------------------- ----------------
  Active with verified email                     80
  Active with unverified email                    8
  Active without email                            4
  Inactive with verified email                    5
  Inactive with unverified email                  3
  **Total employees**                       **100**

Calculation:

Eligible employees:

`80`

Not eligible employees:

`8 + 4 + 5 + 3 = 20`

Total verification:

`80 + 20 = 100`

**Expected emails sent: 80.**

**Expected Not sent records: 20.**

The system sends 80 payslips and lists 20 employees under "Not sent",
with the appropriate reason for each employee.

### Expected result 3: Resend limit per employee

**Test scenario:** Verify that a Payroll Admin can resend a payslip a
maximum of three times per employee per pay run.

Assume Employee A has already received the original payslip email.

  Action             Resend count Expected result
  ---------------- -------------- -------------------
  Original email                0 Successfully sent
  First resend                  1 Allowed
  Second resend                 2 Allowed
  Third resend                  3 Allowed
  Fourth resend                 4 Rejected

Calculation:

`3 allowed resends + 1 rejected attempt`

**Expected result:** The system allows exactly three successful resends.
The fourth resend attempt must be blocked.

The original email does not count as a resend. The limit applies
independently to each employee.

### Additional calculation: PDF password verification

Assume: - Employee date of birth: September 7, 1992. - Required password
format: YYYYMMDD.

Conversion:

`1992 + 09 + 07 = 19920907`

**Expected PDF password: `19920907`.**

The PDF must open using `19920907` and reject an incorrect password.

------------------------------------------------------------------------

## 3. Three open questions with assumptions

These questions should be raised with the Product Owner, Business
Analyst, or Payroll Admin before development sign-off.

  -----------------------------------------------------------------------
  \#                      Open question           Assumption until
                                                  clarified
  ----------------------- ----------------------- -----------------------
  1                       If the email service is Assume the system
                          unavailable at exactly  retries failed email
                          08:00 AM on pay day,    deliveries without
                          should the system       requiring manual
                          automatically retry     intervention and
                          sending the payslips?   without creating
                                                  duplicate successful
                                                  sends.

  2                       If an employee is       Assume the employee
                          Active but has an       remains in the Not sent
                          unverified or missing   list until the email
                          email address, should   address is valid and
                          the system allow the    verified.
                          Payroll Admin to        
                          manually send the       
                          payslip after           
                          correcting the email?   

  3                       Does the three-resend   Assume each employee
                          limit apply separately  has an independent
                          to each employee, and   limit of three
                          does it reset for every successful resends,
                          new pay run?            which resets when a new
                                                  pay run begins.
  -----------------------------------------------------------------------

## 4. Top 3 test cases if I only had 10 minutes

Prioritize these three scenarios based on financial confidentiality,
payroll accuracy, and access control.

### TC01 --- Verify automatic payslip email release and employee eligibility

**Test steps** 1. Prepare employee records with different statuses and
email verification conditions. 2. Configure the pay date. 3. Verify the
system triggers the release at 08:00 AM Asia/Manila. 4. Verify only
Active employees with verified email addresses receive payslips. 5.
Check the Not sent list and its reasons.

**Expected result** - Release occurs at 08:00 AM Manila time. - Only
eligible employees receive payslips. - All ineligible employees appear
in the Not sent list with the correct reason.

**Risk reasoning:** Incorrect scheduling or eligibility validation could
result in delayed payslips or unauthorized disclosure of confidential
employee salary information.

### TC02 --- Verify PDF password protection and employee data

**Test steps** 1. Generate an employee payslip. 2. Verify the email
contains a PDF attachment. 3. Open the PDF using the employee's date of
birth in YYYYMMDD format. 4. Attempt to open it using an incorrect
password. 5. Verify the PDF contains the correct employee's payroll
information.

**Expected result** - PDF is password-protected. - Correct date-of-birth
password opens the PDF. - Incorrect password is rejected. - Payslip
information belongs to the intended employee.

**Risk reasoning:** A missing password or incorrect employee attachment
could expose highly confidential payroll and personal information.

### TC03 --- Verify resend limit and role-based access

**Test steps** 1. Log in as Payroll Admin. 2. Resend the same employee's
payslip three times. 3. Attempt a fourth resend. 4. Log in as Payroll
Viewer. 5. Attempt to resend another employee's payslip.

**Expected result** - Payroll Admin can successfully resend three
times. - Fourth resend is rejected. - Payroll Viewer cannot resend
payslips. - Resend limits are enforced independently per employee.

**Risk reasoning:** Failure to enforce resend limits or role permissions
could cause unauthorized email distribution, duplicate communications,
and exposure of confidential payroll information.

------------------------------------------------------------------------