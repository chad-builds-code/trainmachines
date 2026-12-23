// Decides whether a posting belongs on the board, and in which category.
// Titles do most of the work. Ambiguous titles need support from the description.
const NEVER = /account(ant|ing| exec| manager)|sales|recruit|talent|counsel|payroll|machinist|harness|assembl|fabricat|marketing manager|receivable|tax\b|facilit|inventory|\bbuyer\b|label planner|grants?\b|crash safety|custom(er)? support|test pilot|housekeep|sourc(er|ing)|engagement (manager|lead)|novel abuse/i;
const ENGINEER = /engineer|developer(?!.*memory)|scientist|researcher|architect|technical staff|\bSWE\b/i;
const LEAD = /manager|\blead\b|director|head of|supervisor|architect|strateg|sourc|coordinator|president|liaison/i;

const HANDS_ON = /teleop|tele-op|teleoperat|data[- ]collect|collect(ing|ion of)? (high[- ]quality )?(training |robot |demonstration )?data|demonstrations?\b|motion capture|train(ing)? (our |the )?(robots?|AI|models?)|robot learning/i;

export function classify({ title, text = '', kind }) {
  const t = title.replace(/\s+/g, ' ').trim();
  const has = re => re.test(t);
  if (/memory developer/i.test(t)) return HANDS_ON.test(text) ? 'collect' : null;
  if (has(NEVER)) return null;

  const eng = has(ENGINEER) && !/freelance|annotation specialist|fellow -/i.test(t);
  if (eng) {
    if (has(/annotat|label+ing|human data|data quality|teleop|training data|frontier data|data collection|robotics data|rl environments?|data engine\b|data operations/i)) return 'build';
    return null;
  }

  if (has(/teleop|tele-op|remote (driver|operator|pilot)|robot(ics)? (operator|pilot|trainer|assistant)|humanoid (robot )?(operator|pilot)|fleet launch operator|robot safety operator|(vehicle|AV|autonomous|driving) (test )?(operator|specialist)|teledriv|fleet response (specialist|agent|operator)/i))
    return has(/product manager|operations manager|program manager|partner manager/i) ? 'run' : (has(/data collection/i) ? 'collect' : 'operate');

  if (has(/data collection operator/i)) return 'collect';
  if (has(LEAD) && has(/annotat|label+ing|human data|data (quality|operations|collection|engine|acquisition|partnerships?)|worker operations|frontier data|external evaluat|AI data|robot operations|eval(uations?)? op/i)) return 'run';
  if (kind === 'data' && has(/strategic projects?|delivery lead|creative advisor|programs? analyst|marketplace operations/i) && !has(/public sector|enterprise|pharma|homeland/i)) return 'run';

  if (has(/data collect|operator\b.*data|data.*operator|moderator.*data|recording/i)) return has(/conversation|recording contributor/i) ? 'teach' : 'collect';
  if (has(/annotat|label+(er|ing)|data (quality|labeling) (analyst|specialist|support|associate)|quality associate - pilot/i)) return 'label';
  if (has(/AI train(er|ing)|contributor|evaluator|\brater\b|internet analyst|transcri|linguist|freelance|fellow - human frontier|advisor - human frontier|red teamer|generative a[il] - generalist|AI tutor|domain expert|puzzle/i)
      && (kind === 'data' || kind === 'lab')) return 'teach';

  // Titles that say little on their own: only if the description is about the work itself.
  if (kind === 'robots' && has(/^(robotics technician|operator|shift lead|environment (specialist|coordinator)|set team specialist|robotics assistant|robot (delivery )?(specialist|technician))/i)) {
    const hits = (text.match(new RegExp(HANDS_ON.source, 'gi')) || []).length;
    if (hits >= 2) return /teleop/i.test(text) ? 'operate' : 'collect';
  }
  return null;
}

// Facts pulled from the posting text. Each one is only claimed when the wording is explicit.
export function facts({ title, text = '', employment = '' }) {
  const s = `${title}\n${text}`, out = [];
  const add = (k, v) => out.push([k, v]);
  if (/night shift|overnight|graveyard/i.test(title)) add('shift', 'Night shift');
  else if (/swing shift|afternoon shift|PM shift|evening/i.test(title)) add('shift', 'Afternoon or evening shift');
  else if (/morning shift|day shift/i.test(title)) add('shift', 'Day shift');
  const lift = s.match(/(?:lift|carry|lifting|carrying)[^.\n]{0,60}?(\d{2,3})\s?\+?\s?(?:lbs?|pounds)/i);
  if (lift) add('physical', `Lifting up to ${lift[1]} lb`);
  if (/\bVR\b|virtual reality/i.test(s)) add('vr', 'Uses VR gear');
  if (/high school (diploma|degree|graduate)|\bGED\b/i.test(s)) add('school', 'High school diploma mentioned');
  if (/contract|temporary|freelance/i.test(employment) || /\bfreelance|\(contract/i.test(title)) add('contract', 'Contract or freelance');
  if (/part[- ]?time/i.test(employment) || /part[- ]time/i.test(title)) add('part', 'Part-time');
  return out;
}

const num = x => +x.replace(/[,\s]/g, '') ;
export function payFromText(text = '') {
  const re = /([$€£])\s?(\d[\d,]*(?:\.\d+)?)\s?(k)?\s*(?:USD|CAD|per hour|\/\s?(?:hr|hour))?\s*(?:-|–|—|to|and)\s*(?:[$€£])\s?(\d[\d,]*(?:\.\d+)?)\s?(k)?([^\n]{0,40})/gi;
  for (const m of text.matchAll(re)) {
    let lo = num(m[2]) * (m[3] || m[5] ? 1000 : 1), hi = num(m[4]) * (m[5] || m[3] ? 1000 : 1);
    if (m[3] === undefined && m[5] && num(m[2]) > 1000) lo = num(m[2]);
    if (hi < lo) continue;
    const cur = m[1] === '$' && /CAD|CA\$/.test(text.slice(m.index - 12, m.index) + m[0]) ? 'CA$' : m[1];
    if (lo >= 8 && hi <= 300) return { lo, hi, per: 'hour', cur };
    if (lo >= 20000 && hi <= 900000) return { lo, hi, per: 'year', cur };
  }
  const one = text.match(/([$€£])\s?(\d{2,3}(?:\.\d+)?)\s?(?:USD\s?)?(?:per hour|\/\s?(?:hr|hour)|an hour)([^\n]{0,20})/i);
  if (one && +one[2] >= 8) {
    const before = text.slice(Math.max(0, one.index - 24), one.index);
    const pre = /up to\s*$/i.test(before) ? 'Up to ' : /(starts at|starting (rate of|at)|from)\s*$/i.test(before) ? 'From ' : '';
    return { lo: +one[2], hi: +one[2], per: /approved/i.test(one[3]) ? 'approved hour' : 'hour', cur: /CAD\s*$/.test(before) ? 'CA$' : one[1], pre };
  }
  return null;
}
export function showPay(p) {
  if (!p) return '';
  const f = n => p.per === 'year' ? `${p.cur}${Math.round(n / 1000)}k` : `${p.cur}${Number.isInteger(n) ? n : n.toFixed(2)}`;
  return `${p.pre || ''}${f(p.lo)}${p.hi > p.lo ? `–${f(p.hi)}` : ''} ${p.per === 'year' ? 'a year' : p.per === 'hour' ? 'an hour' : 'per ' + p.per}`;
}
