# System design

Status: approved by Henil on 2026-12-28

Read [requirements.md](requirements.md) first for what the app does, and
[decisions.md](decisions.md) for why. This document covers how it is built.
Points marked **(Claude)** are smaller choices made by Claude for Henil to check.

## Parts

![The browser opens React pages on Vercel. Vercel forwards /api through Tailscale Funnel to a Fastify API on the server, which uses the pay rules and a SQLite file.](images/parts.png)

- **`web/`**: React, Vite and TypeScript, with shadcn/ui components, Tailwind and Recharts **(Henil, decision 15)**. Runs on Vercel.
- **`server/`**: Fastify and TypeScript, with `better-sqlite3`. Runs in one Docker container on Henil's server.
- Both are npm workspaces in this repository.
- Vercel forwards `/api/*` to the server. The browser sees one address, so the login cookie
  works without cross-site rules. If the server is off, the page says so.

Inside the server, each layer only knows the one below it:

| Layer    | Job                                                                                        |
| -------- | ------------------------------------------------------------------------------------------ |
| `routes` | Check the input, call the layer below, send the answer                                     |
| `store`  | All SQL lives here                                                                         |
| `rules`  | Pay rules as plain functions. No database, no clock, no network. Today's date is passed in |

## Approaches

| Approach          | Gives                                  | Costs                                   |        |
| ----------------- | -------------------------------------- | --------------------------------------- | ------ |
| Fastify and React | Clear line between backend and screens | We connect the two ourselves            | Chosen |
| Next.js           | Much is ready-made                     | Backend and screen code mix more easily |        |
| NestJS and React  | Strict structure for big teams         | Many extra files for a small app        |        |

Henil picked the first and moved the screens to Vercel (decision 9).

## Data

| Table            | Columns                                                                                                                                         |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `countries`      | `code`, `name`, `currency`                                                                                                                      |
| `exchange_rates` | `currency`, `per_usd`, `as_of`                                                                                                                  |
| `employees`      | `id`, `name`, `country_code`, `department`, `role`, `level`, `left_on` (empty while employed)                                                   |
| `salary_entries` | `id`, `employee_id`, `kind` (`start`, `raise`, `correction`), `amount_minor`, `currency`, `effective_on`, `reason`, `corrects_id`, `created_at` |
| `settings`       | One row: `fair_pay_limit_percent` (20), `no_raise_months` (18), `totals_currency` (`USD`)                                                       |

- Money is a whole number in the smallest unit of its currency. Rounding happens once, when a total is shown.
- Database triggers refuse any update or delete on `salary_entries`.
- Departments, roles and levels are fixed lists in the code **(Claude)**.
- An employee's country cannot change after they are added, because it decides
  their currency. If it was wrong, HR marks the person as left and adds them again **(Claude)**.
- The leaving date is the last day that counts. It can be in the future, changed or cleared, but not
  before the joining date. No raise can be recorded after it. Someone who comes back is added as a
  new employee **(Claude)**.

## Salary rules

1. Adding an employee also adds their `start` entry, in one database transaction. Its date is
   the joining date, so the joining date is stored only there **(Claude)**.
2. A new raise must be higher than the salary before it, and dated after the newest entry.
   Pay cuts are not supported **(Claude)**.
3. A raise can start in the future. It counts from its start date.
4. A correction points to the entry it fixes and gives a new amount, a new date or both. An entry
   can be corrected once. To fix a correction, correct the correction.
5. A corrected date must stay between the entries before and after it, and cannot move past the leaving date.
6. **Cancelling a raise** is a correction that sets the amount back to the salary before it.
   The app has a button for this **(Claude)**. If the next raise was cancelled, that one must be
   corrected first. Otherwise it would come back without HR noticing **(Claude)**.
7. A raise only counts as a raise while it is higher than the salary before it. So a cancelled
   raise does not restart the no-raise count. If a correction leaves a later raise lower than the
   salary before it, the app allows it and shows a warning, because the correction may be right.
8. The current salary is the newest entry that has started, using its corrected amount and date.

![HR sends a correction, the API checks it and adds a new entry, and the old entry stays unchanged.](images/correction.png)

## Pay questions

All three only count people employed today: joined, and not past their leaving date.

**Fair pay**

![Salaries are grouped by role, level and country. Groups under 5 are skipped. The rest are compared with the median, and people past the limit are listed.](images/fair-pay.png)

- Everyone in a group has the same currency, so no conversion is needed.
- `gap = (salary - median) / median`. A person is listed when the gap is **more than** the limit.
  Exactly 20% is not listed **(Claude)**.
- The answer includes the number of people in skipped groups.

**Total cost**

- Each salary is converted with the fixed rate, then added up by country and by department.
- Every total carries its currency code and the rate date.

