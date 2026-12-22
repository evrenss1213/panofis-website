// Küçük matematik yardımcıları ve geometri biriktirici
import * as THREE from '../vendor/three.module.min.js';

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);

// Tohumlu rastgele sayı üreteci (her açılışta aynı şehir)
export function RNG(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}

// Döşenebilir (periyodik) değer gürültüsü
export function makeNoise(seed) {
  const r = RNG(seed), P = new Float32Array(65536);
  for (let i = 0; i < P.length; i++) P[i] = r();
  const at = (x, y, px, py) => {
    x = ((x % px) + px) % px; y = ((y % py) + py) % py;
    return P[(x * 374 + y * 668 + ((x * 13) ^ (y * 7))) & 65535];
  };
  const n2 = (x, y, px = 256, py = px) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    let u = x - xi, v = y - yi;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = at(xi, yi, px, py), b = at(xi + 1, yi, px, py), c = at(xi, yi + 1, px, py), d = at(xi + 1, yi + 1, px, py);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x, y, oct = 4, px = 256, py = px) => {
    let s = 0, a = 0.5, t = 0;
    for (let i = 0; i < oct; i++) { s += a * n2(x, y, px, py); t += a; x *= 2; y *= 2; px *= 2; py *= 2; a *= 0.5; }
    return s / t;
  };
  return { n2, fbm };
}

export const sleep = () => new Promise((r) => { let done = 0; const f = () => { if (!done) { done = 1; r(); } }; requestAnimationFrame(f); setTimeout(f, 40); });

