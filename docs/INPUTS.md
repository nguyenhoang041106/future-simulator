# The inputs file

The page saves and loads its inputs as a JSON file. Another tool, such as a money
tracker, can write one too.

```json
{
  "format": "future-simulator-inputs",
  "version": 1,
  "name": "From my money tracker",
  "inputs": {
    "money.start": 12.5,
    "money.living": { "low": 5, "likely": 6, "high": 7.5 }
  }
}
```

Rules:

- `format` and `version` have to be exactly as above.
- `inputs` may hold any part of the list below. What the file leaves out stays as it
  is in the page.
- An entry that is unknown or out of range is skipped and named on screen. The rest
  still loads.
- `yours` is optional: a list of ids to mark as your own numbers. Without it, every
  entry in the file is marked as yours, which is what another tool wants.
- `plans` is optional: up to three plans to compare, each `{ "name", "changes" }`.
  `changes` holds ids from the list below with their new values, plus `"apply"`:
  `"none"` or `"all"` for the programmes. Example:
  `"plans": [{ "name": "Two more students", "changes": { "plan.students": 5 } }]`
  Terms and the programme list itself cannot be changed in a plan.
- **range** is `{ "low": …, "likely": …, "high": … }`, in that order of size.
- **month** is text such as `"2028-06"`.
- Money is in million VND, hourly rates in thousand VND, percentages as typed on the
  page (5 means 5%).
- **terms** is a list of `{ "name", "start", "end", "credits" }`, start and end being
  the first and last month. Terms may not overlap.
- **programmes** is a list of `{ "id", "name", "apply", "deadline", "minGrade",
  "graduateBy", "chance", "note", "source" }`. `id` is a short word of your own,
  `apply` is true or false, `chance` is a range in percent, and `minGrade`,
  `graduateBy`, `note` and `source` may be left out.

## A money file instead

"Load inputs" also takes a `money-summary.json`, and reads only this much of it:

    {
      "format": "money-summary",
      "version": 1,
      "generated": "2026-12-31",
      "currency": "VND",
      "months": [{ "month": "2026-10", "spending": 5600000 }]
    }

- Amounts are in VND, not in millions. At least three whole months need spending above 0.
- Months that were not over on the day in `generated` do not count, and at most the last
  twelve do.
- `money.living` becomes the lowest, the middle and the highest month. Anything else in the
  file is ignored.

## The inputs

In the lists below, **Basis** says where the example value comes from: *example*
belongs to a made-up student, *guess* has not been measured by anyone we found, and
*sourced* has a published figure behind it, linked on the page.

## You today

| Id | Name | Kind | Unit | Example value | Basis |
|---|---|---|---|---|---|
| `grades.startAverage` | Grade average so far | number | out of 10 | 7.2 | example |
| `grades.startCredits` | Credits behind that average | number | credits | 90 | example |
| `grades.usualHours` | Study hours that earned it | number | h a week | 15 | example |
| `grades.graduation` | Planned graduation month | month |  | 2028-06 | example |
| `terms` | Terms left | list of terms |  | a list, see below | example |
| `money.start` | Savings on 1 January 2027 | number | million VND | 10 | example |

## Your plan

| Id | Name | Kind | Unit | Example value | Basis |
|---|---|---|---|---|---|
| `plan.studyHours` | Study outside class, in term | number | h a week | 18 | example |
| `plan.students` | Tutoring students | whole number | places | 3 | example |
| `plan.lessonHours` | Paid lesson time per student | number | h a week | 3 | example |
| `plan.prepHours` | Preparation and travel per student | number | h a week | 1.5 | example |
| `plan.sideHours` | Other paid work | number | h a week | 3 | example |
| `plan.sideStart` | Other paid work starts | month |  | 2027-03 | example |
| `plan.skillHours` | Job skills and portfolio | number | h a week | 4 | example |
| `plan.internshipApplications` | Internship applications | whole number | in total | 15 | example |
| `plan.internshipSearch` | Month you send internship applications | month |  | 2027-04 | example |
| `plan.internshipStart` | Internship starts | month |  | 2027-07 | example |
| `plan.internshipMonths` | Internship length | whole number | months | 2 | example |
| `plan.jobSearchStart` | Job search starts | month |  | 2028-04 | example |
| `plan.jobApplications` | Job applications | number | a month | 10 | example |
| `plan.mastersHours` | Work on master's applications | number | h a week | 5 | example |
| `plan.mastersStart` | Work on master's applications starts | month |  | 2027-08 | example |
| `plan.priority` | When the week is too full | one word | `lessons`, `study`, `equal` | lessons | example |
| `plan.preference` | Funded master's or job, if both come | one word | `masters`, `job` | masters | example |

## Time

| Id | Name | Kind | Unit | Example value | Basis |
|---|---|---|---|---|---|
| `time.freeHours` | Hours left in a term week | range | h a week | 32 / 42 / 50 | guess |
| `time.breakExtra` | Extra hours outside term | range | h a week | 10 / 20 / 30 | guess |
| `time.badMonthChance` | Chance a month goes badly | range | % each month | 5 / 10 / 20 | guess |
| `time.badMonthLoss` | Hours lost in a bad month | range | % of hours | 25 / 50 / 80 | guess |

