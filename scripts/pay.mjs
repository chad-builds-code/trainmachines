// Pay figures for the pay pages. Only advertised US-dollar hourly pay counts.
export const PAY_GROUPS = [
  { key: 'robot', slug: 'robot-operator', name: 'Robot operators', job: 'robot operator', test: (j, kind) => j.cat === 'operate' && kind === 'robots' },
  { key: 'vehicle', slug: 'self-driving-vehicle-operator', name: 'Self-driving vehicle operators', job: 'self-driving vehicle operator', test: (j, kind) => j.cat === 'operate' && kind === 'vehicles' },
  { key: 'collect', slug: 'data-collector', name: 'Data collectors', job: 'data collector for AI and robotics', test: j => j.cat === 'collect' },
];
export const MIN_SAMPLE = 5; // below this we list pay but don't quote a median
export const hourly = j => j.rate && j.rate.per === 'hour' && j.rate.cur === '$';
export const median = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
export function payStats(jobs) {
  const rows = jobs.filter(hourly), starts = rows.filter(j => !/^Up to/.test(j.rate.pre || '')).map(j => j.rate.lo);
  return { rows, n: starts.length, companies: new Set(rows.map(j => j.company)).size, low: Math.min(...starts), high: Math.max(...starts), top: Math.max(...rows.map(j => j.rate.hi)), median: starts.length >= MIN_SAMPLE ? median(starts) : null };
}
export const money = n => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
export const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
