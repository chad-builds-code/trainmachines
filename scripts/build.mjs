// Turns data/jobs.json into a static site in dist/.
import { readFile, writeFile, mkdir, rm, cp } from 'node:fs/promises';
import { CATS, makeGroups, where, languagesIn } from './groups.mjs';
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

const groups = makeGroups(jobs);
const about = Object.fromEntries(companies.map(c => [c.name, c.about])); about.Claru = 'Real-world video for AI and robotics';
const count = list => list.reduce((n, g) => n + g.list.length, 0);

const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-5-6 5z"/></svg>';
const row = g => `<li class="job" data-c="${g.cat}" data-s="${g.slug}" data-v="${g.payLow.toFixed(1)}" data-n="${g.list.length}" data-q="${esc(`${g.title} ${g.company}`.toLowerCase())}" data-k="${esc(JSON.stringify(g.variants.map(v => [+(v.work === 'Remote'), +!!v.pay, [v.name, ...v.places, v.work, v.employment, ...v.facts.map(f => f[1])].join(' ').toLowerCase()])))}">
<button class="save" aria-pressed="false" aria-label="Save ${esc(g.title)} at ${esc(g.company)}">${star}</button>
<a href="/jobs/${g.slug}/"><b>${esc(g.title)}</b>${g.list.length > 1 ? `<i class="n">${g.list.length} openings</i>` : ''}<span class="co">${esc(g.company)}</span></a>
<span class="pl">${esc(where(g))}</span><span class="pay">${esc(g.pay)}</span><time datetime="${g.posted}">${day(g.posted)}</time></li>`;
const section = (k, list, h = 'h3') => `<section class="cat ${k}" id="${k}" data-cat="${k}"><header><${h}><a href="/work/${k}/">${CATS[k][0]}</a></${h}><p>${CATS[k][1]}</p></header><ul>${list.map(row).join('')}</ul></section>`;

