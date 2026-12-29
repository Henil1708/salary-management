# Salary Management Build Plan

> **For agentic workers:** use superpowers:subagent-driven-development or superpowers:executing-plans,
> one task at a time. Read [design.md](design.md) with this plan. The design says what to build, and this
> plan says in which order, with which names, and which tests prove it.

**Goal:** a deployed app where one HR manager keeps 10,000 salaries correct and answers three pay questions.

**Architecture:** React pages on Vercel forward `/api` to a Fastify server that owns a SQLite file.
Pay rules are plain functions that get their data and today's date as arguments.

**Stack:** Node 24, TypeScript, Fastify, better-sqlite3, Zod, React, Vite, shadcn/ui, TanStack Query,
Vitest, Playwright, Biome. npm workspaces: `server` and `web`.

## Every task follows these rules

- Branch `<type>/<issue>-<name>` from `develop`, one pull request, merge commit, reviewed by Henil.
- Write the failing test, see it fail, write the code, see it pass, commit. The commits show this order.
- Money is a whole number in the smallest currency unit. Dates are `YYYY-MM-DD` text.
- "Today" is the UTC date. It is read once per request and passed down. Rules never read the clock.
- `npm run check` (lint, types, tests) passes before every push.
- No secret and no server address with a password in the repository.

## Order

| # | Issue | Branch | What you can see when it is merged |
|---|---|---|---|
| 1 | #6 | `chore/6-project-setup` | Checks run on every pull request, and the server answers a health check |
| 2 | #7 | `feat/7-salary-history` | Raises, corrections and cancelled raises give the right current salary |
| 3 | #8 | `feat/8-database` | Employees and salary entries are saved, and old entries cannot be changed |
| 4 | #9 | `feat/9-pay-questions` | Fair pay, total cost and no raise give tested answers |
| 5 | #10 | `feat/10-seed` | One command creates the same 10,000 employees every time |
| 6 | #11 | `feat/11-login` | Only the HR manager can use the API |
| 7 | #12 | `feat/12-employees-api` | HR actions work through the API |
| 8 | #13 | `feat/13-pay-questions-api` | The three answers come from the API, with measured speed |
| 9 | #14 | `feat/14-web-login` | HR can log in with a browser |
| 10 | #15 | `feat/15-employee-pages` | HR can find people and change salaries |
| 11 | #16 | `feat/16-pay-question-pages` | HR can see the three answers |
| 12 | #17 | `feat/17-browser-test` | A real browser checks the main path on every pull request |
| 13 | #18 | `chore/18-deployment` | The app is online |
| 14 | #19 | `docs/19-readme-and-demo` | Reviewers can understand the project in a few minutes |

Tasks 2 and 4 are the heart of the app. They need no database and no server.

## Files

```
server/src/rules/     dates.ts  people.ts  timeline.ts  fair-pay.ts  total-cost.ts  no-raise.ts
server/src/store/     schema.sql  db.ts  employees.ts  salary-entries.ts  settings.ts
server/src/routes/    auth.ts  employees.ts  salary-entries.ts  insights.ts  settings.ts
server/src/           app.ts (builds the app)  main.ts (starts it)  lists.ts (countries, roles, levels)
server/scripts/       seed.ts  speed.ts
web/src/              api.ts  money.ts  App.tsx  pages/  components/
browser-test/          hr-manager.spec.ts, server.ts
deploy/               Dockerfile  compose.yml  release.sh  backup.sh
```

## Tasks

### Task 1: Project setup

- `buildApp(options: { db: Database; today: () => string; passwordHash: string; cookieSecret: string }): FastifyInstance` in `app.ts`. Tests use it without opening a port.
- `GET /api/health` returns `{ "status": "ok" }` after a `SELECT 1`, and 503 if the database fails.
- GitHub Actions runs `npm ci` and `npm run check` on every pull request.
- **Tests:** health returns 200. Health returns 503 when the database is closed.

### Task 2: Salary history rules

