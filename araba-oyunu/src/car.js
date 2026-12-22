// Oyuncu arabası: tamamı kodla üretilen özgün orta motorlu hiper araba.
// Gövde, uzunluk boyunca tanımlı karakter çizgilerinden (tepe, çamurluk, omuz, bel, marşpiyel) örülür.
import * as THREE from '../vendor/three.module.min.js';
import { Geo, clamp, lerp, sstep, TAU } from './util.js';
import { COMMON, material, U } from './glsl.js';
import { INST_VS } from './cityshader.js';

// Malzeme kimlikleri (aMat.x)
export const MAT = { PAINT: 0, GLOSS: 1, GLASS: 2, MATTE: 3, TAIL: 4, HEAD: 5, TIRE: 6, RIM: 7, METAL: 8, PLATE: 9, CARBON: 10, GLOW: 11, BLINK: 12 };

// Hermite eğrisi: [[l, v], ...]
const curve = (pts) => {
  const n = pts.length, m = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  return (x) => {
    let i = 0; while (i < n - 2 && x > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], t = clamp((x - pts[i][0]) / h), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
};
const LEN = 4.6;
export const AX_R = 0.98, AX_F = 3.66, WR = 0.36, WF = 0.345;
const ARCH_R = 0.428, ARCH_F = 0.408;
const top = curve([[0, 0.865], [0.18, 0.895], [0.6, 0.905], [1.2, 0.9], [2.0, 0.885], [3.0, 0.8], [3.5, 0.715], [4.0, 0.6], [4.35, 0.49], [4.6, 0.395]]);
const valley = curve([[0, 0.868], [0.3, 0.905], [0.95, 0.925], [1.5, 0.915], [2.2, 0.86], [3.0, 0.775], [3.5, 0.7], [4.0, 0.59], [4.35, 0.485], [4.6, 0.395]]);
const crX = curve([[0, 0.78], [0.5, 0.8], [1.0, 0.82], [1.6, 0.8], [2.2, 0.78], [3.0, 0.78], [3.66, 0.8], [4.1, 0.76], [4.4, 0.69], [4.6, 0.6]]);
const crY = curve([[0, 0.872], [0.3, 0.945], [0.95, 1.0], [1.5, 0.975], [2.0, 0.895], [2.5, 0.82], [3.0, 0.805], [3.6, 0.835], [4.0, 0.755], [4.35, 0.59], [4.6, 0.42]]);
const shX = curve([[0, 0.95], [0.3, 0.995], [0.95, 1.035], [1.5, 1.005], [2.0, 0.955], [2.6, 0.925], [3.1, 0.945], [3.66, 1.0], [4.1, 0.965], [4.4, 0.87], [4.6, 0.75]]);
const shY = curve([[0, 0.8], [0.3, 0.84], [0.95, 0.855], [1.5, 0.815], [2.0, 0.735], [2.6, 0.67], [3.1, 0.67], [3.66, 0.73], [4.1, 0.625], [4.4, 0.495], [4.6, 0.385]]);
const mdX = curve([[0, 0.965], [0.3, 1.0], [0.95, 1.035], [1.45, 0.985], [1.8, 0.9], [2.2, 0.875], [2.7, 0.895], [3.1, 0.93], [3.66, 0.995], [4.1, 0.965], [4.4, 0.885], [4.6, 0.77]]);
const mdY = curve([[0, 0.6], [0.3, 0.55], [0.95, 0.52], [1.4, 0.6], [1.62, 0.66], [1.85, 0.55], [2.2, 0.4], [2.7, 0.31], [3.1, 0.29], [3.66, 0.34], [4.1, 0.36], [4.4, 0.33], [4.6, 0.31]]);
const rkX = curve([[0, 0.9], [0.4, 0.95], [0.95, 0.99], [1.5, 0.985], [2.6, 0.985], [3.1, 0.975], [3.66, 0.98], [4.1, 0.955], [4.6, 0.79]]);
const rkY = curve([[0, 0.38], [0.45, 0.26], [0.95, 0.2], [1.5, 0.15], [2.6, 0.13], [3.1, 0.13], [3.66, 0.16], [4.1, 0.15], [4.6, 0.15]]);

const warp = (l, x) => { // burun ve kuyruğun üstten bakışta yuvarlanması
  const a = clamp(1 - l / 0.95), b = clamp((l - 3.5) / 1.1), ax = Math.abs(x);
  return 2.3 - (l + 0.3 * Math.pow(ax / 0.95, 2.6) * a * a - 0.52 * Math.pow(ax / 0.8, 2.1) * b * b);
};
function upper(l, u) { // u: 0 orta çizgi → 1 omuz
  const P = [[0, top(l)], [0.42, valley(l)], [crX(l), crY(l)], [shX(l), shY(l)]], K = [0, 0.42, 0.8, 1];
  let i = 0; while (i < 2 && u > K[i + 1]) i++;
  const h = K[i + 1] - K[i], t = clamp((u - K[i]) / h), t2 = t * t, t3 = t2 * t;
  const tan = (j, c) => { if (j === 0) return c ? 0 : 1; if (j === 3) return c ? (P[3][1] - P[2][1]) / 0.2 * 1.7 : (P[3][0] - P[2][0]) / 0.2 * 0.55; return (P[j + 1][c] - P[j - 1][c]) / (K[j + 1] - K[j - 1]); };
  const e = (c) => (2 * t3 - 3 * t2 + 1) * P[i][c] + (t3 - 2 * t2 + t) * h * tan(i, c) + (-2 * t3 + 3 * t2) * P[i + 1][c] + (t3 - t2) * h * tan(i + 1, c);
  const x = e(0); return [x, e(1), warp(l, x)];
}
function sideX(l, y) {
  const ys = shY(l), ym = mdY(l), yr = rkY(l);
  if (y >= ym) { const t = clamp((ys - y) / (ys - ym)); return lerp(shX(l), mdX(l), t) - 0.02 * 4 * t * (1 - t); }
  const t = clamp((ym - y) / (ym - yr)); return lerp(mdX(l), rkX(l), t * t) - 0.035 * 4 * t * (1 - t) * sstep(0.4, 1.4, l) * sstep(4.2, 3.2, l);
}
const sideP = (l, y) => { const x = sideX(l, y); return [x, y, warp(l, x)]; };

// (i,j) ızgarasını normal hesaplayarak ekle; mirror=true ise sol yarıyı da üretir
function grid(g, nu, nv, fn, { flip = false, mirror = true, ao = () => 1, keep = null, uv = null } = {}) {
  const P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv, i, j));
  const at = (i, j) => P[clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu)];
  for (const sx of mirror ? [1, -1] : [1]) {
    const base = g.nv, f = flip !== (sx < 0);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = at(i, j), a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1);
      let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = (Math.hypot(nx, ny, nz) || 1) * (flip ? -1 : 1);
      nx /= l; ny /= l; nz /= l;
      g.vert(p[0] * sx, p[1], p[2], nx * sx, ny, nz, uv ? uv(i / nu, j / nv)[0] : i / nu, uv ? uv(i / nu, j / nv)[1] : j / nv, ao(p, i / nu, j / nv));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      if (keep && !keep(i, j)) continue;
      const a = base + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1;
      if (f) g.idx.push(a, d, c, a, c, b); else g.idx.push(a, b, c, a, c, d);
    }
  }
}
const mirrored = (g, fn) => { fn(1); fn(-1); };
const box = (g, x0, y0, z0, x1, y1, z1, f = 'xXyYzZ') => g.box(Math.min(x0, x1), y0, z0, Math.max(x0, x1), y1, z1, f);

