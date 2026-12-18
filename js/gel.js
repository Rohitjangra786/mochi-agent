/* Gel: every button, bubble and input bar is drawn as a soft SVG shape whose edge
   is a ring of little springs. Touch it and a wave runs round the edge. */
window.Gel = (function () {
  const NS = 'http://www.w3.org/2000/svg';
  const all = new Set();
  let uid = 0, running = false;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // point + outward normal at distance s along a rounded rectangle
  function edge(w, h, r, s) {
    const sw = w - 2 * r, sh = h - 2 * r, q = Math.PI * r / 2;
    const segs = [sw, q, sh, q, sw, q, sh, q];
    let i = 0;
    while (i < 8 && s > segs[i]) { s -= segs[i]; i++; }
    i = i % 8;
    const arc = (cx, cy, a0) => { const a = a0 + (r ? s / r : 0); return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a) }; };
    switch (i) {
      case 0: return { x: r + s, y: 0, nx: 0, ny: -1 };
      case 1: return arc(w - r, r, -Math.PI / 2);
      case 2: return { x: w, y: r + s, nx: 1, ny: 0 };
      case 3: return arc(w - r, h - r, 0);
      case 4: return { x: w - r - s, y: h, nx: 0, ny: 1 };
      case 5: return arc(r, h - r, Math.PI / 2);
      case 6: return { x: 0, y: h - r - s, nx: -1, ny: 0 };
      default: return arc(r, r, Math.PI);
    }
  }

  function smooth(pts, closed) {
    if (!pts.length) return '';
    const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (closed) {
      let d = '', start = m(pts[pts.length - 1], pts[0]);
      d += `M${start[0].toFixed(1)} ${start[1].toFixed(1)}`;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], n = m(p, pts[(i + 1) % pts.length]);
        d += `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${n[0].toFixed(1)} ${n[1].toFixed(1)}`;
      }
      return d + 'Z';
    }
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const n = m(pts[i], pts[i + 1]);
      d += `Q${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${n[0].toFixed(1)} ${n[1].toFixed(1)}`;
    }
    const l = pts[pts.length - 1];
    return d + `L${l[0].toFixed(1)} ${l[1].toFixed(1)}`;
  }

  class Blob {
    constructor(el) {
      this.el = el;
      this.n = 64;
      this.d = new Float32Array(this.n);
      this.v = new Float32Array(this.n);
      this.awake = true;
      const id = 'gel' + uid++;
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'goo');
      svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML =
        `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0.35" y2="1">` +
        `<stop offset="0" class="s0"/><stop offset=".55" class="s1"/><stop offset="1" class="s2"/></linearGradient></defs>` +
        `<path class="rim wide"/><path class="flesh" fill="url(#${id})"/><path class="rim"/><path class="glow"/><path class="glint"/>`;
      el.prepend(svg);
      this.svg = svg;
      this.paths = [...svg.querySelectorAll('path')];
      new ResizeObserver(() => this.measure()).observe(el);
      this.measure();

      el.addEventListener('pointerenter', e => this.hit(e, 7));
      el.addEventListener('pointerdown', e => this.press(e));
      let lastHit = 0;
      el.addEventListener('pointermove', e => { const t = performance.now(); if (t - lastHit > 220) { lastHit = t; this.hit(e, 1.6); } });
      all.add(this);
      wake();
    }
    measure() {
      // layout size, not the on-screen box: some gels are mid scale-animation
      this.w = this.el.offsetWidth; this.h = this.el.offsetHeight;
      const br = parseFloat(getComputedStyle(this.el).borderTopLeftRadius);
      this.r = Math.min(this.h / 2, this.w / 2, br > 0 ? br : this.h / 2);
      const per = 2 * (this.w - 2 * this.r) + 2 * (this.h - 2 * this.r) + 2 * Math.PI * this.r;
      this.n = Math.max(32, Math.min(120, Math.round(per / 14)));
      if (this.d.length !== this.n) { this.d = new Float32Array(this.n); this.v = new Float32Array(this.n); }
      this.base = [];
      for (let i = 0; i < this.n; i++) this.base.push(edge(this.w, this.h, this.r, (i / this.n) * per));
      this.draw();
    }
    nearest(e) {
      const r = this.el.getBoundingClientRect();
      const k = this.w / (r.width || 1);
      const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
      let best = 0, bd = Infinity;
      this.base.forEach((p, i) => { const dd = (p.x - x) ** 2 + (p.y - y) ** 2; if (dd < bd) { bd = dd; best = i; } });
      return best;
    }
    hit(e, force) {
      if (calm || !this.base) return;
      const i = this.nearest(e);
      for (let k = -3; k <= 3; k++) {
        const j = (i + k + this.n) % this.n;
        this.v[j] -= force * 60 * (1 - Math.abs(k) / 4);
      }
      wake();
    }
    press(e) {
      if (calm) return;
      for (let i = 0; i < this.n; i++) {
        const p = this.base[i];
        // squash: top and bottom go in, sides bulge
        this.v[i] += (Math.abs(p.nx) > Math.abs(p.ny) ? 120 : -150);
      }
      this.hit(e, 6);
    }
    shake(amount = 1) {
      if (calm) return;
      for (let i = 0; i < this.n; i++) this.v[i] += Math.sin(i / this.n * Math.PI * 6) * 140 * amount;
      wake();
    }
    step(dt) {
      const n = this.n, d = this.d, v = this.v;
      let energy = 0;
      for (let i = 0; i < n; i++) {
        const lap = d[(i + 1) % n] + d[(i - 1 + n) % n] - 2 * d[i];
        const a = -260 * d[i] - 9 * v[i] + 900 * lap;
        v[i] += a * dt;
      }
      for (let i = 0; i < n; i++) {
        d[i] += v[i] * dt;
        d[i] = Math.max(-10, Math.min(10, d[i]));
        energy += Math.abs(d[i]) + Math.abs(v[i]) * .02;
      }
      return energy > .05 * n;
    }
    draw() {
      if (!this.base) return;
      const pad = 0, pts = [], inner = [];
      for (let i = 0; i < this.n; i++) {
        const p = this.base[i], o = this.d[i];
        pts.push([p.x + p.nx * (o + pad), p.y + p.ny * (o + pad)]);
        inner.push([p.x + p.nx * (o - 8), p.y + p.ny * (o - 8)]);
      }
      const body = smooth(pts, true);
      // glint: a short highlight along the top-left, glow: along the bottom-right
      const pick = (fn) => inner.filter((_, i) => fn(this.base[i]));
      const cx = this.w / 2, cy = this.h / 2;
      const ang = p => Math.atan2(p.y - cy, (p.x - cx) * (this.h / Math.max(this.w, 1)));
      const glint = pick(p => { const a = ang(p); return a < -1.95 && a > -2.75; });
      const glow = pick(p => { const a = ang(p); return a > .35 && a < 1.25; });
      this.paths[0].setAttribute('d', body);
      this.paths[1].setAttribute('d', body);
      this.paths[2].setAttribute('d', body);
      this.paths[3].setAttribute('d', glow.length > 2 ? smooth(glow, false) : '');
      this.paths[4].setAttribute('d', glint.length > 2 ? smooth(glint, false) : '');
    }
  }

  let last = 0;
  function loop(t) {
    const dt = Math.min(.033, (t - last) / 1000 || .016);
    last = t;
    let any = false;
    for (const b of all) {
      if (!b.awake) continue;
      // two half steps keep the stiff springs stable
      const a = b.step(dt / 2) | b.step(dt / 2);
      b.draw();
      if (!a) { b.awake = false; b.d.fill(0); b.v.fill(0); b.draw(); }
      any = any || a;
    }
    if (any) requestAnimationFrame(loop); else running = false;
  }
  function wake() {
    for (const b of all) b.awake = true;
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); }
  }

  function attach(root = document) { root.querySelectorAll('.gel').forEach(el => el._gel || (el._gel = new Blob(el))); }
  return { attach, shake: (el, a) => el && el._gel && el._gel.shake(a) };
})();
