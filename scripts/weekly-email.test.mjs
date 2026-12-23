import test from 'node:test'; import assert from 'node:assert/strict';
import { weekly, filtersFor } from './weekly-email.mjs';
const cfg = { domain: 'x.test', name: 'X' }, now = new Date('2026-12-22T12:00:00Z');
const job = (id, o) => ({ feed: 'f/x', id, company: 'Acme', title: 'Robot Operator', cat: 'operate', url: 'https://a.test', posted: '2026-12-20', places: ['Austin'], work: 'On-site', employment: '', pay: '', payLow: 0, facts: [], ...o });
// Runs the email's template the way the mail service would, for one reader's tags.
const render = (body, tags) => {
  const out = [], on = [true];
  for (const t of body.split(/({%.*?%})/)) {
    const c = t.match(/^{% if (.*) %}$/);
    if (c) on.push(on.at(-1) && c[1].split(' and ').every(x => { const [, tag, not] = x.match(/^'([^']+)' (not )?in subscriber\.tags$/); return tags.includes(tag) !== !!not; }));
    else if (t === '{% endif %}') on.pop(); else if (on.at(-1)) out.push(t);
  }
  assert.equal(on.length, 1, 'every if is closed'); return out.join('');
};
const jobs = [job('1'), job('2', { title: 'Data Labeler', cat: 'label', work: 'Remote' }), job('3', { title: 'AI Evaluator - Danish', cat: 'teach', work: 'Remote' }), job('4', { title: 'Old Pilot Job', posted: '2026-10-01', firstSeen: '2026-10-01' }), job('5', { title: 'Bad {% endif %} {{ x }}', cat: 'label', work: 'Remote' })];
const m = weekly({ jobs, now, cfg });
test('readers see only their kinds of job', () => {
  const r = render(m.body, ['operate']); assert.match(r, /Robot Operator/); assert.doesNotMatch(r, /Data Labeler|Danish|Old Pilot/);
});
test('remote-only readers never see on-site jobs', () => { const r = render(m.body, ['operate', 'label', 'remote-only']); assert.match(r, /Data Labeler/); assert.doesNotMatch(r, /Robot Operator|Operate robots/); });
test('language readers get their language', () => assert.match(render(m.body, ['language-danish']), /Jobs in Danish/));
test('job titles cannot break the template', () => assert.doesNotMatch(m.body, /{{ x }}|Bad {%/));
test('counts only new jobs', () => assert.equal(m.count, 4));
test('people with no match are left out', () => {
  const f = filtersFor(m.audience, { operate: 'T1', label: 'T2', 'remote-only': 'R' });
  assert.deepEqual(f.filters.map(x => x.value), ['T2']);
  assert.deepEqual(f.groups[0].filters.map(x => [x.operator, x.value]), [['contains', 'T1'], ['not_contains', 'R']]);
});