function buildBody() {
  const g = new Geo(40000), A = MAT, YEL = [0.86, 0.56, 0.018], BLK = [0.02, 0.021, 0.024], CAR = [0.016, 0.0165, 0.018];
  const NL = 110, l01 = (v) => { const e = v * 2 - 1; return LEN * (0.5 + 0.5 * Math.sign(e) * Math.pow(Math.abs(e), 0.86)); };
  const aoTop = (p) => 0.75 + 0.25 * sstep(0.3, 0.8, p[1]);
  // üst gövde
  g.setColor(...YEL).setMat(A.PAINT);
  grid(g, 26, NL, (u, v) => upper(l01(v), u), { ao: aoTop, flip: false });
  // yanlar: omuz→bel sarı, bel→marşpiyel siyah; çamurluk ağızları daire olarak kesilir
  const arch = [[AX_R, WR, ARCH_R], [AX_F, WF, ARCH_F]];
  const side = (nu, y0, y1, col, mat) => {
    const inside = [];
    const fn = (u, v, i, j) => {
      let l = l01(v), y = lerp(y0(l), y1(l), u), ins = 0;
      for (const [lc, yc, R] of arch) { const dl = l - lc, dy = y - yc, d = Math.hypot(dl, dy); if (d < R) { ins = 1; const k = R / Math.max(d, 1e-4); l = lc + dl * k; y = yc + dy * k; } }
      inside[j * (nu + 1) + i] = ins; return sideP(l, y);
    };
    g.setColor(...col).setMat(mat);
    grid(g, nu, NL, fn, { ao: (p) => 0.35 + 0.65 * sstep(0.1, 0.75, p[1]), keep: (i, j) => { const w = nu + 1, k = j * w + i; return !(inside[k] && inside[k + 1] && inside[k + w] && inside[k + w + 1]); } });
  };
  side(12, shY, mdY, YEL, A.PAINT); side(12, mdY, rkY, CAR, A.CARBON);
  // çamurluk ağzı dudağı + iç davlumbaz (kaputun altında kalır)
  const under = (l, x) => upper(clamp(l, 0, LEN), clamp(x / shX(clamp(l, 0, LEN))))[1] - 0.045;
  for (const [lc, yc, R] of arch) {
    const pt = (a, r, dx) => { const l = lc + Math.cos(a) * r, y = yc + Math.sin(a) * r, x = sideX(l, Math.max(y, rkY(l))) + dx; return [x, y, warp(l, x)]; };
    const a0 = -0.42, a1 = Math.PI + 0.42;
    g.setColor(...CAR).setMat(A.CARBON);
    grid(g, 3, 34, (u, v) => { const a = lerp(a0, a1, v); return u < 0.2 ? pt(a, R + 0.022, 0.001) : u < 0.5 ? pt(a, R + 0.014, 0.013) : u < 0.8 ? pt(a, R - 0.006, 0.011) : pt(a, R - 0.01, -0.07); }, { flip: true });
    g.setColor(0.012, 0.012, 0.013).setMat(A.MATTE);
    grid(g, 1, 20, (u, v) => { const a = lerp(a0, a1, v), q = pt(a, R - 0.006, -0.02); return u ? [0.5, Math.min(q[1], under(2.3 - q[2], 0.5)), q[2]] : q; }, { flip: true, ao: () => 0.35 });
    grid(g, 14, 1, (u, v) => { const q = u * 2 - 1; return [0.52, lerp(yc - R, Math.min(yc + Math.sqrt(Math.max(0, 1 - q * q)) * R, under(lc + q * R, 0.52)), v), 2.3 - lc - q * R]; }, { ao: () => 0.2 }); // yuvanın iç duvarı: yuvarlak, kaputu delmesin
  }
  // yan hava girişi: bel çizgisinin arkasında derin siyah kepçe
  g.setColor(0.01, 0.01, 0.011).setMat(A.MATTE);
  mirrored(g, (s) => {
    const P = [[1.9, 0.70], [1.62, 0.735], [1.44, 0.72], [1.44, 0.63], [1.62, 0.655], [1.9, 0.56]].map(([l, y]) => { const x = sideX(l, y) + 0.004; return [x * s, y, warp(l, x)]; });
    const [a, b, c, d, e, f] = P; if (s > 0) { g.quad(f, e, b, a); g.quad(e, d, c, b); } else { g.quad(a, b, e, f); g.quad(b, c, d, e); }
  });

  // --- kabin: gözyaşı formunda siyah cam + arkada motor kapağı
  const cy = curve([[0.42, 0.9], [0.7, 0.952], [1.1, 1.035], [1.6, 1.112], [2.1, 1.14], [2.5, 1.105], [2.9, 0.985], [3.2, 0.845], [3.38, 0.745]]);
  const cw = curve([[0.42, 0.1], [0.7, 0.3], [1.1, 0.47], [1.6, 0.625], [2.1, 0.705], [2.6, 0.715], [2.95, 0.64], [3.2, 0.47], [3.38, 0.08]]);
  const cb = (l, x) => { const u = clamp(Math.abs(x) / shX(l)); return upper(l, u)[1] - 0.012; };
  const canopy = (l, th) => { const w = cw(l), c = Math.cos(th), s = Math.sin(th), x = w * Math.pow(Math.max(c, 0), 0.74), yb = cb(l, x), y = yb + (cy(l) - cb(l, 0) + (cb(l, 0) - yb) * (1 - 0)) * Math.pow(s, 0.86) * 1; return [x, Math.max(y, yb), 2.3 - l]; };
  g.setColor(0.012, 0.014, 0.018).setMat(A.GLASS);
  grid(g, 20, 52, (u, v) => canopy(lerp(1.5, 3.38, v), (1 - u) * Math.PI / 2), { ao: (p) => 0.8 });
  g.setColor(...CAR).setMat(A.CARBON);
  grid(g, 20, 30, (u, v) => canopy(lerp(0.42, 1.5, v), (1 - u) * Math.PI / 2), { ao: (p) => 0.75 });
  // tavan çizgileri: kabini saran ince sarı kemerler
  g.setColor(...YEL).setMat(A.PAINT);
  grid(g, 3, 44, (u, v) => { const l = lerp(0.62, 3.1, v), th = lerp(0.86, 0.80, v) + (u - 0.5) * 0.085, p = canopy(l, th), h = 0.012 * Math.sin(Math.PI * u) + 0.004; return [p[0] + h * 0.6, p[1] + h, p[2]]; }, {});
  // motor kapağı panjurları
  g.setColor(0.01, 0.01, 0.011).setMat(A.GLOSS);
  for (let k = 0; k < 6; k++) { const l = 0.98 + k * 0.095, p = canopy(l, Math.PI / 2), w = 0.17 + k * 0.022; g.quad([-w, p[1] + 0.006, p[2] + 0.035], [w, p[1] + 0.006, p[2] + 0.035], [w, p[1] + 0.034, p[2] - 0.035], [-w, p[1] + 0.034, p[2] - 0.035]); }
  // tavan hava girişi
  g.setColor(...CAR).setMat(A.CARBON);
  { const z = 2.3 - 1.95; g.quad([-0.13, 1.145, z - 0.10], [-0.1, 1.215, z - 0.05], [0.1, 1.215, z - 0.05], [0.13, 1.145, z - 0.10]); g.quad([-0.1, 1.215, z - 0.05], [-0.07, 1.115, z + 0.62], [0.07, 1.115, z + 0.62], [0.1, 1.215, z - 0.05]); g.quad([0.13, 1.13, z - 0.1], [0.1, 1.215, z - 0.05], [0.07, 1.115, z + 0.62], [0.14, 1.09, z + 0.55]); g.quad([-0.13, 1.13, z - 0.1], [-0.14, 1.09, z + 0.55], [-0.07, 1.115, z + 0.62], [-0.1, 1.215, z - 0.05]); }

  // --- arka: egzozlar üst ortada
  for (const x of [-0.088, 0.088]) {
    const m = new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.22).setPosition(x, 0.985, 1.43); g.setXf(m);
    g.setColor(0.30, 0.28, 0.27).setMat(A.METAL); g.lathe([[0.052, 0], [0.058, 0.02], [0.062, 0.2], [0.057, 0.205], [0.05, 0.2]], 18);
    g.setColor(0.02, 0.015, 0.012).setMat(A.GLOW); g.lathe([[0.05, 0.2], [0.046, 0.06], [0, 0.05]], 18); g.setXf(null);
  }
  g.setColor(...CAR).setMat(A.CARBON); g.box(-0.17, 0.9, 1.30, 0.17, 0.985, 1.56, 'xXYZ');

  // arka panel: kuyruk dudağının altında içeri çekik parlak siyah yüzey
  const tz = (x) => warp(0, x), ty = (x) => upper(0, clamp(Math.abs(x) / 0.95))[1];
  const panel = (nx, y0f, y1f, dz0, dz1, wd) => (u, v) => { const x = u * wd, yt = y0f(x), yb = y1f(x); return [x, lerp(yb, yt, v), tz(x) - lerp(dz1, dz0, v)]; };
  g.setColor(...YEL).setMat(A.PAINT); // dudak alt dönüşü
  grid(g, 24, 2, (u, v) => { const x = u * 0.95, y = ty(x); return [x, y - 0.03 * (1 - v), tz(x) - 0.02 * (1 - v) * 0 + (v > 0.4 && v < 0.6 ? 0.008 : 0)]; }, { flip: false, ao: () => 0.7 });
  g.setColor(0.008, 0.008, 0.01).setMat(A.GLOSS);
  grid(g, 24, 6, panel(24, (x) => ty(x) - 0.03, (x) => 0.565 + 0.02 * (x / 0.95) ** 2, 0.03, 0.10, 0.955), { ao: () => 0.7 });
  // alt tampon kanadı (karbon) ve plaka yuvası
  g.setColor(...CAR).setMat(A.CARBON);
  grid(g, 24, 5, (u, v) => { const x = u * 0.965, a = v * Math.PI; return [x, 0.535 + 0.02 * (x / 0.95) ** 2 - Math.cos(a) * 0.035, tz(x) - 0.06 + Math.sin(a) * 0.075]; }, { ao: () => 0.8 });
  g.setColor(0.012, 0.012, 0.013).setMat(A.MATTE);
  grid(g, 24, 6, panel(24, () => 0.51, (x) => 0.30, 0.07, 0.30, 0.94), { ao: (p, u, v) => 0.25 + 0.4 * v });
  // yan arka köşe dönüşleri
  g.setColor(...CAR).setMat(A.CARBON);
  grid(g, 2, 10, (u, v) => { const y = lerp(0.40, shY(0), v), x = sideX(0, y); return [x - u * 0.05, y, warp(0, x) - u * 0.05 + 0.002]; }, { flip: true, ao: () => 0.7 });
  // difüzör: rampa + kanatçıklar
  g.setColor(...CAR).setMat(A.CARBON);
  grid(g, 8, 6, (u, v) => { const x = u * 0.84; return [x, lerp(0.12, 0.33, v * v), lerp(1.45, 2.24, v) - 0.10 * u * u]; }, { flip: true, ao: () => 0.3 });
  for (const x of [0.14, 0.40, 0.66]) mirrored(g, (s) => { const w = 0.009, z1 = 2.21 - 0.12 * x * x, X = x * s, yb = 0.155, yt = 0.37; g.quad([X - w, 0.14, 1.7], [X - w, yb, z1], [X - w, yt, z1 - 0.05], [X - w, 0.25, 1.7]); g.quad([X + w, yb, z1], [X + w, 0.14, 1.7], [X + w, 0.25, 1.7], [X + w, yt, z1 - 0.05]); g.quad([X - w, yb, z1], [X + w, yb, z1], [X + w, yt, z1 - 0.05], [X - w, yt, z1 - 0.05]); });
  // difüzör çerçevesi: iki yanda ters U biçimli bıçaklar
  mirrored(g, (s) => { const P = [[0.22, 0.16], [0.25, 0.40], [0.33, 0.47], [0.74, 0.47], [0.83, 0.40], [0.88, 0.17]], z = (x) => tz(x) + 0.015; for (let i = 0; i < P.length - 1; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L * 0.013, ny = dx / L * 0.013; const q = (x, y, dz) => [x * s, y, z(x) + dz]; const a = q(x0 + nx, y0 + ny, 0), b = q(x1 + nx, y1 + ny, 0), c = q(x1 - nx, y1 - ny, 0), d = q(x0 - nx, y0 - ny, 0), a2 = q(x0 + nx, y0 + ny, -0.12), b2 = q(x1 + nx, y1 + ny, -0.12); if (s > 0) { g.quad(d, c, b, a); g.quad(a, b, b2, a2); } else { g.quad(a, b, c, d); g.quad(a2, b2, b, a); } } });
  // LED stoplar: tam boy ince çizgi + uçlarda ikinci çizgi
  const led = (x0, x1, y, h, dz, n = 20) => { g.setColor(1, 0.03, 0.015).setMat(A.TAIL, 0, 1); grid(g, n, 2, (u, v) => { const x = lerp(x0, x1, u); return [x, y(x) + (v - 0.5) * h, tz(x) - dz + (v > 0.2 && v < 0.8 ? 0.006 : 0)]; }, { ao: () => 1 }); };
  led(0.0, 0.94, (x) => ty(x) - 0.052 - 0.012 * (1 - x), 0.015, 0.018);
  led(0.44, 0.93, (x) => ty(x) - 0.098 + 0.02 * (x - 0.44), 0.012, 0.03);
  g.setColor(1, 0.03, 0.015).setMat(A.BLINK, 0, 1); g.quad([-0.07, 0.318, 2.265], [0.07, 0.318, 2.265], [0.07, 0.345, 2.262], [-0.07, 0.345, 2.262]); // yağmur lambası
  // plaka
  g.setColor(1, 1, 1).setMat(A.PLATE); g.quad([-0.235, 0.61, tz(0) - 0.045], [0.235, 0.61, tz(0) - 0.045], [0.235, 0.715, tz(0) - 0.03], [-0.235, 0.715, tz(0) - 0.03], [0, 0, 1, 1]);

  // --- ön: burun, hava girişleri, farlar, bıçak
  const nz = (x) => warp(LEN, x), ny = (x) => upper(LEN, clamp(x / 0.75))[1];
  g.setColor(...YEL).setMat(A.PAINT);
  grid(g, 20, 2, (u, v) => { const x = u * 0.76; return [x, ny(x) - v * 0.05, nz(x) + (v > 0.4 && v < 0.6 ? -0.012 : 0) + v * 0.012]; }, { flip: false, ao: () => 0.8 });
  g.setColor(0.01, 0.01, 0.011).setMat(A.MATTE);
  grid(g, 20, 4, (u, v) => { const x = u * 0.78; return [x, lerp(ny(x) - 0.05, 0.15, v), nz(x) + 0.012 + Math.sin(v * Math.PI) * 0.10]; }, { ao: () => 0.45 });
  g.setColor(...YEL).setMat(A.PAINT); mirrored(g, (s) => { const x0 = 0.34, x1 = 0.40; const a = [x0 * s, 0.34, nz(x0) + 0.004], b = [x1 * s, 0.34, nz(x1) + 0.004], c = [(x1 + 0.10) * s, 0.16, nz(x1 + 0.1) - 0.01], d = [(x0 + 0.05) * s, 0.16, nz(x0 + 0.05) - 0.01]; if (s > 0) g.quad(b, a, d, c); else g.quad(a, b, c, d); });
  g.setColor(...CAR).setMat(A.CARBON);
  grid(g, 22, 3, (u, v) => { const x = u * 0.8, z = nz(x) + 0.05 * u * u; return v < 0.3 ? [x, 0.145, z + 0.35] : v < 0.6 ? [x, 0.138, z - 0.055] : v < 0.9 ? [x, 0.115, z - 0.055] : [x, 0.115, z + 0.35]; }, { ao: () => 0.7 });
  // far yuvası + LED
  const onUp = (l, u, h) => { const p = upper(l, u), a = upper(l + 0.02, u), b = upper(l, u + 0.02); const e = new THREE.Vector3(a[0] - p[0], a[1] - p[1], a[2] - p[2]), f = new THREE.Vector3(b[0] - p[0], b[1] - p[1], b[2] - p[2]), n = new THREE.Vector3().crossVectors(f, e).normalize(); if (n.y < 0) n.negate(); return [p[0] + n.x * h, p[1] + n.y * h, p[2] + n.z * h]; };
  g.setColor(0.008, 0.008, 0.01).setMat(A.GLOSS); grid(g, 8, 10, (u, v) => { const l = lerp(4.02, 4.47, v), m = lerp(0.88, 0.80, v), w = 0.085 * Math.sin(Math.PI * clamp(v * 0.92 + 0.06)) + 0.012; return onUp(l, m + (u - 0.5) * 2 * w, 0.004); }, {});
  g.setColor(1, 0.97, 0.9).setMat(A.HEAD, 0, 1); grid(g, 1, 12, (u, v) => { const l = lerp(4.06, 4.44, v), m = lerp(0.935, 0.80, v); return onUp(l, m + (u - 0.5) * 0.028, 0.008); }, {});
  grid(g, 1, 6, (u, v) => { const l = lerp(4.40, 4.45, u), m = lerp(0.72, 0.84, v); return onUp(l, m, 0.008); }, { flip: true });
  // kaput hava çıkışları
  g.setColor(0.01, 0.01, 0.011).setMat(A.MATTE); grid(g, 4, 8, (u, v) => { const l = lerp(3.55, 4.0, v), m = lerp(0.30, 0.22, v) + (u - 0.5) * lerp(0.26, 0.10, v); return onUp(l, m, 0.003); }, {});
  // ön çamurluk solungaçları
  for (let k = 0; k < 4; k++) grid(g, 3, 1, (u, v) => onUp(3.42 + k * 0.1 + v * 0.05, 0.62 + u * 0.2, 0.003), {});
  // aynalar
  mirrored(g, (s) => {
    g.setColor(...CAR).setMat(A.CARBON); g.rod([0.86 * s, 0.74, 2.3 - 2.98], [1.0 * s, 0.9, 2.3 - 2.92], 0.013, 5);
    const m = new THREE.Matrix4().makeScale(0.115, 0.062, 0.075).setPosition(1.05 * s, 0.925, 2.3 - 2.9); g.setXf(m); g.setColor(...YEL).setMat(A.PAINT); g.lathe([[0, -1], [0.5, -0.86], [0.86, -0.5], [1, 0], [0.86, 0.5], [0.5, 0.86], [0, 1]], 14); g.setXf(null);
    g.setColor(0.01, 0.01, 0.012).setMat(A.GLASS); g.quad([(1.05 - 0.085 * s) * s, 0.885, 2.3 - 2.822], [(1.05 + 0.085 * s) * s, 0.885, 2.3 - 2.822], [(1.05 + 0.085 * s) * s, 0.965, 2.3 - 2.822], [(1.05 - 0.085 * s) * s, 0.965, 2.3 - 2.822]);
  });
  // yan etek bıçağı ve alt tabla
  g.setColor(...CAR).setMat(A.CARBON);
  mirrored(g, (s) => { const z0 = 2.3 - 3.18, z1 = 2.3 - 1.46; const x0 = 0.9 * s, x1 = 1.035 * s; box(g, x0, 0.105, z0, x1, 0.128, z1); });
  g.setColor(0.01, 0.01, 0.01).setMat(A.MATTE); g.quad([-0.92, 0.11, -2.0], [0.92, 0.11, -2.0], [0.92, 0.11, 1.5], [-0.92, 0.11, 1.5], null, [0.2, 0.2, 0.2, 0.2]);
  return g.build();
}

