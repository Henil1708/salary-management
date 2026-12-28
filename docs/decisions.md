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

| Question | Reason given in the proposal |
|---|---|
| Normal pay for a role | Uses the same peer groups as fair pay, so it is cheap to add later |
| Gender pay gap | Important, but a careless version gives misleading answers |
| Cost of a raise | Planning, not understanding current pay. A good next step |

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

| Option | Reason given in the proposal |
|---|---|
| Fixed 10% | Long list with many normal salaries in it |
| Fixed 20% | Shorter list, but the same limit for every company |

**What would change this.** Different roles or countries needing their own limits.
