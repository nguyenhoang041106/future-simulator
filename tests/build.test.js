import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { buildPage, markdownToHtml, inputsDocument } from '../tools/build.js';
import { INPUTS } from '../src/registry.js';

const page = buildPage();

test('the page is one file that may not load or send anything', () => {
  assert.match(page, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(page, /<script[^>]+src=|<link[^>]+href=|@import|url\(|\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon/);
});

test('the joined script parses and has no module lines left', () => {
  const script = /<script>([\s\S]*)<\/script>/.exec(page)[1];
  assert.doesNotMatch(script, /^\s*(import|export)\s/m);
  assert.doesNotThrow(() => new vm.Script(script));
});

test('the model document is inside the page', () => {
  assert.match(page, /<h3>What is left out<\/h3>/);
  assert.match(page, /start average \+ gain × log2/);
});

test('the small markdown reader covers what the documents use', () => {
  assert.equal(markdownToHtml('## A & B\n\none *two* **three** `x<y`\nnext'), '<h3>A &amp; B</h3>\n<p>one <em>two</em> <strong>three</strong> <code>x&lt;y</code>\nnext</p>');
  assert.equal(markdownToHtml('- a\n  b\n- c'), '<ul><li>a b</li><li>c</li></ul>');
  assert.equal(markdownToHtml('1. a\n2. b'), '<ol><li>a</li><li>b</li></ol>');
  assert.equal(markdownToHtml('| a | b |\n|---|---|\n| 1 | `2` |'), '<div class="scroll"><table><thead><tr><th>a</th><th>b</th></tr></thead><tbody><tr><td>1</td><td><code>2</code></td></tr></tbody></table></div>');
  assert.equal(markdownToHtml('    x = 1\n    y < 2'), '<pre><code>x = 1\ny &lt; 2</code></pre>');
});

test('the input document lists every input', () => {
  const doc = inputsDocument();
  for (const i of INPUTS) assert.ok(doc.includes('`' + i.id + '`'), i.id);
});