function buildSpoiler() {
  const g = new Geo(600); g.setColor(0.035, 0.036, 0.04).setMat(MAT.CARBON);
  grid(g, 20, 8, (u, v) => { const x = u * 0.74, a = v * TAU, c = Math.cos(a), s = Math.sin(a), k = 1 - 0.25 * u * u; return [x, 0.004 + s * 0.011 * k + 0.012 * (1 - u * u) * 0, (c * 0.105 - 0.105) * k + 0.05 * u * u * -1]; }, { flip: true });
  return g.build();
}
function buildWheel(R, w, blur) {
  const g = new Geo(6000), rim = R - 0.078, h = w / 2, m = new THREE.Matrix4().makeRotationZ(-Math.PI / 2); g.setXf(m); // eksen → +x dış
  g.setColor(0.022, 0.022, 0.023).setMat(MAT.TIRE);
  g.lathe([[rim - 0.004, -h + 0.025], [rim + 0.03, -h], [R - 0.022, -h + 0.006], [R - 0.004, -h + 0.03], [R, -h * 0.4], [R, h * 0.4], [R - 0.004, h - 0.03], [R - 0.022, h - 0.006], [rim + 0.03, h], [rim - 0.004, h - 0.025]], 44);
  g.setColor(0.10, 0.10, 0.108).setMat(MAT.RIM);
  g.lathe([[rim + 0.004, h - 0.026], [rim - 0.006, h - 0.018], [rim - 0.022, h - 0.03], [rim - 0.03, h - 0.09], [rim - 0.03, -h + 0.03]], 44);
  g.setColor(0.16, 0.155, 0.15).setMat(MAT.METAL); g.lathe([[0.06, h - 0.13], [rim - 0.05, h - 0.13], [rim - 0.05, h - 0.155]], 36); // disk
  g.setXf(null);
  if (!blur) {
    const N = 10;
    for (let k = 0; k < N; k++) {
      const a = (k / N) * TAU, m2 = new THREE.Matrix4().makeRotationX(a), tw = 0.055 * (k % 2 ? 1 : -1); g.setXf(m2); g.setColor(0.13, 0.13, 0.138).setMat(MAT.RIM);
      const x0 = h - 0.05, x1 = h - 0.022, r0 = 0.035, r1 = rim - 0.012, w0 = 0.018, w1 = 0.013;
      const q = (x, r, z) => [x, r, z], z0 = 0, z1 = tw;
      g.quad(q(x0, r0, z0 + w0), q(x0, r0, z0 - w0), q(x1, r1, z1 - w1), q(x1, r1, z1 + w1));
      g.quad(q(x0 - 0.045, r0, z0 + w0), q(x0, r0, z0 + w0), q(x1, r1, z1 + w1), q(x1 - 0.045, r1, z1 + w1));
      g.quad(q(x0, r0, z0 - w0), q(x0 - 0.045, r0, z0 - w0), q(x1 - 0.045, r1, z1 - w1), q(x1, r1, z1 - w1));
    }
    g.setXf(null);
  } else { g.setXf(m); g.setColor(0.075, 0.075, 0.08).setMat(MAT.RIM, 0, 0, 1); g.lathe([[rim - 0.018, h - 0.03], [rim * 0.6, h - 0.044], [0.05, h - 0.052]], 44); g.setXf(null); }
  g.setXf(m); g.setColor(0.9, 0.52, 0.01).setMat(MAT.PAINT); g.lathe([[0.034, h - 0.055], [0.034, h - 0.04], [0.026, h - 0.034], [0, h - 0.034]], 16); g.setXf(null);
  return g.build();
}

