// Small summaries of many versions.

export function quantile(sorted, p) {
  const at = p * (sorted.length - 1), i = Math.floor(at), j = Math.min(i + 1, sorted.length - 1);
  return sorted[i] + (sorted[j] - sorted[i]) * (at - i);
}

export function outOf100(share) {
  if (share <= 0) return '0';
  if (share >= 1) return '100';
  if (share < 0.005) return 'under 1';
  if (share > 0.995) return 'over 99';
  return String(Math.round(share * 100));
}

export function samplingError(share, n) {
  return 1.96 * Math.sqrt((share * (1 - share)) / n);
}

function roundStep(raw) {
  const power = 10 ** Math.floor(Math.log10(raw)), lead = raw / power;
  return (lead <= 1 ? 1 : lead <= 2 ? 2 : lead <= 5 ? 5 : 10) * power;
}

export function histogram(values, wantedBins = 20) {
  let low = Infinity, high = -Infinity;
  for (const v of values) { if (v < low) low = v; if (v > high) high = v; }
  if (!(high > low)) return { step: 0, bins: [{ from: low, to: low, count: values.length }] };
  const step = roundStep((high - low) / wantedBins);
  const first = Math.floor(low / step), last = Math.max(first, Math.ceil(high / step) - 1);
  const bins = [];
  for (let k = first; k <= last; k++) bins.push({ from: k * step, to: (k + 1) * step, count: 0 });
  for (const v of values) bins[Math.min(Math.floor(v / step) - first, bins.length - 1)].count++;
  return { step, bins };
}