```ts
type SalaryEntry = { id: number; employeeId: number; kind: 'start' | 'raise' | 'correction';
  amountMinor: number; currency: string; effectiveOn: string; reason: string;
  correctsId: number | null; createdAt: string }
type TimelineItem = { entryId: number; kind: 'start' | 'raise'; amountMinor: number; currency: string;
  effectiveOn: string; countsAsRaise: boolean; lowerThanBefore: boolean; replaced: SalaryEntry[] }

addMonths(date: string, months: number): string
buildTimeline(entries: SalaryEntry[]): TimelineItem[]            // oldest first, corrections applied
currentSalary(timeline: TimelineItem[], today: string): TimelineItem | undefined
lastRaiseOrStart(timeline: TimelineItem[], today: string): string
checkRaise(timeline, raise: { amountMinor; effectiveOn }, leftOn: string | null): string | null
checkCorrection(timeline, fix: { entryId; amountMinor; effectiveOn }): string | null
```

`entryId` is the newest entry in a chain of corrections, so it is the one that can be corrected next.
The two `check` functions return a message for HR, or `null` when the change is allowed.

**Tests**

| Case | Expected |
|---|---|
| Start 30, raise to 13, corrected to 31 | Current is 31, on the raise's date |
| A correction of a correction | The last one wins, `replaced` holds both older entries |
| Raise dated tomorrow | Current is still the old salary today, and the new one tomorrow |
| Raise corrected back to the salary before it | `countsAsRaise` is false, and `lastRaiseOrStart` is the earlier date |
| Start corrected above a later raise | Allowed, and the raise has `lowerThanBefore` true |
| New raise equal to or below the newest entry | Refused |
| New raise on or before the newest entry's date, or after the leaving date | Refused |
| Corrected date on or past a neighbour's date | Refused |
| Correcting an entry that is already corrected | Refused |
| `addMonths('2025-08-31', 18)` | `2027-02-28` |

### Task 3: Database

- `openDb(path: string): Database` runs `schema.sql`, turns on foreign keys and fills `countries` and `exchange_rates`.
- `createEmployee(db, input): number` writes the employee and the `start` entry in one transaction.
- `addEntry(db, entry): number`, `getEntries(db, employeeId): SalaryEntry[]`, `updateEmployee(db, id, changes)`.
- `listEmployees(db, filter: { search?; country?; department?; role?; level?; showLeft?; page }): { rows; total }`.
- `loadPaidPeople(db, today): PaidPerson[]` reads all entries in one query and uses `buildTimeline`.
  This task creates the `PaidPerson` type in `rules/people.ts`. Its fields are shown in task 4.
- `getSettings(db)`, `updateSettings(db, changes)`.
- Unique index on `corrects_id`, so the database also refuses a second correction.
- **Tests:** update and delete on `salary_entries` both fail. A failed `start` entry leaves no employee behind.
  Searching for `%`, `_` and `O'Brien` finds only names that contain them. Someone whose last day is today is counted, and is not counted tomorrow.

### Task 4: Pay questions

```ts
type PaidPerson = { id: number; name: string; countryCode: string; department: string; role: string;
  level: string; amountMinor: number; currency: string; waitingSince: string }

median(values: number[]): number
fairPay(people: PaidPerson[], limitPercent: number):
  { flagged: (PaidPerson & { medianMinor: number; gapPercent: number })[]; compared: number; notCompared: number }
totalCost(people: PaidPerson[], rates: Rate[], currency: string):
  { currency: string; asOf: string; totalMinor: number; byCountry: CostRow[]; byDepartment: CostRow[] }
noRaise(people: PaidPerson[], months: number, today: string): (PaidPerson & { monthsWaited: number })[]
```

Compare with whole numbers, `abs(salary - median) * 100 > limit * median`, so 20% is exact.
Lists are sorted with the biggest gap or longest wait first.

**Tests**

