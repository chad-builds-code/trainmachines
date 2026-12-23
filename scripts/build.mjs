// Turns data/jobs.json into a static site in dist/.
import { readFile, writeFile, mkdir, rm, cp } from 'node:fs/promises';
import { CATS, makeGroups, where, languagesIn, SEARCH_NAMES, PLACES } from './groups.mjs';
import { PAY_GROUPS, payStats, money, csvCell } from './pay.mjs';
const root = new URL('../', import.meta.url), read = f => readFile(new URL(f, root), 'utf8');
const cfg = JSON.parse(await read('site.config.json')), { checked, jobs } = JSON.parse(await read('data/jobs.json')), companies = JSON.parse(await read('data/companies.json'));
const origin = `https://${cfg.domain}`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const link = u => /^https:\/\//.test(u) ? esc(u) : '#';
const day = (d, y) => new Date(d.length > 10 ? d : d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(y && { year: 'numeric' }), timeZone: 'America/New_York' });
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const PLATFORMS = [
  ['DataAnnotation', 'https://www.dataannotation.tech/', 'Rating and writing AI answers'], ['Outlier', 'https://outlier.ai/', 'Expert AI training'],
  ['Mercor', 'https://work.mercor.com/', 'Expert projects'], ['Handshake AI', 'https://joinhandshake.com/ai/', 'Subject experts and students'],
  ['Alignerr', 'https://www.alignerr.com/', 'Labelbox’s expert network'], ['Prolific', 'https://www.prolific.com/participants', 'Paid studies and AI tasks'],
  ['micro1', 'https://www.micro1.ai/', 'Expert AI training'], ['Mindrift', 'https://mindrift.ai/', 'Toloka’s expert network'],
  ['CrowdGen', 'https://crowdgen.com/', 'Appen’s contributor site'], ['OneForma', 'https://www.oneforma.com/', 'Language and data tasks'],
  ['TELUS Digital', 'https://www.telusinternational.ai/', 'Search and AI rating'], ['DataForce', 'https://dataforcecommunity.transperfect.com/', 'TransPerfect’s contributor site'],
];

// Paid placements: [{ "slug": "company-job-title", "until": "2027-01-22" }]. The slug is the last part of the job's address.
const today = new Date().toISOString().slice(0, 10), featured = new Set(JSON.parse(await read('data/featured.json')).filter(f => f.until >= today).map(f => f.slug));
const groups = makeGroups(jobs).map(g => ({ ...g, featured: featured.has(g.slug) })).sort((a, b) => b.featured - a.featured);
for (const s of featured) if (!groups.some(g => g.slug === s)) console.warn(`Featured job not found: ${s}`);
const about = Object.fromEntries(companies.map(c => [c.name, c.about])); about.Claru = 'Real-world video for AI and robotics';
const count = list => list.reduce((n, g) => n + g.list.length, 0);

const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-5-6 5z"/></svg>';
const row = g => `<li class="job${g.featured ? ' featured" data-f="1' : ''}" data-c="${g.cat}" data-s="${g.slug}" data-v="${g.payLow.toFixed(1)}" data-n="${g.list.length}" data-q="${esc(`${g.title} ${g.company}`.toLowerCase())}" data-k="${esc(JSON.stringify(g.variants.map(v => [+(v.work === 'Remote'), +!!v.pay, [v.name, ...v.places, v.work, v.employment, ...v.facts.map(f => f[1])].join(' ').toLowerCase()])))}">
<button class="save" aria-pressed="false" aria-label="Save ${esc(g.title)} at ${esc(g.company)}">${star}</button>
<a href="/jobs/${g.slug}/"><b>${esc(g.title)}</b>${g.list.length > 1 ? `<i class="n">${g.list.length} openings</i>` : ''}${g.featured ? '<i class="n">Featured</i>' : ''}<span class="co">${esc(g.company)}</span></a>
<span class="pl">${esc(where(g))}</span><span class="pay">${esc(g.pay)}</span><time datetime="${g.posted}">${day(g.posted)}</time></li>`;
const section = (k, list, h = 'h3') => `<section class="cat ${k}" id="${k}" data-cat="${k}"><header><${h}><a href="/work/${k}/">${CATS[k][0]}</a></${h}><p>${CATS[k][1]}</p></header><ul>${list.map(row).join('')}</ul></section>`;