// Yansımada gerçek sokağın siluetini kullanan araba gölgelendiricisi (oyuncu + trafik)
export const CAR_FS = /* glsl */ `
uniform sampler2D uSkyline; uniform vec4 uSkylineXf; uniform vec3 uTrF, uTrR; uniform vec4 uCarLight;
vec3 skyEnv(vec3 R, float lod){ return textureLod(uEnv, R, lod).rgb; }
// Yansıma ışını iki yandaki cephe düzlemlerine çarpar mı? → bina rengi, değilse gökyüzü
vec3 cityEnv(vec3 P, vec3 R, vec2 st, float rough){
  vec3 sky = skyEnv(vec3(R.x, max(R.y, .02), R.z), rough*6.);
  float rt = dot(R, uTrR), rs = dot(R, uTrF), ry = R.y; vec3 c = sky;
  float side = sign(rt), D = (12.4 - side*st.y)/max(abs(rt), .02), sh = st.x + rs*D, hh = .8 + ry*D;
  vec4 b = texture2D(uSkyline, vec2(sh*uSkylineXf.x + uSkylineXf.y, side > 0. ? .75 : .25));
  float fogk = exp(-D*uFog.x*1.6), w = .6 + rough*14.;
  float hit = smoothstep(w, -w, hh - b.a);
  float win = smoothstep(.30, .42, abs(fract(sh/3.3) - .5))*.6 + smoothstep(.30, .42, abs(fract(hh/3.6) - .5))*.4; float sm = smoothstep(.45, .10, max(fwidth(sh)/3.3, fwidth(hh)/3.6)); win = mix(.62, win, sm);
  vec3 up = mix(uSkyTop, uSkyHor, .5);
  vec3 bc = b.rgb*(up*(.42 + .4*sat(hh/max(b.a, 1.))) + uSkyHor*.12)*mix(.55 + .75*win, 1., sat(rough*4. + D*.006));
  bc += vec3(1., .62, .28)*uNight*mix(.13, (1. - win)*step(.55, hash2(floor(vec2(sh/3.3, hh/3.6)))), sm)*1.1;
  bc = mix(fogColor(R), bc, fogk);
  c = mix(c, bc, hit);
  // aşağı bakan ışınlar: koyu ıslak asfalt
  vec3 rd = vec3(.030, .029, .030) + skyBase(vec3(R.x, .25, R.z))*.10;
  return mix(c, rd, smoothstep(.02, -.10, ry));
}
float ggx(float nh, float a){ float a2 = a*a, d = nh*nh*(a2 - 1.) + 1.; return a2/(3.1416*d*d); }
`;

