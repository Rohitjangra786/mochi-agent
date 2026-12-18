(function () {
  const { SHAPE, FLAVOUR, ROLES, roleFor, DAY, CREW, WISHES, FAQ } = window.MOCHI;
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const roleById = id => ROLES.find(r => r.id === id);
  let quiz = null;
  const shapeOf = r => SHAPE[r.shape];
  const colourOf = r => FLAVOUR[r.flavour];
  const inkOf = { strawberry: '#57061f', orange: '#5b2305', lemon: '#4d3a00', lime: '#1f3906', mint: '#053d2e', blueberry: '#0e1a5c', grape: '#36094f', cola: '#3a1505' };

  /* ---------------- build the repeated bits of DOM ---------------- */
  // reel
  const reelUl = $('#reel');
  ROLES.forEach((r, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<button type="button" aria-label="${r.name}"><span>${r.name}</span></button>`;
    reelUl.append(li);
  });
  // day rows
  const rowsBox = $('#rows');
  DAY.forEach((d, i) => {
    const r = roleById(d.role);
    const el = document.createElement('article');
    el.className = 'row';
    el.dataset.flavour = r.flavour;
    el.innerHTML = `<div class="talk"><p class="time">${d.time}</p><p class="said gel">${d.ask}</p><h3>${d.title}</h3><p>${d.text} <b>You get:</b> ${d.got}</p></div>
      <div class="room"><i class="spot" data-body="day${i}"></i></div>`;
    rowsBox.append(el);
  });
  // faq
  const answers = $('#answers');
  FAQ.forEach((f, i) => {
    const el = document.createElement('div');
    el.className = 'answer gel light';
    el.innerHTML = `<h3><button type="button" aria-expanded="false" aria-controls="a${i}">${f.q}<i></i></button></h3><div id="a${i}"><div><p>${f.a}</p></div></div>`;
    answers.append(el);
  });

  /* ---------------- jelly letters ---------------- */
  $$('.jelly-text').forEach(h => {
    let i = 0;
    const words = h.textContent.trim().split(/\s+/);
    h.setAttribute('aria-label', h.textContent.trim());
    h.innerHTML = words.map(w => `<span class="w" aria-hidden="true">${[...w].map(ch => `<span class="l" style="--i:${i++}">${ch}</span>`).join('')}</span>`).join(' ');
    h.classList.add('ready');
  });
  document.addEventListener('pointerover', e => {
    const l = e.target.closest && e.target.closest('.jelly-text.in .l');
    if (!l || l.classList.contains('poke')) return;
    l.classList.add('poke');
    l.addEventListener('animationend', () => l.classList.remove('poke'), { once: true });
  });
  const letterIO = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && root.classList.contains('open')) { e.target.classList.add('in'); letterIO.unobserve(e.target); }
  }), { threshold: .35 });

  Gel.attach();

  /* ---------------- engine ---------------- */
  const canvas = $('#stage');
  const J = window.Jelly.create(canvas);
  window.__jelly = J; // handy for debugging in the console
  if (!J) {
    root.classList.add('flat', 'open');
    $('#heroHint').textContent = 'This browser can’t draw the jelly (it needs WebGL 2), but everything else still works.';
    $$('.jelly-text').forEach(h => h.classList.add('in'));
  }

  /* spots: DOM boxes that tell each blob where to sit */
  const spot = name => $(`[data-body="${name}"]`);
  const box = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, s: Math.min(r.width, r.height) / 2, r }; };
  const onScreen = (r, m = 160) => r.bottom > -m && r.top < innerHeight + m;

  /* plates: floating labels above blobs */
  const plateBox = $('#plates');
  function plate(body) {
    const el = document.createElement('div');
    el.className = 'plate';
    el.innerHTML = '<b></b><span></span>';
    plateBox.append(el);
    const p = { el, body, set(name, sub = '') { el.querySelector('b').textContent = name; el.querySelector('span').textContent = sub; el.classList.remove('on'); void el.offsetWidth; el.classList.toggle('on', !!name); } };
    plates.push(p);
    return p;
  }
  const plates = [];

  /* theme follows whichever flavoured block sits in the middle of the screen */
  let reelFlavour = 'grape', heroFlavour = 'strawberry';
  function theme() {
    const mid = innerHeight * .5;
    let pick = null;
    for (const el of $$('[data-flavour]')) {
      const r = el.getBoundingClientRect();
      if (r.top <= mid && r.bottom >= mid) pick = el;
    }
    if (!pick) return;
    let f = pick.dataset.flavour;
    if (f === 'reel') f = reelFlavour;
    if (pick.id === 'top') f = heroFlavour;
    if (root.dataset.flavour !== f) {
      root.dataset.flavour = f;
      $('meta[name="theme-color"]').setAttribute('content', getComputedStyle(root).getPropertyValue('--milk'));
      J && J.setInk(inkOf[f]);
    }
    // nav highlight
    const id = (pick.closest('section') || {}).id;
    $$('.nav nav a').forEach(a => a.classList.toggle('here', a.getAttribute('href') === '#' + id));
  }
  root.dataset.flavour = 'strawberry';

  if (!J) { wireDom(); return; }

  /* ---------------- bodies ---------------- */
  const hero = J.add({ shape: SHAPE.ball, color: FLAVOUR.strawberry });
  const heroPlate = plate(hero);
  const pieces = []; // pulled-off bits in the hero
  const reelBodies = ROLES.map(r => J.add({ shape: shapeOf(r), color: colourOf(r), bob: .6 }));
  const dayBodies = DAY.map(d => J.add({ shape: SHAPE.ball, color: colourOf(roleById(d.role)) }));
  const dayPlates = dayBodies.map(plate);
  const teamMain = J.add({ shape: SHAPE.ball, color: FLAVOUR.lime });
  const mates = CREW.map(id => J.add({ shape: shapeOf(roleById(id)), color: colourOf(roleById(id)), shadow: 1 }));
  const matePlates = mates.map(plate);
  const boss = J.add({ shape: SHAPE.shield, color: FLAVOUR.blueberry });
  quiz = J.add({ shape: SHAPE.bulb, color: FLAVOUR.grape });
  const getB = J.add({ shape: SHAPE.ball, color: FLAVOUR.strawberry });
  const getPlate = plate(getB);

  // When a spot moves because the page scrolled, move its blobs by exactly the same
  // amount. The springs then only handle real motion, so scrolling no longer makes
  // the jelly lag behind and wobble back (that was the jitter).
  const anchors = {};
  function carry(list, key, x, y) {
    const last = anchors[key]; anchors[key] = [x, y];
    if (!last) return;
    const dx = x - last[0], dy = y - last[1];
    if (!dx && !dy) return;
    for (const b of list) if (b.active && !(drag && drag.piece && drag.piece.body === b)) { b.x += dx; b.y += dy; }
  }
  let bodyKey = 0;

  // a spot-bound body: follows its DOM box, pops in the first time it is seen
  function follow(body, el, k = .9) {
    const b = box(el);
    const vis = onScreen(b.r);
    body._key = body._key || 'b' + bodyKey++;
    carry([body], body._key, b.x, b.y);
    if (vis && !body.active) {
      body.active = true;
      body.x = b.x; body.y = b.y; body.s = 0; body.vs = 0;
      body.tx = b.x; body.ty = b.y; body.ts = b.s * k;
      body.vq = -6; body.wob = 1;
    }
    if (!vis) body.active = false;
    body.tx = b.x; body.ty = b.y; body.ts = b.s * k;
    return b;
  }

  /* ---------------- pointer ---------------- */
  const ptr = { x: innerWidth / 2, y: innerHeight / 2, down: false };
  addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; });
  let drag = null;

  canvas.addEventListener('pointerdown', e => {
    ptr.x = e.clientX; ptr.y = e.clientY;
    // pieces first (they are on top), then the hero, then any other blob is just poked
    const piece = pieces.find(p => p.body.active && p.body.contains(e.clientX, e.clientY, 1.1));
    if (piece) { drag = { kind: 'piece', piece, x0: e.clientX, y0: e.clientY, moved: false }; piece.body.hold = true; canvas.setPointerCapture(e.pointerId); return; }
    if (hero.active && hero.contains(e.clientX, e.clientY, .95)) {
      drag = { kind: 'pull', x0: e.clientX, y0: e.clientY, piece: null };
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    const hit = J.bodies.find(b => b.active && b.s > 10 && b.contains(e.clientX, e.clientY, .95));
    if (hit) { hit.poke(); hit.hop(.6); }
  });

  canvas.addEventListener('pointermove', e => {
    const over = J.bodies.some(b => b.active && b.s > 10 && b.contains(e.clientX, e.clientY, .95));
    canvas.style.cursor = drag ? 'grabbing' : over ? 'grab' : '';
    if (!drag) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (drag.kind === 'pull' && !drag.piece && Math.hypot(dx, dy) > 14) {
      if (pieces.length >= 4) { hint('That’s all four pieces. Drop one back on it first.'); hero.shake(); drag = null; return; }
      const b = J.add({ shape: SHAPE.ball, color: rgbHex(hero.rgb) });
      b.active = true; b.x = e.clientX; b.y = e.clientY; b.s = hero.s * .2; b.ts = hero.s * .3; b.stiff = 260; b.damp = 20;
      drag.piece = { body: b, off: null, role: null, plate: plate(b) };
      pieces.push(drag.piece);
    }
    if (drag.kind === 'piece' && Math.hypot(dx, dy) > 6) drag.moved = true;
  });

  function endDrag() {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.kind === 'pull') {
      if (!d.piece) { hero.poke(); hero.hop(.5); hint(pickLine()); return; }
      settlePiece(d.piece);
    } else if (d.kind === 'piece') {
      d.piece.body.hold = false;
      if (!d.moved) changePiece(d.piece); else settlePiece(d.piece);
    }
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  function settlePiece(p) {
    const b = p.body;
    const dist = Math.hypot(b.x - hero.x, b.y - hero.y);
    if (dist < hero.s * 1.35) { mergePiece(p); return; }
    const c = box(spot('hero'));
    p.off = [(b.x - c.x) / c.s, (b.y - c.y) / c.s];
    hero.poke(.8); hero.hop(.4);
    if (!p.role) p.plate.set('Tap me', 'or drag me back');
    hint(`${pieces.length} of 4 pieces are out. Tap one to change it.`);
  }
  function mergePiece(p) {
    p.merging = true; p.off = null; p.plate.set('');
    hero.poke(.6);
  }
  function changePiece(p) {
    const i = p.role ? (ROLES.indexOf(p.role) + 1) % (ROLES.length - 1) : Math.floor(Math.random() * (ROLES.length - 1));
    p.role = ROLES[i];
    p.body.setShape(shapeOf(p.role)); p.body.color(colourOf(p.role));
    p.plate.set(p.role.name);
    p.body.hop(.5);
  }
  const rgbHex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');

  /* ---------------- hero ---------------- */
  const heroHint = $('#heroHint');
  function hint(t, el = heroHint) { el.textContent = t; el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); }
  const lines = ['Boing.', 'Hey, that tickles.', 'Pull harder and a piece comes off.', 'Still jelly. Still me.', 'Try typing a job below.'];
  let lineI = 0;
  const pickLine = () => lines[lineI++ % lines.length];

  function become(role) {
    if (!role) return;
    hero.setShape(shapeOf(role)); hero.color(colourOf(role));
    heroFlavour = role.flavour; theme();
    heroPlate.set(role.name);
    hint(`${role.name}: ${role.does}`);
    Gel.shake($('#askForm .ask'), .6);
  }
  $('#askForm').addEventListener('submit', e => { e.preventDefault(); become(roleFor($('#ask').value)); });
  let typing;
  $('#ask').addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(() => { const v = $('#ask').value; if (v.trim().length > 2) become(roleFor(v)); }, 700); });
  $('#shuffle').addEventListener('click', () => { let r; do { r = ROLES[Math.floor(Math.random() * (ROLES.length - 1))]; } while (r.shape === ROLES.find(x => SHAPE[x.shape] === hero.shapeB)?.shape); $('#ask').value = r.name.toLowerCase(); become(r); });
  $('#reset').addEventListener('click', () => {
    hero.setShape(SHAPE.ball); hero.color(FLAVOUR.strawberry); heroFlavour = 'strawberry'; theme();
    heroPlate.set(''); $('#ask').value = '';
    pieces.forEach(mergePiece);
    hint('Back to a plain ball of jelly.');
  });

  /* ---------------- reel ---------------- */
  const reel = { c: 0, v: 0, target: 0, held: false, cur: -1 };
  const N = ROLES.length;
  const wrap = x => ((x % N) + N) % N;
  function reelGo(i) { reel.target = Math.round(i); }
  $('#prev').addEventListener('click', () => reelGo(reel.target - 1));
  $('#next').addEventListener('click', () => reelGo(reel.target + 1));
  $$('#reel button').forEach((b, i) => b.addEventListener('click', () => {
    if (reel.moved) return;
    const off = ((i - reel.c) % N + N * 1.5) % N - N / 2;
    if (Math.abs(off) < .5) { reelBodies[i].poke(); reelBodies[i].hop(.6); } else reelGo(reel.c + off);
  }));
  let rd = null;
  reelUl.addEventListener('pointerdown', e => { rd = { x: e.clientX, c: reel.c, t: performance.now(), lx: e.clientX }; reel.held = true; reel.moved = false; reel.v = 0; reelUl.classList.add('held'); });
  addEventListener('pointermove', e => {
    if (!rd) return;
    const dx = e.clientX - rd.x;
    if (Math.abs(dx) > 5) reel.moved = true;
    const now = performance.now();
    reel.v = -(e.clientX - rd.lx) / reel.gap / Math.max(.008, (now - rd.t) / 1000);
    rd.t = now; rd.lx = e.clientX;
    reel.c = rd.c - dx / reel.gap;
    reel.target = reel.c;
  });
  addEventListener('pointerup', () => {
    if (!rd) return;
    rd = null; reel.held = false; reelUl.classList.remove('held');
    reel.target = Math.round(reel.c + Math.max(-3, Math.min(3, reel.v * .18)));
    setTimeout(() => (reel.moved = false), 0);
  });

  function setCurrent(i) {
    if (i === reel.cur) return;
    reel.cur = i;
    const r = ROLES[i];
    $$('#reel button').forEach((b, k) => k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    const d = $('#does');
    d.innerHTML = `<b>${r.name}</b> ${r.does}`;
    d.classList.remove('swap'); void d.offsetWidth; d.classList.add('swap');
    reelFlavour = r.flavour; theme();
  }

  function layoutReel(dt) {
    if (!reel.held) {
      const a = 120 * (reel.target - reel.c) - 15 * reel.v;
      reel.v += a * dt; reel.c += reel.v * dt;
    }
    const R = reelUl.getBoundingClientRect();
    const vis = onScreen(R, 100);
    carry(reelBodies, 'reel', R.left, R.top);
    const big = Math.min(R.height * .33, R.width * .19);
    reel.gap = Math.max(big * 1.55, Math.min(R.width * .22, big * 2.3));
    setCurrent(wrap(Math.round(reel.c)));
    ROLES.forEach((r, i) => {
      const off = ((i - reel.c) % N + N * 1.5) % N - N / 2;
      const a = Math.min(1, Math.abs(off));
      const size = big * (1 - .5 * a) * (Math.abs(off) > 2.2 ? Math.max(0, 1 - (Math.abs(off) - 2.2) * 2) : 1);
      const x = R.width / 2 + off * reel.gap, y = R.height * .44 + a * big * .25;
      const li = reelUl.children[i];
      li.style.transform = `translate(${x}px, ${y}px)`;
      li.firstChild.style.setProperty('--wide', size * 2 + 'px');
      li.style.visibility = Math.abs(off) < 2.6 ? 'visible' : 'hidden';
      const b = reelBodies[i];
      const show = vis && Math.abs(off) < 2.6 && size > 4;
      if (show && !b.active) { b.active = true; b.x = R.left + x; b.y = R.top + y; b.s = 0; b.vq = -5; }
      if (!show && b.active && b.s < 3) b.active = false;
      b.tx = R.left + x; b.ty = R.top + y; b.ts = show ? size : 0;
      b.stiff = 260; b.damp = 21;
    });
  }

  /* ---------------- day rows ---------------- */
  const rowEls = $$('.row');
  const rowIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const i = rowEls.indexOf(e.target);
    e.target.classList.add('seen');
    rowIO.unobserve(e.target);
    setTimeout(() => {
      const r = roleById(DAY[i].role);
      dayBodies[i].setShape(shapeOf(r));
      dayPlates[i].set(r.name);
    }, 650);
  }), { threshold: .45 });
  rowEls.forEach(r => rowIO.observe(r));

  /* ---------------- team ---------------- */
  const teamEl = $('#team'), steps = $$('#steps li');
  const tasks = ['on the logo', 'on the launch post', 'on the booking page', 'on the lease numbers'];
  let stage = -1;
  function layoutTeam() {
    const R = teamEl.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, -R.top / (R.height - innerHeight)));
    const st = p < .2 ? 0 : p < .45 ? 1 : p < .72 ? 2 : 3;
    const c = follow(teamMain, spot('team'), st === 1 || st === 2 ? .72 : .95);
    carry(mates, 'mates', c.x, c.y);
    mates.forEach((m, i) => {
      const s = box($(`[data-mate="${i}"]`));
      m.active = teamMain.active && (st === 1 || st === 2 || m.s > 2);
      if (st === 1 || st === 2) { m.tx = s.x; m.ty = s.y; m.ts = s.s * .82; }
      else { m.tx = c.x; m.ty = c.y; m.ts = 0; }
      if (!m.active) { m.x = c.x; m.y = c.y; m.s = 0; }
      m.wob = st === 2 ? Math.max(m.wob, .45) : m.wob;
    });
    if (st !== stage) {
      const prev = stage; stage = st;
      steps.forEach((li, i) => li.classList.toggle('on', i === st));
      $('#bubbleYou').classList.toggle('on', st === 0);
      $('#bubbleHim').classList.toggle('on', st === 3);
      if (st === 1) { teamMain.poke(1.2); mates.forEach((m, i) => { m.x = c.x; m.y = c.y; m.s = c.s * .3; m.vx = (i % 2 ? 1 : -1) * 300; m.vy = (i < 2 ? -1 : 1) * 300; }); }
      if (st === 2) mates.forEach((m, i) => matePlates[i].set(roleById(CREW[i]).name, tasks[i]));
      else matePlates.forEach(pl => pl.set(''));
      if (st === 3 && prev === 2) setTimeout(() => teamMain.cheer(), 450);
      Gel.shake($('#bubbleYou'), .5); Gel.shake($('#bubbleHim'), .5);
    }
  }

  /* ---------------- boss: ask before acting ---------------- */
  let wi = 0, busy = false;
  const wishText = $('#wishText');
  function showWish() { wishText.textContent = WISHES[wi].ask; wishText.classList.remove('swap'); void wishText.offsetWidth; wishText.classList.add('swap'); $('#wish div').style.visibility = 'visible'; }
  function answerWish(yes) {
    if (busy) return; busy = true;
    const w = WISHES[wi];
    wishText.textContent = yes ? w.yes : w.no;
    wishText.classList.remove('swap'); void wishText.offsetWidth; wishText.classList.add('swap');
    $('#wish div').style.visibility = 'hidden';
    Gel.shake($('#wish'), .8);
    yes ? boss.cheer() : boss.shake();
    setTimeout(() => { wi = (wi + 1) % WISHES.length; showWish(); busy = false; }, 2600);
  }
  $('#wishYes').addEventListener('click', () => answerWish(true));
  $('#wishNo').addEventListener('click', () => answerWish(false));
  showWish();

  /* ---------------- faq ---------------- */
  wireDom();

  /* ---------------- get ---------------- */
  $('#wantForm').addEventListener('submit', e => {
    e.preventDefault();
    const r = roleFor($('#want').value);
    if (!r) { hint('Type a job first, even one word.', $('#wantHint')); getB.shake(); return; }
    getB.setShape(shapeOf(r)); getB.color(colourOf(r)); getB.cheer();
    getPlate.set(r.name);
    hint(`Noted: a ${r.name.toLowerCase()}. This is a concept, so nothing was sent anywhere.`, $('#wantHint'));
  });

  /* ---------------- every frame ---------------- */
  let opened = false;
  J.onFrame((dt, time) => {
    // hero + its pieces
    const hb = box(spot('hero'));
    const heroVis = onScreen(hb.r);
    carry([hero, ...pieces.map(p => p.body)], 'hero', hb.x, hb.y);
    if (opened) {
      hero.active = heroVis || pieces.length > 0;
      hero.tx = hb.x; hero.ty = hb.y; hero.ts = hb.s * .9;
      if (drag && drag.kind === 'pull') { hero.tx += (ptr.x - hb.x) * .12; hero.ty += (ptr.y - hb.y) * .12; }
    }
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i], b = p.body;
      if (drag && drag.piece === p) { b.tx = ptr.x; b.ty = ptr.y; }
      else if (p.merging) { b.tx = hero.x; b.ty = hero.y; b.ts = 0; if (b.s < 2) { J.remove(b); p.plate.el.remove(); plates.splice(plates.indexOf(p.plate), 1); pieces.splice(i, 1); } }
      else if (p.off) { b.tx = hb.x + p.off[0] * hb.s; b.ty = hb.y + p.off[1] * hb.s; b.ts = hero.s * .3; }
      b.active = heroVis;
    }
    if (onScreen($('#who').getBoundingClientRect())) layoutReel(dt);
    else reelBodies.forEach(b => (b.active = false));
    DAY.forEach((d, i) => follow(dayBodies[i], spot('day' + i), .82));
    layoutTeam();
    follow(boss, spot('boss'), .9);
    follow(quiz, spot('questions'), .85);
    follow(getB, spot('get'), .85);

    // eyes follow the pointer
    for (const b of J.bodies) {
      if (!b.active) continue;
      const dx = ptr.x - b.x, dy = ptr.y - b.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 260);
      b.look[0] += (dx / d * k - b.look[0]) * Math.min(1, dt * 6);
      b.look[1] += (-dy / d * k - b.look[1]) * Math.min(1, dt * 6);
    }
    // plates ride on top of their blob
    for (const p of plates) {
      const b = p.body;
      if (!b.active || b.s < 6) { p.el.style.visibility = 'hidden'; continue; }
      p.el.style.visibility = '';
      p.el.style.transform = `translate(${Math.round(b.x)}px, ${Math.round(b.y - b.s / (1 + b.q) * 1.12 - 10)}px)`;
    }
  });

  /* ---------------- scroll ---------------- */
  addEventListener('scroll', theme, { passive: true });
  addEventListener('resize', theme);

  /* ---------------- opening ---------------- */
  async function open() {
    try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]); } catch (e) {}
    const hb = box(spot('hero'));
    hero.active = true;
    hero.x = hb.x; hero.y = calm ? hb.y : -hb.s * 2.2; hero.s = hb.s * .9; hero.ts = hb.s * .9;
    hero.tx = hb.x; hero.ty = hb.y; hero.stiff = 120; hero.damp = 11;
    opened = true;
    setTimeout(() => {
      hero.poke(1.4);
      root.classList.add('open');
      $$('.jelly-text').forEach(h => letterIO.observe(h));
      theme();
    }, calm ? 0 : 520);
    setTimeout(() => { hero.stiff = 170; hero.damp = 17; }, 1600);
  }
  open();

  /* FAQ + things that do not need the engine */
  function wireDom() {
    $$('.answer button').forEach(btn => btn.addEventListener('click', () => {
      const a = btn.closest('.answer');
      const on = !a.classList.contains('on');
      $$('.answer').forEach(x => { x.classList.remove('on'); x.querySelector('button').setAttribute('aria-expanded', 'false'); });
      a.classList.toggle('on', on);
      btn.setAttribute('aria-expanded', String(on));
      Gel.shake(a, .5);
      if (on && quiz) { quiz.hop(.7); quiz.poke(.6); }
    }));
    if (!J) {
      addEventListener('scroll', theme, { passive: true });
      setCurrentFlat();
    }
  }
  function setCurrentFlat() {
    const d = $('#does'); const r = ROLES[0];
    d.innerHTML = `<b>${r.name}</b> ${r.does}`;
  }
})();