const preview = !cfg.buttondown && process.env.PREVIEW; // shows the form locally before the email account exists
const inbox = !cfg.buttondown && cfg.forms; // until Buttondown is connected, sign-ups arrive in the inbox
const alertsOn = !!cfg.buttondown || !!inbox || preview;
// Forms post to FormSubmit, which emails each entry to the address in site.config.json. No reCAPTCHA; the hidden field catches simple bots.
const formTo = (subject, next) => `action="https://formsubmit.co/${encodeURIComponent(cfg.forms).replace('%40', '@')}" method="post"><input type="hidden" name="_subject" value="${esc(subject)}"><input type="hidden" name="_next" value="${origin}${next}"><input type="hidden" name="_template" value="table"><input type="hidden" name="_captcha" value="false"><div class="vh" aria-hidden="true"><input name="_honey" tabindex="-1" autocomplete="off"></div>`;
const languages = [...new Set(jobs.flatMap(j => languagesIn(j.title)))].sort();
const tagName = own => inbox ? own : 'tag'; // FormSubmit needs a different name for every field
const alerts = (cat = '', lang = '') => !alertsOn ? '' : `<section class="alerts" id="alerts"><div><h2>Get new jobs by email</h2><p>${inbox ? 'We’re starting a weekly email with the new jobs that fit you. Join now and you’ll get the first one.' : 'One email a week with the new jobs that fit you. If nothing fits, we don’t send it.'}</p></div>
<form id="alert-form" ${inbox ? `data-inbox ${formTo('Job email sign-up', '/thanks/jobs/')}` : `method="post" target="_blank" ${preview ? 'action="#" data-preview' : `action="https://buttondown.com/api/emails/embed-subscribe/${encodeURIComponent(cfg.buttondown)}"`}>`}
<fieldset><legend>Work you want</legend><div class="picks">${Object.keys(CATS).map(k => `<label class="${k}"><input type="checkbox" name="${tagName(`work_${k}`)}" value="${k}"${k === cat ? ' checked' : ''}><span>${CATS[k][0]}</span></label>`).join('')}</div></fieldset>
<div class="pair"><label>Language you speak well <small>Optional</small><select name="${tagName('language')}" id="alert-lang"><option value="">Any</option>${languages.map(l => `<option value="language-${l.toLowerCase()}"${l === lang ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
<label>City or country <small>Optional</small><input id="alert-place" name="${inbox ? 'place' : 'metadata__place'}" autocomplete="address-level2" maxlength="80"></label></div>
<label class="tick"><input type="checkbox" name="${tagName('remote_only')}" value="remote-only"><span>Remote jobs only</span></label>
<label class="tick"><input type="checkbox" name="${tagName('open_to_employers')}" value="open-to-employers"><span>Employers can ask to contact me. Train Machines will check with me before sharing my details.</span></label>
<div class="send"><label><span class="vh">Email address</span><input type="email" name="email" required autocomplete="email" placeholder="you@example.com"></label><button>Send me jobs</button></div>
<p class="fine" id="alert-note" role="status">${inbox ? 'We’ll ask you to confirm before the first email. Unsubscribe any time.' : 'We’ll email you a link to confirm. Unsubscribe any time.'} <a href="/privacy/">Privacy</a></p></form></section>`;
const counter = cfg.goatcounter ? `<script data-goatcounter="https://${encodeURIComponent(cfg.goatcounter)}.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>` : '';
const track = (kind, ...bits) => `data-goatcounter-click="${esc([kind, ...bits].join(' | ').slice(0, 180))}"`;

const kindOf = Object.fromEntries(companies.map(c => [c.name, c.kind]));
const pays = PAY_GROUPS.map(g => ({ ...g, path: `/pay/${g.slug}/`, jobs: jobs.filter(j => g.test(j, kindOf[j.company])) })).map(g => ({ ...g, s: payStats(g.jobs) }));
const payFor = j => pays.find(g => g.s.rows.length && g.test(j, kindOf[j.company]));
const ld = o => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`;
const crumbs = (...c) => ld({ '@type': 'BreadcrumbList', itemListElement: [['Jobs', '/'], ...c].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: origin + path })) });
const page = ({ title, desc, path, body, cls = '', script = '', noindex, data = '' }) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${origin}${path}">`}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${origin}${path}"><meta property="og:image" content="${origin}/og.png"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ff5c38"><link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon.png"><meta property="og:site_name" content="Train Machines">${cfg.googleVerification ? `<meta name="google-site-verification" content="${esc(cfg.googleVerification)}">` : ''}
<link rel="preload" href="/anybody.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/instrument-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css">${data}</head><body class="${cls}">
<a class="skip" href="#main">Skip to content</a>
<nav class="top"><a class="logo" href="/">Train Machines</a><div><a href="/#board">Jobs</a><a href="/pay/">Pay</a><a href="/#platforms">Platforms</a><a href="/employers/">Employers</a>${alertsOn ? `<a class="sign" href="${body.includes('id="alerts"') ? '' : '/'}#alerts">Get job emails</a>` : ''}</div></nav>
<main id="main">${body}</main>
<footer><div><a class="logo" href="/">Train Machines</a><p>We list jobs. We don’t hire for them. You always apply on the company’s own site, and a real employer never asks you to pay for work.</p></div>
<ul>${Object.entries(CATS).map(([k, c]) => `<li><a href="/work/${k}/">${c[0]}</a></li>`).join('')}</ul><ul><li><a href="/pay/">Pay</a></li><li><a href="/remote/">Remote</a></li>${PLACES.map(p => `<li><a href="/in/${p.slug}/">${p.name}</a></li>`).join('')}</ul><ul><li><a href="/#platforms">Platforms</a></li><li><a href="/employers/">Employers</a></li><li><a href="/privacy/">Privacy</a></li><li><a href="/contact/">Contact</a></li><li><a href="https://hiredinrobotics.com/">Robotics engineering jobs</a></li></ul></footer>
${script}${counter}</body></html>`;

const out = new URL('dist/', root), paths = [];
await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
const put = async (path, html) => { const d = new URL('.' + path, out); await mkdir(d, { recursive: true }); await writeFile(new URL('index.html', d), html); if (!html.includes('content="noindex"')) paths.push(path); };
await cp(new URL('src/assets/', root), out, { recursive: true });

const byCat = k => groups.filter(g => g.cat === k), total = jobs.length, nco = new Set(jobs.map(j => j.company)).size;
const tools = (cats) => `<div class="tools" role="search"><label class="find"><span class="vh">Search jobs</span><input id="q" type="search" placeholder="Search title, company, city or language" autocomplete="off"></label>
<div class="chips">${cats ? `<button data-cat="" aria-pressed="true">All <i>${total}</i></button>` + Object.keys(CATS).map(k => `<button class="${k}" data-cat="${k}" aria-pressed="false">${CATS[k][0]} <i>${count(byCat(k))}</i></button>`).join('') : ''}</div>
<div class="more"><label><input type="checkbox" id="remote">Remote</label><label><input type="checkbox" id="paid">Pay listed</label><label><input type="checkbox" id="saved">Saved</label><label class="sort">Sort <select id="sort"><option value="new">Newest</option><option value="pay">Highest pay</option></select></label><output id="found" aria-live="polite"></output>${alertsOn ? '<a class="tell" href="#alerts">Email me new ones</a>' : ''}</div></div>`;
const none = `<div id="none" hidden><b>No jobs match that.</b><p>Try a broader word or clear the filters.</p><button id="clear">Clear filters</button>${alertsOn ? '<a class="tell" href="#alerts">Email me when one opens</a>' : ''}</div>`;

await put('/', page({ title: 'Train Machines: robot operator, data labeling and AI training jobs', path: '/', cls: 'home', data: ld({ '@graph': [{ '@type': 'WebSite', name: cfg.name, url: origin + '/', description: 'A job board for people who train robots and AI' }, { '@type': 'Organization', name: cfg.name, url: origin + '/', logo: origin + '/icon.png', email: cfg.contact }] }),
  desc: `${total} open jobs training robots and AI: robot operators, data collectors, annotators and AI trainers at ${nco} companies. Updated daily from company hiring pages.`,
  body: `<section class="hero"><svg id="scene" role="img" aria-label="A robot arm at a table with a mug, a duck, a plant and a banana"></svg>
