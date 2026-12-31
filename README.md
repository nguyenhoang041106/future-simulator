# Future Simulator

One offline page that plays out January 2027 to December 2028 thousands of times,
from ranges you type in for study, grades, tutoring, money, job hunting and funded
master's applications. It shows how the results spread, compares plans on the same luck, ranks
what matters most, and scores a kept forecast against what happened.

It does not predict. It works out what your own numbers imply when they are
combined, and marks every number as an example, a guess, sourced, or yours.

## Use it

Open `dist/Future Simulator.html` in a browser (after building), or the copy in the ZIP.

## Work on it

Node 20 or newer. Nothing to install.

```
npm test            # 134 tests against cases with a known answer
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