// ---------------------------------------------------------------------------
// Geo: konum/normal/renk/uv/malzeme biriktirir, tek seferde BufferGeometry verir.
// mat = [doku katmanı, parlaklık, ışıma, tohum]
// ---------------------------------------------------------------------------
export class Geo {
  constructor(cap = 2048) {
    this.cap = cap; this.nv = 0;
    this.p = new Float32Array(cap * 3); this.n = new Int8Array(cap * 4);
    this.c = new Uint8Array(cap * 4); this.uv = new Float32Array(cap * 2); this.m = new Uint8Array(cap * 4);
    this.idx = [];
    this.col = [255, 255, 255]; this.mat = [0, 0, 0, 0]; this.ao = 1;
    this.xf = null; // isteğe bağlı THREE.Matrix4
    this._v = new THREE.Vector3(); this._nm = new THREE.Matrix3();
  }
  grow() {
    this.cap *= 2;
    const g = (o, T, k) => { const a = new T(this.cap * k); a.set(o); return a; };
    this.p = g(this.p, Float32Array, 3); this.n = g(this.n, Int8Array, 4);
    this.c = g(this.c, Uint8Array, 4); this.uv = g(this.uv, Float32Array, 2); this.m = g(this.m, Uint8Array, 4);
  }
  setColor(r, g, b) { // 0..1 veya 0xRRGGBB
    if (g === undefined) { this.col = [(r >> 16) & 255, (r >> 8) & 255, r & 255]; } else this.col = [clamp(r) * 255, clamp(g) * 255, clamp(b) * 255];
    return this;
  }
  setMat(layer, gloss = 0, emis = 0, seed = 0) { this.mat = [layer, gloss * 255, emis * 255, seed * 255]; return this; }
  setXf(m) { this.xf = m; if (m) this._nm.setFromMatrix4(m); return this; }
  vert(x, y, z, nx, ny, nz, u = 0, v = 0, ao = this.ao) {
    if (this.nv >= this.cap) this.grow();
    const i = this.nv++;
    if (this.xf) {
      const q = this._v.set(x, y, z).applyMatrix4(this.xf); x = q.x; y = q.y; z = q.z;
      q.set(nx, ny, nz).applyMatrix3(this._nm).normalize(); nx = q.x; ny = q.y; nz = q.z;
    }
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.n[i * 4] = nx * 127; this.n[i * 4 + 1] = ny * 127; this.n[i * 4 + 2] = nz * 127;
    this.c[i * 4] = this.col[0]; this.c[i * 4 + 1] = this.col[1]; this.c[i * 4 + 2] = this.col[2]; this.c[i * 4 + 3] = clamp(ao) * 255;
    this.uv[i * 2] = u; this.uv[i * 2 + 1] = v;
    this.m[i * 4] = this.mat[0]; this.m[i * 4 + 1] = this.mat[1]; this.m[i * 4 + 2] = this.mat[2]; this.m[i * 4 + 3] = this.mat[3];
    return i;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  // a,b,c,d: saat yönünün tersine köşeler. uv verilmezse kenar uzunlukları (metre) kullanılır.
  quad(a, b, c, d, uv, ao) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    let l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) { // d≈a ise diğer köşegen
      const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
      nx = uy * wz - uz * wy; ny = uz * wx - ux * wz; nz = ux * wy - uy * wx; l = Math.hypot(nx, ny, nz) || 1;
    }
    nx /= l; ny /= l; nz /= l;
    if (!uv) { const U = Math.hypot(ux, uy, uz), V = Math.hypot(vx, vy, vz); uv = [0, 0, U, V]; }
    const o = ao || [this.ao, this.ao, this.ao, this.ao];
    const i = this.vert(a[0], a[1], a[2], nx, ny, nz, uv[0], uv[1], o[0]);
    this.vert(b[0], b[1], b[2], nx, ny, nz, uv[2], uv[1], o[1]);
    this.vert(c[0], c[1], c[2], nx, ny, nz, uv[2], uv[3], o[2]);
    this.vert(d[0], d[1], d[2], nx, ny, nz, uv[0], uv[3], o[3]);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    return i;
  }
  // f: çizilecek yüzler (x- X+ y- Y+ z- Z+ → 'xXyYzZ')
  box(x0, y0, z0, x1, y1, z1, f = 'xXYzZ', aoB = 1) {
    const A = this.ao, B = A * aoB, h = [B, B, A, A];
    if (f.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, x1, y1], h);
    if (f.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x0, y0, x1, y1], h);
    if (f.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [z0, y0, z1, y1], h);
    if (f.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [z0, y0, z1, y1], h);
    if (f.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [x0, z0, x1, z1]);
    if (f.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, z0, x1, z1], [B, B, B, B]);
    return this;
  }
  // Döner yüzey: prof = [[r,y],...], eksen y
  lathe(prof, seg, cx = 0, cy = 0, cz = 0, a0 = 0, a1 = TAU, smooth = true) {
    const rows = prof.length, base = [];
    for (let j = 0; j < rows; j++) {
      const [r, y] = prof[j], pr = prof[Math.max(0, j - 1)], nx = prof[Math.min(rows - 1, j + 1)];
      let dx = nx[0] - pr[0], dy = nx[1] - pr[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const row = [];
      for (let i = 0; i <= seg; i++) {
        const a = a0 + ((a1 - a0) * i) / seg, c = Math.cos(a), s = Math.sin(a);
        row.push(this.vert(cx + c * r, cy + y, cz + s * r, c * dy, -dx, s * dy, (a * Math.max(r, 0.2)), y));
      }
      base.push(row);
    }
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < seg; i++) {
      const a = base[j][i], b = base[j][i + 1], c = base[j + 1][i + 1], d = base[j + 1][i];
      this.idx.push(a, d, c, a, c, b);
    }
    return this;
  }
  // İki nokta arası ince silindir/çubuk
  rod(a, b, r, seg = 5, r2 = r) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); d.normalize();
    const u = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const x = new THREE.Vector3().crossVectors(u, d).normalize(), y = new THREE.Vector3().crossVectors(d, x);
    const s0 = this.nv;
    for (let k = 0; k < 2; k++) for (let i = 0; i <= seg; i++) {
      const t = (i / seg) * TAU, c = Math.cos(t), s = Math.sin(t), R = k ? r2 : r, P = k ? B : A;
      const nx = x.x * c + y.x * s, ny = x.y * c + y.y * s, nz = x.z * c + y.z * s;
      this.vert(P.x + nx * R, P.y + ny * R, P.z + nz * R, nx, ny, nz, (i / seg) * r * 6, k * L);
    }
    for (let i = 0; i < seg; i++) { const a0 = s0 + i, b0 = a0 + 1, c0 = b0 + seg + 1, d0 = a0 + seg + 1; this.idx.push(a0, b0, c0, a0, c0, d0); }
    return this;
  }
  merge(g, m) { // başka bir Geo'yu matrisle ekle
    const old = this.xf; this.setXf(m || null); const b = this.nv, oc = this.col, om = this.mat;
    for (let i = 0; i < g.nv; i++) {
      this.col = [g.c[i * 4], g.c[i * 4 + 1], g.c[i * 4 + 2]]; this.mat = [g.m[i * 4], g.m[i * 4 + 1], g.m[i * 4 + 2], g.m[i * 4 + 3]];
      this.vert(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2], g.n[i * 4] / 127, g.n[i * 4 + 1] / 127, g.n[i * 4 + 2] / 127, g.uv[i * 2], g.uv[i * 2 + 1], g.c[i * 4 + 3] / 255);
    }
    for (let i = 0; i < g.idx.length; i++) this.idx.push(g.idx[i] + b);
    this.setXf(old); this.col = oc; this.mat = om; return this;
  }
  get tris() { return this.idx.length / 3; }
  build(extra) {
    const g = new THREE.BufferGeometry(), n = this.nv;
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.n.slice(0, n * 4), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.c.slice(0, n * 4), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setAttribute('aMat', new THREE.BufferAttribute(this.m.slice(0, n * 4), 4, false));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    if (extra) extra(g);
    g.computeBoundingSphere();
    return g;
  }
}
