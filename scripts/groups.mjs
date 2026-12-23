// Shared by the site build and the weekly email.
export const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);

export const CATS = {
  operate: ['Operate robots', 'Drive a robot through real tasks, by remote control or beside it on the floor. Your runs become the examples it learns from.'],
  collect: ['Collect data', 'Record people and machines doing everyday tasks, so models have something real to study.'],
  label: ['Label data', 'Mark up images, video and text so a model knows what it is looking at. Accuracy is the whole job.'],
  teach: ['Coach AI models', 'Rate answers, record conversations, write examples or test limits, using a language or field you know well.'],
  run: ['Run data teams', 'Plan the projects, manage the people and own the quality behind the training data.'],
  build: ['Build the tools', 'Engineering and research on labeling, teleoperation and human data systems.'],
};

const LANGUAGES = 'Afrikaans Albanian Amharic Arabic Armenian Assamese Azerbaijani Basque Bengali Bosnian Bulgarian Burmese Cantonese Catalan Chinese Croatian Czech Danish Dari Dutch Estonian Finnish French Galician Georgian German Greek Gujarati Hausa Hebrew Hindi Hungarian Icelandic Igbo Indonesian Irish Italian Japanese Kannada Kazakh Khmer Korean Kurdish Kyrgyz Lao Latvian Lithuanian Macedonian Malay Malayalam Maltese Marathi Mongolian Nepali Norwegian Odia Pashto Persian Polish Portuguese Punjabi Romanian Russian Serbian Sinhala Slovak Slovenian Somali Spanish Swahili Swedish Tagalog Tamil Telugu Thai Turkish Ukrainian Urdu Uzbek Vietnamese Welsh Yoruba Zulu'.split(' ');
export const languagesIn = title => LANGUAGES.filter(l => new RegExp(`\\b${l}\\b`, 'i').test(title));

// Fold near-identical postings (one job in 60 languages, three shifts) into a single row.
const stemOf = t => { const s = t.split(/\s+[-–—|]\s+|-\s|\s*\(|,\s/)[0].trim(); return s.includes(' ') ? s : t; };
export function makeGroups(jobs) {
  const buckets = new Map();
  for (const j of jobs) { const k = [j.company, j.cat, stemOf(j.title).toLowerCase()].join('|'); buckets.has(k) ? buckets.get(k).push(j) : buckets.set(k, [j]); }
  const groups = [], used = new Set();
  for (const list of buckets.values()) {
    const many = list.length > 1, first = list[0], title = many ? stemOf(first.title) : first.title;
    let s = slug(`${first.company} ${title}`); while (used.has(s)) s += '-2'; used.add(s);
    const rest = j => j.title.slice(stemOf(j.title).length).replace(/^[\s,\-–—|(]+/, '').replace(/\)\s*$/, m => /\([^)]*$/.test(j.title.slice(0, -1)) && !/\(.*\(/.test(j.title) ? '' : m).trim();
    const places = [...new Set(list.flatMap(j => j.places))], works = [...new Set(list.map(j => j.work))];
    const pays = list.filter(j => j.pay).sort((a, b) => a.payLow - b.payLow), distinct = [...new Set(pays.map(j => j.pay))];
    groups.push({ slug: s, title, company: first.company, cat: first.cat, list, places, posted: first.posted,
      work: works.length === 1 ? works[0] : '', works, pay: distinct.length > 1 ? distinct[0].replace(/^(From |Up to )?/, 'From ').replace(/–[^ ]+/, '') : distinct[0] || '', payLow: pays[0]?.payLow || 0,
      facts: [...new Set(list.flatMap(j => j.facts.map(f => f[1])))], variants: list.map(j => ({ ...j, name: closed(rest(j)) || j.places[0] || j.title })),
      lang: first.company === 'RWS' && many });
  }
  groups.sort((a, b) => b.posted.localeCompare(a.posted));
  return groups;
}

export const where = g => { const p = g.places.map(x => x.replace(/, United States( of America)?$/, '')); const main = p.length === 0 ? '' : p.length > 3 ? `${p.length} locations` : p.length > 1 ? `${p[0]} +${p.length - 1}` : p[0];
  return g.work === 'Remote' ? (!main || /remote/i.test(main) ? main || 'Remote' : `Remote, ${main}`) : main; };

// Page headings use the words people search for; the board keeps the shorter names above.
export const SEARCH_NAMES = {
  operate: 'Robot operator and teleoperation jobs', collect: 'Robot and AI data collection jobs', label: 'Data labeling and annotation jobs',
  teach: 'AI training jobs', run: 'AI data operations jobs', build: 'AI and robotics data engineering jobs',
};
export const PLACES = [
  { slug: 'san-francisco', name: 'San Francisco', match: /San Francisco|California - SF/ },
  { slug: 'new-york', name: 'New York', match: /New York/ },
  { slug: 'san-jose', name: 'San Jose and Silicon Valley', match: /San Jose|Santa Clara|Sunnyvale|Mountain View|Palo Alto|Redwood City|San Carlos/ },
];
// Trimming shared words off a title can drop its last bracket, so put it back.
export function closed(s) { return s && s.split('(').length > s.split(')').length ? s + ')' : s; }
