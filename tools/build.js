// Joins the sources into one offline page, and writes the documents that come from the input list.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { INPUTS, SECTIONS, exampleInputs } from '../src/registry.js';
import { writeFile } from '../src/inputs.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const SCRIPTS = ['src/registry.js', 'src/rng.js', 'src/stats.js', 'src/inputs.js', 'src/model.js', 'src/summary.js', 'src/story.js', 'src/compare.js', 'src/rank.js', 'src/record.js', 'src/note.js', 'src/money.js',
  'page/charts.js', 'page/shared.js', 'page/view-compare.js', 'page/view-rank.js', 'page/view-record.js', 'page/app.js'];

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => s.split(/(`[^`]+`)/).map((part) => (part.startsWith('`') && part.length > 2
  ? `<code>${escape(part.slice(1, -1))}</code>`
  : escape(part).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>'))).join('');

export function markdownToHtml(text, { shift = 1, picture } = {}) {
  return text.replace(/^\n+|\s+$/g, '').split(/\n\s*\n/).map((block) => {
    const lines = block.split('\n');
    const heading = /^(#+) (.*)$/.exec(block);
    if (heading) return `<h${heading[1].length + shift}>${inline(heading[2])}</h${heading[1].length + shift}>`;
    const image = /^!\[([^\]]+)\]\(([^)]+)\)$/.exec(block);
    if (image && picture) return picture(escape(image[1]), image[2]);
    if (lines.every((l) => l.startsWith('    '))) return `<pre><code>${escape(lines.map((l) => l.slice(4)).join('\n'))}</code></pre>`;
    if (lines[0].startsWith('|')) {
      const row = (l, tag) => `<tr>${l.split('|').slice(1, -1).map((c) => `<${tag}>${inline(c.trim())}</${tag}>`).join('')}</tr>`;
      return `<div class="scroll"><table><thead>${row(lines[0], 'th')}</thead><tbody>${lines.slice(2).map((l) => row(l, 'td')).join('')}</tbody></table></div>`;
    }
    const list = /^(- |\d+\. )/.exec(lines[0]);
    if (list) {
      const items = [];
      for (const l of lines) { if (/^(- |\d+\. )/.test(l)) items.push(l.replace(/^(- |\d+\. )/, '')); else items[items.length - 1] += ' ' + l.trim(); }
      const tag = list[1] === '- ' ? 'ul' : 'ol';
      return `<${tag}>${items.map((i) => `<li>${inline(i)}</li>`).join('')}</${tag}>`;
    }
    return `<p>${inline(block)}</p>`;
  }).join('\n');
}

export function buildPage() {
  const script = SCRIPTS.map((f) => `// ${f}\n` + read(f).replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n');
  const names = [...script.matchAll(/^(?:const|let|function|class) ([\w$]+)/gm)].map((m) => m[1]);
  const twice = names.filter((n, k) => names.indexOf(n) !== k);
  if (twice.length) throw new Error(`Two files both define ${twice.join(', ')}.`);
  if (script.includes('</script')) throw new Error('A source would close the script tag early.');
  const model = markdownToHtml(read('docs/MODEL.md').replace(/^# .*\n/, ''));
  const parts = { STYLE: read('page/style.css'), SCRIPT: `'use strict';\n${script}`, MODEL: model, VERSION: JSON.parse(read('package.json')).version };
  return read('page/template.html').replace(/\{\{(\w+)\}\}/g, (_, k) => parts[k]);
}

export function buildGuide() {
  const picture = (alt, path) => {
    const png = readFileSync(new URL(`docs/${path}`, root));
    return `<img width="${Math.round(png.readUInt32BE(16) / 2)}" src="data:image/png;base64,${png.toString('base64')}" alt="${alt}">`; // taken at double size
  };
  const parts = { GUIDE: markdownToHtml(read('docs/GUIDE.md'), { shift: 0, picture }), VERSION: JSON.parse(read('package.json')).version };
  return read('page/guide.html').replace(/\{\{(\w+)\}\}/g, (_, k) => parts[k]);
}

export function inputsDocument() {
  const show = (v) => (typeof v === 'object' && !Array.isArray(v) ? `${v.low} / ${v.likely} / ${v.high}` : Array.isArray(v) ? 'a list, see below' : String(v));
  const what = { number: 'number', whole: 'whole number', range: 'range', month: 'month', pick: 'one word', terms: 'list of terms', programmes: 'list of programmes' };
  const table = SECTIONS.map((s) => `## ${s.title}\n\n| Id | Name | Kind | Unit | Example value | Basis |\n|---|---|---|---|---|---|\n` + INPUTS.filter((i) => i.section === s.id)
    .map((i) => `| \`${i.id}\` | ${i.label} | ${what[i.kind]} | ${i.unit ?? ''}${i.options ? i.options.map(([k]) => `\`${k}\``).join(', ') : ''} | ${show(i.value)} | ${i.status} |`).join('\n')).join('\n\n');
  return read('docs/inputs-intro.md').trim() + '\n\n' + table + '\n';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync(new URL('dist/', root), { recursive: true });
  writeFileSync(new URL('dist/Future Simulator.html', root), buildPage());
  writeFileSync(new URL('dist/Guide.html', root), buildGuide());
  writeFileSync(new URL('docs/INPUTS.md', root), inputsDocument());
  mkdirSync(new URL('examples/', root), { recursive: true });
  writeFileSync(new URL('examples/example-student.json', root), writeFile({ name: 'Example student (made up)', inputs: exampleInputs(), yours: [] }));
  console.log('Built dist/Future Simulator.html, dist/Guide.html, docs/INPUTS.md and examples/example-student.json');
}
