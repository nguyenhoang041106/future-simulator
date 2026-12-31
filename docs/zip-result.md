# Result: Future Simulator 1.0.1

Finished 31 December 2026, in three stages. Version 1.0.1 is from 1 January 2027.

## New in 1.0.1

From January 2027 on, the word "null" stood under "Write down what happened" until the first month was filled in. It is gone.
Nothing else changed. The numbers, the saved files and the notes are the same as in 1.0.0.

## What works

- 67 inputs, each with a basis: 28 belong to a made-up student, 36 are guesses and 3 have a published figure behind them. All can be changed.
- The spread of savings, income, grades, a first job and funded master's places over 24 months, and one version month by month.
- Up to three plans beside your inputs, on the same luck.
- A ranking of what matters most, split into what you do not know and what you decide.
- Kept forecasts, scored against what happened each month.
- New: **Save as a note** makes a dated Markdown note with the results, the plans, the ranking and every input with its basis.
- New: `money-summary.json` from the money cockpit can be loaded. Its spending sets the living cost.
- New: a guide with pictures.

## What was tested

| Test | Result |
|---|---|
| Automatic tests against answers known by hand or by formula | 134 of 134 pass |
| The same tests and the finished page in Edge on a Windows test machine of GitHub, every visible button pressed | All pass, nothing asked from the internet |
| A second version of the model, written separately in Python | 38 input sets and 1,634 figures agree as closely as chance allows |
| The finished page driven in Chromium on Linux: buttons, files, charts by mouse and keyboard, light and dark, phone width | 25 of 25 checks pass |
| Mistakes put into the code on purpose, over all three stages | 144 of 144 are caught, after tests were added for the ones that first slipped through |
| Two saved notes, one with names meant to break it, placed in four made-up vaults with the vault test lab 1.0.0 | Only the notes were added. A planted change elsewhere was noticed. After deleting the notes, each vault equalled its start |
| The same two notes read by a separate Markdown program | No stray link, tag, code or broken table |

The page asked for no other address in any of these checks. The reports are in `test-report/`.

## What was not tested

- Your own laptop. The Windows check ran on a test machine. Firefox and Safari were not tried.
- Obsidian itself. The note was checked as plain Markdown.
- A real `money-summary.json`. The example follows the written format, not a file from the finished money cockpit.
- Real numbers, and a forecast against real months.
- Whether the model describes real life well. Nobody can know that before 2029. The two versions of the model share one author and one description, so a wrong idea in the description would be in both.

## Choices made

- The page downloads the note and never writes into a vault.
- The note has the properties `tags`, `created` and `updated`, and `wiki/me` is only a suggestion.
- A second note on one day gets a " (1)" from the browser and replaces nothing.
- From the money file only spending is used. Its income is left out, because the file does not say how much came from family.
- Living cost needs at least three whole months of spending and uses twelve at most: the lowest, the middle and the highest month.
- The help text of family support now says what to do with tuition money. The old one could make savings look too high.

## Open points

- The model leaves out life abroad after leaving, inflation, interest, a change of plan halfway, and bad luck that arrives together. Real spreads are likely wider.
- The page covers January 2027 to December 2028 only.
- The programme and job chances stay guesses until better figures turn up.
