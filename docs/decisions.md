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

| Option | Reason given in the proposal |
|---|---|
| Compare anyway | Gives wrong warnings |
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

| Option | Reason given in the proposal |
|---|---|
| 12 months | A raise that is a few weeks late already puts the person on the list |
| 24 months | HR may find out too late, when the person is already leaving |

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

| Option | Reason given in the proposal |
|---|---|
| Edit the old number | Nobody can see that there was a mistake or who fixed it |
| Delete and retype | The mistake is hidden |

**Cost we accept.** The history gets a little longer.

**What would change this.** A legal duty to erase salary data.