## Grades

| Id | Name | Kind | Unit | Example value | Basis |
|---|---|---|---|---|---|
| `grades.gain` | Grade gained by doubling study hours | range | points out of 10 | 0.1 / 0.5 / 1.2 | guess |
| `grades.luck` | Luck in a term grade | range | points, typical swing | 0.15 / 0.3 / 0.5 | guess |
| `grades.slipChance` | Chance graduation comes late | range | % | 5 / 15 / 30 | guess |
| `grades.slipMonths` | How late, if it does | range | months | 3 / 6 / 12 | guess |

## Tutoring and other paid work

| Id | Name | Kind | Unit | Example value | Basis |
|---|---|---|---|---|---|
| `tutoring.price` | Price of a lesson hour | range | thousand VND | 80 / 120 / 170 | guess |
| `tutoring.held` | Lessons that take place | range | % | 75 / 88 / 95 | guess |
| `tutoring.leaveChance` | Chance a student stops | range | % each month | 2 / 5 / 10 | guess |
| `tutoring.refillChance` | Chance an empty place fills | range | % each month | 15 / 30 / 60 | guess |
| `side.rate` | Other paid work, price of a paid hour | range | thousand VND | 80 / 150 / 250 | guess |
| `side.paidShare` | Share of other work hours that are paid | range | % | 20 / 45 / 75 | guess |
| `side.rampMonths` | Months until other work is steady | range | months | 2 / 5 / 9 | guess |

## Money

| Id | Name | Kind | Unit | Example value | Basis |
|---|---|---|---|---|---|
| `money.family` | Family support | range | million VND a month | 3 / 4 / 5 | example |
| `money.living` | Living cost | range | million VND a month | 5 / 6 / 7.5 | sourced |
| `money.tuition` | Tuition you pay yourself | range | million VND a term | 0 / 0 / 0 | example |
| `money.surpriseChance` | Chance of a surprise cost | range | % each month | 5 / 10 / 20 | guess |
| `money.surpriseSize` | Size of a surprise cost | range | million VND | 0.5 / 2 / 8 | guess |

## Internship and first job

| Id | Name | Kind | Unit | Example value | Basis |
|---|---|---|---|---|---|
| `internship.chanceEach` | Chance per internship application | range | % | 1 / 5 / 15 | guess |
| `internship.hoursEach` | Hours per internship application | range | h | 0.5 / 1.5 / 4 | guess |
| `internship.pay` | Internship pay | range | million VND a month | 4 / 5 / 8 | sourced |
| `internship.hours` | Internship hours with travel | range | h a week | 30 / 42 / 50 | guess |
| `internship.boost` | What an internship does to job odds | range | times | 1 / 1.4 / 2.5 | guess |
| `job.chanceEach` | Chance per job application | range | % | 0.7 / 2 / 6 | guess |
| `job.hoursEach` | Hours per job application | range | h | 0.5 / 2 / 5 | guess |
| `job.skillGain` | Better odds per 100 h of job skills | range | % | 0 / 15 / 40 | guess |
| `job.monthsToStart` | Months from offer to first day | range | months | 1 / 1 / 3 | guess |
| `job.pay` | First job, offered pay | range | million VND a month | 9 / 12.5 / 18 | sourced |
| `job.kept` | Pay kept after insurance and tax | range | % | 86 / 89 / 92 | guess |
| `job.hours` | Job hours with travel | range | h a week | 44 / 50 / 60 | guess |

## Master's applications

| Id | Name | Kind | Unit | Example value | Basis |
|---|---|---|---|---|---|
| `programmes` | Programmes | list of programmes |  | a list, see below | guess |
| `masters.referenceGrade` | Average those chances are meant for | number | out of 10 | 7.5 | guess |
| `masters.gradeBonus` | Better odds per grade point above that average | range | % | 20 / 60 / 120 | guess |
| `masters.alike` | How alike the programmes' decisions are | range | % | 20 / 45 / 75 | guess |
| `masters.hoursEach` | Hours for one master's application | range | h | 12 / 22 / 40 | guess |
| `masters.decisionMonth` | Month you know the programmes' answers | month |  | 2028-05 | guess |
| `masters.startMonth` | Month you would leave | month |  | 2028-09 | guess |
| `masters.papersFail` | Chance visa or papers fail | range | % | 2 / 5 / 15 | guess |
| `masters.upFront` | Cash needed before leaving | range | million VND | 25 / 40 / 70 | guess |

## Goals

| Id | Name | Kind | Unit | Example value | Basis |
|---|---|---|---|---|---|
| `goals.income` | Own income, average month of 2027 | number | million VND | 5 | example |
| `goals.savings` | Savings on 31 August 2028 | number | million VND | 40 | example |
| `goals.grade` | Final grade average | number | out of 10 | 7.5 | example |
