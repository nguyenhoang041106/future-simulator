// The examples in the documents are what other tools copy, so they have to load.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { exampleInputs } from '../src/registry.js';
import { parseFile } from '../src/inputs.js';
import { parseRecord, emptyRecord } from '../src/record.js';

const doc = (name) => readFileSync(new URL(`../docs/${name}`, import.meta.url), 'utf8');
const example = (text) => text.match(/```json\n([\s\S]*?)```/)[1];

test('the inputs file in the document loads whole, and so does its plan', () => {
  const text = doc('inputs-intro.md'), data = JSON.parse(example(text));
  data.plans = JSON.parse(`{${text.match(/`("plans": .*)`/)[1]}}`).plans;
  const read = parseFile(JSON.stringify(data), exampleInputs(), []);
  assert.deepEqual(read.notes, []);
  assert.equal(read.inputs['money.start'], 12.5);
  assert.deepEqual(read.plans, data.plans);
});

test('the record file in the document loads whole', () => {
  const data = JSON.parse(example(doc('RECORD.md'))), { record, notes } = parseRecord(JSON.stringify(data), emptyRecord());
  assert.deepEqual(notes, []);
  assert.deepEqual(record.happened, data.happened);
});
