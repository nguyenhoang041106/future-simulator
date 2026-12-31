# How the model works

This is the full specification. The page's engine (`src/model.js`) and the separate
Python version (`tools/crosscheck.py`) are both written from this document, and their
results are compared.

## What it does and does not do

It plays out January 2027 to December 2028 month by month, many thousands of times.
Each play-through is called a **version**. In every version each uncertain number is
drawn from the range you gave it, and monthly luck is drawn separately.

It does not predict. It works out what your own ranges imply when they are combined.
If a range is wrong, the result is wrong too.

## Words used

- **Choice**: something you decide. One number, the same in every version.
- **Assumption**: something you do not know. A range: lowest, most likely, highest.
  One value is drawn per version and stays for the whole version, unless the text
  below says "each month" or "each term".
- **Fact**: a number about you that is known today, such as the current average.
- `W` = 52/12 weeks in a month. Months are numbered 0 (January 2027) to 23 (December 2028).
- Money is in million VND. Hourly rates are in thousand VND. Chances and shares are typed
  as percentages (5 means 5%) and used as fractions (0.05) in the formulas below.

## Drawing numbers

- A range (a, b, c) is drawn from the triangular distribution with lowest a, most
  likely b and highest c. If a = c the value is always a.
- "Chance p" means a fresh random number below p.
- Luck with a spread s is normal with mean 0 and standard deviation s.
- Every random number is a fixed function of (seed, version, name of the thing, step).
  Changing one input therefore does not reshuffle the luck of anything else.

## Each month, in this order

Let G be the actual graduation month: the planned month, or, with the chance
`grades.slipChance`, the planned month plus `grades.slipMonths` rounded to a whole
number. The version counts as graduated from month G + 1. G may fall after month 23.

A term counts only if it ends no later than month 23 and the *planned* graduation
month. A month is a **term month** if a counted term covers it. Every other month is
a **free month**.

### 1. Abroad

If the version has left for a master's, savings stay as they are, own income is 0 and
nothing else happens. Scholarship and living cost abroad are assumed to cancel out.

### 2. Tutoring places

There are `plan.students` places, all filled in month 0. From month 1 on, each filled
place empties with chance `tutoring.leaveChance`; each empty place fills with chance
`tutoring.refillChance`. The two never happen to one place in the same month.

### 3. Hours in the week

Capacity = `time.freeHours`, plus `time.breakExtra` in a free month. With chance
`time.badMonthChance` the month is bad and capacity is multiplied by
(1 − `time.badMonthLoss`).

A job takes `job.hours` first. Otherwise an internship takes `internship.hours`
first. What remains, never less than 0, is R.

Wanted hours per week:

| Item | Wanted |
|---|---|
| Study | `plan.studyHours` in a term month, otherwise 0 |
| Lessons | filled places × (`plan.lessonHours` + `plan.prepHours`) |
| Other paid work | `plan.sideHours` from `plan.sideStart` |
| Job skills | `plan.skillHours` |
| Master's applications | `plan.mastersHours` from `plan.mastersStart` until the last deadline among the ticked programmes, that month included |
| Internship applications | `plan.internshipApplications` × `internship.hoursEach` ÷ W, in `plan.internshipSearch` only |
| Job applications | `plan.jobApplications` × `job.hoursEach` ÷ W, while searching for a job |

If the total fits in R, everything gets its full hours. If not, the month is
**over-full**, and `plan.priority` decides:

- `lessons`: lessons first, then all other items cut by the same factor.
- `study`: study first, then all other items cut by the same factor.
- `equal`: all items cut by the same factor.

The **given share** of an item is given ÷ wanted hours (1 if nothing was wanted).

### 4. Grades

At the end of a counted term, h is the average study hours given per week over the
term's months. The term grade is

    start average + gain × log2(h ÷ usual hours) + luck

with the log2 part held between −2 and 2 (−2 if h is 0), luck drawn each term with
spread `grades.luck`, and the result held between 0 and 10. The running average is
weighted by credits, starting from `grades.startAverage` with `grades.startCredits`.

### 5. Internship

In the search month, n = applications × given share. The chance of getting one is
1 − (1 − p)^n with p = `internship.chanceEach`. It then runs for
`plan.internshipMonths` months from `plan.internshipStart`, which must be after the
search month. It stops if a graduate job starts. It counts as done for job
applications once its first month has begun.

### 6. Job skills

Skill hours add up: given skill hours × W each month.

### 7. Applying for master's programmes

Master's hours add up the same way. Each application costs `masters.hoursEach`
hours. Ticked programmes are taken in order of deadline (table order for the same
month). In its deadline month a programme is applied for if

- the hours added up so far, this month included, cover it after paying for earlier
  applications,
- the running average is at least the programme's minimum, if it has one, and
- the planned graduation month is no later than the programme's cut-off, if it has one.

Otherwise it is skipped. The running average used is the one at the end of that month.

The chance of a **funded offer** (a place plus a scholarship that covers living) is

    programme's chance × (1 + bonus × (running average − reference average))