<div class="say"><h1>Get paid to train machines</h1><p>${total} open jobs driving robots, recording tasks, labeling data and coaching AI, at ${nco} companies.</p><div class="acts"><a class="go" href="#board">See the jobs</a>${alertsOn ? '<a class="go line" href="#alerts">Email me new ones</a>' : ''}</div></div>
<div class="task"><p id="ask" aria-live="polite">Draw a box around the <b>duck</b></p><button id="show">Do it for me</button></div></section>
<section class="board" id="board"><div class="head"><h2>Open jobs</h2><p>Checked ${day(checked, 1)}. Every listing links to the company’s own posting.</p></div>${tools(true)}${Object.keys(CATS).filter(k => byCat(k).length).map(k => section(k, byCat(k))).join('')}${none}</section>
${alerts()}<section class="platforms" id="platforms"><div><h2>Sign up once, get matched to tasks</h2><p>These platforms take applications year-round and don’t post individual jobs. Work comes and goes, so many people join a few. We don’t vet them, and none paid to be here.</p></div>
<ul>${PLATFORMS.map(([n, u, d]) => `<li><a ${track('platform', n)} href="${u}" rel="noopener nofollow" target="_blank"><b>${n}</b><span>${d}</span></a></li>`).join('')}</ul></section>
<section class="hire"><h2>Hiring people to train your machines?</h2><p>Put a job at the top of its section for $199, or ask us to add your careers page to the daily check.</p><a class="go" href="/employers/">Post a job</a></section>`,
  script: '<script src="/board.js" defer></script><script src="/scene.js" defer></script>' }));

// A few true sentences about any set of openings, so list pages say something useful at the top.
const listed = list => { const n = list.length, cos = Object.entries(list.reduce((m, j) => (m[j.company] = (m[j.company] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]), st = payStats(list), remote = list.filter(j => j.work === 'Remote').length;
  const and = xs => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
  return [`${plural(n, 'opening')} at ${cos.length === 1 ? cos[0][0] : `${cos.length} companies${cos.length > 3 ? `, with the most at ${and(cos.slice(0, 3).map(c => c[0]))}` : `: ${and(cos.map(c => c[0]))}`}`}.`,
    remote && remote < n ? `${remote} ${remote === 1 ? 'is' : 'are'} remote.` : '', st.n >= 5 ? `Of the ${st.n} that list hourly pay in US dollars, starting pay runs from ${money(st.low)} to ${money(st.high)}.` : ''].filter(Boolean).join(' '); };
const listPage = ({ path, h1, title, intro, color, body, script = '<script src="/board.js" defer></script>', noindex, cat = '' }) => put(path, page({ title, path, desc: intro, cls: 'sub', noindex, data: crumbs([h1, path]),
  body: `<header class="band ${color}"><h1>${esc(h1)}</h1><p>${esc(intro)}</p></header><section class="board">${tools(false)}${body}${none}</section>${alerts(cat)}`, script }));

for (const k of Object.keys(CATS)) { const l = byCat(k), js = l.flatMap(g => g.list), pay = pays.filter(g => g.s.rows.length && g.jobs.some(j => j.cat === k));
  await listPage({ path: `/work/${k}/`, h1: SEARCH_NAMES[k], title: `${SEARCH_NAMES[k]} (${js.length} open) | Train Machines`, color: k, cat: k, noindex: !js.length, intro: `${CATS[k][1]} ${listed(js)}`,
    body: `${pay.length ? `<p class="see">${pay.map(g => `<a href="${g.path}">What ${g.name.toLowerCase()} earn</a>`).join('')}</p>` : ''}<section class="cat ${k} bare" data-cat="${k}"><ul>${l.map(row).join('')}</ul></section>` }); }

// Remote and city pages: the same rows, narrowed to the openings that qualify.
const narrow = ok => groups.map(g => ({ ...g, list: g.list.filter(ok), variants: g.variants.filter(ok) })).filter(g => g.list.length).map(g => { const p = g.list.filter(j => j.pay).sort((a, b) => a.payLow - b.payLow), d = [...new Set(p.map(j => j.pay))];
  return { ...g, places: [...new Set(g.list.flatMap(j => j.places))], works: [...new Set(g.list.map(j => j.work))], work: new Set(g.list.map(j => j.work)).size === 1 ? g.list[0].work : '', posted: g.list[0].posted, payLow: p[0]?.payLow || 0, pay: d.length > 1 ? d[0].replace(/^(From |Up to )?/, 'From ').replace(/–[^ ]+/, '') : d[0] || '' }; });
const spread = gs => Object.keys(CATS).map(k => [k, gs.filter(g => g.cat === k)]).filter(x => x[1].length).map(([k, l]) => section(k, l, 'h2')).join('');
{ const gs = narrow(j => j.work === 'Remote'), js = gs.flatMap(g => g.list);
  await listPage({ path: '/remote/', h1: 'Remote AI training and robotics jobs', title: `Remote AI training and robotics jobs (${js.length} open) | Train Machines`, color: 'teach', noindex: js.length < 3, intro: `${listed(js)} Remote often still means living in a particular country, so check the location first.`, body: spread(gs) }); }
for (const pl of PLACES) { const gs = narrow(j => j.places.some(p => pl.match.test(p))), js = gs.flatMap(g => g.list);
  await listPage({ path: `/in/${pl.slug}/`, h1: `Robotics and AI training jobs in ${pl.name}`, title: `Robotics and AI training jobs in ${pl.name} (${js.length} open) | Train Machines`, color: 'run', noindex: js.length < 3, intro: listed(js), body: spread(gs) }); }

// Pay pages.
const slugOf = new Map(groups.flatMap(g => g.list.map(j => [j, g.slug])));
const bars = g => { const rows = [...g.s.rows].sort((a, b) => b.rate.lo - a.rate.lo || b.rate.hi - a.rate.hi), max = Math.ceil(g.s.top / 10) * 10;
  return `<div class="bars" style="--med:${g.s.median ? g.s.median / max * 100 : 0}%"><ul>${rows.map(j => `<li><a href="/jobs/${slugOf.get(j)}/"><b>${esc(j.title)}</b><span>${esc([j.company, j.places[0]].filter(Boolean).join(', '))}</span></a><div class="rail"><i style="left:${(j.rate.lo / max * 100).toFixed(1)}%;width:${((j.rate.hi - j.rate.lo) / max * 100).toFixed(1)}%"></i></div><strong>${esc(j.pay.replace(' an hour', ''))}</strong></li>`).join('')}</ul></div>`; };
const answer = g => { const s = g.s; return s.median ? `Advertised starting pay for ${g.name.toLowerCase()} runs from ${money(s.low)} to ${money(s.high)} an hour, with a median of ${money(s.median)}. That is based on ${s.n} open jobs at ${s.companies} ${s.companies === 1 ? 'company' : 'companies'} that list US pay, checked ${day(checked, 1)}.` : `${plural(s.rows.length, 'open job')} currently ${s.rows.length === 1 ? 'lists' : 'list'} US hourly pay, too few for a fair median. Checked ${day(checked, 1)}.`; };
const method = rows => { const ca = rows.filter(j => j.places.some(p => /California|, CA\b|San Francisco|San Jose|Santa Clara|Sunnyvale/.test(p))).length; return `<div class="about"><h2>How we get these numbers</h2><p>Every day we read open jobs on company hiring pages and keep the ones that state hourly pay in US dollars. Where a job gives a range, starting pay is the bottom of it. The median is the middle job when they are lined up by starting pay.</p><p>These are advertised rates, not what people report earning. ${ca} of these ${rows.length} jobs are in California, and a few companies post many of them, so pay elsewhere may differ. We leave out bonuses, benefits, overtime and jobs that don’t list pay.</p><p><a href="/pay/data.csv" download>Download all the pay data</a>. You’re welcome to quote it with a link to this page.</p></div>`; };
const dataset = (name, description, path) => ld({ '@type': 'Dataset', name, description, url: origin + path, dateModified: checked.slice(0, 10), creator: { '@type': 'Organization', name: cfg.name, url: origin }, isAccessibleForFree: true, distribution: { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${origin}/pay/data.csv` } });
for (const g of pays) { const s = g.s, open = g.jobs.length, range = s.n ? `${money(s.low)} to ${money(s.high)} an hour` : '';
  await put(g.path, page({ title: `How much do ${g.name.toLowerCase()} make?${s.median ? ` ${money(s.median)} an hour median` : ''} | Train Machines`, path: g.path, cls: 'sub', noindex: !s.rows.length, desc: answer(g), data: crumbs(['Pay', '/pay/'], [g.name, g.path]) + dataset(`Advertised pay for ${g.name.toLowerCase()}`, answer(g), g.path),
    body: `<header class="band ${g.key === 'collect' ? 'collect' : 'operate'} paytop"><div><a class="tag" href="/pay/">Pay</a><h1>How much do ${g.name.toLowerCase()} make?</h1><p>${answer(g)}</p></div>${s.median ? `<p class="big"><b>${money(s.median)}</b><span>an hour, median starting pay</span><span>About $${Math.round(s.median * 2080 / 1000)},000 a year at 40 hours a week</span></p>` : ''}</header>
<section class="paylist"><h2>${s.rows.length ? 'Every open job that lists pay' : 'No open jobs list pay today'}</h2>${s.rows.length ? bars(g) : ''}<p class="fine">${open - s.rows.length ? `${plural(open - s.rows.length, 'other open job')} in this group ${open - s.rows.length === 1 ? 'doesn’t' : 'don’t'} list US hourly pay. ` : ''}<a href="/work/${g.key === 'collect' ? 'collect' : 'operate'}/">See all the jobs</a></p></section>
<div class="detail">${method(g.s.rows)}<div class="about"><h2>Compare</h2><ul class="cmp">${pays.filter(x => x !== g && x.s.rows.length).map(x => `<li><a href="${x.path}">${x.name}</a> <b>${x.s.median ? `${money(x.s.median)} median` : plural(x.s.rows.length, 'job')}</b></li>`).join('')}</ul></div></div>${alerts(g.key === 'collect' ? 'collect' : 'operate')}`, script: '<script src="/board.js" defer></script>' })); }
{ const live = pays.filter(g => g.s.rows.length), best = live.filter(g => g.s.median), text = `What companies advertise for hands-on robot and AI training work: ${best.map(g => `${g.name.toLowerCase()} start at a median of ${money(g.s.median)} an hour`).join(', ')}. Checked ${day(checked, 1)}.`;
  const top = Math.max(...best.map(g => g.s.high), 1), max = Math.ceil(top / 10) * 10;
  await put('/pay/', page({ title: 'Robot operator and AI data job pay, updated daily | Train Machines', path: '/pay/', cls: 'sub', desc: text, data: crumbs(['Pay', '/pay/']) + dataset('Advertised pay for robot and AI data jobs', text, '/pay/'),
    body: `<header class="band label"><h1>What people earn training machines</h1><p>${text}</p></header><section class="paylist"><h2>Starting pay, by job</h2><div class="bars"><ul>${best.map(g => `<li><a href="${g.path}"><b>${g.name}</b><span>${g.s.n} jobs at ${g.s.companies} companies</span></a><div class="rail"><i style="left:${g.s.low / max * 100}%;width:${(g.s.high - g.s.low) / max * 100}%"></i><u style="left:${g.s.median / max * 100}%"></u></div><strong>${money(g.s.median)} median</strong></li>`).join('')}</ul></div><p class="fine">Bars run from the lowest to the highest starting pay. The dark mark is the median. Data labeling and AI coaching jobs aren’t shown because too few of them list US hourly pay.</p></section><div class="detail">${method(live.flatMap(g => g.s.rows))}</div>${alerts()}`, script: '<script src="/board.js" defer></script>' }));
  const rows = jobs.filter(j => j.rate && !/^manual/.test(j.feed)).map(j => [j.company, j.title, CATS[j.cat][0], j.places.join('; '), j.work, (j.rate.pre || '').trim(), j.rate.lo, j.rate.hi, { $: 'USD', 'CA$': 'CAD', '£': 'GBP', '€': 'EUR' }[j.rate.cur] || j.rate.cur, j.rate.per, j.posted, j.url]);
  await writeFile(new URL('pay/data.csv', out), [['company', 'title', 'type', 'location', 'setting', 'qualifier', 'pay_low', 'pay_high', 'currency', 'per', 'posted', 'url'], ...rows].map(r => r.map(csvCell).join(',')).join('\n') + '\n'); }