export function carMaterial(extra = {}, defines = {}) {
  return material({
    defines, uniforms: extra,
    vs: INST_VS + /* glsl */ `
    attribute vec4 aCol, aMat; varying vec3 vP, vN, vO; varying vec4 vC, vM; varying vec2 vUv, vSt; uniform vec2 uCarSt;
    #ifdef INST
    varying vec4 vTint, vI;
    #endif
    void main(){
      vO = position; mat4 M = MODEL;
      #ifdef INST
      vTint = iT; vI = iS; vSt = iS.xy;
      #else
      vSt = uCarSt;
      #endif
      vec4 w = M*vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(M)*normal); vC = aCol; vM = aMat; vUv = uv;
      gl_Position = projectionMatrix*viewMatrix*w;
    }`,
    fs: COMMON + CAR_FS + /* glsl */ `
    varying vec3 vP, vN, vO; varying vec4 vC, vM; varying vec2 vUv, vSt; uniform sampler2D tPlate; uniform float uHeat, uDirt;
    #ifdef INST
    varying vec4 vTint, vI;
    #endif
    void main(){
      vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if(!gl_FrontFacing) N = -N;
      float id = floor(vM.x + .5), ao = vC.a; vec3 base = vC.rgb; float rough = .3, F0 = .04, coat = 0., em = 0.; vec3 emc = vec3(0.);
      float brake = uCarLight.x, tail = uCarLight.y, blink = 1., headOn = uCarLight.w;
      #ifdef INST
      if(id < .5) base = mix(vTint.rgb, base, step(.5, vM.w/255.)); tail = .35 + uNight*.7; brake = vI.z; headOn = uNight; blink = vI.w;
      #endif
      if(id < .5){ rough = .34; coat = 1.; float fl = hash2(floor(vO.xz*900.) + floor(vO.y*700.)); base *= .94 + fl*.12; }
      else if(id < 1.5){ rough = .05; coat = 1.; }
      else if(id < 2.5){ rough = .02; F0 = .06; coat = 1.; }
      else if(id < 3.5){ rough = .8; }
      else if(id < 4.5){ emc = vec3(1., .035, .012)*(2.6*tail + 11.*brake); em = 1.; }
      else if(id < 5.5){ emc = vec3(1., .95, .85)*(1.6 + 9.*headOn); em = 1.; }
      else if(id < 6.5){ rough = .72; float tr = smoothstep(.40, .5, abs(fract(vUv.y*22.) - .5)); base *= .7 + .5*tr; }
      else if(id < 7.5){ rough = .28; F0 = .45; if(vM.w > 100.){ float a = .5 + .5*sin(vUv.x*3.); base *= .8 + .4*a; } }
      else if(id < 8.5){ rough = .3; F0 = .6; }
      else if(id < 9.5){ base = texture2D(tPlate, vUv).rgb; rough = .4; }
      else if(id < 10.5){ rough = .22; coat = .5; vec2 q = (vO.xz + vO.y*vec2(.7, .3))*110.; float ck = step(0., sin(q.x*3.1416)*sin(q.y*3.1416)); base *= mix(1., .7 + .6*ck, sat(1.5 - length(cameraPosition - vP)*.3)); }
      else if(id < 11.5){ emc = mix(vec3(.010, .009, .009), vec3(1., .34, .07)*9., uHeat); em = .96; rough = .8; }
      else { emc = vec3(1., .03, .01)*step(.5, fract(uTime*4.))*5.*blink; em = 1.; }
      float ndv = max(dot(N, V), .001), sun = sunVis(vP + vec3(0., .4, 0.)), ndl = max(dot(N, uSunDir), 0.);
      vec3 H = normalize(V + uSunDir); float nh = max(dot(N, H), 0.); vec3 R = reflect(-V, N);
      float tn = tunnel(vSt.x); sun *= 1. - tn; vec3 amb = ambient(N)*(.35 + .65*ao)*(1. - tn*.9) + lampLight(vSt, .8)*.8*max(N.y*.6 + .5, 0.) + tunnelLight(vSt.x)*tn*(N.y*.5 + .6);
      vec3 c = base*(amb + uSunCol*sun*ndl*.9);
      float F = F0 + (1. - F0)*pow(sat(1. - ndv), 5.);
      vec3 env = mix(cityEnv(vP, R, vSt, rough), tunnelLight(vSt.x + R.x*4.)*(.15 + .6*smoothstep(.75, .95, R.y)), tn);
      float so = sat(ao*1.3);
      c = c*(1. - F*.8) + env*F*so*(id > 6.5 && id < 8.5 ? base*3. + .2 : vec3(1.))*(rough > .6 ? .25 : 1.);
      c += uSunCol*sun*ggx(nh, max(rough*rough, .02))*F0*ndl*so*(rough > .6 ? .3 : 1.);
      if(coat > 0.){ // vernik katmanı
        float Fc = (.045 + .955*pow(sat(1. - ndv), 5.))*coat; vec3 e2 = mix(cityEnv(vP, R, vSt, .02), tunnelLight(vSt.x + dot(R, uTrF)*5.)*(.10 + 2.2*smoothstep(.86, .93, R.y)), tn); c = c*(1. - Fc) + e2*Fc*so; c += uSunCol*sun*min(ggx(nh, .012), 60.)*.09*ndl*coat*so; }
      c = mix(c, c*vec3(.75, .68, .6), uDirt*sat(1. - vO.y*1.3)*.7);
      c = mix(c, emc, em) + uFlash*base*.5;
      #ifdef INST
      gl_FragColor = vec4(applyFog(c, vP), gl_FragCoord.w);
      #else
      gl_FragColor = vec4(c, -1.);
      #endif
    }`,
  });
}

