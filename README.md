# Future Simulator

One offline page that plays out January 2027 to December 2028 thousands of times,
from ranges you type in for study, grades, tutoring, money, job hunting and funded
master's applications. It shows how the results spread, compares plans on the same luck, ranks
what matters most, and scores a kept forecast against what happened.

It does not predict. It works out what your own numbers imply when they are
combined, and marks every number as an example, a guess, sourced, or yours.

![Where 10,000 versions of a made-up student stand in December 2028](docs/pictures/results.png)

The picture shows a made-up student. "16" means that 16 of 100 played versions ended that way,
not that anyone's real chance is 16%.

## Use it

1. Open `dist/Future Simulator.html` here on GitHub and press the download button.
2. Double-click the downloaded file. It runs in the browser, offline, with nothing to install.
3. Replace the ten inputs that are listed at the top, then press **Save inputs**.

`dist/Guide.html` explains the rest with pictures. The same text is in [docs/GUIDE.md](docs/GUIDE.md).

## How far to trust it

- The programme and job chances are guesses. No official acceptance rates were found.
- 135 tests check the maths against answers known by hand or by formula, and a second version of the
  model, written separately in Python, agrees with the first.
- It was tested in Chromium on Linux and in Edge on a Windows test machine, not in Firefox or Safari.
- It leaves out inflation, interest, life abroad and bad luck that arrives together, so real spreads
  are likely wider. [docs/MODEL.md](docs/MODEL.md) describes the whole model, and
  [docs/zip-result.md](docs/zip-result.md) lists what was tested, the choices made and the open points.

## Work on it

Node 20 or newer. Nothing to install.

```
npm test            # 135 tests against cases with a known answer
npm run build       # writes dist/Future Simulator.html and docs/INPUTS.md
npm run examples    # writes examples/Example note.md, after a change of version or model
npm run crosscheck  # compares the engine with a separate Python version (needs numpy)
```

`tests/browser.mjs` drives the built page in a real browser. It needs Playwright and
a Chromium; the first lines of the file say how to start it. `tools/pictures.mjs` takes the pictures
of the guide in the same way. `tools/vault-check.py` places saved notes in made-up vaults and lets the
vault test lab compare them.

| Folder | Holds |
|---|---|
| `src/registry.js` | every input, its limits, example value, basis and source |
| `src/model.js` | the engine |
| `src/compare.js`, `src/rank.js`, `src/record.js` | plans side by side, what matters most, forecasts and their scores |
| `src/note.js`, `src/money.js` | the saved note, and the living cost from a money file |
| `src/` (rest) | random numbers, checks and files, summaries, the month-by-month story |
| `dist/` | the finished page and guide, written by the build |
| `page/` | the page: template, style, charts, form, and one file per tab |
| `docs/GUIDE.md` | the guide, built into `dist/Guide.html` |
| `docs/MODEL.md` | the full specification of the model, also shown in the page |
| `docs/INPUTS.md` | the inputs file, for other tools that want to write one |
| `docs/RECORD.md` | the record file: kept forecasts and what happened |
| `docs/zip-*.md` | the read-me and the result file of the ZIP |
| `tools/` | build, cross-check, packing |

To change the model, change `docs/MODEL.md` first, then `src/model.js` and
`tools/crosscheck.py`, each from the document.

MIT licence.
