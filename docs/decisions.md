# Decision log

Every choice that shapes this project, in the order it was made.
"Proposed by" says who suggested the options. "Decided by" says who made the call.

## 1. Which pay questions the app answers

- **Date:** 2026-12-28
- **Proposed by:** Claude listed six questions and recommended fair pay, total cost and no raise
- **Decided by:** Henil, who chose the same three
- **Status:** accepted

**Context.** The brief says the HR manager must "answer questions about how the
org pays people", but does not say which questions.

**Decision.** The app answers three questions:

1. Fair pay: who is paid far below or above others in the same role, level and country?
2. Total cost: what do we spend on salaries, by country and department?
3. No raise: who has not had a raise in a long time?

**Why.** Henil: "fair pay matters most".

**Not chosen**

| Question              | Reason given in the proposal                                       |
| --------------------- | ------------------------------------------------------------------ |
| Normal pay for a role | Uses the same peer groups as fair pay, so it is cheap to add later |
| Gender pay gap        | Important, but a careless version gives misleading answers         |
| Cost of a raise       | Planning, not understanding current pay. A good next step          |

**What would change this.** An answer from Incubyte that asks for a different question.

## 2. When a salary is flagged for a check

- **Date:** 2026-12-28
- **Proposed by:** Claude offered a fixed 10%, a fixed 20%, or a limit HR can change, and recommended the last
- **Decided by:** Henil, who chose the limit HR can change
- **Status:** accepted

**Context.** Fair pay compares a salary with the middle (median) salary of people in
the same role, level and country. The app needs to know how far away is "too far".

**Decision.** The limit starts at 20% above or below the median. The HR manager can change it.
A flag means "please check", not "this salary is wrong".

**Why.** Henil: "each company is different".

**Not chosen**

| Option    | Reason given in the proposal                       |
| --------- | -------------------------------------------------- |
| Fixed 10% | Long list with many normal salaries in it          |
| Fixed 20% | Shorter list, but the same limit for every company |

**What would change this.** Different roles or countries needing their own limits.

## 3. What happens when few people share a job

- **Date:** 2026-12-28
- **Proposed by:** Claude offered comparing anyway, skipping small groups, or comparing across countries, and recommended skipping
- **Decided by:** Henil, who chose skipping small groups
- **Status:** accepted

**Context.** With two people in a group, one low and one high salary can flag both,
even though two salaries cannot show what normal pay is.

**Decision.** Groups with fewer than 5 people are not compared. The app says
"Not enough people to compare" and shows how many employees were not checked.
The number 5 is Claude's suggestion, not an official rule. Henil did not change it.

**Why.** Henil: "wrong warnings lose HR's trust".

**Not chosen**

| Option                       | Reason given in the proposal                          |
| ---------------------------- | ----------------------------------------------------- |
| Compare anyway               | Gives wrong warnings                                  |
| Compare with other countries | Pay in different countries is normally very different |

**Cost we accept.** Some employees are not checked, so the app must say so clearly.

**What would change this.** Too many employees left unchecked in real data.

## 4. How long without a raise is too long

- **Date:** 2026-12-28
- **Proposed by:** Claude offered 12, 18 or 24 months, and recommended 18 with a limit HR can change
- **Decided by:** Henil, who chose 18 months
- **Status:** accepted

**Context.** The "no raise" list needs a point where waiting becomes too long.

**Decision.** An employee is listed after 18 months without a raise. For someone who
never had a raise, the count starts on the day they joined. As in decision 2, HR can
change the number. That part came with Claude's proposal, and Henil did not object to it.

**Why.** Henil: "small delays don't matter".

**Not chosen**

| Option    | Reason given in the proposal                                         |
| --------- | -------------------------------------------------------------------- |
| 12 months | A raise that is a few weeks late already puts the person on the list |
| 24 months | HR may find out too late, when the person is already leaving         |

**What would change this.** A company that does not review pay once a year.

## 5. How HR fixes a salary typed by mistake

