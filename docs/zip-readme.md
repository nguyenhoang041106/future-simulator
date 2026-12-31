# Future Simulator 1.0.1

One web page that plays out 2027 and 2028 thousands of times from ranges you set, and shows how the results spread: savings, income, grades, a first job, and funded master's places. It compares choices, ranks what matters most, keeps a forecast and checks it against what happened. It works offline and nothing needs installing.

It does not predict. It works out what your numbers imply when they are combined.

## Start on Windows

1. Right-click the ZIP and choose **Extract All**. Pick a normal folder such as Documents, not your notes folder.
2. Double-click `Future Simulator.html`. It opens in Edge or Chrome.
3. Replace the ten inputs that are listed at the top. Until then, the results describe a made-up student.
4. Press **Save inputs** and keep the file.

`Guide.html` shows all of this with pictures, and what to do with the results.

## What is in the folder

| File | What it is |
|---|---|
| `Future Simulator.html` | The tool |
| `Guide.html` | The guide, with pictures |
| `RESULT.md` | What was built, tested and not tested, and the choices made |
| `examples/` | Made-up files: inputs, a saved note and a money file |
| `test-report/` | What the tests and the made-up vaults showed |
| `upgrade-rules.json` | For the vault test lab: the one kind of file that this tool may add to a vault |
| `Source code/` | Everything the page is built from, and the full description of the model |

## Replace these first

1. Grade average so far, and the credits behind it
2. Planned graduation month
3. Tutoring students
4. Price of a lesson hour
5. Living cost
6. Family support
7. Savings on 1 January 2027
8. Programmes: untick, add, and set your own chances
9. Cash needed before leaving
10. Hours left in a term week

A range is the lowest, the most likely and the highest value you can believe. If you are unsure, make it wider.

## The assumptions that matter most

From the ranking on the page, with the made-up student. Your own numbers will change this order. Figures are out of 100 versions.

- **On a funded master's in December 2028** (16 with the example inputs): the chances at the programmes (5 with all of them at their lowest, 27 at their highest), living cost (22 to 6), lesson price (7 to 22) and the cash needed before leaving (22 to 7).
- **A graduate job:** the chance per job application (54 to 82).
- **Savings in August 2028:** lesson price (34 to 85 million) and living cost (82 to 32 million).
- **The final grade average** hardly moves whatever you do, because the credits already behind it weigh so much.

The programme and job chances are guesses. No official acceptance rate was found for any programme on the list, and no figure per job application for Vietnam. Each one says so on the page.

## The vault

The page cannot open or change a vault. **Save as a note** puts a Markdown file in your downloads folder, and it only reaches your notes if you move it there. `wiki/me` is a good place. Make a backup of the vault first, as for every upgrade. The note opens in Obsidian without any plugin.

## Undo and remove

- **A note you moved into the vault:** delete it. Nothing else in the vault changed.
- **The tool:** press **Back to the examples**, remove the kept forecasts and months on the last tab, then delete the folder. The page remembers inputs and forecasts only in the browser that you used.
- **Coming from 0.1.0 or 0.2.0:** save your inputs and your record there first, then load both files here. After that, the old folder can go.

## For a Claude chat that gets this folder

- Start with `RESULT.md`. `Source code/docs/MODEL.md` is the full specification of the model.
- A useful task: ask the person for the ten inputs above, one short question at a time, and write a partial inputs file that they load with **Load inputs**. `Source code/docs/INPUTS.md` describes the file. Leave out a value they did not give, because then it stays marked as an example.
- `Source code/docs/RECORD.md` describes the file with kept forecasts and what happened each month.
- Results are shares of played versions, never the person's real odds. The programme and job chances are guesses, so do not present them as facts.
- Put nothing in the person's vault without their word. If they want a note there, back up the vault, copy the one file, and compare with `upgrade-rules.json` if they have the vault test lab.
- `Source code/README.md` says how to test and build.

MIT licence. The text is in `LICENSE.txt`.
