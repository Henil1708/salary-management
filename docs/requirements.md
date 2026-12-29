# Requirements: salary management for ACME

Status: approved by Henil on 2026-12-28

## Goal

ACME's HR team keeps the salaries of 10,000 employees in several countries in Excel files.
We replace those files with one web app where the HR manager can keep salaries correct and
see how the company pays people.

**User:** the HR manager. Nobody else logs in.

## What the HR manager can do

**Manage salaries**

1. Find an employee by name, and filter by country, department, role and level.
2. Add an employee and edit their details.
3. Record a raise with a date and a reason.
4. Fix a wrong amount or date, or cancel a raise, with a correction. Old entries always stay visible ([decision 5](decisions.md)).
5. Record the day someone leaves. After that day they are not counted, but their history stays
   ([decision 10](decisions.md)).

**Answer pay questions** ([decision 1](decisions.md))

6. **Fair pay:** who is paid far from the middle salary for the same role, level and country?
   The limit starts at 20% and HR can change it. Groups under 5 people are not compared,
   and the app shows how many employees that leaves out.
7. **Total cost:** what do we spend on salaries, by country and department?
8. **No raise:** who has waited 18 months or more? HR can change the number.

## Rules

- A salary is one yearly base amount in the employee's local currency.
- HR picks the currency for totals: US dollars, euros or Indian rupees. Rates are fixed, and every
  total shows its currency and the rate date ([decision 11](decisions.md)).
- A flag means "please check". The app never says a salary is wrong.

## Done when

- The app is online with 10,000 seeded employees, and all eight points above work.
- Search and pay pages meet the speed goals in [design.md](design.md) with 10,000 employees.
- Automated tests cover the pay rules, including small groups and corrections.

## Left out on purpose

| Left out                      | Why                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------- |
| Payroll, tax and payslips     | Different rules in every country. This app is about knowing pay, not paying it        |
| Bonuses and allowances        | Base salary answers the three questions. Mixing them in makes fair pay harder to read |
| More roles and approval steps | The brief names one user                                                              |
| Excel upload                  | The seed script loads the data. A real rollout would need this first                  |
| Live exchange rates           | Totals would change every day with no pay change                                      |
| Gender pay gap                | Important, but a careless version misleads. It needs its own careful design           |
| Cost of a planned raise       | Planning, not understanding current pay. A good next step                             |

## Questions to Incubyte

On 2026-12-28 Henil asked Incubyte about four points: one user role, base salary only, fixed exchange
rates, and no Excel upload. There was no answer by the time of submission, so the app is built with
these assumptions. A different answer would be recorded in the decision log.