**No raise**

- The count starts at the last raise that has started and still counts as a raise, or the joining
  date if there is none.
- A correction is never a raise.
- A person is listed from the day the full 18 months have passed **(Claude)**.

## API

Every route except login and health needs a login. Errors have one shape: `{ "error": "message" }`.

| Route                                              | Job                                                        |
| -------------------------------------------------- | ---------------------------------------------------------- |
| `POST /api/login`, `POST /api/logout`              | Start and end a session                                    |
| `GET /api/health`                                  | Is the server and database up?                             |
| `GET /api/lists`                                   | Countries, departments, roles and levels for the forms     |
| `GET /api/employees`                               | Search by name, filters, show people who left, 50 per page |
| `POST /api/employees`                              | Add an employee with a starting salary                     |
| `GET /api/employees/:id`                           | Details and full salary history                            |
| `PATCH /api/employees/:id`                         | Edit details or set the leaving date                       |
| `POST /api/employees/:id/raises`                   | Record a raise                                             |
| `POST /api/salary-entries/:id/correction`          | Correct an entry's amount or date, or cancel a raise       |
| `GET /api/insights/fair-pay`, `/cost`, `/no-raise` | The three answers                                          |
| `GET /api/insights/cost-history`                   | The yearly cost in each of the last 24 months              |
| `GET /api/settings`, `PATCH /api/settings`         | Limits and totals currency                                 |

## Screens

1. **Login**
2. **Overview**: four key numbers, and one chart per pay question, each linking to its page
3. **Employees**: search, filters, table, add
4. **Employee**: details, a chart of the salary over time, salary history, record a raise, correct an entry, set the leaving date
5. **Fair pay**: the limit, a picture of everyone outside it, the list with each gap, and how many people were not compared
6. **Total cost**: currency switch, the cost over two years, bars by country and by department
7. **No raise**: the number of months, a chart of how long people waited, and who has waited longest

## Login and safety

- One HR account. The password hash comes from an environment variable, never from the repository.
- The session is a signed, HTTP-only, secure, same-site cookie that ends after 8 hours.
- At most 10 wrong passwords a minute. Each browser that logged in before has its own 10, and all
  other visitors share 10 ([decision 13](decisions.md)). The server cannot trust the visitor's address behind the proxy.
- A known browser has a second signed cookie for 90 days. It only gives own tries, never access.
  A new password ends every session and forgets every browser.
  **Known limit:** a stranger who keeps sending wrong passwords can still block the first login of a
  new browser. A real company would use its own single sign-on instead.
- One login can send 120 requests a minute, all logins together 600. Strangers are refused before
  the database is used. Big or slow requests are refused too, and at most 5,000 connections are open at once ([decision 14](decisions.md)).
- On the server, the API can use one processor core and 512 MB of memory, and so can the daily copy.
  So they cannot slow down the other apps much. **Known limit:** a very large flood can still fill the internet connection.
- Reviewers get the demo password in the email to Incubyte, not in the repository. All data is invented.
- All input is checked at the API. All SQL uses parameters.

## Tests

| Kind                           | Covers                                                                                                      |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Rules (Vitest, no database)    | Groups of 4 and 5, a gap of exactly the limit, corrections, future raises, people who left, currency totals |
| API (Vitest, SQLite in memory) | Login, bad input, the no-edit rule, each route's main case                                                  |
| Browser (Playwright)           | Log in, find an employee, record a raise, see it in the history                                             |

The tests use a fixed date, so they give the same result on any day.
GitHub Actions runs lint, type check and all tests on every pull request.

## Seed

The seed uses a fixed random number, so it always creates the same 10,000 employees in
6 countries **(Claude)**. It plants known cases for the demo: low and high pay, small groups, long waits,
corrections and people who left. It refuses to run on a database that already has employees,
unless it is told to reset. Henil runs that before the demo or if a reviewer leaves the data in a mess.

## Speed

With 10,000 employees, 95 of 100 API answers should take:

- under 200 ms on the server itself
- under 1 second through the public address, which includes Vercel and Tailscale

Fair pay reads all current salaries into memory on each request. That is fine at this size.
If it misses the first goal, the first step is to cache the answer until a salary changes.

## Deployment

- Vercel builds `web/` from `main` only. Other branches are not built, so test versions can
  never write to the live data.
- The server runs a Docker image, with the SQLite file on a volume.
- Henil runs a release script that builds `develop` on the server, copies the database, starts the new
  version and checks its health. If the check fails, the old version starts again.
- The server is released before the web pages, and API changes must keep the old pages working.
- A daily job copies the database file and keeps 7 copies on the same computer. This protects
  against a bad change, not against a broken disk.

## Left to the builder

File names inside each layer, component layout, wording of messages, and the seed's exact names and numbers.
