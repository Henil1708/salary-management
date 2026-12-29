# Working with Claude

Claude Code (Claude Opus 5.6) wrote most of the code and text here. Henil made the product
decisions, and nothing was merged without Henil. This page shows how that worked, including the
mistakes.

## The steps

1. **Questions before code.** Claude asked one question at a time, with two to four options, a
   recommendation and the cost of each option. Henil chose, usually with a reason.
2. **Requirements, design and plan**, each in its own pull request.
3. **Every feature the same way:** a failing test, the code, all checks, a separate AI reviewer, and
   then a pull request that Henil merges.

## Where Henil went another way

| Claude recommended | Henil decided | Decision |
|---|---|---|
| A paid server | A server Henil already owns | [6](decisions.md) |
| Subdomains of two existing domains | Neither. Claude had to find another way | [7](decisions.md) |
| Pages and API on the same server | Pages on Vercel | [9](decisions.md) |
| One fixed currency for totals | HR can switch it, because people think in different currencies | [11](decisions.md) |
| Accepting that a stranger can block the login | Browsers that logged in before get their own tries | [13](decisions.md) |
| Limits only on the login | Limits on every page, because the app runs on a home computer | [14](decisions.md) |
| Mantine for the pages | shadcn/ui, and a dashboard as the first page | [15](decisions.md) |
| A first overview with a lot of text | Rejected, because it looked made by AI. Now it has key numbers and charts | [15](decisions.md) |

## Instructions that shaped the work

- "Ask me in very simple English." The questions, the documents and the app use short, plain sentences.
- "All the decisions should be really tracked." Every decision has the options that were not chosen,
  the cost we accept, and what would change it.
- Write the least code that does the job. No new library when a few lines are enough.
- Never say that something works without running it.

## The reviewer

The AI that writes the code believes its own code is right. So a second one, which did not write it,
gets only the change, the design and this kind of task:

> Review a change you did not write. Please run code, not only read it. Then try to break it.
> Does any screen show a wrong salary, a wrong date or an old value after saving?
> Break the code in a few places and see whether the tests notice.
> Give the file and line, a concrete example with values, and the fix. Do not pad the list.

All results are comments on the pull requests. These were worth the most:

| What the reviewer found | Where |
|---|---|
| Typing `62500.50` as a salary could save 50 | [#32](../../../pull/32) |
| Typing `17.5` as the fair pay limit saved 100 | [#31](../../../pull/31) |
| The page showed a planned raise as the salary of someone who had already left | [#27](../../../pull/27) |
| Making new example data could lose changes while the server was running | [#25](../../../pull/25) |
| One SQL command could still overwrite the salary history | [#23](../../../pull/23) |
| In the new design, a filter chosen right after typing a name was lost | [#43](../../../pull/43) |

## Tests for the tests

A test that cannot fail is worth nothing. So we broke the code on purpose, one place at a time, and
looked at whether a test noticed. In the pay rules, all breaks were noticed. In the web pages, the
reviewers found more than 15 breaks that no test noticed. Tests were added for them, and one break showed a
real problem: the list still showed the old salary for a moment after a raise.

## Mistakes in the process

- Several pull requests were merged before their review was finished, because Claude opened them as
  ready too early. The fixes came later with [#32](../../../pull/32), [#34](../../../pull/34) and
  [#36](../../../pull/36), and wrong comments were corrected. Now a pull request stays a draft until
  its review is done.
- Once, Claude pushed a commit although its check had failed. Since then, one script runs all checks
  and pushes only when they pass. The browser test was not part of that script, so during the
  redesign a commit was pushed while that test failed. It went to a draft and was fixed at once.
- New example data worked on the laptop, but failed on the server, because the container there is
  read-only. Nobody had tried that command in the container. No data was lost.
- One fix caused a new problem: HR could not undo a correction that made two salaries equal. The
  next reviewer found it.

## What I would tell a team

- Let AI offer options, but write down who decided and why.
- A second AI that must run and break the code finds more than one that only reads it.
- Small pull requests matter more with AI, because a person still has to understand them.