| Case | Expected |
|---|---|
| 30, 31, 29, 32 and 18 lakh | Only 18 is flagged, with a gap of -40% |
| The same group with 4 people | Nobody is flagged, `notCompared` is 4 |
| A gap of exactly 20%, then one unit more | Not flagged, then flagged |
| Same role in two countries | Two separate groups |
| An even number of people | Median is halfway between the two in the middle |
| INR, EUR and JPY added in USD | Correct total. JPY has no smaller unit |
| Nobody employed | Totals are 0 and lists are empty |
| 18 months ago today, then one day less | Listed, then not listed |

### Task 5: Seed

- `npm run seed` creates 10,000 employees in India, Germany, the United States, the United Kingdom, Japan and Brazil. `npm run seed -- --reset` empties the database file first.
- It creates demo cases with known names for each pay question.
- **Tests:** two runs give the same data. A second run without `--reset` is refused. Every demo case shows up in the right answer.

### Task 6: Login

- `POST /api/login` takes `{ password }`. `scrypt` from Node checks it. Session cookie: signed, HTTP-only, secure, same-site, 8 hours.
- `npm run hash-password` prints a hash for the environment file.
- **Tests:** right and wrong password. The 11th wrong try in a minute gets 429. Every other route returns 401 without a cookie, with a changed cookie and with an expired one.

### Task 7: Employees API

- The employee, raise and correction routes from the design. Zod checks the input. A refused rule returns 409 with its message.
- **Tests:** each route's main case. Amounts that are zero, negative or not whole return 400. An impossible date such as `2026-02-30` returns 400. Changing the country returns 400. Sending the same raise twice saves it once. An unknown employee returns 404.

### Task 8: Pay questions API and speed

- The insight and settings routes. The limit is 1 to 100, months 1 to 120, and currency `USD`, `EUR` or `INR`.
- `npm run speed` seeds 10,000 people in a temporary file, calls each read route 100 times and prints the 95th percentile. It fails above 200 ms.
- **Tests:** a changed limit changes the list. Settings outside the range return 400.

### Task 9: Web shell and login

- Vite app, menu, login page, and `api.ts` as the only place that calls the server.
- 401 anywhere goes back to login. No answer from the server shows "The server is not available. Please try again later."
- `formatMoney(amountMinor: number, currency: string): string` always shows the currency code. **Tests:** INR, USD and JPY.
- **Tests:** a 401 while saving opens the login page and says the session ended. A failed connection shows the message above.

### Task 10: Employee pages

- List with search, filters and pages, kept in the address so Back works. Add employee.
- Employee page with details, history, raise, correction, cancel raise and leaving date. Buttons are off while saving.
- **Tests:** a corrected entry shows the old and new values. A future raise shows "starts on" and its date. A refused raise shows the server's message and keeps the typed values.

### Task 11: Pay question pages

- Overview, fair pay, total cost and no raise, as in the design.
- **Tests:** fair pay shows how many people were not compared. Every total shows its currency and the rate date. Empty lists say so.

### Task 12: Browser test

- Playwright starts the real server and pages with all 10,000 employees: log in, find an employee, record a raise, see it in the history.

### Task 13: Deployment

- Docker image `node:24-slim`, a volume for the file, the release script with health check and rollback, the daily copy, and `vercel.json` with the `/api` forward. Only `main` is built.
- Henil runs the steps that change the live server and the Vercel account.
- **Checks:** the public address works in a private window and after a server restart. A copy opens and has 10,000 employees. Speed through the public address is measured and written down.

### Task 14: README and demo

- README: live link, video, how to run it, a short tour, measured results and known limits.
- `docs/ai-workflow.md`: how Claude was used, with real examples of what was accepted, changed and rejected.
- Henil records the video. Then `develop` goes into `main`, and the repository becomes public.

## Most likely to go wrong for a real user

Each of these has a test in the task shown.

1. HR double-clicks "Save raise" and it is saved twice (task 7).
2. A name with an apostrophe or a `%` breaks the search (task 3).
3. A raise planned for next month changes today's numbers (task 2).
4. The session ends while HR is typing (tasks 6 and 9).
5. A month ends on the 31st and the 18 month count is wrong (task 2).
