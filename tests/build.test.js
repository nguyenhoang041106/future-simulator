import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { existsSync, readFileSync } from 'node:fs';
import { buildPage, buildGuide, markdownToHtml, inputsDocument } from '../tools/build.js';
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

test('the guide is one offline file with its pictures inside', () => {
  const html = buildGuide(), text = readFileSync(new URL('../docs/GUIDE.md', import.meta.url), 'utf8');
  const wanted = [...text.matchAll(/!\[([^\]]+)\]\(pictures\/([\w-]+\.png)\)/g)], images = [...html.matchAll(/<img width="\d+" src="data:image\/png;base64,([^"]+)" alt="([^"]+)">/g)];
  assert.ok(wanted.length >= 6);
  assert.deepEqual(images.map((m) => m[2]), wanted.map((m) => m[1]));
  images.forEach((m, k) => assert.deepEqual(Buffer.from(m[1], 'base64'), readFileSync(new URL(`../docs/pictures/${wanted[k][2]}`, import.meta.url))));
  assert.equal((html.match(/<h1>/g) ?? []).length, 1);
  assert.doesNotMatch(html, /https?:\/\/|<script|\{\{|!\[/);
  assert.match(html, /default-src 'none'/);
});

test('the guide only names buttons, tabs and inputs that the page has', () => {
  const page = buildPage(), known = (words) => page.includes(words) || INPUTS.some((i) => i.label === words);
  const guide = readFileSync(new URL('../docs/GUIDE.md', import.meta.url), 'utf8');
  const bold = [...guide.matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1]);
  assert.ok(bold.length >= 12);
  assert.deepEqual(bold.filter((w) => !known(w)), []);
  const first = guide.split('Where to find the ten:')[1].split('When you are done')[0].split('\n').filter((l) => l.startsWith('| ')).slice(1).map((l) => l.split('|')[1].trim());
  assert.deepEqual(first, INPUTS.filter((i) => i.first).sort((a, b) => a.first - b.first).map((i) => i.label));
});

test('the ready pages in dist are the ones the sources build', (t) => {
  const ready = (name) => new URL(`../dist/${name}`, import.meta.url);
  if (!existsSync(ready('Guide.html'))) return t.skip('nothing built yet');
  assert.ok(readFileSync(ready('Future Simulator.html'), 'utf8') === page, 'run npm run build');
  assert.ok(readFileSync(ready('Guide.html'), 'utf8') === buildGuide(), 'run npm run build');
});