- **Date:** 2026-12-28
- **Proposed by:** Claude offered editing the number, adding a correction, or deleting and retyping, and recommended adding a correction
- **Decided by:** Henil, who chose adding a correction
- **Status:** accepted

**Context.** HR types 13 lakh instead of 31 lakh and sees it the next day.

**Decision.** Salary history is never edited or deleted. A fix is a new entry marked
"Correction". A correction is not a raise, so it does not restart the 18 months in decision 4.

**Why.** From the proposal: salary is sensitive, so HR should always see what happened.
Henil accepted this without adding another reason.

**Not chosen**

| Option              | Reason given in the proposal                            |
| ------------------- | ------------------------------------------------------- |
| Edit the old number | Nobody can see that there was a mistake or who fixed it |
| Delete and retype   | The mistake is hidden                                   |

**Cost we accept.** The history gets a little longer.

**What would change this.** A legal duty to erase salary data.

## 6. Where the app runs

- **Date:** 2026-12-28
- **Proposed by:** Claude offered a paid server with a disk, Vercel with an online database, or a free server without a disk, and recommended the first
- **Decided by:** Henil, who rejected all three and chose a server Henil already owns
- **Status:** accepted

**Context.** The brief asks for deployed software. SQLite keeps all data in one file,
so the app needs a disk that survives restarts.

**Decision.** The app runs in Docker on Henil's own server, with the SQLite file on its
disk. A Cloudflare tunnel gives it a public address without opening the server to the internet.

**Why.** The server already runs two of Henil's other projects this way. Checked on
2026-12-28: 7.1 GB of memory and 854 GB of disk free, and both projects were healthy.

**Not chosen**

| Option                         | Reason                                                 |
| ------------------------------ | ------------------------------------------------------ |
| Paid server with a disk        | Works, but costs money for something Henil already has |
| Vercel with an online database | More parts, and not SQLite                             |
| Free server without a disk     | Changes are lost when it restarts                      |

**Cost we accept.** If the power, internet or computer goes down, so does the app.
It has gone down after a reboot before (2026-11-26). The video demo is the backup.

**What would change this.** Real users who depend on the app.

## 7. The public address of the app

- **Date:** 2026-12-28
- **Proposed by:** Claude first offered subdomains of Henil's two existing domains. Henil rejected both and asked for another way. Claude then offered Tailscale Funnel, a Cloudflare quick link or a new domain, and recommended Funnel
- **Decided by:** Henil, who chose Tailscale Funnel
- **Status:** accepted, replaces the Cloudflare tunnel part of decision 6

**Context.** Reviewers need one link that works without installing anything.

**Decision.** Tailscale Funnel publishes the app from the server.

**Why.** From the proposal: it is free, needs no domain, and its address comes from the
computer's name. Henil accepted this without adding another reason.

**Not chosen**

| Option                          | Reason                                                                    |
| ------------------------------- | ------------------------------------------------------------------------- |
| Subdomain of an existing domain | Henil did not want this project on either domain                          |
| Cloudflare quick link           | The address changes on every start, and Cloudflare says it is for testing |
| New domain                      | A yearly cost for a nicer address                                         |

**Cost we accept.** A plain-looking address, and a speed limit that Tailscale does not publish.

**Still to check.** The address stays the same after a restart.

## 8. How branches and reviews work

- **Date:** 2026-12-28
- **Proposed by:** Henil asked for `main`, `develop` and `feat/` branches, based on a workflow already in use elsewhere. Claude added the details: issue numbers in names, merge commits and Henil's review
- **Decided by:** Henil for the branch model. The added details are accepted when Henil merges this pull request
- **Status:** accepted on merge

**Context.** The brief asks for incremental commits that show how the solution evolved.

**Decision.** `main` holds what is live and `develop` holds finished work. Every change starts
as an issue, gets its own branch and reaches `develop` through a pull request.
The rules are in [CONTRIBUTING.md](../CONTRIBUTING.md).

**Why.** Each branch can be traced from its issue to its review.

