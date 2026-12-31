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

In the lists below, **Basis** says where the example value comes from: *example*
belongs to a made-up student, *guess* has not been measured by anyone we found, and
*sourced* has a published figure behind it, linked on the page.
