{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const store = { get() { try { return JSON.parse(localStorage.getItem('saved') || '[]'); } catch { return []; } }, set(v) { try { localStorage.setItem('saved', JSON.stringify(v)); } catch {} } };
  let saved = new Set(store.get());
  const jobs = $$('.job'), q = $('#q');
  for (const j of jobs) { j.vars = JSON.parse(j.dataset.k); j.badge = j.querySelector('.n'); j.link = j.querySelector('a'); j.href = j.link.getAttribute('href'); }
  const paint = () => jobs.forEach(j => j.querySelector('.save').setAttribute('aria-pressed', saved.has(j.dataset.s)));
  document.addEventListener('click', e => {
    const b = e.target.closest('.save'); if (!b) return;
    const s = b.parentElement.dataset.s; saved.has(s) ? saved.delete(s) : saved.add(s); store.set([...saved]); paint(); if (q) apply();
  });
  paint();
  let cat = '';
  function apply() {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean), r = $('#remote').checked, p = $('#paid').checked, s = $('#saved').checked;
    let n = 0;
    for (const j of jobs) {
      const d = j.dataset, left = words.filter(w => !d.q.includes(w));
      const hits = (!cat || d.c === cat) && (!s || saved.has(d.s)) ? j.vars.filter(v => (!r || v[0]) && (!p || v[1]) && left.every(w => v[2].includes(w))).length : 0;
      j.hidden = !hits; n += hits;
      if (j.badge) {
        j.badge.textContent = hits && hits < j.vars.length ? `${hits} of ${j.vars.length} openings` : `${j.vars.length} openings`;
        j.link.setAttribute('href', j.href + (left.length && hits < j.vars.length ? `?q=${encodeURIComponent(left.join(' '))}#openings` : ''));
      }
    }
    $$('.board .cat').forEach(c => c.hidden = !c.querySelector('.job:not([hidden])'));
    $('#found').textContent = `${n} ${n === 1 ? 'job' : 'jobs'}`; $('#none').hidden = n > 0;
    $$('.chips button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === cat));
    const u = new URLSearchParams(); if (q.value) u.set('q', q.value); if (cat) u.set('type', cat); if (r) u.set('remote', 1); if (p) u.set('pay', 1);
    history.replaceState(null, '', location.pathname + (u.size ? '?' + u : '') + location.hash);
  }
  function sort() {
    const pay = $('#sort').value === 'pay';
    $$('.board .cat ul').forEach(ul => ul.append(...[...ul.children].sort((a, b) => pay ? b.dataset.v - a.dataset.v : (b.dataset.f || 0) - (a.dataset.f || 0) || b.querySelector('time').dateTime.localeCompare(a.querySelector('time').dateTime))));
  }
  if (q) {
    const u = new URLSearchParams(location.search);
    q.value = u.get('q') || ''; cat = $$('.chips button').some(b => b.dataset.cat === u.get('type')) ? u.get('type') : ''; $('#remote').checked = u.has('remote'); $('#paid').checked = u.has('pay');
    q.addEventListener('input', apply); ['#remote', '#paid', '#saved'].forEach(i => $(i).addEventListener('change', apply)); $('#sort').addEventListener('change', sort);
    $$('.chips button').forEach(b => b.addEventListener('click', () => { cat = b.dataset.cat; apply(); }));
    $('#clear').addEventListener('click', () => { q.value = ''; cat = ''; ['#remote', '#paid', '#saved'].forEach(i => $(i).checked = false); apply(); q.focus(); });
    window.boardShow = c => { cat = c; apply(); };
    apply();
  }

  // Job pages with many openings: filter them, and honour the search that led here.
  const list = $$('.openings li'), oq = $('#oq');
  if (oq) {
    const only = () => { const w = oq.value.toLowerCase().split(/\s+/).filter(Boolean); list.forEach(l => l.hidden = !w.every(x => l.dataset.q.includes(x))); };
    oq.value = new URLSearchParams(location.search).get('q') || ''; only(); oq.addEventListener('input', only);
  }

  const form = $('#alert-form');
  if (form) {
    const lang = $('#alert-lang'), boxes = [...form.querySelectorAll('.picks input')];
    // Carry the current search and filters into the form.
    document.addEventListener('click', e => {
      if (!e.target.closest('.tell')) return;
      if (cat) boxes.forEach(b => b.checked = b.value === cat);
      if ($('#remote')?.checked) form.querySelector('[value=remote-only]').checked = true;
      const w = (q?.value || '').toLowerCase().split(/\s+/), o = [...lang.options].find(o => o.value && w.includes(o.text.toLowerCase())); if (o) lang.value = o.value;
      setTimeout(() => form.querySelector('[type=email]').focus({ preventScroll: true }), 50);
    });
    form.addEventListener('submit', e => {
      if (!lang.value && !boxes.some(b => b.checked)) boxes.forEach(b => b.checked = true); // no choice means everything
      const place = $('#alert-place'); lang.disabled = !lang.value; place.disabled = !place.value.trim(); setTimeout(() => lang.disabled = place.disabled = false);
      if ('inbox' in form.dataset) return;
      if ('preview' in form.dataset) { e.preventDefault(); $('#alert-note').textContent = 'Preview only: this form isn’t connected to an email service yet.'; return; }
      $('#alert-note').textContent = 'Finish in the tab that just opened, then check your inbox for the confirmation link.';
    });
  }
}
