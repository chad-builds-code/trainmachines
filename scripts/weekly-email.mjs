// Writes the weekly email. Everyone gets the same email; Buttondown shows each person only their sections.
//   node scripts/weekly-email.mjs            saves a preview to out/weekly.html
//   with BUTTONDOWN_API_KEY set              creates a draft in Buttondown
//   with EMAIL_MODE=send as well             sends it
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { CATS, makeGroups, where, languagesIn } from './groups.mjs';

const esc = s => String(s ?? '').replace(/[{}]/g, '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MAX = 10;

export function weekly({ jobs, now = new Date(), cfg }) {
  const site = `https://${cfg.domain}`, since = new Date(now - 7 * 864e5).toISOString().slice(0, 10);
  const fresh = jobs.filter(j => (j.firstSeen || j.posted) >= since);
  // Group against the full board so links match the site's page addresses.
  const isFresh = new Set(fresh.map(j => `${j.feed}/${j.id}`));
  const groups = makeGroups(jobs).map(g => ({ ...g, fresh: g.list.filter(j => isFresh.has(`${j.feed}/${j.id}`)) })).filter(g => g.fresh.length);
  const isRemote = g => g.fresh.some(j => j.work === 'Remote');
  const item = g => `<p style="margin:0 0 16px"><a href="${site}/jobs/${g.slug}/" style="color:#25060f;font-weight:bold;font-size:17px">${esc(g.title)}</a>${g.fresh.length > 1 ? ` (${g.fresh.length} new)` : ''}<br>${[esc(g.company), esc(where(g)), esc(g.pay)].filter(Boolean).join(' · ')}</p>`;
  const local = g => isRemote(g) ? item(g) : `{% if 'remote-only' not in subscriber.tags %}${item(g)}{% endif %}`;
  const cats = Object.keys(CATS).map(k => ({ k, list: groups.filter(g => g.cat === k) })).filter(c => c.list.length)
    // remote jobs first, so remote-only readers aren't left with an empty section by the cap
    .map(c => ({ ...c, remote: c.list.some(isRemote), shown: [...c.list].sort((a, b) => isRemote(b) - isRemote(a)).slice(0, MAX) }));
  const langs = new Map();
  for (const g of groups) for (const j of g.fresh) for (const l of languagesIn(j.title)) { if (!langs.has(l)) langs.set(l, new Map()); langs.get(l).set(g.slug, { g, j }); }

  const section = (tag, title, inner, remote = true) => `{% if '${tag}' in subscriber.tags${remote ? '' : " and 'remote-only' not in subscriber.tags"} %}<h2 style="font-size:22px;margin:30px 0 14px">${title}</h2>${inner}{% endif %}\n`;
  const body = `<!-- buttondown-editor-mode: fancy -->\n<p>New jobs this week that fit what you chose.</p>\n`
    + [...langs].sort().map(([l, m]) => section(`language-${l.toLowerCase()}`, `Jobs in ${l}`, [...m.values()].slice(0, MAX).map(({ g, j }) => local({ ...g, fresh: [j] })).join(''), [...m.values()].some(({ j }) => j.work === 'Remote'))).join('')
    + cats.map(c => section(c.k, CATS[c.k][0], c.shown.map(local).join('') + (c.list.length > MAX ? `<p><a href="${site}/work/${c.k}/">See all of these</a></p>` : ''), c.remote)).join('')
    + `<p style="margin-top:34px;font-size:14px">You signed up at ${cfg.domain}. <a href="{{ unsubscribe_url }}">Unsubscribe</a>${cfg.postal ? `<br>${esc(cfg.operator || cfg.name)}, ${esc(cfg.postal)}` : ''}</p>`;
  const audience = [...cats.map(c => ({ tag: c.k, remote: c.remote })), ...[...langs].map(([l, m]) => ({ tag: `language-${l.toLowerCase()}`, remote: [...m.values()].some(({ j }) => j.work === 'Remote') }))];
  return { count: fresh.length, body, audience, subject: "This week’s new jobs for you", slug: `weekly-${now.toISOString().slice(0, 10)}` };
}

// Only people with at least one matching job get the email.
export function filtersFor(audience, ids) {
  const has = v => ({ field: 'subscriber.tags', operator: 'contains', value: v }), lacks = v => ({ field: 'subscriber.tags', operator: 'not_contains', value: v });
  const known = audience.filter(a => ids[a.tag]);
  const open = known.filter(a => a.remote || !ids['remote-only']), limited = known.filter(a => !a.remote && ids['remote-only']);
  return { predicate: 'or', filters: open.map(a => has(ids[a.tag])), groups: limited.map(a => ({ predicate: 'and', filters: [has(ids[a.tag]), lacks(ids['remote-only'])], groups: [] })) };
}

async function main() {
  const root = new URL('../', import.meta.url), read = async f => JSON.parse(await readFile(new URL(f, root)));
  const cfg = await read('site.config.json'), mail = weekly({ jobs: (await read('data/jobs.json')).jobs, cfg });
  await mkdir(new URL('out/', root), { recursive: true }); await writeFile(new URL('out/weekly.html', root), mail.body);
  if (!mail.count) return console.log('No new jobs this week, so no email.');
  const key = process.env.BUTTONDOWN_API_KEY;
  if (!key) return console.log(`Preview saved to out/weekly.html: "${mail.subject}". No API key, so nothing was created.`);
  const send = process.env.EMAIL_MODE === 'send';
  if (send && !cfg.postal) throw new Error('Add your mailing address to "postal" in site.config.json before sending.');
  const call = async (url, o = {}) => {
    const r = await fetch(url.startsWith('http') ? url : `https://api.buttondown.com/v1${url}`, { ...o, signal: AbortSignal.timeout(30000), headers: { authorization: `Token ${key}`, 'content-type': 'application/json', 'x-api-version': '2026-11-10' } });
    if (!r.ok) throw new Error(`Buttondown said ${r.status}: ${(await r.text()).slice(0, 300)}`); return r.json();
  };
  const ids = {}; for (let u = '/tags'; u;) { const p = await call(u); p.results.forEach(t => ids[t.name] = t.id); u = p.next; }
  const filters = filtersFor(mail.audience, ids);
  if (!filters.filters.length && !filters.groups.length) return console.log('Nobody has signed up for this week’s kinds of job, so no email.');
  const made = await call('/emails', { method: 'POST', body: JSON.stringify({ subject: mail.subject, body: mail.body, slug: mail.slug, filters, status: send ? 'about_to_send' : 'draft', archival_mode: 'disabled' }) });
  console.log(`${send ? 'Sending' : 'Draft created'}: "${mail.subject}" (${made.id})`);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
