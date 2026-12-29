# ACME salaries

One web app that replaces the Excel files ACME uses for the salaries of 10,000 employees.
The HR manager keeps salaries correct here, and gets answers to three questions:

- **Is our pay fair?** Who is paid far from others with the same role, level and country?
- **What do we pay in total?** By country and by department, in one currency.
- **Who has waited too long for a raise?**

![A tour of the app: the overview, fair pay, a raise, a corrected mistake, the total cost and who waits for a raise](docs/images/tour.gif)

**Live app:** https://salary-management-phi.vercel.app. The password is in the email to Incubyte.

**Video:** [the same tour in one minute](docs/demo.mp4), larger and slower. It has captions and no sound.

## Three ideas behind it

**Old salaries never disappear.** A raise adds a new entry. A mistake is fixed with a correction,
and the old value stays visible. The database itself refuses to change or delete an entry.

![The page of one employee shows the salary over time, and a corrected raise with the new and the old amount](docs/images/screen-history.png)

**A flag means "please check", not "this is wrong".** People are compared with the middle salary of
their group. Groups under 5 people are not compared, because one salary would change the result too
much. The page says how many people that leaves out.

![The fair pay page shows everyone outside the limit as a block, below or above the middle salary, and then as a list](docs/images/screen-fair-pay.png)

**Few parts.** One API, one database file and one set of pages. That is enough for one HR manager
and 10,000 employees.

## Where to look

| Question                               | Read                                                                  |
| -------------------------------------- | --------------------------------------------------------------------- |
| What does it do, and what is left out? | [Requirements](docs/requirements.md), one page                        |
| Why is it built like this?             | [Decisions](docs/decisions.md), with the options that were not chosen |
| How does it work?                      | [Design](docs/design.md), with diagrams                               |
| How was AI used?                       | [Working with Claude](docs/ai-workflow.md)                            |
| How does it go online?                 | [Deployment](docs/deploy.md)                                          |

In the code, start with [`server/src/rules`](server/src/rules). All pay rules are there, as plain
functions without a database or a clock.

## Run it

You need Node 24.

```bash
npm ci
cp server/.env.example server/.env
npm run hash-password    # choose a password, then paste the two lines into server/.env
npm run seed             # 10,000 employees, always the same ones
npm run dev:server       # in one terminal
npm run dev:web          # in another one, then open http://localhost:5173
```

Good people to search for: Meera Kulkarni (paid too little), Asha Venkatesan (a corrected mistake),
Emily Hartwell (a cancelled raise), Kenji Moriyama (a raise planned for April 2027).

## Tests

```bash
npm run check            # code style, types, all fast tests, and the build
npm run test:browser     # one HR story in Chrome, with the real server
```

The fast tests take a few seconds and use a fixed date, so they give the same result on any day.
Both commands run on GitHub for every pull request.

## Speed

Measured on a MacBook with 10,000 employees. The goal was 200 ms.

| Answer                                     | 95 of 100 are faster than |
| ------------------------------------------ | ------------------------- |
| List of employees, with search and filters | 13 ms                     |
| One employee                               | 1 ms                      |
| Fair pay                                   | 43 ms                     |
| Total cost                                 | 43 ms                     |
| No raise                                   | 57 ms                     |
| Cost over two years                        | 76 ms                     |

`npm run speed` measures this again.

## Known limits

- There is one user and one password. The brief names one HR manager.
- Exchange rates are fixed. Every total shows the date of the rates.
- The API runs on a computer at home. When it is off, the app is off.
- Copies of the database are on the same disk as the database.

What I would build next: the import of the Excel files, because a real rollout needs it first.
