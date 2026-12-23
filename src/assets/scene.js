// The hero: you label an object, the robot learns it and picks it up.
{
  const svg = document.getElementById('scene'), hero = svg.parentElement, ask = document.getElementById('ask'), show = document.getElementById('show');
  const NS = 'http://www.w3.org/2000/svg', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const el = (n, a = {}, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p && p.append(e); return e; };
  // Each thing stands on y=0, centred on x=0. b = its true box [left, top, width, height]; g = grip height.
  const THINGS = [
    { n: 'plant', b: [-39, -128, 78, 128], g: -112, d: `<path d="M0-52C-6-84-30-92-39-114-14-118 0-98 2-70 2-100 12-122 30-128 36-104 20-86 6-52z" fill="#1f8a5b"/><path d="M2-52C4-80 20-90 38-94 36-72 20-62 6-52z" fill="#35b277"/><path d="M-30-54h60L22 0h-44z" fill="#fff3ea"/><path d="M8-54h22L22 0H4z" fill="#f0c9b5"/><path d="M-34-62h68v13h-68z" fill="#fffaf5"/>` },
    { n: 'duck', b: [-52, -88, 101, 88], g: -80, d: `<path d="M-52-46C-40-38-28-42-18-46-14-52-12-56-12-62A26 26 0 1 1 34-46C48-36 50 0 20 0h-38C-44 0-54-24-52-46z" fill="#ffc62e"/><path d="M-18 0C-36 0-48-12-51-28-20-6 20-8 42-24 42-10 34 0 20 0z" fill="#f09a12"/><path d="M36-68c10-3 16 0 15 6-3 7-14 8-20 4z" fill="#b3260c"/><circle cx="20" cy="-68" r="4.5" fill="#25060f"/><path d="M-26-32c14 14 34 10 38-4-10-2-26-4-38 4z" fill="#ffe07a"/>` },
    { n: 'mug', b: [-36, -76, 86, 76], g: -70, d: `<path d="M30-58h6c20 0 18 40-8 40" fill="none" stroke="#2f6bff" stroke-width="11"/><path d="M-36-72h70v58q0 14-14 14h-42q-14 0-14-14z" fill="#3f7cff"/><path d="M12-72h22v58q0 14-14 14h-14q6-4 6-14z" fill="#2458d8"/><ellipse cx="-1" cy="-70" rx="35" ry="6" fill="#8fb4ff"/><ellipse cx="-1" cy="-69" rx="28" ry="4" fill="#4a1420"/>` },
    { n: 'banana', b: [-55, -61, 112, 61], g: -34, d: `<path d="M-55-46C-40 12 34 16 57-46L50-61 42-56C26-24-20-18-46-52z" fill="#ffe14a"/><path d="M-52-36C-34 12 34 16 57-46 38-6-20 4-52-36z" fill="#e5a81c"/><path d="M42-56l8-5 7 15-8 3z" fill="#6b3a12"/><path d="M-55-46l9-6 3 7-9 6z" fill="#6b3a12"/>` },
  ];
  const order = ['duck', 'mug', 'plant', 'banana'];
  let W, H, u, X0, SW, Y, base, L1, L2, objs, arm, layer, box, hint, at, step = 0, busy = false, drag = null, score = {};
  const cur = () => objs.find(o => o.n === order[step]);

  function layout() {
    W = hero.clientWidth; H = hero.clientHeight; const wide = W >= 900;
    X0 = wide ? W * .43 : W * .03; SW = wide ? Math.min(W * .54, 860) : W * .94; if (wide) X0 = W - SW - Math.max(W * .03, (W - 1320) / 2 - 160); // stay beside the text on very wide screens
    u = Math.max(.56, Math.min(1.22, SW / 620)); Y = H - (wide ? 92 : 78);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.replaceChildren();
    base = { x: X0 + SW * .85, y: Y - 108 * u }; L1 = L2 = SW * .415;
    const defs = el('defs', {}, svg); defs.innerHTML = '<linearGradient id="tb" x2="0" y2="1"><stop stop-color="#7a1238"/><stop offset="1" stop-color="#4c0a26"/></linearGradient>';
    // wall: a window of light and a shelf line give the room depth
    el('path', { d: `M${X0 + SW * .1} 0L${X0 + SW * .52} 0L${X0 + SW * .2} ${Y}L${X0 - SW * .22} ${Y}Z`, fill: '#ff7350' }, svg);
    el('path', { d: `M${X0 + SW * .6} 0L${X0 + SW * .7} 0L${X0 + SW * .38} ${Y}L${X0 + SW * .28} ${Y}Z`, fill: '#ff7350' }, svg);
    el('rect', { x: 0, y: Y - 16 * u, width: W, height: H, fill: '#971b48' }, svg); el('rect', { x: 0, y: Y + 14 * u, width: W, height: H, fill: 'url(#tb)' }, svg);
    const crateBack = el('g', { transform: `translate(${X0 + SW * .695} ${Y}) scale(${u})` }, svg);
    crateBack.innerHTML = '<path d="M-46-52h92v52h-92z" fill="#8a7bd8"/>';
    layer = el('g', {}, svg);
    const xs = [.075, .24, .395, .545];
    objs = THINGS.map((t, i) => { const o = { ...t, x: X0 + SW * xs[i], y: Y, home: 1 }; o.sh = el('ellipse', { cx: o.x - 10 * u, cy: Y + 1, rx: t.b[2] * .55 * u, ry: 7 * u, fill: '#5b0e2d' }, layer); o.g_ = el('g', {}, layer); o.g_.innerHTML = t.d; return o; });
    const front = el('g', { transform: `translate(${X0 + SW * .695} ${Y}) scale(${u})` }, svg);
    front.innerHTML = '<path d="M-50-40h100V4h-100z" fill="#c9b6ff"/><path d="M26-40h24V4H26z" fill="#a893ee"/><path d="M-16-26h32v9h-32z" fill="#5b45a8"/>';
    // arm
    const s = u; arm = { back: el('g', {}, svg) };
    const bg = el('g', { transform: `translate(${base.x} ${Y}) scale(${s})` }, arm.back);
    bg.innerHTML = '<path d="M-60 4h120l-12-30h-96z" fill="#25060f"/><path d="M-36-26h72l-10-92h-52z" fill="#fff3ea"/><path d="M8-26h28l-10-92H8z" fill="#efc7b3"/><path d="M-32-58h64v12h-65z" fill="#ff5c38"/>';
    const seg = (w, c, sh) => ({ a: el('line', { 'stroke-width': w * s, stroke: c, 'stroke-linecap': 'round' }, svg), b: el('line', { 'stroke-width': w * .3 * s, stroke: sh, 'stroke-linecap': 'round' }, svg), w: w * s });
    arm.cable = el('path', { fill: 'none', stroke: '#25060f', 'stroke-width': 5 * s, 'stroke-linecap': 'round' }, svg);
    arm.s2 = seg(38, '#fff3ea', '#efc7b3'); arm.s1 = seg(52, '#fffaf5', '#efc7b3');
    const joint = r => { const g = el('g', {}, svg); g.innerHTML = `<circle r="${r * s}" fill="#25060f"/><circle r="${r * .6 * s}" fill="#dcff4f"/><circle r="${r * .22 * s}" fill="#25060f"/>`; return g; };
    arm.j0 = joint(36); arm.j1 = joint(30);
    arm.hand = el('g', {}, svg); arm.hand.innerHTML = `<g transform="scale(${s})"><path d="M-13-8h26v26h-26z" fill="#efc7b3"/><path d="M-26 14h52v16h-52z" fill="#25060f"/><g class="fl"><path d="M-8 28h12v30l-4 8h-8z" fill="#25060f"/></g><g class="fr"><path d="M-4 28h12v38h-8l-4-8z" fill="#25060f"/></g><circle r="19" fill="#25060f"/><circle r="9" fill="#dcff4f"/></g>`;
    arm.fl = arm.hand.querySelector('.fl'); arm.fr = arm.hand.querySelector('.fr');
    hint = el('g', { class: 'hint' }, svg); box = el('g', {}, svg);
    pad = el('rect', { x: X0 - 12, y: Y - 160 * u, width: SW * .64 + 12, height: 160 * u + 26, fill: 'transparent', class: 'pad' }, svg);
    objs.forEach((o, i) => { const k = order.indexOf(o.n); if (k < step) { o.x = X0 + SW * .695 + (k - 1.5) * 5 * u; o.y = Y - 10 * u; o.home = 0; } place(o); });
    pose({ x: X0 + SW * .4, y: Y - 275 * u, open: 24 }); box.replaceChildren(); point();
  }
  let pad;
  const place = o => { o.g_.setAttribute('transform', `translate(${o.x} ${o.y}) scale(${u * (o.home ? 1 : .8)})`); o.sh.setAttribute('opacity', o.home ? 1 : 0); };
  const truth = o => ({ x: o.x + o.b[0] * u, y: o.y + o.b[1] * u, w: o.b[2] * u, h: o.b[3] * u });
  function pose(p) {
    at = p; let dx = p.x - base.x, dy = p.y - base.y, d = Math.min(Math.hypot(dx, dy), L1 + L2 - 1), a = Math.atan2(dy, dx), k = Math.acos(Math.min(1, d / (2 * L1)));
    const e = { x: base.x + L1 * Math.cos(a + k), y: base.y + L1 * Math.sin(a + k) }, w = { x: base.x + d * Math.cos(a), y: base.y + d * Math.sin(a) };
    const line = (s, p1, p2) => { const l = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1; let nx = -(p2.y - p1.y) / l, ny = (p2.x - p1.x) / l; if (ny < 0) { nx = -nx; ny = -ny; } const o = s.w * .33;
      [[s.a, 0], [s.b, o]].forEach(([n, q]) => { n.setAttribute('x1', p1.x + nx * q); n.setAttribute('y1', p1.y + ny * q); n.setAttribute('x2', p2.x + nx * q); n.setAttribute('y2', p2.y + ny * q); }); };
    line(arm.s1, base, e); line(arm.s2, e, w);
    arm.cable.setAttribute('d', `M${base.x + 14 * u} ${base.y}Q${(base.x + e.x) / 2 + 74 * u} ${(base.y + e.y) / 2 - 34 * u} ${e.x} ${e.y - 6 * u}Q${(w.x + e.x) / 2} ${(w.y + e.y) / 2 - 62 * u} ${w.x} ${w.y}`);
    arm.j0.setAttribute('transform', `translate(${base.x} ${base.y})`); arm.j1.setAttribute('transform', `translate(${e.x} ${e.y})`); arm.hand.setAttribute('transform', `translate(${w.x} ${w.y})`);
    arm.fl.setAttribute('transform', `translate(${-p.open} 0)`); arm.fr.setAttribute('transform', `translate(${p.open} 0)`);
  }
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const move = (to, ms, each) => new Promise(done => { const from = { ...at }, my = objs; if (calm) ms = 1; let t0;
    const f = t => { t0 ??= t; if (my !== objs) return done(false); const k = ease(Math.min(1, (t - t0) / ms)), p = {}; for (const i of ['x', 'y', 'open']) p[i] = from[i] + ((to[i] ?? from[i]) - from[i]) * k; pose(p); each && each(p); k < 1 ? requestAnimationFrame(f) : done(true); }; requestAnimationFrame(f); });
  function drawBox(r, label) {
    box.replaceChildren(); el('rect', { x: r.x, y: r.y, width: r.w, height: r.h, fill: '#dcff4f', 'fill-opacity': .16, stroke: '#dcff4f', 'stroke-width': 3.5 }, box);
    for (const [x, y] of [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]]) el('rect', { x: x - 5, y: y - 5, width: 10, height: 10, fill: '#dcff4f', stroke: '#25060f', 'stroke-width': 1.5 }, box);
    if (label) { const w = label.length * 8.6 + 18; el('rect', { x: r.x - 2, y: r.y - 31, width: w, height: 27, fill: '#dcff4f' }, box); const t = el('text', { x: r.x + 7, y: r.y - 12, class: 'lab' }, box); t.textContent = label; }
  }
  function point() {
    hint.replaceChildren(); if (busy || step >= order.length) return; const t = truth(cur()), p = 9, c = 15, x = t.x - p, y = t.y - p, r = t.x + t.w + p, b = t.y + t.h + p;
    el('path', { d: `M${x} ${y + c}V${y}H${x + c}M${r - c} ${y}H${r}V${y + c}M${r} ${b - c}V${b}H${r - c}M${x + c} ${b}H${x}V${b - c}` }, hint);
  }
  const say = (a, b, c = '') => { ask.replaceChildren(a); if (b) { const e = document.createElement('b'); e.textContent = b; ask.append(e, c); } };
  const prompt = () => { say('Draw a box around the ', order[step]); show.textContent = 'Do it for me'; };
  async function learn(r, iou) {
    const o = cur(), mine = objs; busy = true; show.disabled = true; hint.replaceChildren(); score[o.n] = iou; drawBox(r, `${o.n} ${Math.round(iou * 100)}%`); say('Got it. That’s a ', o.n, '.');
    const top = o.y + o.g * u - 50 * u, hi = Y - 235 * u, bin = X0 + SW * .695 + (step - 1.5) * 5 * u, grip = o.n === 'banana' ? 9 : o.n === 'plant' ? 13 : 17;
    const steps = async () => {
      if (!await move({ x: o.x, y: hi, open: 34 }, 900)) return; if (!await move({ y: top }, 520)) return; if (!await move({ open: grip }, 200)) return; box.replaceChildren(); o.sh.setAttribute('opacity', 0);
      const off = o.y - at.y, follow = p => { o.x = p.x; o.y = p.y + off; o.g_.setAttribute('transform', `translate(${o.x} ${o.y}) scale(${u})`); };
      if (!await move({ y: hi - 20 * u }, 560, follow)) return; if (!await move({ x: bin }, 760, follow)) return; o.home = 0; if (!await move({ y: Y - 175 * u }, 330, p => { o.x = p.x; o.y = p.y + off * .8; place(o); })) return;
      const fall = o.y; await move({ open: 34 }, 260, p => { o.y = fall + (Y - 10 * u - fall) * Math.min(1, (p.open - grip) / (34 - grip)) ** 2; place(o); }); await move({ x: X0 + SW * .4, y: Y - 275 * u, open: 24 }, 600);
    };
    await steps(); busy = false; show.disabled = false; step++;
    if (mine !== objs) layout();
    if (step < order.length) { prompt(); point(); }
    else { const v = Object.values(score); say('Average overlap ', Math.round(v.reduce((a, b) => a + b, 0) / v.length * 100) + '%', '. People do this for a living.'); show.textContent = 'See labeling jobs'; }
  }
  const overlap = (a, b) => { const w = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), h = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)), i = w * h; return i / (a.w * a.h + b.w * b.h - i); };
  const pt = e => { const r = svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const rect = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
  svg.addEventListener('pointerdown', e => { if (e.target !== pad || busy || step >= order.length) return; e.preventDefault(); drag = pt(e); svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', e => { if (drag) drawBox(rect(drag, pt(e))); });
  svg.addEventListener('pointercancel', () => { drag = null; box.replaceChildren(); });
  svg.addEventListener('pointerup', e => {
    if (!drag) return; const a = drag, r = rect(a, pt(e)), t = truth(cur()); drag = null;
    if (r.w < 12 && r.h < 12) { box.replaceChildren(); if (a.x > t.x && a.x < t.x + t.w && a.y > t.y && a.y < t.y + t.h) return learn(t, 1); return say('Drag a box around the ', order[step]); }
    const i = overlap(r, t); if (i >= .5) return learn(r, i);
    say(i > .05 ? `Only ${Math.round(i * 100)}% overlap. Fit it snugly to the ` : 'Not that one. Find the ', order[step]); setTimeout(() => { if (!busy && !drag) box.replaceChildren(); }, 700);
  });
  show.addEventListener('click', () => { if (busy) return; if (step >= order.length) { window.boardShow?.('label'); document.getElementById('board').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); return; } learn(truth(cur()), 1); });
  layout(); let last = W; new ResizeObserver(() => { if (hero.clientWidth !== last || hero.clientHeight !== H) { last = hero.clientWidth; layout(); } }).observe(hero);
}