export function plateTexture(text = '34 SON 34') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 56; const x = c.getContext('2d');
  x.fillStyle = '#e9e7e0'; x.fillRect(0, 0, 256, 56); x.fillStyle = '#1546a0'; x.fillRect(0, 0, 26, 56); x.fillStyle = '#fff'; x.font = '700 15px "Barlow Condensed", Arial'; x.textAlign = 'center'; x.fillText('TR', 13, 48);
  x.fillStyle = '#111'; x.font = '700 50px "Barlow Condensed", Arial'; x.fillText(text, 141, 46); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

export function buildHero() {
  const uniforms = { uTrF: { value: new THREE.Vector3(0, 0, -1) }, uTrR: { value: new THREE.Vector3(1, 0, 0) }, uCarSt: { value: new THREE.Vector2() }, tPlate: { value: plateTexture() }, uHeat: { value: 0 }, uDirt: { value: 0 } };
  const mat = carMaterial(uniforms); mat.side = THREE.DoubleSide;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  body.add(new THREE.Mesh(buildBody(), mat));
  const sp = new THREE.Mesh(buildSpoiler(), mat); sp.position.set(0, 0.884, 2.262); body.add(sp);
  const wheels = [];
  const gR = buildWheel(WR, 0.335), gRb = buildWheel(WR, 0.335, true), gF = buildWheel(WF, 0.265), gFb = buildWheel(WF, 0.265, true);
  for (const [x, l, R, a, b] of [[0.845, AX_F, WF, gF, gFb], [-0.845, AX_F, WF, gF, gFb], [0.845, AX_R, WR, gR, gRb], [-0.845, AX_R, WR, gR, gRb]]) {
    const st = new THREE.Group(), spn = new THREE.Group(), m1 = new THREE.Mesh(a, mat), m2 = new THREE.Mesh(b, mat); st.position.set(x, R, 2.3 - l); if (x < 0) spn.rotation.y = Math.PI; const inner = new THREE.Group(); inner.add(m1, m2); spn.add(inner); st.add(spn); root.add(st);
    wheels.push({ steer: st, spin: inner, sharp: m1, blur: m2, sign: x < 0 ? -1 : 1, front: l > 2, R, y0: R });
  }
  root.traverse((o) => { o.frustumCulled = false; });
  return { root, body, spoiler: sp, wheels, mat, uniforms };
}