held between 0 and 0.95. The programme's chance is a range of its own.

Decisions are related, because the same application goes everywhere. Each version has
one shared normal number F, and each programme one of its own, e. With r =
`masters.alike`, an offer arrives if √r·F + √(1−r)·e is below the normal quantile of
the chance. Each programme's own chance is right for any r; r only decides how much
offers come together.

Offers are known in `masters.decisionMonth`.

### 8. Leaving

In `masters.startMonth`, before that month's money, the version leaves if all hold:

1. it has an offer from a programme whose cut-off, if any, is not before the actual
   graduation month, and it has actually graduated before this month,
2. visa and papers do not fail (chance `masters.papersFail`, drawn once),
3. savings at the end of the previous month cover `masters.upFront`, which is then paid,
4. with `plan.preference` = `job`: it has no graduate job offer.

With several usable offers the first in table order is taken. Leaving ends any job.

### 9. Job search

A version searches in month t if t ≥ `plan.jobSearchStart`, it has no job offer, and
it is not waiting to leave. With preference `masters` it is waiting to leave from the
decision month until the start month, if it then holds an offer that passes test 1
with the *planned* graduation month.

The chance per application is

    base × (1 + skill gain × min(skill hours, 300) ÷ 100) × (internship boost if one was done)

held at 0.9 or below, using skill hours up to the end of the month. The chance of an
offer this month is 1 − (1 − p)^n, n = applications × given share. Work starts after
`job.monthsToStart` (rounded) further months, at least one, and not before
G + 1. From then on the job is held to the end or until leaving.

### 10. Money

    + family support
    + lessons: filled places × lesson hours × W × share held × price ÷ 1000 × given share
    + other paid work: given hours × W × share that finds paid work × rate ÷ 1000 × ramp
    + internship pay, in its months
    + job pay × share kept after insurance and tax
    − living cost
    − tuition, in the first month of each counted term
    − a surprise cost, with chance `money.surpriseChance`, size drawn each time

Ramp is (months since the start + 1) ÷ `side.rampMonths`, at most 1.
**Own income** is lessons + other paid work + internship + job. Savings may go below
zero, which means borrowing or asking for help.

## Where a version ends up

Exactly one of these, in December 2028, checked in this order:

1. **On a funded master's**
2. **Graduate job** (started, or an offer signed)
3. **Graduated, still looking**
4. **Still studying**

## What is left out

- Living cost and scholarship abroad, exchange rates, inflation and interest.
- Illness beyond a "bad month", family events, military service, moving house.
- Language tests: the model assumes any test a programme needs is done in time.
- Whether a programme accepts your degree. Untick any that do not.
- Quality of study hours, course difficulty, and changing your plan halfway: a real
  person adapts, a version does not.
- The ranges are independent of each other, except the decisions in section 7. In
  life, a bad year for jobs is also a bad year for internships, so real spreads are
  likely wider than the ones shown.

## Comparing plans

A plan to compare is your inputs with some of them changed. All plans are played with
the same seed, so version 1,234 has the same illnesses, the same students leaving and
the same luck at every university in each plan. Only what the change causes differs.

For each result the page takes the difference in every version, and shows the mean of
those differences. The margin after it is 2.576 standard errors (99%) of that mean. A
difference smaller than its margin is shown as *no clear difference*.

## Ranking what matters

One input at a time is moved, everything else stays as you set it, and the luck stays
the same. The ranking orders inputs by how far the result travels between the two ends
and your own value.

- **What you do not know**: each range is set to its lowest value in every version,
  then to its highest. For the programmes, all chances move together.
- **What you decide**: each choice is moved down and up by a fixed step, shown in the
  table. A choice from a list is compared with each other option. The programmes are
  compared between applying to none and to all on the list.

Facts about you, goals and the months of the master's calendar are not in it. Inputs
that only matter together are missed by moving one at a time. An input with a wide
range ranks high partly because the range is wide: that says where finding out more
would help.

## Keeping a forecast and scoring it

A kept forecast stores the day it was made, its inputs, 19 points of the spread (5%,
10%, … 95%) of savings, own income and grade average for each month, and the share of
versions for four yes-or-no questions. It is never recalculated.

Only months after the month in which the forecast was made count, and a yes-or-no
answer counts only if it became known after that month.

- **Inside the band**: a good forecast has the true value inside its 8-in-10 band
  about 8 times in 10. Always inside means the ranges were too wide.
- **Miss**: the average over the 19 points of 2 × (level − 1 if the truth is below the
  point, otherwise level) × (truth − point). It is close to the usual CRPS: for a
  forecast that names a single number it equals the plain distance to the truth.
  Lower is better, and hedging or false confidence both cost.
- **Yes or no**: (share − 1)² if it happened, share² if not (the Brier score). Saying
  50 out of 100 to everything scores 0.25.

The months of one life hang together: one lucky job makes many months look good. Two
years of one person can show that a forecast was badly off, never that it was right.