**Not chosen**

| Option               | Reason                                                               |
| -------------------- | -------------------------------------------------------------------- |
| Everything on `main` | Less to manage, but no review step and no trace per feature          |
| Squash merges        | A shorter history, but it hides the small commits the brief asks for |

**Cost we accept.** More steps than one developer strictly needs.

**What would change this.** Continuous releases, where `develop` would only add delay.

## 9. How the app is built and where each part runs

- **Date:** 2026-12-28
- **Proposed by:** Claude offered Fastify with React, Next.js, or NestJS with React, and recommended Fastify with React in one program
- **Decided by:** Henil, who chose Fastify and React but put the screens on Vercel instead of the server
- **Status:** accepted. It changes decision 6 (screens move to Vercel) and decision 7 (Funnel now only connects Vercel to the API)

**Context.** The role asks for Node, TypeScript and React. The app is small, but reviewers
must see a clear line between backend and screens.

**Decision.** React screens on Vercel. A Fastify API and the SQLite file on Henil's server.
Vercel forwards every `/api` request to the server, so the browser only sees one address.

**Why.** Henil's other projects already run their screens on Vercel and their API on this
server. It also gives reviewers a cleaner address, and the page still opens when the
server is off.

**Not chosen**

| Option                   | Reason                                                                         |
| ------------------------ | ------------------------------------------------------------------------------ |
| Everything on the server | One deployment, but a plain address and nothing opens when the server is off   |
| Next.js                  | Backend and screen code mix more easily, and it brings features we do not need |
| NestJS                   | Many extra files for a small app                                               |

**Cost we accept.** Two deployments, and one extra step for every request.

**What would change this.** The extra step making answers take over 1 second through the public address.

## 10. What happens when a person leaves

- **Date:** 2026-12-28
- **Proposed by:** Claude found the gap while designing the data, offered deleting the person, adding a leaving date, or doing nothing, and recommended the leaving date
- **Decided by:** Henil, who chose the leaving date
- **Status:** accepted. It adds a point to the requirements

**Context.** The approved requirements did not cover people who leave. Without a rule,
their salary would stay in the total cost forever.

**Decision.** An employee can have a leaving date. After that date they are not counted in
total cost, fair pay or the no-raise list. The person and their history stay, and the
employee list has a filter to show or hide people who left.

**Why.** Henil: "we never delete salary history". This follows decision 5.

**Not chosen**

| Option            | Reason given in the proposal |
| ----------------- | ---------------------------- |
| Delete the person | The salary history is lost   |
| Do nothing        | The total cost is wrong      |

**What would change this.** A legal duty to erase a former employee's data.

## 11. Which currency the totals use

- **Date:** 2026-12-28
- **Proposed by:** Claude offered US dollars, Indian rupees, or a currency HR can switch, and recommended US dollars
- **Decided by:** Henil, who went against the recommendation and chose a currency HR can switch
- **Status:** accepted

**Context.** Salaries are in local currencies. Totals need one currency, and the brief
does not say where ACME is based.

**Decision.** HR can show totals in US dollars, euros or Indian rupees. The choice is saved
and starts as US dollars. Exchange rates stay fixed.

**Why.** Henil: which currency is easiest to understand is personal. One user thinks in rupees,
another in dollars, so the app should not be rigid about it.

**Not chosen**

| Option             | Reason given in the proposal               |
| ------------------ | ------------------------------------------ |
| US dollars only    | Simplest, but ACME may not be a US company |
| Indian rupees only | The brief does not say ACME is Indian      |

**Cost we accept.** More work and more tests. HR could also compare two reports in
different currencies by mistake, so every total shows its currency code and the rate date.

**What would change this.** ACME naming one official reporting currency.

## 12. How the features are built and checked

- **Date:** 2026-12-28
- **Proposed by:** Claude offered a separate review for every feature, or one review at the end, and recommended the first
- **Decided by:** Henil, who pointed to the workflow already used at work, which has a separate review for every feature
- **Status:** accepted

