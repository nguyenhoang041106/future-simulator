// Small SVG charts: a fan over months, a line, columns, and a stacked bar. All text goes in as text, never as HTML.
import { MONTHS } from '../src/registry.js';
import { monthLabel } from '../src/inputs.js';

const SVG = 'http://www.w3.org/2000/svg';

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k in node && k !== 'list' && typeof v !== 'string') node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return node;
}

function draw(parent, tag, attrs, text) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text != null) node.textContent = text;
  parent.append(node);
  return node;
}

const tip = () => document.getElementById('tip');
export function showTip(x, y, title, rows) {
  const t = tip();
  t.replaceChildren(el('div', {}, title), ...rows.map(([value, label, color]) => el('div', {}, color ? el('span', { class: 'key line', style: `background:${color}` }) : null, el('b', {}, value), el('span', {}, label))));
  t.hidden = false;
  const w = t.offsetWidth, h = t.offsetHeight;
  t.style.left = `${Math.max(6, x + 14 + w > innerWidth ? x - w - 14 : x + 14)}px`;
  t.style.top = `${Math.max(6, Math.min(y - h / 2, innerHeight - h - 6))}px`;
}
export const hideTip = () => { tip().hidden = true; };

function niceTicks(low, high, wanted = 4) {
  const raw = (high - low) / wanted || 1, power = 10 ** Math.floor(Math.log10(raw)), lead = raw / power;
  const step = (lead <= 1 ? 1 : lead <= 2 ? 2 : lead <= 5 ? 5 : 10) * power, out = [];
  for (let k = Math.floor(low / step + 1e-9); k * step < high + step - 1e-9; k++) out.push(+(k * step).toFixed(10));
  return out.length > 1 ? out : [out[0], out[0] + step];
}

