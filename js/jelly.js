/* Jelly: the WebGL 2 engine that draws every blob on the page.
   One full-screen canvas, one fragment shader that ray-marches up to 12 soft bodies,
   blends them together with a smooth minimum (that is the "goo" when they split),
   and paints glossy bead eyes on the front. Physics are plain springs in JS. */
window.Jelly = (function () {
  const MAX = 12;

  const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

  const FRAG = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes;
uniform float uDpr, uTime;
uniform int uN;
uniform vec4 uB[${MAX}];  // x, y (up), size, wobble
uniform vec4 uS[${MAX}];  // shapeA, shapeB, mix, yaw
uniform vec4 uQ[${MAX}];  // squashX, squashY, tilt, shadow
uniform vec4 uC[${MAX}];  // colour rgb, alpha
uniform vec4 uE[${MAX}];  // lookX, lookY, eyeOpen, happy
uniform vec3 uInk;

float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float dot2(vec2 v){ return dot(v, v); }
float sdBox(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float sdBox2(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - r; }
float sdCylZ(vec3 p, float r, float h, float rr){ vec2 d = vec2(length(p.xy) - r + rr, abs(p.z) - h + rr); return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - rr; }
float sdCylY(vec3 p, float r, float h, float rr){ return sdCylZ(p.xzy, r, h, rr); }
float sdTorusZ(vec3 p, float R, float r){ return length(vec2(length(p.xy) - R, p.z)) - r; }
float extrude(float d2, float z, float h, float rr){ vec2 w = vec2(d2 + rr, abs(z) - h + rr); return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - rr; }
float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2){
  vec3 ba = b - a; float l2 = dot(ba, ba); float rr = r1 - r2; float a2 = l2 - rr * rr; float il2 = 1. / l2;
  vec3 pa = p - a; float y = dot(pa, ba); float z = y - l2;
  vec3 xv = pa * l2 - ba * y; float x2 = dot(xv, xv); float y2 = y * y * l2; float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
float sdStar5(vec2 p, float r, float rf){
  const vec2 k1 = vec2(0.809016994375, -0.587785252292);
  const vec2 k2 = vec2(-k1.x, k1.y);
  p.x = abs(p.x);
  p -= 2. * max(dot(k1, p), 0.) * k1;
  p -= 2. * max(dot(k2, p), 0.) * k2;
  p.x = abs(p.x); p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0, 1);
  float h = clamp(dot(p, ba) / dot(ba, ba), 0., r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}
float sdHeart(vec2 p){
  p.x = abs(p.x);
  if (p.y + p.x > 1.) return sqrt(dot2(p - vec2(.25, .75))) - sqrt(2.) / 4.;
  return sqrt(min(dot2(p - vec2(0., 1.)), dot2(p - .5 * max(p.x + p.y, 0.)))) * sign(p.x - p.y);
}

// every shape lives in a box about 2 units wide, centred on the origin, y up
float shp(int id, vec3 p){
  if (id == 0) return length(p * vec3(1., 1.05, 1.03)) - 1.;
  if (id == 1) { // pencil
    p.xy = rot(-.5) * p.xy;
    float b = sdBox(p - vec3(0, .2, 0), vec3(.36, .74, .36), .3);
    float t = sdRoundCone(p, vec3(0, -1.08, 0), vec3(0, -.46, 0), .07, .34);
    float e = sdCylY(p - vec3(0, 1.02, 0), .32, .14, .1);
    return smin(smin(b, t, .14), e, .06);
  }
  if (id == 2) return extrude(sdStar5(p.xy + vec2(0, .06), 1.08, .52), p.z, .34, .27);
  if (id == 3) { // magnifier
    vec3 q = p - vec3(-.16, .22, 0);
    float ring = sdTorusZ(q, .55, .21);
    float lens = sdCylZ(q, .58, .09, .06);
    float h = sdCap(p, vec3(.3, -.24, 0), vec3(.84, -.82, 0), .21);
    return smin(min(ring, lens), h, .12);
  }
  if (id == 4) { // code window
    float b = sdBox(p, vec3(1.02, .76, .38), .34);
    float bar = sdBox(p - vec3(0, .62, .34), vec3(.8, .06, .06), .05);
    return smin(b, bar, .08);
  }
  if (id == 5) { // chat bubble
    float b = sdBox(p - vec3(0, .14, 0), vec3(1.02, .7, .4), .4);
    float t = sdRoundCone(p, vec3(-.78, -.98, 0), vec3(-.4, -.38, 0), .08, .26);
    return smin(b, t, .16);
  }
  if (id == 6) { // bar chart
    float d = sdBox(p - vec3(-.64, -.4, 0), vec3(.27, .5, .3), .19);
    d = smin(d, sdBox(p - vec3(0, -.2, 0), vec3(.27, .7, .3), .19), .1);
    return smin(d, sdBox(p - vec3(.64, .04, 0), vec3(.27, .94, .3), .19), .1);
  }
  if (id == 7) { // page
    float d = sdBox(p, vec3(.76, .98, .17), .15);
    float lines = sdBox(vec3(p.x, mod(p.y + .1, .32) - .16, p.z - .17), vec3(.48, .035, .04), .03);
    lines = max(lines, abs(p.y + .3) - .4);
    return smin(d, lines, .05);
  }
  if (id == 8) { // open book
    vec3 q = p; q.x = abs(q.x); q -= vec3(.5, 0, 0); q.xz = rot(.38) * q.xz;
    return sdBox(q, vec3(.5, .74, .1), .1);
  }
  if (id == 9) return min(sdCylZ(p, .98, .25, .15), sdTorusZ(p - vec3(0, 0, .2), .7, .05) + .0);
  if (id == 10) { // bulb
    float g = length(p - vec3(0, .24, 0)) - .8;
    float b = sdCylY(p - vec3(0, -.72, 0), .34, .28, .1);
    float t = sdCylY(p - vec3(0, -1.03, 0), .18, .08, .06);
    return smin(smin(g, b, .25), t, .05);
  }
  if (id == 11) { // alarm clock
    float c = sdCylZ(p - vec3(0, -.06, 0), .88, .34, .22);
    vec3 q = p; q.x = abs(q.x);
    float bell = length(q - vec3(.58, .86, 0)) - .27;
    float leg = sdCap(q, vec3(.46, -.76, 0), vec3(.64, -1.02, 0), .09);
    return smin(smin(c, bell, .08), leg, .06);
  }
  if (id == 12) return extrude(sdHeart(p.xy / 1.85 + vec2(0, .53)) * 1.85, p.z, .38, .32);
  if (id == 13) { // map pin
    float h = length(p - vec3(0, .32, 0)) - .74;
    float c = sdRoundCone(p, vec3(0, -1.04, 0), vec3(0, .2, 0), .05, .62);
    return smin(h, c, .1);
  }
  if (id == 14) { // shield
    vec2 q = p.xy;
    float top = sdBox2(q - vec2(0, .5), vec2(.84, .42), .14);
    float v = max(max(length(q - vec2(.56, .42)) - 1.4, length(q - vec2(-.56, .42)) - 1.4), q.y - .5);
    return extrude(min(top, v), p.z, .28, .24);
  }
  // 15: cup
  float c = sdCylY(p - vec3(-.14, -.04, 0), .74, .8, .2);
  float hd = sdTorusZ(p - vec3(.62, -.02, 0), .34, .12);
  return smin(c, hd, .08);
}

// eye pair per shape: centre x, centre y, half spacing, radius
const vec4 EYE[16] = vec4[16](
  vec4(0., .14, .3, .125), vec4(.13, .22, .15, .085), vec4(0., .04, .2, .1), vec4(-.16, .24, .2, .1),
  vec4(0., .02, .26, .11), vec4(0., .14, .27, .11), vec4(.64, .56, .1, .07), vec4(0., .5, .22, .09),
  vec4(0., .18, .5, .1), vec4(0., .12, .28, .12), vec4(0., .32, .24, .1), vec4(0., .06, .3, .12),
  vec4(0., .28, .27, .11), vec4(0., .4, .23, .1), vec4(0., .3, .26, .1), vec4(-.14, .14, .25, .1)
);

vec3 local(int i, vec3 P){
  vec4 b = uB[i], q = uQ[i];
  vec3 p = (P - vec3(b.xy, 0.)) / b.z;
  p.xy = rot(q.z) * p.xy;
  p /= vec3(q.x, q.y, q.x);
  return p;
}

float body(int i, vec3 P){
  vec4 b = uB[i], sh = uS[i], q = uQ[i];
  float bound = length(P - vec3(b.xy, 0.)) - b.z * 1.55 * max(q.x, q.y);
  if (bound > b.z * .35) return bound;
  vec3 p = local(i, P);
  p.xz = rot(sh.w) * p.xz;
  p += b.w * .055 * vec3(sin(p.y * 4.7 + uTime * 5.1), sin(p.x * 4.3 + uTime * 4.4 + 1.), sin(p.y * 3.9 + uTime * 3.7));
  float d;
  if (sh.z < .002) d = shp(int(sh.x), p);
  else if (sh.z > .998) d = shp(int(sh.y), p);
  else d = mix(shp(int(sh.x), p), shp(int(sh.y), p), sh.z);
  return d * b.z * min(q.x, q.y) * .9;
}

float scene(vec3 P){
  float d = 1e5;
  for (int i = 0; i < ${MAX}; i++) {
    if (i >= uN) break;
    d = smin(d, body(i, P), uB[i].z * .32);
  }
  return d;
}

vec3 nrm(vec3 p){
  const vec2 k = vec2(1, -1); float h = .9;
  return normalize(k.xyy * scene(p + k.xyy * h) + k.yyx * scene(p + k.yyx * h) + k.yxy * scene(p + k.yxy * h) + k.xxx * scene(p + k.xxx * h));
}

void main(){
  vec2 xy = gl_FragCoord.xy / uDpr;
  float px = 1. / uDpr;

  // soft shadows on the "floor" under each blob
  float sa = 0.;
  float near = 1e5, zmax = 0.;
  for (int i = 0; i < ${MAX}; i++) {
    if (i >= uN) break;
    vec4 b = uB[i], q = uQ[i];
    vec2 c = vec2(b.x, b.y - b.z * q.y * 1.04 - 6.);
    vec2 r = vec2(b.z * .78 * q.x, b.z * .15 + 4.);
    float e = length((xy - c) / r);
    sa = max(sa, q.w * .2 * (1. - smoothstep(.25, 1., e)) * uC[i].a);
    near = min(near, length(xy - b.xy) - b.z * 1.6 * max(q.x, q.y));
    zmax = max(zmax, b.z * 1.6);
  }

  vec4 col = vec4(0.);
  if (near < 2.) {
    float z = zmax, minD = 1e5, zAt = 0.;
    bool hit = false;
    for (int s = 0; s < 90; s++) {
      float d = scene(vec3(xy, z));
      if (d < minD) { minD = d; zAt = z; }
      if (d < .25) { hit = true; break; }
      z -= max(d * .8, .5);
      if (z < -zmax) break;
    }
    float a = hit ? 1. : 1. - smoothstep(0., px * 1.2, minD);
    if (a > 0.) {
      vec3 P = vec3(xy, zAt);
      vec3 n = nrm(P);

      // which blob owns this pixel, and the blended colour
      int own = 0; float best = 1e5; vec3 base = vec3(0.); float wsum = 0.; float alpha = 0.;
      for (int i = 0; i < ${MAX}; i++) {
        if (i >= uN) break;
        float di = body(i, P);
        if (di < best) { best = di; own = i; }
        float w = 1. / pow(1. + max(di, 0.) / (uB[i].z * .14), 4.);
        base += uC[i].rgb * w; alpha += uC[i].a * w; wsum += w;
      }
      base /= max(wsum, 1e-4); alpha /= max(wsum, 1e-4);

      vec3 L = normalize(vec3(-.5, .75, .62));
      vec3 H = normalize(L + vec3(0, 0, 1));
      float ndl = dot(n, L);
      float fres = pow(1. - clamp(n.z, 0., 1.), 2.2);
      vec3 deep = base * base * .85;
      vec3 lit = mix(base, vec3(1.), .16);
      vec3 c = mix(deep, lit, smoothstep(-.7, .9, ndl));
      float through = smoothstep(0., 1., dot(n.xy, -L.xy) * .8 + .2) * (1. - n.z * .5);
      c += base * through * .42 + through * .05;
      c = mix(c, mix(base, vec3(1.), .38), .3 * pow(clamp(n.z, 0., 1.), 5.));
      c += fres * .3 * smoothstep(-.2, .8, n.y);
      float sp = max(dot(n, H), 0.);
      c += pow(sp, 70.) * 1.1 + pow(sp, 9.) * .07;
      vec3 L2 = normalize(vec3(.7, -.2, .7));
      c += pow(max(dot(n, normalize(L2 + vec3(0, 0, 1))), 0.), 140.) * .45;

      // bead eyes, painted on the front of the owning blob
      vec4 sh = uS[own], ey = uE[own];
      vec4 E = mix(EYE[int(sh.x)], EYE[int(sh.y)], sh.z);
      vec3 lp = local(own, P);
      float yaw = sh.w;
      float lpx = px / uB[own].z;
      if (n.z > .05 && ey.z > -.5) {
        for (int k = 0; k < 2; k++) {
          float sgn = k == 0 ? -1. : 1.;
          vec2 ec = vec2(E.x + sgn * E.z * cos(yaw) - sin(yaw) * .5 + ey.x * .07, E.y + ey.y * .06);
          vec2 dv = (lp.xy - ec) / vec2(1., max(ey.z, .07));
          float de = length(dv) - E.w;
          float m = 1. - smoothstep(-lpx * 1.2, lpx * 1.2, de);
          if (m > 0.) {
            vec2 u = clamp(dv / E.w, -1., 1.);
            vec3 en = normalize(vec3(u * .9, sqrt(max(1. - dot(u, u), .05))));
            vec3 ec3 = uInk * .7 + pow(max(dot(en, H), 0.), 30.) * .9;
            float catchl = 1. - smoothstep(.0, .12, length(u - vec2(-.32, .38)) - .12);
            ec3 = mix(ec3, vec3(1.), catchl * step(.3, ey.z));
            c = mix(c, ec3, m);
          }
        }
        // smile when happy
        if (ey.w > .01) {
          vec2 mc = vec2(E.x - sin(yaw) * .5, E.y - E.w * .8);
          float r = E.z * .62;
          vec2 dm = lp.xy - (mc + vec2(0., r * .55));
          float arc = abs(length(dm) - r) - E.w * .26;
          arc = max(arc, dm.y + r * .45);
          float m = (1. - smoothstep(-lpx, lpx, arc)) * ey.w;
          c = mix(c, uInk * .8, m);
        }
      }

      a *= mix(1., .86, fres) * alpha;
      col = vec4(c * a, a);
    }
  }
  vec4 sh = vec4(uInk * sa, sa);
  o = col + sh * (1. - col.a);
}`;

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  const hex = h => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

  let seed = 1;
  class Body {
    constructor(o = {}) {
      this.x = o.x || 0; this.y = o.y || 0; this.vx = 0; this.vy = 0;
      this.tx = this.x; this.ty = this.y;
      this.s = o.s || 0; this.vs = 0; this.ts = o.s || 100;
      this.q = 0; this.vq = 0; this.tilt = 0; this.vtilt = 0;
      this.wob = .4; this.yaw = 0; this.spin = 0;
      this.shapeA = o.shape || 0; this.shapeB = this.shapeA; this.t = 0; this.morph = 1;
      this.rgb = hex(o.color || '#ef1f52'); this.trgb = [...this.rgb];
      this.alpha = 1;
      this.look = [0, 0]; this.open = 1; this.blinkAt = 2 + Math.random() * 3; this.happy = 0; this.happyT = 0;
      this.shadow = o.shadow ?? 1; this.eyes = o.eyes ?? true;
      this.active = false; this.seed = seed++ * 1.7;
      this.stiff = o.stiff || 170; this.damp = o.damp || 17;
      this.hold = false; this.bob = o.bob ?? 1;
    }
    setShape(id) {
      if (id === this.shapeB && this.morph >= 1) return;
      if (this.morph < 1 && this.morph > .5) this.shapeA = this.shapeB;
      else if (this.morph < 1) { /* keep shapeA */ }
      else this.shapeA = this.shapeB;
      this.shapeB = id; this.morph = 0;
      this.vq -= 7; this.wob = 1; this.vs += this.s * 2;
    }
    snapShape(id) { this.shapeA = this.shapeB = id; this.morph = 1; }
    color(h) { this.trgb = hex(h); }
    snapColor(h) { this.rgb = hex(h); this.trgb = [...this.rgb]; }
    poke(k = 1) { this.vq += 9 * k; this.wob = 1; this.open = .1; this.blinkAt = .12; }
    hop(k = 1) { this.vy -= 520 * k * Math.min(1.4, this.s / 120 + .4); this.vq -= 6 * k; this.wob = 1; }
    cheer() { this.happy = 1; this.happyT = 2.2; this.hop(1.1); this.spin = Math.PI * 2; }
    shake() { this.vtilt += 9; this.wob = 1; }
    step(dt, time) {
      // safety net: if anything ever blows up, put the blob back where it belongs
      if (!isFinite(this.y + this.x + this.vy + this.vx + this.q + this.vq) || Math.abs(this.vy) > 1e5 || Math.abs(this.vq) > 1e3) {
        this.x = this.tx; this.y = this.ty; this.vx = this.vy = 0; this.q = this.vq = 0; this.tilt = this.vtilt = 0;
      }
      const bob = this.bob * Math.sin(time * 1.7 + this.seed) * this.s * .025;
      const ax = this.stiff * (this.tx - this.x) - this.damp * this.vx;
      const ay = this.stiff * (this.ty + bob - this.y) - this.damp * this.vy;
      this.vx += ax * dt; this.vy += ay * dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
      const as = 220 * (this.ts - this.s) - 15 * this.vs;
      this.vs += as * dt; this.s = Math.max(0, this.s + this.vs * dt);
      // squash follows motion: falling stretches, landing squashes
      const speed = Math.abs(this.vy) - Math.abs(this.vx) * .6;
      const qt = Math.max(-.22, Math.min(.22, -speed * .00028));
      this.vq += (320 * (qt - this.q) - 11 * this.vq) * dt;
      this.q += this.vq * dt; this.q = Math.max(-.45, Math.min(.6, this.q));
      const tt = Math.max(-.4, Math.min(.4, -this.vx * .0005));
      this.vtilt += (190 * (tt - this.tilt) - 9 * this.vtilt) * dt;
      this.tilt += this.vtilt * dt;
      this.wob += (.1 - this.wob) * Math.min(1, dt * 1.8);
      if (this.spin > 0) this.spin = Math.max(0, this.spin - dt * 7.5);
      this.yaw = Math.sin(time * .55 + this.seed) * .22 + this.look[0] * .25 + (this.spin > 0 ? Math.sin(this.spin) * .6 : 0);
      if (this.morph < 1) {
        this.morph = Math.min(1, this.morph + dt / .6);
        if (this.morph >= 1) { this.shapeA = this.shapeB; }
      }
      for (let k = 0; k < 3; k++) this.rgb[k] += (this.trgb[k] - this.rgb[k]) * Math.min(1, dt * 4);
      this.blinkAt -= dt;
      if (this.blinkAt < 0) { this.open = .08; this.blinkAt = 2.5 + Math.random() * 3.5; }
      this.open += (1 - this.open) * Math.min(1, dt * 9);
      if (this.happyT > 0) { this.happyT -= dt; if (this.happyT <= 0) this.happy = 0; }
    }
    get mix() { const m = this.morph; return m * m * (3 - 2 * m); }
    contains(x, y, k = 1) { return Math.hypot(x - this.x, y - this.y) < this.s * k; }
  }

  function create(canvas) {
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, alpha: true });
    if (!gl) return null;
    const vs = compile(gl, gl.VERTEX_SHADER, VERT), fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return null; }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    ['uRes', 'uDpr', 'uTime', 'uN', 'uB', 'uS', 'uQ', 'uC', 'uE', 'uInk'].forEach(n => U[n] = gl.getUniformLocation(prog, n));
    const B = new Float32Array(MAX * 4), S = new Float32Array(MAX * 4), Q = new Float32Array(MAX * 4), C = new Float32Array(MAX * 4), E = new Float32Array(MAX * 4);

    const bodies = [];
    let quality = 1, slow = 0, fast = 0, time = 0, last = performance.now(), smoothDt = 1 / 60;
    let ink = [.34, .02, .12];
    const hooks = [];

    function resize() {
      // window.JELLY_DPR pins the resolution (used for recording promo videos)
      const dpr = window.JELLY_DPR || Math.min(devicePixelRatio || 1, 1.5) * quality;
      const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      return dpr;
    }

    function frame(now) {
      const dtMs = now - last; last = now;
      // rAF time can be a hair behind 'last' on the first frame: never step backwards
      smoothDt += (Math.max(1 / 240, Math.min(dtMs / 1000, 1 / 30)) - smoothDt) * .25;
      const dt = smoothDt;
      time += dt;
      // adaptive resolution: if we are slow for a while, draw fewer pixels
      if (dtMs > 30) slow++; else slow = Math.max(0, slow - 1);
      if (dtMs < 14) fast++; else fast = 0;
      if (slow > 45 && quality > .6) { quality -= .1; slow = 0; fast = 0; }
      if (fast > 900 && quality < 1) { quality = Math.min(1, quality + .1); fast = 0; }

      hooks.forEach(f => f(dt, time));
      const sub = 3;
      for (const b of bodies) if (b.active) for (let k = 0; k < sub; k++) b.step(dt / sub, time);

      const dpr = resize();
      const H = innerHeight;
      let n = 0;
      for (const b of bodies) {
        if (!b.active || b.s < 1.5 || n >= MAX) continue;
        if (b.y + b.s * 2 < -40 || b.y - b.s * 2 > H + 40 || b.x + b.s * 2 < 0 || b.x - b.s * 2 > innerWidth) continue;
        const sx = 1 + b.q, sy = 1 / (1 + b.q);
        B.set([b.x, H - b.y, b.s, b.wob], n * 4);
        S.set([b.shapeA, b.shapeB, b.morph >= 1 ? 0 : b.mix, b.yaw], n * 4);
        Q.set([sx, sy, b.tilt, b.shadow], n * 4);
        C.set([b.rgb[0], b.rgb[1], b.rgb[2], b.alpha], n * 4);
        E.set([b.look[0], b.look[1], b.eyes ? b.open : -1, b.happy], n * 4);
        n++;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (n) {
        gl.uniform2f(U.uRes, innerWidth, innerHeight);
        gl.uniform1f(U.uDpr, dpr);
        gl.uniform1f(U.uTime, time);
        gl.uniform1i(U.uN, n);
        gl.uniform4fv(U.uB, B); gl.uniform4fv(U.uS, S); gl.uniform4fv(U.uQ, Q); gl.uniform4fv(U.uC, C); gl.uniform4fv(U.uE, E);
        gl.uniform3fv(U.uInk, ink);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    return {
      Body,
      add(o) { const b = new Body(o); bodies.push(b); return b; },
      remove(b) { const i = bodies.indexOf(b); if (i >= 0) bodies.splice(i, 1); },
      bodies,
      onFrame(f) { hooks.push(f); },
      setInk(h) { ink = hex(h); }
    };
  }

  return { create };
})();