**Context.** AI writes most of the code, so its work needs a check it cannot give itself.

**Decision.** Every feature goes through the same steps:

1. Write a failing test, then the code.
2. All checks pass.
3. A separate AI reviewer, which did not write the code, checks the change. Serious findings are fixed first.
4. Henil reviews and merges the pull request.

Building the next feature does not wait for the merge. Review findings are written in the
pull request, including the ones we decide not to fix.

**Why.** The review of the design already found that HR could not cancel a wrong raise.

**Not chosen**

| Option | Reason given in the proposal |
|---|---|
| One review at the end | Faster and cheaper, but mistakes are found late |

**What would change this.** Reviews that stop finding anything useful.

## 13. When a stranger keeps sending wrong passwords

- **Date:** 2026-12-28
- **Proposed by:** Claude offered accepting the risk, or giving known browsers their own tries, and recommended accepting it
- **Decided by:** Henil, who went against the recommendation and chose own tries for known browsers
- **Status:** accepted

**Context.** Login stops for a short time after 10 wrong passwords in a minute. All visitors were
counted together. So a stranger who keeps trying could also keep the HR manager out.

**Decision.** A browser that logged in before has its own 10 tries. Other visitors share 10.

**Not chosen**

| Option                       | Reason given in the proposal                              |
| ---------------------------- | --------------------------------------------------------- |
| Accept the risk, write it down | No extra code, and the damage is small with invented data |

**Cost we accept.** More code and tests in the login. The first login of a new browser can still be blocked.

**What would change this.** More than one user, or a company login (single sign-on).

## 14. Request limits on every page

- **Date:** 2026-12-29
- **Proposed by:** Claude said the login limit was enough, and recommended no other limits
- **Decided by:** Henil, who went against the recommendation
- **Status:** accepted

**Context.** The app will be public and runs on a computer at Henil's home, next to other apps. Only
the login had a limit.

**Decision.** One login can send 120 requests a minute, all logins together 600. The API refuses
requests over 16 KB, and requests that take longer than 10 seconds to arrive. At most 5,000
connections are open at once. The API can use one processor core at most. Claude chose the numbers.

**Why (Henil).** The app goes public, and someone could attack the home computer with many requests
or take the data out.

**Not chosen**

| Option | Reason given in the proposal |
|---|---|
| Only limit the login | Less code. Everything else already needs a login |

**Cost we accept.** The limits do not stop a very large flood, because it arrives before the app can
refuse it. They hardly slow down a person who knows the password and copies the data, because the
"no raise" page can list everyone in one request. Such a person can also use up the 600 requests and
block HR. The data is invented. A stranger who holds 5,000 connections open blocks everyone until
they stop. Before this limit, they could crash the app.

**What would change this.** Real salaries, or real attacks. Then a paid server behind a service that
filters floods.

## 15. New design with shadcn/ui

- **Date:** 2026-12-29
- **Proposed by:** Henil
- **Decided by:** Henil. Claude chose the dashboard and the colours
- **Status:** accepted. Replaces Mantine, which Claude had chosen

**Context.** The app worked and was online, but Henil wanted a better design before sending it.

**Decision.** Rebuild the pages with shadcn/ui, based on its `dashboard-01`: a menu at the side,
key numbers at the top, and a chart for each pay question. The rules and the database
stay as they are. The API got one new answer: the cost over the last 24 months.

**Second version.** Henil rejected the first overview: it looked made by AI, with a lot of text and
few visuals. Now it shows four key numbers and four charts, and almost no sentences.
Henil approved this version, so all other pages follow it: the chart first, then the list, and a
chart of the salary over time on each person's page.

**Why this dashboard (Claude).** HR sees the answers and the people behind them on one screen.
Dragging rows and sample documents were left out, because HR does not need them.

**Cost we accept.** All pages are rebuilt. The code of the shadcn components is now in our
repository, so we update it ourselves.

**What would change this.** Nothing planned.
