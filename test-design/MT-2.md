## MT-2 (Day 7) — Tardiness deduction

**Test setup:** Use one scheduled shift per employee-day. Unless a case says otherwise, assume a regular workday, no public holiday or approved leave, one valid first clock-in, and an 08:00 scheduled start. For expected results, provisionally assume that when lateness exceeds 10 minutes, the **full lateness** is deductible, capped at 60 minutes. Confirm this interpretation with the Product Owner.

## 1. Partitions and boundaries

| Case | Boundary / partition | Input | Expected result |
|---|---|---|---|
| BVA-01 | Before scheduled start | First clock-in 07:59 (1 minute early) | 0 minutes deducted |
| BVA-02 | At scheduled start | First clock-in 08:00 | 0 minutes late; 0 deducted |
| BVA-03 | After scheduled start | First clock-in 08:01 (1 minute late) | Within grace; 0 deducted |
| BVA-04 | Just below 10-minute grace limit | First clock-in 08:09 (9 minutes late) | 0 deducted |
| BVA-05 | At 10-minute grace limit | First clock-in 08:10 (10 minutes late) | 0 deducted |
| BVA-06 | Just over grace limit | First clock-in 08:11 (11 minutes late) | 11 minutes deducted under the stated assumption |
| EP-07 | Grace period is per day | First clock-in is 08:10 on each of two consecutive workdays | 0 deducted on each day; do not aggregate the two days' lateness |
| BVA-07 | Just below 60-minute deduction cap | First clock-in 08:59 (59 minutes late) | 59 minutes deducted |
| BVA-08 | At 60-minute deduction cap | First clock-in 09:00 (60 minutes late) | 60 minutes deducted; no excess lateness |
| BVA-09 | Just over 60-minute deduction cap | First clock-in 09:01 (61 minutes late) | 60 minutes deducted; remainder handled as a half-day absence by HR |
| BVA-10 | Scheduled start around midnight | Shift starts 23:55; clock-in 23:54, 23:55, or 23:56 | Respectively 0 minutes late, on time, or 1 minute late; all yield 0 deduction |
| EP-01 | First versus subsequent clock-ins | First clock-in 08:11; second clock-in 08:30 | Measure from 08:11; do not replace it with the later punch |
| BVA-11 | Overnight shift crosses midnight | Shift starts 23:55 on date D; first clock-in 00:04 on D+1 | 9 minutes late under the scheduled-shift-date assumption; 0 deducted |
| BVA-12 | Overnight shift at grace boundary | Same shift; first clock-in 00:05 on D+1 | 10 minutes late; 0 deducted |
| BVA-13 | Overnight shift just over grace | Same shift; first clock-in 00:06 on D+1 | 11 minutes late; 11 deducted under the stated assumption |
| EP-02 | Non-holiday workday | Clock-in 08:11 on D−1 or D+1, with neither date a holiday or approved leave | 11 minutes deducted under the stated assumption |
| EP-03 | Public holiday | Clock-in 08:11 on public holiday D | No deduction (AC4) |
| EP-04 | Approved leave day | Clock-in 08:11 on approved leave date D | No deduction (AC4) |
| EP-05 | Rounding below half-cent | 18 minutes late; hourly rate ₱95.74; raw deduction ₱28.722 | ₱28.72 |
| BVA-14 | Exact half-cent rounding boundary | 18 minutes late; hourly rate ₱95.75; raw deduction ₱28.725 | ₱28.73 using the assumed half-up rounding |
| EP-06 | Rounding above half-cent | 18 minutes late; hourly rate ₱95.76; raw deduction ₱28.728 | ₱28.73 |

The 10-minute grace boundary is covered on both sides (9, 10, 11 minutes); the 60-minute cap is covered below, at, and above its limit (59, 60, 61 minutes). For date/status coverage, compare the non-holiday workdays immediately before and after D with holiday D, and compare a normal workday with approved-leave date D. Pending or unapproved leave is not specified; clarify it before setting its expected result.

## 2. Three expected results computed independently

All three cases use the 08:00 scheduled start and assume full actual lateness is deducted after the grace threshold. Round monetary results to the nearest cent, provisionally using half up.

| Case | Scenario | Arithmetic | Expected result |
|---|---|---|---|
| CALC-01 | Hourly rate ₱120.00; first clock-in 08:11; 11 minutes late | (₱120.00 ÷ 60) × 11 = ₱2.00 × 11 | **₱22.00 deduction** |
| CALC-02 | Hourly rate ₱120.00; first clock-in 09:00; 60 minutes late | (₱120.00 ÷ 60) × 60 = ₱2.00 × 60 | **₱120.00 deduction** |
| CALC-03 | Hourly rate ₱95.75; first clock-in 08:18; 18 minutes late | (₱95.75 ÷ 60) × 18 = ₱28.725; half-up to cents | **₱28.73 deduction** |

## 3. Three open questions and provisional answers

1. **When lateness exceeds 10 minutes, are all late minutes deducted or only minutes beyond the grace period?**  
   **Assumption:** Deduct the full actual lateness once it exceeds 10 minutes. At 10 minutes or less, deduct zero.  
   **Risk:** The wrong interpretation can cause systematic over- or under-deduction.
2. **For multiple punches and overnight shifts, how is the “first clock-in of the day” assigned to a scheduled workday?**  
   **Assumption:** Use the earliest valid punch and attribute it to the scheduled shift's start date, including punches after midnight.  
   **Risk:** A calendar-date mismatch or wrong punch can calculate lateness against the wrong shift.
3. **Which rounding mode should apply when the raw deduction is exactly halfway between cents?**  
   **Assumption:** Round half up once, after calculating the day's deduction.  
   **Risk:** A different mode or intermediate rounding can create repeated payroll discrepancies.

For lateness above 60 minutes, apply the AC3 cap of 60 deducted minutes and route the additional absence to HR; do not automatically deduct more than 60 minutes. For AC4, holiday and approved-leave dates have no tardiness deduction, including when a clock-in is late.

## 4. Top 3 cases if I only had 10 minutes

1. **BVA-05 / BVA-06 — 10-minute grace boundary:** Verify 08:10 yields no deduction and 08:11 follows the confirmed threshold rule; a one-minute boundary error can unfairly affect many employees' pay.
2. **BVA-08 / BVA-09 — 60-minute cap:** Verify 60 minutes is the maximum automatic deduction and 61 minutes triggers HR handling; this protects both payroll amounts and the half-day absence process.
3. **EP-03 / EP-04 — public holiday and approved leave:** Verify neither date receives a tardiness deduction; missing either exemption can directly reduce pay for an ineligible day.