for (const g of groups) {
  const many = g.list.length > 1, v = [...g.variants].sort((a, b) => a.name.localeCompare(b.name));
  const info = [['Company', `${esc(g.company)}<small>${esc(about[g.company] || '')}</small>`], ['Pay', (esc(g.pay || g.list[0].payNote) || 'Not in the posting') + (payFor(g.list[0]) ? `<small><a href="${payFor(g.list[0]).path}">Compare pay for ${payFor(g.list[0]).name.toLowerCase()}</a></small>` : '')], ['Where', esc(g.places.length > 1 && g.places.length < 5 ? g.places.join('; ') : where(g) || 'See the posting')], ...(g.works.some(Boolean) ? [['Setting', esc(g.works.filter(Boolean).join(' or '))]] : []),
    ['Posted', day(g.posted, 1)], ...(!many && g.list[0].employment ? [['Type', esc(g.list[0].employment)]] : [])];
  const like = byCat(g.cat).filter(x => x !== g).sort((a, b) => (b.work === g.work) - (a.work === g.work)).slice(0, 5);
  await put(`/jobs/${g.slug}/`, page({ title: `${g.title} at ${g.company} | Train Machines`, path: `/jobs/${g.slug}/`, cls: 'sub', data: crumbs([SEARCH_NAMES[g.cat], `/work/${g.cat}/`], [g.title, `/jobs/${g.slug}/`]), desc: `${g.title} at ${g.company}. ${[where(g), g.pay].filter(Boolean).join('. ')}.`,
    body: `<header class="band ${g.cat}"><a class="tag" href="/work/${g.cat}/">${CATS[g.cat][0]}</a><h1>${esc(g.title)}</h1><p>${esc(g.company)}${many ? `, ${g.list.length} openings` : ''}</p>${many ? '<a class="go" href="#openings">Choose an opening</a>' : `<a class="go" ${track('apply', g.company, g.list[0].title)} href="${link(g.list[0].url)}" target="_blank" rel="noopener">Apply at ${esc(g.company)}</a>`}</header>
<div class="detail"><dl>${info.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
<div class="about"><h2>The work</h2><p>${esc(g.list[0].about) || CATS[g.cat][1]}</p>${g.facts.length ? `<h2>${many ? 'Mentioned in at least one posting' : g.company === 'Claru' ? 'What you need to know' : 'Mentioned in the posting'}</h2><ul class="facts">${g.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}${!many && g.places.length > 4 ? `<h2>Locations</h2><p>${esc(g.places.join('; '))}</p>` : ''}<p class="fine">This is our summary. ${g.company === 'Claru' ? 'Check the full project details on Claru before you start.' : `Read the full posting at ${esc(g.company)} before you apply.`}</p></div></div>
${many ? `<section class="openings" id="openings"><h2>${g.list.length} openings</h2>${v.length > 8 ? '<label class="find"><span class="vh">Filter openings</span><input id="oq" type="search" placeholder="Filter by language or place" autocomplete="off"></label>' : ''}<ul>${v.map(x => `<li data-q="${esc([g.title, g.company, x.name, ...x.places, x.work].join(' ').toLowerCase())}"><a ${track('apply', g.company, x.title)} href="${link(x.url)}" target="_blank" rel="noopener"><b>${esc(x.name)}</b><span>${esc([x.places.length > 2 ? `${x.places.length} locations` : x.places.join(', '), x.pay].filter((s, i, a) => s && s !== x.name).join(' · '))}</span></a></li>`).join('')}</ul></section>` : ''}
${alerts(g.cat, languagesIn(g.title)[0])}${like.length ? `<section class="board like"><h2>Similar jobs</h2><section class="cat ${g.cat} bare"><ul>${like.map(row).join('')}</ul></section></section>` : ''}`, script: '<script src="/board.js" defer></script>' }));
}
await put('/employers/', page({ title: 'Post a robot operator or AI training job | Train Machines', path: '/employers/', cls: 'sub', desc: 'Feature a robot operator, data collection, labeling or AI training job from $199 for 30 days, or get introduced to candidates and pay only if you hire.',
  body: `<header class="band label ask"><div><h1>Hire people to train your machines</h1><p>${total} jobs from ${nco} companies are on the board today. Tell us what you’re hiring for and we’ll reply by email.</p></div>
<form class="card" ${formTo('Employer: add our jobs', '/thanks/employers/')}
<label>What do you need?<select name="need" required><option value="">Choose one</option>${['Featured job, $199', 'Launch bundle, $500', 'Introductions, pay on hire', 'Add our careers page', 'Something else'].map(o => `<option>${o}</option>`).join('')}</select></label>
<label>Careers page or job link<input name="careers_page" required inputmode="url" autocapitalize="none" autocomplete="url" maxlength="300" placeholder="yourcompany.com/careers"></label>
<label>Work email<input type="email" name="email" required autocomplete="email" maxlength="200" placeholder="you@yourcompany.com"></label>
<label>Anything we should know? <small>Optional</small><textarea name="notes" rows="2" maxlength="2000"></textarea></label>
<button>Send</button><p class="fine">We only use this to reply and list your jobs. <a href="/privacy/">Privacy</a></p></form></header>
<section class="plans"><h2>What it costs</h2><ul>
<li><h3>Featured job</h3><p class="price">$199<span> for 30 days</span></p><p>One job at the top of its section, labeled as featured. People apply on your own site.</p></li>
<li><h3>Launch bundle</h3><p class="price">$500<span> for 3 months</span></p><p>Up to three jobs featured at a time, and you can swap them. Engineering roles can go on Hired in Robotics instead.</p></li>
<li><h3>Introductions</h3><p class="price">Pay on hire</p><p>We contact candidates, ask their permission, and introduce the ones who want the role. We agree the fee in writing before we start.</p></li></ul>
<p class="fine">You don’t pay on this page. We reply with an invoice, and your job is featured once it’s paid.</p></section>
<div class="detail"><div class="about"><h2>What fits here</h2><p>Robot operators and teleoperators, data collectors, annotators, AI trainers and evaluators, and the people who run or build those programs.</p></div><div class="about"><h2>What we connect to</h2><p>Public job boards on Greenhouse, Lever, Ashby, Workable and SmartRecruiters. If you use something else, send the link anyway and we’ll take a look.</p></div></div>` }));
await put('/contact/', page({ title: 'Contact | Train Machines', path: '/contact/', cls: 'sub', desc: 'Send Train Machines a question, a correction or an idea.',
  body: `<header class="band teach ask"><div><h1>Contact us</h1><p>Questions, corrections or a job that looks wrong. To list your company’s jobs, <a href="/employers/">use this form</a> instead. We can’t help with applications, since those go straight to the company.</p></div>
<form class="card" ${formTo('Website message', '/thanks/message/')}
<label>Your email<input type="email" name="email" required autocomplete="email" maxlength="200" placeholder="you@example.com"></label>
<label>Message<textarea name="message" rows="4" required maxlength="4000"></textarea></label><button>Send message</button><p class="fine"><a href="/privacy/">Privacy</a></p></form></header>` }));
for (const [k, h, p, go, to] of [['jobs', 'You’re on the list', 'We’ll email you to confirm before we send any jobs. Meanwhile, everything that’s open is on the board.', 'See open jobs', '/#board'],
  ['employers', 'Thanks, we’ve got it', 'We’ll look at your careers page and reply by email.', 'See the job board', '/#board'], ['message', 'Thanks, we’ve got it', 'We’ll reply by email if your message needs an answer.', 'See open jobs', '/#board']])
  await put(`/thanks/${k}/`, page({ title: `${h} | Train Machines`, path: `/thanks/${k}/`, cls: 'sub', desc: p, noindex: 1, body: `<header class="band label"><h1>${h}</h1><p>${p}</p><a class="go" href="${to}">${go}</a></header>` }));
await put('/privacy/', page({ title: 'Privacy | Train Machines', path: '/privacy/', cls: 'sub', desc: 'What Train Machines collects, why, and how to have it deleted.',
  body: `<header class="band teach"><h1>Privacy</h1><p>You can use the whole board without giving us anything. Updated December 22, 2026.</p></header><div class="detail prose"><div class="about">
<h2>If you sign up for emails</h2><p>We keep your email address and what you chose on the form: types of work, language, city or country, remote only, and whether employers can ask to contact you. We use it to send you matching jobs, and to count how many people want each kind of work.</p><p>${inbox ? 'We’ll ask you to confirm your address before we send any job emails.' : 'Buttondown, our email service, stores the list and sends the emails. It may record whether an email was delivered, opened or clicked.'}</p><p>We don’t sell the list. We don’t give your details to an employer unless you ticked that box and then said yes to that employer.</p>
<h2>If you fill in a form</h2><p>FormSubmit passes what you send in our ${inbox ? 'sign-up, employer and contact' : 'employer and contact'} forms to our Google email inbox. FormSubmit says it keeps a copy for 30 days. We use employer and contact messages to reply to you and to list your jobs.</p>
<h2>Leaving, and deleting your data</h2><p>Every email has an unsubscribe link. To see, correct or delete what we hold, write to <a href="mailto:${cfg.contact}">${cfg.contact}</a>. We keep your details until you unsubscribe or ask us to delete them.</p></div><div class="about">
<h2>When you browse</h2><p>${cfg.goatcounter || preview ? 'We count page views and clicks on apply links with GoatCounter. It sets no cookies and doesn’t store your IP address. ' : ''}Jobs you save stay in your own browser.</p><p>GitHub hosts this site, so it receives your IP address when a page loads.</p>
<h2>When you apply</h2><p>You leave this site and apply with the company. Its own privacy policy covers what you send it. We never see your application.</p>
<h2>Who we are</h2><p>${esc(cfg.operator || 'Train Machines')}${cfg.postal ? `<br>${esc(cfg.postal)}` : ''}<br><a href="mailto:${cfg.contact}">${cfg.contact}</a></p></div></div>` }));
await writeFile(new URL('404.html', out), page({ title: 'Page not found | Train Machines', path: '/404', desc: 'Page not found', cls: 'sub', noindex: 1, body: `<header class="band operate"><h1>That job is gone</h1><p>It was probably filled or taken down. The open ones are all on the board.</p><a class="go" href="/#board">See open jobs</a></header>` }));
await writeFile(new URL('sitemap.xml', out), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p => `<url><loc>${origin}${p}</loc><lastmod>${checked.slice(0, 10)}</lastmod></url>`).join('')}</urlset>`);
await writeFile(new URL('robots.txt', out), `# Search engines and AI assistants are welcome here.\nUser-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`);
if (cfg.indexNowKey) await writeFile(new URL(`${cfg.indexNowKey}.txt`, out), cfg.indexNowKey);
await writeFile(new URL('CNAME', out), cfg.domain + '\n'); await writeFile(new URL('.nojekyll', out), '');
console.log(`${paths.length} pages, ${groups.length} rows, ${total} jobs`);
if (!alertsOn) console.log('Email sign-up is off: add your Buttondown username to site.config.json');
if (preview) console.log('Sign-up form shown in preview mode only');
