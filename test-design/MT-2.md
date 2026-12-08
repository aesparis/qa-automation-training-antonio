## Partitions and boundaries

A. Date and time boundaries (AC1)
Test:
- Clock-in exactly at scheduled shift start.
- Clock-in one minute before scheduled shift start.
- Clock-in one minute after scheduled shift start.
- Clock-in at midnight or across midnight shifts.
- First clock-in versus subsequent clock-ins.
- Multiple clock-in records on the same day.
- Scheduled shift changes and time-zone differences.

B. Grace period — 10 minutes (AC2)
Assume the scheduled shift starts at 8:00 AM.
First clock-in	Lateness	Expected deduction minutes	Expected behavior
7:59 AM	        -1 min	            0	                    No deduction
8:00 AM	        0 min	            0                   	No deduction
8:01 AM	        1 min	            0	                    Within grace period
8:09 AM     	9 min           	0	                    Within grace period
8:10 AM	        10 min	            0	                    Grace period boundary
8:11 AM	        11 min	            11 min*	                Deduct lateness
8:12 AM	        12 min	            12 min*	                Deduct lateness

C. Maximum deduction — 60 minutes (AC3)
Assume the scheduled shift starts at 8:00 AM.
First clock-in	Lateness	Deductible minutes	Expected behavior
8:59 AM	        59 min	        59	            Deduct 59 minutes
9:00 AM	        60 min	        60          	Deduct maximum 60 minutes
9:01 AM	        61 min	        60*         	Additional time handled by HR
9:30 AM	        90 min	        60*	            Additional time handled by HR

## Three expected results computed independently
For these calculations, assume the employee's hourly rate is ₱120.00

Formula from AC3:
Deduction = (Hourly Rate/60) * Deducted Minutes

# Test case 1: Lateness exceeds the grace period
Test scenario: Employee is scheduled at 8:00 AM and clocks in at 8:11 AM.
- Hourly rate = ₱120.00
- Actual lateness = 11 minutes
- Grace period = 10 minutes
- Deductible minutes = 11 minutes (assuming the entire lateness is deducted once grace is exceeded).
Calculation:
    Deduction = (120/60)* 11 = 22.00

# Expected deduction: ₱22.00

## Test case 2: Maximum deduction of 60 minutes
Test scenario: Employee is scheduled at 8:00 AM and clocks in at 9:00 AM.
- Hourly rate = ₱120.00
- Actual lateness = 60 minutes
- Grace period exceeded.
- Deductible minutes = 60 minutes.
Calculation:
    Deduction = (120/60)* 60 = 120.00

# Expected deduction: ₱120.00

## Test case 3: Monetary rounding to two decimal places
Test scenario: Employee is scheduled at 8:00 AM and clocks in at 8:17 AM.
- Hourly rate = ₱95.75
- Actual lateness = 17 minutes
- Deductible minutes = 17 minutes (using the full-lateness assumption).
Calculation:
    Deduction = (95.75/60)*17 = 27.1291667

Rounded to two decimal places:
Expected deduction: ₱27.13

## Three open questions with assumptions

1. When lateness exceeds 10 minutes, should the system deduct the entire lateness or only the minutes beyond the 10-minute grace period?	
    # Assume the entire lateness is deducted once the employee exceeds 10 minutes.
2. When an employee is more than 60 minutes late, should the system automatically flag the employee for HR review or simply cap the deduction at 60 minutes?	
    # Assume automatic deduction is capped at 60 minutes and the additional absence is referred to HR.
3. How should the system handle missing clock-ins, multiple clock-ins, overnight shifts, or unapproved leave?	
    # Assume the earliest valid clock-in is used, scheduled shift dates determine the workday, and missing clock-ins or unapproved leave require manual review.

## Top 3 test cases if I only had 10 minutes
 1. Test case 1: Lateness exceeds the grace period - An incorrect grace-period implementation could result in employees being unfairly deducted
 2. Test case 2: Maximum deduction of 60 minutes - Incorrect deduction limits can cause financial discrepancies
 3. Test case 3: Monetary rounding to two decimal places - Incorrect decimal places will lead into incorrect amount