const preview = !cfg.buttondown && process.env.PREVIEW; // shows the form locally before the email account exists
const alertsOn = !!cfg.buttondown || preview;
const languages = [...new Set(jobs.flatMap(j => languagesIn(j.title)))].sort();
const alerts = (cat = '', lang = '') => !alertsOn ? '' : `<section class="alerts" id="alerts"><div><h2>Get new jobs by email</h2><p>One email a week with the new jobs that fit you. If nothing fits, we don’t send it.</p></div>
<form id="alert-form" method="post" target="_blank" ${preview ? 'action="#" data-preview' : `action="https://buttondown.com/api/emails/embed-subscribe/${encodeURIComponent(cfg.buttondown)}"`}>
<fieldset><legend>Work you want</legend><div class="picks">${Object.keys(CATS).map(k => `<label class="${k}"><input type="checkbox" name="tag" value="${k}"${k === cat ? ' checked' : ''}><span>${CATS[k][0]}</span></label>`).join('')}</div></fieldset>
<div class="pair"><label>Language you speak well <small>Optional</small><select name="tag" id="alert-lang"><option value="">Any</option>${languages.map(l => `<option value="language-${l.toLowerCase()}"${l === lang ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
<label>City or country <small>Optional</small><input name="metadata__place" autocomplete="address-level2" maxlength="80"></label></div>
<label class="tick"><input type="checkbox" name="tag" value="remote-only"><span>Remote jobs only</span></label>
<label class="tick"><input type="checkbox" name="tag" value="open-to-employers"><span>Employers can ask to contact me. Train Machines will check with me before sharing my details.</span></label>
<div class="send"><label><span class="vh">Email address</span><input type="email" name="email" required autocomplete="email" placeholder="you@example.com"></label><button>Send me jobs</button></div>
<p class="fine" id="alert-note" role="status">We’ll email you a link to confirm. Unsubscribe any time. <a href="/privacy/">Privacy</a></p></form></section>`;
const counter = cfg.goatcounter ? `<script data-goatcounter="https://${encodeURIComponent(cfg.goatcounter)}.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>` : '';
const track = (kind, ...bits) => `data-goatcounter-click="${esc([kind, ...bits].join(' | ').slice(0, 180))}"`;

const page = ({ title, desc, path, body, cls = '', script = '', noindex }) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${origin}${path}">`}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${origin}${path}"><meta property="og:image" content="${origin}/og.png"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ff5c38"><link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anybody:wdth,wght@75..150,500..900&family=Instrument+Sans:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="/site.css"></head><body class="${cls}">
<a class="skip" href="#main">Skip to content</a>
<nav class="top"><a class="logo" href="/">Train Machines</a><div><a href="/#board">Jobs</a><a href="/#platforms">Platforms</a><a href="/employers/">Employers</a></div></nav>
<main id="main">${body}</main>
<footer><div><a class="logo" href="/">Train Machines</a><p>We list jobs. We don’t hire for them. You always apply on the company’s own site, and a real employer never asks you to pay for work.</p></div>
<ul>${Object.entries(CATS).map(([k, c]) => `<li><a href="/work/${k}/">${c[0]}</a></li>`).join('')}</ul><ul><li><a href="/#platforms">Platforms</a></li><li><a href="/employers/">Employers</a></li><li><a href="/privacy/">Privacy</a></li><li><a href="mailto:${cfg.contact}">Contact</a></li></ul></footer>
${script}${counter}</body></html>`;

const out = new URL('dist/', root), paths = [];
await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
const put = async (path, html) => { const d = new URL('.' + path, out); await mkdir(d, { recursive: true }); await writeFile(new URL('index.html', d), html); paths.push(path); };
await cp(new URL('src/assets/', root), out, { recursive: true });

const byCat = k => groups.filter(g => g.cat === k), total = jobs.length, nco = new Set(jobs.map(j => j.company)).size;
const tools = (cats) => `<div class="tools" role="search"><label class="find"><span class="vh">Search jobs</span><input id="q" type="search" placeholder="Search title, company, city or language" autocomplete="off"></label>
<div class="chips">${cats ? `<button data-cat="" aria-pressed="true">All <i>${total}</i></button>` + Object.keys(CATS).map(k => `<button class="${k}" data-cat="${k}" aria-pressed="false">${CATS[k][0]} <i>${count(byCat(k))}</i></button>`).join('') : ''}</div>
<div class="more"><label><input type="checkbox" id="remote">Remote</label><label><input type="checkbox" id="paid">Pay listed</label><label><input type="checkbox" id="saved">Saved</label><label class="sort">Sort <select id="sort"><option value="new">Newest</option><option value="pay">Highest pay</option></select></label><output id="found" aria-live="polite"></output>${alertsOn ? '<a class="tell" href="#alerts">Email me new ones</a>' : ''}</div></div>`;
const none = `<div id="none" hidden><b>No jobs match that.</b><p>Try a broader word or clear the filters.</p><button id="clear">Clear filters</button>${alertsOn ? '<a class="tell" href="#alerts">Email me when one opens</a>' : ''}</div>`;

await put('/', page({ title: 'Train Machines: robot operator, data labeling and AI training jobs', path: '/', cls: 'home',
  desc: `${total} open jobs training robots and AI: robot operators, data collectors, annotators and AI trainers at ${nco} companies. Updated daily from company hiring pages.`,
  body: `<section class="hero"><svg id="scene" role="img" aria-label="A robot arm at a table with a mug, a duck, a plant and a banana"></svg>
<div class="say"><h1>Get paid to train machines</h1><p>${total} open jobs driving robots, recording tasks, labeling data and coaching AI, at ${nco} companies.</p><a class="go" href="#board">See the jobs</a></div>
<div class="task"><p id="ask" aria-live="polite">Draw a box around the <b>duck</b></p><button id="show">Do it for me</button></div></section>
<section class="board" id="board"><div class="head"><h2>Open jobs</h2><p>Checked ${day(checked, 1)}. Every listing links to the company’s own posting.</p></div>${tools(true)}${Object.keys(CATS).filter(k => byCat(k).length).map(k => section(k, byCat(k))).join('')}${none}</section>
${alerts()}<section class="platforms" id="platforms"><div><h2>Sign up once, get matched to tasks</h2><p>These platforms take applications year-round and don’t post individual jobs. Work comes and goes, so many people join a few. We don’t vet them, and none paid to be here.</p></div>
<ul>${PLATFORMS.map(([n, u, d]) => `<li><a ${track('platform', n)} href="${u}" rel="noopener nofollow" target="_blank"><b>${n}</b><span>${d}</span></a></li>`).join('')}</ul></section>
<section class="hire"><h2>Hiring people to train your machines?</h2><p>If your company has a public careers page, we can add it to the daily check.</p><a class="go" href="/employers/">Add your jobs</a></section>`,
  script: '<script src="/board.js" defer></script><script src="/scene.js" defer></script>' }));

for (const k of Object.keys(CATS)) { const l = byCat(k); await put(`/work/${k}/`, page({ title: `${CATS[k][0]}: ${plural(count(l), 'open job')} | Train Machines`, path: `/work/${k}/`, desc: CATS[k][1], cls: 'sub',
  body: `<header class="band ${k}"><h1>${CATS[k][0]}</h1><p>${CATS[k][1]}</p></header><section class="board">${tools(false)}<section class="cat ${k} bare" data-cat="${k}"><ul>${l.map(row).join('')}</ul></section>${none}</section>${alerts(k)}`, script: '<script src="/board.js" defer></script>' })); }

for (const g of groups) {
  const many = g.list.length > 1, v = [...g.variants].sort((a, b) => a.name.localeCompare(b.name));
  const info = [['Company', `${esc(g.company)}<small>${esc(about[g.company] || '')}</small>`], ['Pay', esc(g.pay || g.list[0].payNote) || 'Not in the posting'], ['Where', esc(g.places.length > 1 && g.places.length < 5 ? g.places.join('; ') : where(g) || 'See the posting')], ...(g.works.some(Boolean) ? [['Setting', esc(g.works.filter(Boolean).join(' or '))]] : []),
    ['Posted', day(g.posted, 1)], ...(!many && g.list[0].employment ? [['Type', esc(g.list[0].employment)]] : [])];
  const like = byCat(g.cat).filter(x => x !== g).sort((a, b) => (b.work === g.work) - (a.work === g.work)).slice(0, 5);
  await put(`/jobs/${g.slug}/`, page({ title: `${g.title} at ${g.company} | Train Machines`, path: `/jobs/${g.slug}/`, cls: 'sub', desc: `${g.title} at ${g.company}. ${[where(g), g.pay].filter(Boolean).join('. ')}.`,
    body: `<header class="band ${g.cat}"><a class="tag" href="/work/${g.cat}/">${CATS[g.cat][0]}</a><h1>${esc(g.title)}</h1><p>${esc(g.company)}${many ? `, ${g.list.length} openings` : ''}</p>${many ? '<a class="go" href="#openings">Choose an opening</a>' : `<a class="go" ${track('apply', g.company, g.list[0].title)} href="${link(g.list[0].url)}" target="_blank" rel="noopener">Apply at ${esc(g.company)}</a>`}</header>
<div class="detail"><dl>${info.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
<div class="about"><h2>The work</h2><p>${esc(g.list[0].about) || CATS[g.cat][1]}</p>${g.facts.length ? `<h2>${many ? 'Mentioned in at least one posting' : g.company === 'Claru' ? 'What you need to know' : 'Mentioned in the posting'}</h2><ul class="facts">${g.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}${!many && g.places.length > 4 ? `<h2>Locations</h2><p>${esc(g.places.join('; '))}</p>` : ''}<p class="fine">This is our summary. ${g.company === 'Claru' ? 'Check the full project details on Claru before you start.' : `Read the full posting at ${esc(g.company)} before you apply.`}</p></div></div>
${many ? `<section class="openings" id="openings"><h2>${g.list.length} openings</h2>${v.length > 8 ? '<label class="find"><span class="vh">Filter openings</span><input id="oq" type="search" placeholder="Filter by language or place" autocomplete="off"></label>' : ''}<ul>${v.map(x => `<li data-q="${esc([g.title, g.company, x.name, ...x.places, x.work].join(' ').toLowerCase())}"><a ${track('apply', g.company, x.title)} href="${link(x.url)}" target="_blank" rel="noopener"><b>${esc(x.name)}</b><span>${esc([x.places.length > 2 ? `${x.places.length} locations` : x.places.join(', '), x.pay].filter((s, i, a) => s && s !== x.name).join(' · '))}</span></a></li>`).join('')}</ul></section>` : ''}
${alerts(g.cat, languagesIn(g.title)[0])}${like.length ? `<section class="board like"><h2>Similar jobs</h2><section class="cat ${g.cat} bare"><ul>${like.map(row).join('')}</ul></section></section>` : ''}`, script: '<script src="/board.js" defer></script>' }));
}
const mail = `mailto:${cfg.contact}?subject=${encodeURIComponent('Add our jobs')}&body=${encodeURIComponent('Company:\nCareers page:\nRoles that train robots or AI:\n')}`;
await put('/employers/', page({ title: 'Add your jobs | Train Machines', path: '/employers/', cls: 'sub', desc: 'Get your robot operator, data labeling and AI training roles listed on Train Machines.',
  body: `<header class="band label"><h1>Add your jobs</h1><p>Send us your careers page. We check it every day, so new roles appear and filled ones drop off without you doing anything.</p><a class="go" href="${mail}">Email ${cfg.contact}</a></header>
<div class="detail"><div class="about"><h2>What fits here</h2><p>Robot operators and teleoperators, data collectors, annotators, AI trainers and evaluators, and the people who run or build those programs.</p></div><div class="about"><h2>What we connect to</h2><p>Public job boards on Greenhouse, Lever, Ashby, Workable and SmartRecruiters. If you use something else, email us and we’ll take a look.</p></div></div>` }));
await put('/privacy/', page({ title: 'Privacy | Train Machines', path: '/privacy/', cls: 'sub', desc: 'What Train Machines collects, why, and how to have it deleted.',
  body: `<header class="band teach"><h1>Privacy</h1><p>You can use the whole board without giving us anything. Updated December 22, 2026.</p></header><div class="detail prose"><div class="about">
<h2>If you sign up for emails</h2><p>We keep your email address and what you chose on the form: types of work, language, city or country, remote only, and whether employers can ask to contact you. We use it to send you matching jobs, and to count how many people want each kind of work.</p><p>Buttondown, our email service, stores the list and sends the emails. It may record whether an email was delivered, opened or clicked.</p><p>We don’t sell the list. We don’t give your details to an employer unless you ticked that box and then said yes to that employer.</p>
<h2>Leaving, and deleting your data</h2><p>Every email has an unsubscribe link. To see, correct or delete what we hold, write to <a href="mailto:${cfg.contact}">${cfg.contact}</a>. We keep your details until you unsubscribe or ask us to delete them.</p></div><div class="about">
<h2>When you browse</h2><p>${cfg.goatcounter || preview ? 'We count page views and clicks on apply links with GoatCounter. It sets no cookies and doesn’t store your IP address. ' : ''}Jobs you save stay in your own browser.</p><p>GitHub hosts this site and Google supplies its fonts, so both receive your IP address when a page loads.</p>
<h2>When you apply</h2><p>You leave this site and apply with the company. Its own privacy policy covers what you send it. We never see your application.</p>
<h2>Who we are</h2><p>${esc(cfg.operator || 'Train Machines')}${cfg.postal ? `<br>${esc(cfg.postal)}` : ''}<br><a href="mailto:${cfg.contact}">${cfg.contact}</a></p></div></div>` }));
await writeFile(new URL('404.html', out), page({ title: 'Page not found | Train Machines', path: '/404', desc: 'Page not found', cls: 'sub', noindex: 1, body: `<header class="band operate"><h1>That job is gone</h1><p>It was probably filled or taken down. The open ones are all on the board.</p><a class="go" href="/#board">See open jobs</a></header>` }));
await writeFile(new URL('sitemap.xml', out), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p => `<url><loc>${origin}${p}</loc><lastmod>${checked.slice(0, 10)}</lastmod></url>`).join('')}</urlset>`);
await writeFile(new URL('robots.txt', out), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile(new URL('CNAME', out), cfg.domain + '\n'); await writeFile(new URL('.nojekyll', out), '');
console.log(`${paths.length} pages, ${groups.length} rows, ${total} jobs`);
if (!alertsOn) console.log('Email sign-up is off: add your Buttondown username to site.config.json');
if (preview) console.log('Sign-up form shown in preview mode only');