// Common frame: draws the axes, then redraws whenever the width changes.
function frame(card, { height = 210, low, high, format, label, paint }) {
  const box = el('div', { style: `min-height:${height}px` }), ticks = niceTicks(low, high), y0 = ticks[0], y1 = ticks[ticks.length - 1];
  const render = () => {
    const width = Math.max(260, box.clientWidth), m = { left: 46, right: 12, top: 16, bottom: 24 };
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`); svg.setAttribute('height', height);
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', label);
    const y = (v) => m.top + (height - m.top - m.bottom) * (1 - (v - y0) / (y1 - y0));
    for (const t of ticks) {
      draw(svg, 'line', { x1: m.left, x2: width - m.right, y1: y(t), y2: y(t), stroke: t === 0 || t === y0 ? 'var(--axis)' : 'var(--grid)' });
      draw(svg, 'text', { x: m.left - 7, y: y(t) + 4, 'text-anchor': 'end' }, format(t));
    }
    paint(svg, { width, height, m, y, y0, y1 });
    box.replaceChildren(svg);
  };
  card.append(box);
  let last = 0;
  new ResizeObserver(() => { if (box.clientWidth !== last) { last = box.clientWidth; render(); } }).observe(box);
  return box;
}

function monthAxis(svg, { width, height, m }, x) {
  const every = width < 440 ? 12 : width < 560 ? 6 : 3;
  for (let k = 0; k < MONTHS; k += every) draw(svg, 'text', { x: x(k), y: height - 6, 'text-anchor': k ? 'middle' : 'start' }, k % 12 ? monthLabel(k).slice(0, 3) : monthLabel(k));
}

function goalLine(svg, { width, m, y }, goal, format) {
  const gy = y(goal);
  draw(svg, 'line', { x1: m.left, x2: width - m.right, y1: gy, y2: gy, stroke: 'var(--ink2)', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' });
  draw(svg, 'text', { x: m.left + 4, y: gy - 5, class: 'goal' }, `Your goal ${format(goal)}`);
}

function crosshair(svg, { width, height, m }, x, step, tell) {
  const line = draw(svg, 'line', { y1: m.top, y2: height - m.bottom, stroke: 'var(--ink2)', visibility: 'hidden' });
  const hit = draw(svg, 'rect', { x: m.left, y: 0, width: width - m.left - m.right, height, fill: 'transparent', tabindex: 0, 'aria-label': 'Arrow keys read the months one by one' });
  let k = 0;
  const go = (month) => {
    k = Math.min(MONTHS - 1, Math.max(0, month));
    line.setAttribute('x1', x(k)); line.setAttribute('x2', x(k)); line.setAttribute('visibility', 'visible');
    const r = svg.getBoundingClientRect();
    showTip(r.left + (x(k) * r.width) / width, r.top + r.height / 2, monthLabel(k), tell(k));
  };
  const leave = () => { line.setAttribute('visibility', 'hidden'); hideTip(); };
  hit.addEventListener('pointermove', (e) => { const r = svg.getBoundingClientRect(); go(Math.round((((e.clientX - r.left) * width) / r.width - m.left) / step)); });
  hit.addEventListener('pointerleave', leave);
  hit.addEventListener('focus', () => go(k));
  hit.addEventListener('blur', leave);
  hit.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(k + d); } });
}

export function tableView(heads, rows) {
  return el('details', { class: 'table' }, el('summary', {}, 'Show as a table'), el('div', { class: 'scroll' }, el('table', {},
    el('thead', {}, el('tr', {}, heads.map((h, k) => el('th', { class: k ? 'n' : '' }, h)))),
    el('tbody', {}, rows.map((r) => el('tr', {}, r.map((c, k) => el('td', { class: k ? 'n' : '' }, c))))))));
}

const LEGEND = [['Middle version', 'line', 1], ['5 in 10 versions', '', 0.42], ['8 in 10 versions', '', 0.18]];

// truths: what really happened, by month number.
export function fanChart(card, { rows, format, goal, truths = {}, label, color = 'var(--s1)' }) {
  const known = Object.entries(truths).map(([k, v]) => [+k, v]);
  let low = Math.min(...rows.map((r) => r.p10)), high = Math.max(...rows.map((r) => r.p90));
  for (const v of [...(goal != null ? [goal] : []), ...known.map(([, x]) => x)]) { low = Math.min(low, v); high = Math.max(high, v); }
  card.append(el('div', { class: 'legend' }, LEGEND.map(([t, kind, o]) => el('span', {}, el('span', { class: `key ${kind}`, style: `background:${color};opacity:${o}` }), t)), known.length ? el('span', {}, el('span', { class: 'key dot' }), 'What happened') : null));
  frame(card, { low, high, format, label, paint(svg, f) {
    const step = (f.width - f.m.left - f.m.right) / (MONTHS - 1), x = (k) => f.m.left + k * step;
    const path = (a, b) => 'M' + rows.map((r, k) => `${x(k)},${f.y(r[a])}`).join('L') + (b ? 'L' + rows.map((r, k) => `${x(k)},${f.y(r[b])}`).reverse().join('L') + 'Z' : '');
    draw(svg, 'path', { d: path('p10', 'p90'), fill: color, opacity: 0.18 });
    draw(svg, 'path', { d: path('p25', 'p75'), fill: color, opacity: 0.28 });
    if (goal != null) goalLine(svg, f, goal, format);
    draw(svg, 'path', { d: path('p50'), fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round' });
    for (const [k, v] of known) draw(svg, 'circle', { cx: x(k), cy: f.y(v), r: 4.5, fill: 'var(--ink)', stroke: 'var(--surface)', 'stroke-width': 2 });
    monthAxis(svg, f, x);
    crosshair(svg, f, x, step, (k) => [...(k in truths ? [[format(truths[k]), 'what happened', 'var(--ink)']] : []), [format(rows[k].p50), 'middle', color], [`${format(rows[k].p25)} to ${format(rows[k].p75)}`, '5 in 10 versions'], [`${format(rows[k].p10)} to ${format(rows[k].p90)}`, '8 in 10 versions'], ...(goal != null ? [[format(goal), 'your goal']] : [])]);
  } });
  card.append(tableView(['Month', '1 in 10 below', '1 in 4 below', 'Middle', '1 in 4 above', '1 in 10 above', ...(known.length ? ['What happened'] : [])], rows.map((r, k) => [monthLabel(k), ...['p10', 'p25', 'p50', 'p75', 'p90'].map((p) => format(r[p])), ...(known.length ? [k in truths ? format(truths[k]) : ''] : [])])));
}

export function lineChart(card, { values, format, label, what, color = 'var(--s1)' }) {
  frame(card, { height: 180, low: 0, high: 1, format, label, paint(svg, f) {
    const step = (f.width - f.m.left - f.m.right) / (MONTHS - 1), x = (k) => f.m.left + k * step;
    draw(svg, 'path', { d: 'M' + values.map((v, k) => `${x(k)},${f.y(v)}`).join('L'), fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round' });
    monthAxis(svg, f, x);
    crosshair(svg, f, x, step, (k) => [[format(values[k]), what, color]]);
  } });
  card.append(tableView(['Month', 'Out of 100'], values.map((v, k) => [monthLabel(k), format(v)])));
}

// series: [{ name, values, color }], one value a month
export function linesChart(card, { series, format, label }) {
  const all = series.flatMap((s) => s.values);
  card.append(el('div', { class: 'legend' }, series.map((s) => el('span', {}, el('span', { class: 'key line', style: `background:${s.color}` }), s.name))));
  frame(card, { low: Math.min(0, ...all), high: Math.max(...all), format, label, paint(svg, f) {
    const step = (f.width - f.m.left - f.m.right) / (MONTHS - 1), x = (k) => f.m.left + k * step;
    for (const s of series) draw(svg, 'path', { d: 'M' + s.values.map((v, k) => `${x(k)},${f.y(v)}`).join('L'), fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round' });
    monthAxis(svg, f, x);
    crosshair(svg, f, x, step, (k) => series.map((s) => [format(s.values[k]), s.name, s.color]));
  } });
  card.append(tableView(['Month', ...series.map((s) => s.name)], Array.from({ length: MONTHS }, (_, k) => [monthLabel(k), ...series.map((s) => format(s.values[k]))])));
}

// columns: [{ value, name, tick }]
export function columnChart(card, { columns, high, format, tell, label, goalAt, goalText, color = 'var(--s1)', height = 180 }) {
  frame(card, { height, low: 0, high, format, label, paint(svg, f) {
    const slot = (f.width - f.m.left - f.m.right) / columns.length, w = Math.max(1, Math.min(24, slot - 2));
    columns.forEach((c, k) => {
      const cx = f.m.left + slot * (k + 0.5), top = f.y(c.value), base = f.y(0), r = Math.min(4, w / 2, base - top);
      if (c.value > 0) draw(svg, 'path', { d: `M${cx - w / 2},${base}V${top + r}q0,${-r} ${r},${-r}H${cx + w / 2 - r}q${r},0 ${r},${r}V${base}Z`, fill: color });
      const hit = draw(svg, 'rect', { x: cx - slot / 2, y: f.m.top, width: slot, height: base - f.m.top, fill: 'transparent', tabindex: k ? -1 : 0, 'aria-label': `${c.name}: ${tell(c)}` });
      const show = () => { const b = hit.getBoundingClientRect(); hit.setAttribute('fill', 'var(--ink)'); hit.setAttribute('opacity', 0.07); showTip(b.right, b.top + b.height / 2, c.name, [[tell(c), '']]); };
      const hide = () => { hit.setAttribute('fill', 'transparent'); hideTip(); };
      hit.addEventListener('pointerenter', show); hit.addEventListener('pointerleave', hide); hit.addEventListener('focus', show); hit.addEventListener('blur', hide);
      hit.addEventListener('keydown', (e) => { const n = { ArrowRight: hit.nextHit, ArrowLeft: hit.previousHit }[e.key]; if (n) { e.preventDefault(); n.focus(); } });
      const before = svg.lastHit; if (before) { before.nextHit = hit; hit.previousHit = before; } svg.lastHit = hit;
      if (c.tick) draw(svg, 'text', { x: c.edge ? cx - slot / 2 : cx, y: f.height - 6, 'text-anchor': 'middle' }, c.tick);
    });
    if (goalAt != null) {
      const gx = f.m.left + slot * goalAt, right = gx > f.width * 0.6;
      draw(svg, 'line', { x1: gx, x2: gx, y1: 4, y2: f.y(0), stroke: 'var(--ink2)', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' });
      draw(svg, 'text', { x: gx + (right ? -6 : 6), y: 12, 'text-anchor': right ? 'end' : 'start', class: 'goal' }, goalText);
    }
  } });
  card.append(tableView(['', 'Out of 100'], columns.map((c) => [c.name, tell(c)])));
}
