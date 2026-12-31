// Writes examples/Example note.md with the made-up student. Given a file name, writes a note there whose typed names
// try to become links, tags and table cells: the hard case for the vault check.
import { writeFileSync } from 'node:fs';
import { exampleInputs } from '../src/registry.js';
import { runMany } from '../src/model.js';
import { summarise } from '../src/summary.js';
import { withChanges } from '../src/compare.js';
import { ranker } from '../src/rank.js';
import { makeForecast } from '../src/record.js';
import { makeNote } from '../src/note.js';
import { readFileSync } from 'node:fs';

const hard = process.argv[2], day = '2026-12-31', model = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const nasty = 'Kế hoạch [[Home]] #tag | x %%y%% `z` $a$ ==b== ![[index]] <!-- c --> https://example.com/', versions = hard ? 2000 : 10000;
const inputs = exampleInputs();
if (hard) { inputs.programmes[0].name = nasty; inputs.terms[0].name = nasty; }
const play = (v) => runMany(v, { versions, seed: 1 }), run = play(inputs), plan = (name, changes) => { const v = withChanges(inputs, changes); return { name, changes, inputs: v, run: play(v) }; };
const r = ranker(inputs, { versions: hard ? 500 : 4000, seed: 1 });
while (!r.step(100000));
const note = makeNote({ day, model, seed: 1, inputs, yours: [], run, s: summarise(run, inputs), rank: r.rows,
  plans: [plan(hard ? nasty : 'Example: two more students', { 'plan.students': 5 }), plan("Example: no master's applications", { apply: 'none' })],
  record: { forecasts: hard ? [makeForecast({ id: 'x', name: nasty, made: day, model, seed: 1, run, inputs })] : [], happened: { months: {}, events: {} } } });
writeFileSync(hard ?? new URL('../examples/Example note.md', import.meta.url), note);
