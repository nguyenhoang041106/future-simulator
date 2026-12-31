# The record file

"Save the record" on the last tab writes a JSON file with the kept forecasts and what
happened. "Load a record" lays a file over what is already there: months, answers and
forecasts that the file lacks stay as they are.

Another tool, such as a money tracker, can fill in months. It only needs this much:

```json
{
  "format": "future-simulator-record",
  "version": 1,
  "happened": {
    "months": {
      "2027-01": { "savings": 13.2, "income": 4.5 },
      "2027-02": { "savings": 15, "income": 4.1, "average": 7.25 }
    },
    "events": {
      "internship": { "answer": true, "month": "2027-05" }
    }
  }
}
```

- `format` and `version` have to be exactly as above.
- **months**: any month from `2027-01` to `2028-12`, each with any of these:
  - `savings`: money at the end of the month, in million VND. It may be negative.
  - `income`: own income in that month, in million VND, without family support.
  - `average`: the grade average out of 10, as it stood at the end of the month.
- **events**: `internship`, `offer` (at least one funded offer), `job` (a graduate job
  offer) and `abroad` (left for a funded master's). `answer` is true or false, and
  `month` is the month it became known.
- An entry that is unknown or out of range is skipped and named on screen.

`forecasts` is written by the page. Each holds its date, the version of the model, the
inputs, 19 points of the spread for every month, and four shares. They are not meant to
be edited: a forecast changed afterwards proves nothing.
