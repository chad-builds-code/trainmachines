import test from 'node:test'; import assert from 'node:assert/strict';
import { payStats, median, csvCell } from './pay.mjs';
const j = (lo, hi = lo, o = {}) => ({ company: o.company || 'A', rate: { lo, hi, per: 'hour', cur: '$', ...o } });
test('median', () => { assert.equal(median([3, 1, 2]), 2); assert.equal(median([1, 2, 3, 10]), 2.5); });
test('leaves out other currencies, salaries and per-approved-hour pay', () => assert.equal(payStats([j(20), j(30, 30, { cur: 'CA$' }), j(100000, 120000, { per: 'year' }), j(30, 30, { per: 'approved hour' })]).rows.length, 1));
test('"up to" pay is never treated as starting pay', () => { const s = payStats([j(20), j(90, 90, { pre: 'Up to ' })]); assert.equal(s.high, 20); assert.equal(s.top, 90); });
test('no median from a handful of jobs', () => { assert.equal(payStats([j(20), j(22), j(24), j(26)]).median, null); assert.equal(payStats([20, 22, 24, 26, 28].map(x => j(x))).median, 24); });
test('spreadsheet cells cannot run formulas', () => assert.equal(csvCell('=1+1'), "'=1+1"));
test('opening names keep their closing bracket', async () => { const { closed } = await import('./groups.mjs'); assert.equal(closed('Site Team (LA'), 'Site Team (LA)'); assert.equal(closed('Thai (Thailand)'), 'Thai (Thailand)'); assert.equal(closed(''), ''); });
