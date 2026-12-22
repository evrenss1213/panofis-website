// Bina tipleri. Yerel eksen: x cephe boyunca (ortalı), y yukarı, z=0 cephe düzlemi (+z sokağa bakar), bina −z yönünde derinleşir.
import * as THREE from '../vendor/three.module.min.js';
import { Geo, RNG, TAU, lerp } from './util.js';
import { L, OWN, MAIN, ACC } from './cityshader.js';

const r = RNG(99);
const TRIM = [0.80, 0.76, 0.68], DARK = [0.05, 0.052, 0.056], IRON = [0.035, 0.036, 0.04], TILE = [0.46, 0.17, 0.09];
const M4 = (X, Z, o) => new THREE.Matrix4().set(X[0], 0, Z[0], o[0], X[1], 1, Z[1], o[1], X[2], 0, Z[2], o[2], 0, 0, 0, 1);
const own = (g, c, lay = L.PLASTER, gloss = 0, em = 0) => g.setColor(...c).setMat(lay, gloss, em, OWN);
const main = (g, lay, k = 1) => g.setColor(k, k, k).setMat(lay, 0, 0, MAIN);

function pane(g, x0, y0, x1, y1, z, type = 0, frame = 0.8, ao = 0.85) {
  g.setColor((x1 - x0) / 16, (y1 - y0) / 16, frame).setMat(L.GLASS, type, 0, r());
  g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1, 1], [ao, ao, ao * 0.7, ao * 0.7]);
}
function reveal(g, x0, y0, x1, y1, d, noTop) {
  const A = [0.8, 0.45, 0.45, 0.8], B = [0.45, 0.8, 0.8, 0.45];
  g.quad([x0, y0, 0], [x0, y0, -d], [x0, y1, -d], [x0, y1, 0], null, A);
  g.quad([x1, y0, -d], [x1, y0, 0], [x1, y1, 0], [x1, y1, -d], null, B);
  if (!noTop) g.quad([x0, y1, -d], [x1, y1, -d], [x1, y1, 0], [x0, y1, 0], null, [0.4, 0.4, 0.7, 0.7]);
  g.quad([x0, y0, 0], [x1, y0, 0], [x1, y0, -d], [x0, y0, -d], null, [0.9, 0.9, 0.5, 0.5]);
}
const strip = (g, a, b, c, d, z = 0) => { if (b - a > 0.02 && d - c > 0.02) g.quad([a, c, z], [b, c, z], [b, d, z], [a, d, z]); };

// Pencere ızgaralı duvar. o: {w,h,sill,rec,type,frame,sl(denizlik),li(lento),arch}
function wall(g, w, y0, floors, fh, bays, o, wallMat) {
  const e = o.edge ?? 0.45, bw = (w - 2 * e) / bays, x0 = -w / 2, ww = Math.min(o.w, bw - 0.25), yT = y0 + floors * fh;
  wallMat(g);
  for (let i = 0; i <= bays; i++) { // dikey ayaklar
    const a = i ? x0 + e + bw * (i - 0.5) + ww / 2 : x0, b = i < bays ? x0 + e + bw * (i + 0.5) - ww / 2 : w / 2; strip(g, a, b, y0, yT);
  }
  for (let i = 0; i < bays; i++) {
    const c = x0 + e + bw * (i + 0.5), a = c - ww / 2, b = c + ww / 2; let py = y0;
    for (let k = 0; k < floors; k++) {
      const ys = y0 + k * fh + o.sill, arc = o.arch && (o.arch === 1 || k === floors - 1), R = ww / 2, yh = ys + o.h - (arc ? R : 0);
      wallMat(g); strip(g, a, b, py, ys); reveal(g, a, ys, b, yh, o.rec, arc);
      if (arc) archTop(g, c, yh, R, o.rec, ys, ys + o.h + 0.12, wallMat, o.type ?? 0, o.frame); else pane(g, a, ys, b, yh, -o.rec, o.type ?? 0, o.frame);
      py = ys + o.h + (arc ? 0.12 : 0);
      if (o.sl) { own(g, o.trim || TRIM, L.STONE); g.box(a - 0.1, ys - 0.13, 0, b + 0.1, ys, 0.10, 'ZYy', 0.8); }
      if (o.li && !arc) { own(g, o.trim || TRIM, L.STONE); g.box(a - 0.14, ys + o.h, 0, b + 0.14, ys + o.h + o.li, 0.06, 'Zy', 0.9); }
      if (o.ac && r() < 0.18) { own(g, [0.55, 0.55, 0.52], L.METAL); g.box(c - 0.38, ys - 0.62, 0, c + 0.38, ys - 0.12, 0.32, 'ZXxYy'); }
    }
    wallMat(g); strip(g, a, b, py, yT);
  }
}
function archTop(g, cx, yc, R, d, y0, yTop, wallMat, type, frame, N = 8) {
  const P = []; for (let i = 0; i <= N; i++) { const a = Math.PI * (1 - i / N); P.push([cx + Math.cos(a) * R, yc + Math.sin(a) * R]); }
  wallMat(g);
  for (let i = 0; i < N; i++) { const p = P[i], q = P[i + 1]; g.quad([p[0], p[1], 0], [q[0], q[1], 0], [q[0], yTop, 0], [p[0], yTop, 0]); g.quad([p[0], p[1], -d], [q[0], q[1], -d], [q[0], q[1], 0], [p[0], p[1], 0], null, [0.4, 0.4, 0.75, 0.75]); }
  const h = yc + R - y0, sd = r(); g.setColor((2 * R) / 16, h / 16, frame ?? 0.8).setMat(L.GLASS, type, 0, sd);
  for (let i = 0; i < N; i++) { const p = P[i], q = P[i + 1], u = (v) => (v - cx + R) / (2 * R), b = g.nv; for (const [x, y] of [[p[0], y0], [q[0], y0], q, p]) g.vert(x, y, -d, 0, 0, 1, u(x), (y - y0) / h, 0.7); g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
}
// Çepeçevre silme (ön + yanlar)
const band = (g, W, D, y, h, p, f = 'ZxXYy') => g.box(-W / 2 - p, y, -D, W / 2 + p, y + h, p, f, 0.75);
function cornice(g, W, D, y, s = 1, dent = 0.9) {
  own(g, TRIM, L.PLASTER); band(g, W, D, y - 0.75 * s, 0.2 * s, 0.10 * s); band(g, W, D, y - 0.28 * s, 0.16 * s, 0.42 * s); band(g, W, D, y - 0.12 * s, 0.2 * s, 0.58 * s);
  if (dent) for (let x = -W / 2 + 0.3; x < W / 2 - 0.1; x += dent) g.box(x, y - 0.55 * s, 0, x + 0.26, y - 0.28 * s, 0.34 * s, 'ZxXy', 0.8);
}
function roof(g, W, D, H, par = 0.9) {
  own(g, [0.42, 0.40, 0.38], L.ROOF); const y = H - par; g.quad([-W / 2, y, 0], [W / 2, y, 0], [W / 2, y, -D], [-W / 2, y, -D]);
  own(g, [0.55, 0.52, 0.47], L.PLASTER); const t = 0.28, a = W / 2;
  g.quad([a, y, -t], [-a, y, -t], [-a, H, -t], [a, H, -t]); g.quad([-a, y, -D + t], [a, y, -D + t], [a, H, -D + t], [-a, H, -D + t]); g.quad([a - t, y, 0], [a - t, y, -D], [a - t, H, -D], [a - t, H, 0]); g.quad([-a + t, y, -D], [-a + t, y, 0], [-a + t, H, 0], [-a + t, H, -D]);
  g.quad([-a, H, 0], [a, H, 0], [a, H, -t], [-a, H, -t]); g.quad([a - t, H, 0], [a, H, 0], [a, H, -D], [a - t, H, -D]); g.quad([-a, H, 0], [-a + t, H, 0], [-a + t, H, -D], [-a, H, -D]);
  // çatı donanımı
  own(g, [0.46, 0.46, 0.44], L.METAL); for (let k = 0; k < 3; k++) { const x = r.range(-a + 1.5, a - 3), z = r.range(-D + 2, -3.5), w = r.range(1, 2.2); g.box(x, y, z, x + w, y + r.range(0.8, 1.6), z + r.range(1, 2)); }
  own(g, [0.5, 0.45, 0.4], L.BRICK); g.box(-1.6, y, -D * 0.62, 1.6, y + 2.6, -D * 0.62 + 3);
}
const tank = (g, x, y, z) => { own(g, [0.20, 0.12, 0.075], L.SIDING); g.lathe([[1.35, 1.6], [1.35, 4.2]], 12, x, y, z); g.setColor(0.13, 0.12, 0.11); g.lathe([[1.5, 4.2], [0.05, 5.1]], 12, x, y, z); own(g, IRON, L.METAL); for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) g.rod([x + a, y, z + b], [x + a * 0.85, y + 1.7, z + b * 0.85], 0.07, 4); };
const plinth = (g, W, D, c = [0.34, 0.32, 0.29]) => { own(g, c, L.RUSTIC); g.box(-W / 2 - 0.05, -9, -D, W / 2 + 0.05, 0.02, 0.05, 'ZxX'); };

// Dükkânlı zemin kat
function shops(g, W, bh, n, o = {}) {
  const sw = W / n; band0(g, W, bh, o);
  for (let i = 0; i < n; i++) {
    const a = -W / 2 + i * sw, b = a + sw, pw = 0.24, dl = r() < 0.5, dw = 1.15, x0 = a + pw, x1 = b - pw, top = 3.15;
    own(g, o.pil || DARK, L.PLASTER, 0.15); g.box(a, 0, 0, a + pw, bh - 1.0, 0.14, 'ZxX'); g.box(b - pw, 0, 0, b, bh - 1.0, 0.14, 'ZxX');
    const d0 = dl ? x0 : x1 - dw, d1 = d0 + dw, g0 = dl ? d1 + 0.12 : x0, g1 = dl ? x1 : d0 - 0.12;
    g.setMat(L.PLASTER, 0.2, 0, ACC).setColor(0.55, 0.55, 0.55); g.box(g0, 0, -0.12, g1, 0.55, 0.05, 'ZY'); // vitrin altı
    strip(g, x0, x1, top, bh - 1.0, -0.05); strip(g, dl ? d1 : g1, dl ? g0 : d0, 0, top, -0.02);
    g.quad([d0, 0, -0.02], [d0, 0, -1], [d0, top, -1], [d0, top, -0.02], null, [0.7, 0.3, 0.3, 0.7]); g.quad([d1, 0, -1], [d1, 0, -0.02], [d1, top, -0.02], [d1, top, -1], null, [0.3, 0.7, 0.7, 0.3]); g.quad([d0, top, -1], [d1, top, -1], [d1, top, -0.02], [d0, top, -0.02], null, [0.25, 0.25, 0.5, 0.5]);
    pane(g, g0, 0.55, g1, top, -0.12, 50 / 255, 0.1); pane(g, d0, 0, d1, top, -1, 50 / 255, 0.1, 0.5);
    // tabela bandı
    g.setMat(L.PLASTER, 0.2, 0, ACC).setColor(0.8, 0.8, 0.8); g.box(a + 0.1, bh - 1.0, 0, b - 0.1, bh - 0.18, 0.2, 'ZxXyY', 0.7);
    const sL = Math.min(sw - 0.7, 4.2); g.setColor(1, 1, 1).setMat(L.SIGN, 0, 0, r()); g.quad([(a + b) / 2 - sL / 2, bh - 0.94, 0.215], [(a + b) / 2 + sL / 2, bh - 0.94, 0.215], [(a + b) / 2 + sL / 2, bh - 0.24, 0.215], [(a + b) / 2 - sL / 2, bh - 0.24, 0.215], [0, 0, 1, 1]);
    if (o.awn !== 0 && r() < (o.awn ?? 0.55)) awning(g, a + 0.25, b - 0.25, bh - 1.12, 1.25, 0.72);
    else if (r() < 0.6) { own(g, [1, 0.8, 0.5], L.LIGHT, 0.10, 0.8); for (const k of [0.25, 0.75]) { const x = lerp(a, b, k); g.box(x - 0.09, bh - 0.12, 0.2, x + 0.09, bh - 0.02, 0.42, 'yZxX'); } }
  }
  if (o.blade !== 0) { const x = -W / 2 + sw * (r.int(1, Math.max(1, n - 1))); own(g, IRON, L.METAL); g.box(x - 0.03, bh + 0.55, 0, x + 0.03, bh + 0.62, 1.25, 'xXyYZ'); g.setColor(1, 1, 1).setMat(L.SIGN, 0, 0, r()); // dik çıkma tabela, iki yüzlü
    g.quad([x + 0.05, bh - 0.05, 1.2], [x + 0.05, bh - 0.05, 0.1], [x + 0.05, bh + 0.5, 0.1], [x + 0.05, bh + 0.5, 1.2], [0, 0, 1, 1]); g.quad([x - 0.05, bh - 0.05, 0.1], [x - 0.05, bh - 0.05, 1.2], [x - 0.05, bh + 0.5, 1.2], [x - 0.05, bh + 0.5, 0.1], [0, 0, 1, 1]); }
}
const band0 = (g, W, bh, o) => { own(g, o.trim || TRIM, L.STONE); g.box(-W / 2, bh - 0.18, 0, W / 2, bh, 0.24, 'ZYyxX', 0.7); };
function awning(g, a, b, y, out, drop) {
  const u = (b - a) / 1; g.setColor(1, 1, 1).setMat(L.CLOTH, 0, 0, ACC); const P = [[a, y, 0.05], [b, y, 0.05], [b, y - drop, out], [a, y - drop, out]], v = y - drop - 0.26;
  g.quad(P[3], P[2], P[1], P[0], [0, 0, u, 1]); g.quad(P[0], P[1], P[2], P[3], [0, 0, u, 1], [0.35, 0.35, 0.35, 0.35]);
  g.quad([a, v, out], [b, v, out], P[2], P[3], [0, 0, u, 0.3]); g.quad([b, v, out], [a, v, out], P[3], P[2], [0, 0, u, 0.3], [0.4, 0.4, 0.4, 0.4]);
  for (const [x, f] of [[a, 0], [b, 1]]) { const i = g.nv, n = f ? 1 : -1; for (const p of [[x, y, 0.05], [x, y - drop, 0.05], [x, y - drop, out]]) g.vert(...p, n, 0, 0, p[2], 0, 0.8); if (f) g.idx.push(i, i + 1, i + 2, i, i + 2, i + 1); else g.idx.push(i, i + 2, i + 1, i, i + 1, i + 2); }
}
// Kemerli taş zemin kat
function arcade(g, W, bh, n, lay = L.RUSTIC, c = null) {
  const wm = (q) => (c ? own(q, c, lay) : main(q, lay, 0.92)), e = 0.5, bw = (W - 2 * e) / n, w = bw * 0.66, R = w / 2, y0 = 0.5, yc = bh - 1.15 - R;
  wm(g); for (let i = 0; i <= n; i++) { const a = i ? -W / 2 + e + bw * (i - 0.5) + R : -W / 2, b = i < n ? -W / 2 + e + bw * (i + 0.5) - R : W / 2; strip(g, a, b, 0, bh - 0.5); }
  for (let i = 0; i < n; i++) { const x = -W / 2 + e + bw * (i + 0.5); wm(g); strip(g, x - R, x + R, 0, y0); reveal(g, x - R, y0, x + R, yc, 0.55, true); archTop(g, x, yc, R, 0.55, y0, bh - 0.5, wm, 50 / 255, 0.1, 10); own(g, TRIM, L.STONE); g.box(x - 0.17, yc + R - 0.05, 0, x + 0.17, yc + R + 0.5, 0.14, 'ZxXy'); }
  own(g, TRIM, L.STONE); g.box(-W / 2, bh - 0.5, 0, W / 2, bh, 0.22, 'ZYyxX', 0.7);
}
// Yan ve arka duvarlar
function flanks(g, W, D, bh, floors, fh, o, wallMat, baseC) {
  const nb = Math.max(2, Math.round((D - 1) / (o.sp ?? 3.4)));
  for (const s of [1, -1]) {
    g.setXf(M4(s > 0 ? [0, 0, -1] : [0, 0, 1], s > 0 ? [1, 0, 0] : [-1, 0, 0], [(s * W) / 2, 0, -D / 2]));
    wall(g, D, bh, floors, fh, nb, { ...o, ac: 0, sl: 0, li: 0, arch: 0 }, wallMat);
    if (baseC) own(g, baseC, L.RUSTIC); else wallMat(g); const n2 = Math.max(1, nb - 1), bw = (D - 1) / n2;
    for (let i = 0; i <= n2; i++) strip(g, i ? -D / 2 + 0.5 + bw * (i - 0.5) + 1.05 : -D / 2, i < n2 ? -D / 2 + 0.5 + bw * (i + 0.5) - 1.05 : D / 2, 0, bh);
    for (let i = 0; i < n2; i++) { const c = -D / 2 + 0.5 + bw * (i + 0.5); if (baseC) own(g, baseC, L.RUSTIC); else wallMat(g); strip(g, c - 1.05, c + 1.05, 0, 0.9); strip(g, c - 1.05, c + 1.05, 3.1, bh); reveal(g, c - 1.05, 0.9, c + 1.05, 3.1, 0.2); pane(g, c - 1.05, 0.9, c + 1.05, 3.1, -0.2, 22 / 255, 0.1); }
  }
  g.setXf(null); wallMat(g); g.quad([W / 2, 0, -D], [-W / 2, 0, -D], [-W / 2, bh + floors * fh, -D], [W / 2, bh + floors * fh, -D]);
}
const cap = (g, W, D, y0, y1, wm) => { wm(g); g.box(-W / 2, y0, -D, W / 2, y1, 0, 'ZxXz'); };
function balcony(g, x0, x1, y, out = 1.05, glass = false) {
  own(g, [0.55, 0.53, 0.49], L.CONC); g.box(x0, y - 0.16, 0, x1, y, out, 'ZxXyY', 0.7);
  if (glass) { own(g, [0.16, 0.20, 0.21], L.METAL, 0.9); g.box(x0, y, out - 0.04, x1, y + 0.95, out, 'Zz'); own(g, IRON, L.METAL); g.box(x0, y + 0.95, out - 0.06, x1, y + 1.0, out + 0.02, 'ZYy'); return; }
  own(g, IRON, L.METAL); g.box(x0, y + 0.92, out - 0.05, x1, y + 0.98, out, 'ZYz'); g.box(x0, y + 0.92, 0, x0 + 0.05, y + 0.98, out, 'xXY'); g.box(x1 - 0.05, y + 0.92, 0, x1, y + 0.98, out, 'xXY');
  const n = Math.round((x1 - x0) / 0.22); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); g.quad([x - 0.014, y, out - 0.02], [x + 0.014, y, out - 0.02], [x + 0.014, y + 0.92, out - 0.02], [x - 0.014, y + 0.92, out - 0.02]); }
}
function fireEscape(g, x, y0, floors, fh) {
  const w = 3, d = 1.05; own(g, IRON, L.METAL);
  for (let k = 0; k < floors; k++) {
    const y = y0 + k * fh; g.box(x - w / 2, y - 0.05, 0, x + w / 2, y, d, 'ZxXyY'); g.box(x - w / 2, y + 0.92, d - 0.04, x + w / 2, y + 0.97, d, 'ZYyz'); g.box(x - w / 2, y + 0.92, 0, x - w / 2 + 0.04, y + 0.97, d, 'xXY'); g.box(x + w / 2 - 0.04, y + 0.92, 0, x + w / 2, y + 0.97, d, 'xXY');
    for (let i = 0; i <= 9; i++) { const q = x - w / 2 + (w * i) / 9; g.box(q - 0.015, y, d - 0.03, q + 0.015, y + 0.92, d, 'Zx'); }
    if (k < floors - 1) { const s = k % 2 ? 1 : -1, a = x - s * 1.1, b = x + s * 1.1; for (const z of [0.25, 0.75]) g.rod([a, y, z], [b, y + fh, z], 0.035, 4); for (let i = 1; i < 9; i++) { const t = i / 9; g.box(lerp(a, b, t) - 0.12, y + fh * t, 0.25, lerp(a, b, t) + 0.12, y + fh * t + 0.03, 0.75, 'YyZ'); } }
  }
  g.rod([x - 1.2, y0 - 2.4, 0.9], [x - 1.2, y0, 0.9], 0.03, 4); g.rod([x - 0.8, y0 - 2.4, 0.9], [x - 0.8, y0, 0.9], 0.03, 4);
}
// Cumba: üç yüzlü çıkma pencere sütunu
function bay(g, cx, w, y0, floors, fh, out, wallMat, o = {}) {
  const k = out * 0.75, P = [[cx - w / 2, 0], [cx - w / 2 + k, out], [cx + w / 2 - k, out], [cx + w / 2, 0]];
  for (let f = 0; f < 3; f++) {
    const A = P[f], B = P[f + 1], dx = B[0] - A[0], dz = B[1] - A[1], len = Math.hypot(dx, dz), X = [dx / len, 0, dz / len], Z = [-dz / len, 0, dx / len]; const m = new THREE.Matrix4().set(X[0], 0, Z[0], (A[0] + B[0]) / 2, 0, 1, 0, 0, X[2], 0, Z[2], (A[1] + B[1]) / 2, 0, 0, 0, 1);
    g.setXf(m); wall(g, len, y0, floors, fh, f === 1 && w > 3 ? 2 : 1, { w: f === 1 ? 1.15 : 0.72, h: 1.95, sill: 0.72, rec: 0.1, edge: 0.1, sl: 1, frame: 0.8 }, wallMat);
    own(g, TRIM, L.PLASTER); for (let i = 0; i <= floors; i++) g.box(-len / 2 - 0.05, y0 + i * fh - 0.1, 0, len / 2 + 0.05, y0 + i * fh + 0.12, 0.09, 'ZYy', 0.8);
  }
  g.setXf(null); own(g, TRIM, L.PLASTER); const y1 = y0 + floors * fh, poly = (y, up, s = 1) => { const i = g.nv; for (const p of P) g.vert(cx + (p[0] - cx) * s, y, p[1] * s, 0, up ? 1 : -1, 0, 0, 0, up ? 1 : 0.4); if (up) g.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); else g.idx.push(i, i + 2, i + 1, i, i + 3, i + 2); };
  poly(y1 + 0.12, 1); poly(y0 - 0.1, 0); // taban konsolu
  for (let f = 0; f < 3; f++) { const A = P[f], B = P[f + 1], c = (p) => [cx + (p[0] - cx) * 0.55, y0 - 0.9, 0]; g.quad(c(A), c(B), [B[0], y0 - 0.1, B[1]], [A[0], y0 - 0.1, A[1]], null, [0.5, 0.5, 0.7, 0.7]); }
}
function hip(g, W, D, y, h, ov = 0.45, c = TILE) {
  own(g, c, L.ROOF); const a = W / 2 + ov, z0 = ov, z1 = -D - ov, m = Math.min(a, (D + 2 * ov) / 2) * 0.98, A = [-a, y, z0], B = [a, y, z0], C = [a, y, z1], E = [-a, y, z1], P = [W > D ? -a + m : 0, y + h, W > D ? (z0 + z1) / 2 : z0 - m], Q = [W > D ? a - m : 0, y + h, W > D ? (z0 + z1) / 2 : z1 + m];
  if (W > D) { g.quad(A, B, Q, P); g.quad(C, E, P, Q); g.quad(B, C, Q, Q); g.quad(E, A, P, P); } else { g.quad(A, B, P, P); g.quad(B, C, Q, P); g.quad(C, E, Q, Q); g.quad(E, A, P, Q); }
  own(g, [0.7, 0.66, 0.58], L.PLASTER); g.box(-a, y - 0.14, z1, a, y, z0, 'ZxXzy', 0.6);
}

// ---------------------------------------------------------------- tipler
const T = {};
T.ofis = () => { // krem taş ofis kulesi: dikey ayaklar, kemerli giriş
  const W = 25, D = 21, bh = 7, n = 9, fh = 3.55, g = new Geo(9000), wm = (q) => main(q, L.STONE); plinth(g, W, D); arcade(g, W, bh, 5);
  wall(g, W, bh, n, fh, 8, { w: 1.55, h: 2.2, sill: 0.75, rec: 0.34, sl: 1, frame: 0.1 }, wm); flanks(g, W, D, bh, n, fh, { w: 1.5, h: 2.2, sill: 0.75, rec: 0.22, frame: 0.1, sp: 3.1 }, wm);
  const H = bh + n * fh; main(g, L.STONE, 1.04); for (let i = 0; i <= 8; i++) { const x = -W / 2 + 0.45 + ((W - 0.9) / 8) * i; g.box(x - 0.36, bh, 0, x + 0.36, H - fh + 0.2, 0.3, 'ZxX'); }
  own(g, TRIM, L.STONE); band(g, W, D, H - fh, 0.35, 0.34); cap(g, W, D, H, H + 1.3, wm); cornice(g, W, D, H + 1.1, 1.35, 0.95); roof(g, W, D, H + 1.3, 1.2); tank(g, -6, H + 0.1, -9);
  return [g, W, D, H + 1.3];
};
T.tugla = () => { // kırmızı tuğla, beyaz lentolar, yangın merdiveni
  const W = 16.5, D = 18, bh = 4.7, n = 5, fh = 3.35, g = new Geo(9000), wm = (q) => main(q, L.BRICK); plinth(g, W, D); shops(g, W, bh, 3);
  wall(g, W, bh, n, fh, 6, { w: 1.22, h: 2.05, sill: 0.72, rec: 0.24, sl: 1, li: 0.26, frame: 0.8, type: 0 }, wm); flanks(g, W, D, bh, n, fh, { w: 1.1, h: 1.9, sill: 0.8, rec: 0.16, frame: 0.8 }, wm);
  const H = bh + n * fh; cap(g, W, D, H, H + 1.2, wm); cornice(g, W, D, H + 1.05, 1.25, 0.8); roof(g, W, D, H + 1.2, 1.1); fireEscape(g, 2.6, bh + fh, n - 1, fh); tank(g, -4.2, H + 0.1, -7.5);
  return [g, W, D, H + 1.2];
};
T.kose = () => { // kuleli köşe yapısı
  const W = 19, D = 18, bh = 5.6, n = 5, fh = 3.5, g = new Geo(9000), wm = (q) => main(q, L.STONE); plinth(g, W, D); arcade(g, W, bh, 4, L.RUSTIC);
  wall(g, W, bh, n, fh, 6, { w: 1.35, h: 2.3, sill: 0.7, rec: 0.3, sl: 1, li: 0.3, frame: 0.1, arch: 2 }, wm); flanks(g, W, D, bh, n, fh, { w: 1.3, h: 2.1, sill: 0.8, rec: 0.2, frame: 0.1 }, wm);
  const H = bh + n * fh; cap(g, W, D, H, H + 1, wm); cornice(g, W, D, H + 0.9, 1.3); roof(g, W, D, H + 1, 0.9);
  for (const s of [-1, 1]) { const x = s * (W / 2 - 1.6), z = -1.4, R = 2.35; main(g, L.STONE, 1.02); g.lathe([[0.4, bh - 1.1], [R * 0.8, bh - 0.3], [R, bh + 0.2]], 18, x, 0, z); g.lathe([[R, bh + 0.2], [R, H + 3.4]], 18, x, 0, z);
    for (let k = 0; k <= n; k++) for (let i = 0; i < 5; i++) { const a = Math.PI * 0.5 + (i - 2) * 0.62, m = new THREE.Matrix4().makeRotationY(Math.PI / 2 - a).setPosition(x + Math.cos(a) * R, 0, z + Math.sin(a) * R); g.setXf(m); const ys = bh + k * fh + 0.75; pane(g, -0.42, ys, 0.42, ys + 2, 0.03, 0, 0.1, 0.9); own(g, TRIM, L.STONE); g.box(-0.55, ys - 0.12, -0.05, 0.55, ys, 0.12, 'ZYy'); g.box(-0.55, ys + 2, -0.05, 0.55, ys + 2.2, 0.1, 'Zy'); }
    g.setXf(null); own(g, TRIM, L.STONE); g.lathe([[R, H + 3.2], [R + 0.35, H + 3.4], [R + 0.35, H + 3.7], [R, H + 3.8]], 18, x, 0, z); own(g, [0.20, 0.36, 0.31], L.METAL, 0.12); g.lathe([[R, H + 3.8], [R * 0.97, H + 4.6], [R * 0.78, H + 5.7], [R * 0.42, H + 6.5], [0.12, H + 6.9], [0.09, H + 8.3], [0, H + 8.4]], 18, x, 0, z); }
  return [g, W, D, H + 1];
};
T.sinema = () => { // eski sinema: ışıklı saçak + dik neon tabela
  const W = 21, D = 24, bh = 6.4, n = 3, fh = 3.6, g = new Geo(6000), wm = (q) => main(q, L.BRICK); plinth(g, W, D);
  own(g, [0.09, 0.05, 0.045], L.STONE, 0.35); for (const [a, b] of [[-W / 2, -W / 2 + 1.3], [-4.2, -3.4], [3.4, 4.2], [W / 2 - 1.3, W / 2]]) strip(g, a, b, 0, bh); strip(g, -W / 2, W / 2, 3.7, bh); g.quad([-3.4, 0, 0], [-3.4, 0, -2], [-3.4, 3.7, -2], [-3.4, 3.7, 0]); g.quad([3.4, 0, -2], [3.4, 0, 0], [3.4, 3.7, 0], [3.4, 3.7, -2]);
  pane(g, -3.4, 0, 3.4, 3.7, -2, 50 / 255, 0.3, 0.8); pane(g, -W / 2 + 1.3, 0.6, -4.2, 3.7, -0.15, 50 / 255, 0.3); pane(g, 4.2, 0.6, W / 2 - 1.3, 3.7, -0.15, 50 / 255, 0.3); strip(g, -W / 2 + 1.3, -4.2, 0, 0.6); strip(g, 4.2, W / 2 - 1.3, 0, 0.6);
  wall(g, W, bh, n, fh, 5, { w: 2, h: 2.6, sill: 0.6, rec: 0.3, sl: 1, li: 0.3, frame: 0.1, arch: 2 }, wm); flanks(g, W, D, bh, n, fh, { w: 1.1, h: 1.8, sill: 0.9, rec: 0.16, frame: 0.1, sp: 5.5 }, wm);
  const H = bh + n * fh; cap(g, W, D, H, H + 2, wm); cornice(g, W, D, H + 1.8, 1.4, 1); roof(g, W, D, H + 2, 1.8);
  // saçak
  own(g, [0.42, 0.045, 0.035], L.METAL, 0.4); g.box(-7.5, 4.1, 0, 7.5, 5.9, 3.1, 'YxXZ'); own(g, [1, 0.80, 0.48], L.LIGHT, 0.12, 0.42); g.quad([-7.4, 4.09, 0], [7.4, 4.09, 0], [7.4, 4.09, 3], [-7.4, 4.09, 3]);
  g.setColor(1, 1, 1).setMat(L.SIGN, 60 / 255, 0, 0); g.quad([-7.1, 4.4, 3.13], [7.1, 4.4, 3.13], [7.1, 5.6, 3.13], [-7.1, 5.6, 3.13], [0, 0, 1, 1]); g.setMat(L.SIGN, 63 / 255, 0, 0); g.quad([-7.53, 4.4, 0.3], [-7.53, 4.4, 2.8], [-7.53, 5.6, 2.8], [-7.53, 5.6, 0.3], [0.3, 0, 0.7, 1]); g.quad([7.53, 4.4, 2.8], [7.53, 4.4, 0.3], [7.53, 5.6, 0.3], [7.53, 5.6, 2.8], [0.3, 0, 0.7, 1]);
  for (let i = 0; i < 40; i++) { const x = lerp(-7.4, 7.4, i / 39); own(g, [1, 0.72, 0.3], L.LIGHT, 0.4, 0.9); g.box(x - 0.05, 5.92, 3.08, x + 0.05, 6.02, 3.18, 'ZYxX'); g.box(x - 0.05, 3.98, 3.08, x + 0.05, 4.08, 3.18, 'Zy'); }
  own(g, [0.42, 0.045, 0.035], L.METAL, 0.4); g.box(-0.35, 7, 0.25, 0.35, 17.6, 2, 'ZxXYy'); own(g, [1, 0.25, 0.12], L.LIGHT, 0.25, 0.7); for (const x of [-0.37, 0.37]) { g.box(x - 0.02, 7.1, 1.9, x + 0.02, 17.5, 1.98, 'xXZ'); g.box(x - 0.02, 7.1, 0.3, x + 0.02, 17.5, 0.38, 'xXZ'); }
  neon(g, 'SİNEMA', 0.38, 16.4, 1.14, 1.42, 1.0);
  return [g, W, D, H + 2];
};
// Dik tabela harfleri: basit ışıklı çubuklar (iki yüz)
const GLY = { S: '0,2 1,2|0,2 0,1|0,1 1,1|1,1 1,0|1,0 0,0', İ: '.5,0 .5,1.5|.5,1.85 .5,2', N: '0,0 0,2|0,2 1,0|1,0 1,2', E: '0,0 0,2|0,2 1,2|0,1 .8,1|0,0 1,0', M: '0,0 0,2|0,2 .5,.9|.5,.9 1,2|1,2 1,0', A: '0,0 .5,2|.5,2 1,0|.2,.8 .8,.8', O: '0,0 0,2|0,2 1,2|1,2 1,0|1,0 0,0', T: '0,2 1,2|.5,2 .5,0', L: '0,2 0,0|0,0 1,0' };
function neon(g, txt, x, yTop, zc, step, w, col = [1, 0.86, 0.62]) {
  own(g, col, L.LIGHT, 0.3, 0.85); [...txt].forEach((ch, i) => { for (const s of (GLY[ch] || '').split('|')) { const [p, q] = s.split(' ').map((v) => v.split(',').map(Number)); for (const sd of [1, -1]) { const f = (v) => [sd * x, yTop - i * step + (v[1] / 2) * step * 0.72 - step * 0.72, zc - sd * (v[0] - 0.5) * w * 0.85]; g.rod(f(p), f(q), 0.055, 4); } } });
}
T.cumba = (vr = 0) => { // boyalı ahşap, cumbalı dar ev
  const W = vr ? 11.6 : 8.6, D = 16, bh = 4.3, n = 3, fh = 3.3, g = new Geo(6000), wm = (q) => main(q, L.SIDING); plinth(g, W, D);
  if (vr) shops(g, W, bh, 2, { awn: 0.8 }); else { wm(g); strip(g, -W / 2, -3.3, 0, bh); strip(g, -0.7, 0.9, 0, bh); strip(g, 2.3, W / 2, 0, bh); strip(g, -3.3, -0.7, 2.7, bh); strip(g, 0.9, 2.3, 3, bh); own(g, [0.7, 0.68, 0.62], L.SIDING); strip(g, -3.3, -0.7, 0, 2.7, -0.12); g.setMat(L.PLASTER, 0.3, 0, ACC).setColor(0.5, 0.5, 0.5); strip(g, 0.9, 2.3, 0, 2.3, -0.5); pane(g, 0.9, 2.3, 2.3, 3, -0.5, 50 / 255, 0.1, 0.6); reveal(g, 0.9, 0, 2.3, 3, 0.5); own(g, TRIM, L.PLASTER); g.box(0.6, 3, 0, 2.6, 3.25, 0.5, 'ZyxXY'); band0(g, W, bh, {}); }
  if (vr) { wall(g, W, bh, n, fh, 1, { w: 0.9, h: 2, sill: 0.7, rec: 0.14, sl: 1, li: 0.2 }, wm); bay(g, -3.2, 3.6, bh + 0.2, n, fh - 0.06, 0.95, wm); bay(g, 3.2, 3.6, bh + 0.2, n, fh - 0.06, 0.95, wm); }
  else { wm(g); strip(g, -W / 2, 0.75, bh, bh + n * fh); strip(g, 3.35, W / 2, bh, bh + n * fh); g.setXf(new THREE.Matrix4().makeTranslation(2.05, 0, 0)); wall(g, 2.6, bh, n, fh, 1, { w: 1.2, h: 2, sill: 0.7, rec: 0.14, sl: 1, li: 0.24 }, wm); g.setXf(null); bay(g, -1.75, 4, bh + 0.2, n, fh - 0.06, 1, wm); }
  flanks(g, W, D, bh, n, fh, { w: 0.9, h: 1.7, sill: 0.9, rec: 0.1, frame: 0.8, sp: 5 }, wm); const H = bh + n * fh; cap(g, W, D, H, H + 1, wm); cornice(g, W, D, H + 1, 1.15, 0.6); own(g, TRIM, L.PLASTER);
  if (!vr) { const i = g.nv; for (const p of [[-W / 2 + 0.6, H + 1.05], [W / 2 - 0.6, H + 1.05], [0, H + 2.7]]) g.vert(p[0], p[1], 0.1, 0, 0, 1, 0, 0); g.idx.push(i, i + 1, i + 2); g.quad([W / 2 - 0.6, H + 1.05, 0.1], [W / 2 - 0.6, H + 1.05, -2], [0, H + 2.7, -2], [0, H + 2.7, 0.1]); g.quad([-W / 2 + 0.6, H + 1.05, -2], [-W / 2 + 0.6, H + 1.05, 0.1], [0, H + 2.7, 0.1], [0, H + 2.7, -2]); }
  roof(g, W, D, H + 1, 0.8); return [g, W, D, H + 1];
};
T.cumba2 = () => T.cumba(1);
T.cam = () => { // cam kule
  const W = 23, D = 23, H = 66, g = new Geo(1500); plinth(g, W, D); own(g, [0.2, 0.2, 0.21], L.STONE, 0.3); for (let i = 0; i <= 6; i++) { const x = -W / 2 + 0.6 + ((W - 1.2) / 6) * i; g.box(x - 0.4, 0, -0.5, x + 0.4, 7, 0.2, 'ZxX'); } pane(g, -W / 2, 0, W / 2, 7, -0.5, 50 / 255, 0.1); g.box(-W / 2, 0, -D, W / 2, 7, -0.6, 'xXz');
  own(g, [0.30, 0.31, 0.32], L.METAL, 0.3); g.box(-W / 2 - 0.3, 7, -D, W / 2 + 0.3, 7.6, 0.3, 'ZxXyY'); g.setColor(1, 1, 1).setMat(L.CURTAIN, 0, 0, MAIN); g.box(-W / 2, 7.6, -D, W / 2, H, 0, 'ZxXz'); own(g, [0.25, 0.25, 0.26], L.METAL, 0.2); g.box(-W / 2 - 0.15, H, -D, W / 2 + 0.15, H + 1.4, 0.15, 'ZxXzY');
  for (let i = 0; i <= 5; i++) { const x = -W / 2 + (W / 5) * i; g.box(x - 0.12, 7.6, 0, x + 0.12, H + 1.4, 0.35, 'ZxX'); } own(g, IRON, L.METAL); g.rod([0, H + 1.4, -11], [0, H + 14, -11], 0.14, 5, 0.04); own(g, [1, 0.05, 0.03], L.LIGHT, 0.1, 0.8); g.box(-0.15, H + 14, -11.15, 0.15, H + 14.3, -10.85); return [g, W, D, H + 1.4];
};
T.deco = () => { // kademeli art deco kule
  const W = 21, D = 20, bh = 6.6, fh = 3.6, g = new Geo(9000), wm = (q) => main(q, L.PLASTER); plinth(g, W, D); arcade(g, W, bh, 3, L.STONE, [0.16, 0.15, 0.15]);
  wall(g, W, bh, 7, fh, 7, { w: 1.5, h: 2.7, sill: 0.45, rec: 0.38, frame: 0.1 }, wm); flanks(g, W, D, bh, 7, fh, { w: 1.4, h: 2.5, sill: 0.6, rec: 0.25, frame: 0.1 }, wm); let H = bh + 7 * fh; main(g, L.PLASTER, 1.06); for (let i = 0; i <= 7; i++) { const x = -W / 2 + 0.45 + ((W - 0.9) / 7) * i, h = i % 7 ? 1.4 : 0.5; g.box(x - 0.42, bh, 0, x + 0.42, H + h, 0.42, 'ZxXY'); g.box(x - 0.2, bh, 0.42, x + 0.2, H + h + 0.5, 0.6, 'ZxXY'); }
  cap(g, W, D, H, H + 0.8, wm); roof(g, W, D, H + 0.8, 0.7);
  for (const [w, d, k] of [[14, 14, 4], [8.5, 9, 2]]) { const z = -(D - d) / 2; g.setXf(new THREE.Matrix4().makeTranslation(0, 0, z)); wm(g); wall(g, w, H, k, fh, Math.round(w / 2.9), { w: 1.3, h: 2.5, sill: 0.5, rec: 0.3, frame: 0.1 }, wm); main(g, L.PLASTER); g.box(-w / 2, H, -d, w / 2, H + k * fh, 0, 'xXzY'); main(g, L.PLASTER, 1.06); const nb = Math.round(w / 2.9); for (let i = 0; i <= nb; i++) { const x = -w / 2 + 0.45 + ((w - 0.9) / nb) * i; g.box(x - 0.3, H, 0, x + 0.3, H + k * fh + 1, 0.3, 'ZxXY'); } H += k * fh; }
  g.setXf(null); own(g, [0.55, 0.42, 0.18], L.METAL, 0.6); g.lathe([[2.4, H], [2.0, H + 2.5], [0.9, H + 4.2], [0.22, H + 6], [0.05, H + 13]], 8, 0, 0, -10); return [g, W, D, bh + 7 * fh + 14];
};
T.otel = () => { // balkonlu otel
  const W = 22, D = 18, bh = 5.2, n = 6, fh = 3.3, g = new Geo(12000), wm = (q) => main(q, L.PLASTER); plinth(g, W, D); shops(g, W, bh, 4, { awn: 1, blade: 0 });
  wall(g, W, bh, n, fh, 7, { w: 1.5, h: 2.35, sill: 0.15, rec: 0.22, li: 0.18, frame: 0.8, type: 22 / 255 }, wm); flanks(g, W, D, bh, n, fh, { w: 1.1, h: 1.9, sill: 0.7, rec: 0.15, frame: 0.8 }, wm);
  const bw = (W - 0.9) / 7; for (let k = 0; k < n; k++) for (const i of [0, 2, 4, 6]) { const c = -W / 2 + 0.45 + bw * (i + 0.5); balcony(g, c - 1.25, c + 1.25, bh + k * fh + 0.12, 0.95); }
  const H = bh + n * fh; cap(g, W, D, H, H + 1, wm); cornice(g, W, D, H + 0.95, 1.2, 1.1); roof(g, W, D, H + 1, 0.9);
  own(g, [0.05, 0.07, 0.12], L.METAL, 0.3); g.box(5.35, 9, 0.2, 5.75, 16.4, 1.7, 'ZxXYy'); const m = new THREE.Matrix4().makeTranslation(5.55, 0, 0); g.setXf(m); neon(g, 'OTEL', 0.23, 15.9, 0.95, 1.65, 1.05, [0.35, 0.75, 1]); g.setXf(null); return [g, W, D, H + 1];
};
T.dukkan = () => { // iki katlı kemer pencereli çarşı yapısı
  const W = 14.5, D = 15, bh = 4.6, n = 2, fh = 3.7, g = new Geo(6000), wm = (q) => main(q, L.PLASTER); plinth(g, W, D); shops(g, W, bh, 3, { awn: 0.7 });
  wall(g, W, bh, n, fh, 5, { w: 1.5, h: 2.6, sill: 0.55, rec: 0.26, sl: 1, frame: 0.3, arch: 1 }, wm); flanks(g, W, D, bh, n, fh, { w: 1.1, h: 1.9, sill: 0.8, rec: 0.15, frame: 0.3 }, wm); const H = bh + n * fh; own(g, TRIM, L.PLASTER); band(g, W, D, bh + fh - 0.12, 0.22, 0.14); cap(g, W, D, H, H + 0.4, wm); hip(g, W, D, H + 0.4, 3, 0.7); return [g, W, D, H + 2];
};
T.beton = () => { // yetmişlerden beton blok
  const W = 20, D = 17, bh = 4.4, n = 7, fh = 3.1, g = new Geo(9000), wm = (q) => main(q, L.CONC); plinth(g, W, D); shops(g, W, bh, 4, { awn: 0.3, pil: [0.3, 0.3, 0.29] });
  wall(g, W, bh, n, fh, 5, { w: 3.1, h: 1.75, sill: 0.85, rec: 0.3, frame: 0.8, type: 0, ac: 1 }, wm); flanks(g, W, D, bh, n, fh, { w: 1.6, h: 1.5, sill: 0.95, rec: 0.2, frame: 0.8, sp: 5 }, wm);
  const bw = (W - 0.9) / 5; for (let k = 0; k < n; k++) for (const i of [1, 3]) { const c = -W / 2 + 0.45 + bw * (i + 0.5); balcony(g, c - 1.75, c + 1.75, bh + k * fh + 0.2, 1.2, true); }
  const H = bh + n * fh; cap(g, W, D, H, H + 1, wm); own(g, [0.5, 0.48, 0.45], L.CONC); band(g, W, D, H + 0.7, 0.35, 0.12); roof(g, W, D, H + 1, 0.9); return [g, W, D, H + 1];
};
T.apart = () => { // mansard çatılı apartman
  const W = 15.5, D = 16, bh = 4.8, n = 4, fh = 3.45, g = new Geo(9000), wm = (q) => main(q, L.PLASTER); plinth(g, W, D); shops(g, W, bh, 3, { awn: 0.6, pil: [0.6, 0.57, 0.5] });
  wall(g, W, bh, n, fh, 5, { w: 1.25, h: 2.5, sill: 0.2, rec: 0.24, li: 0.22, frame: 0.8, type: 22 / 255 }, wm); flanks(g, W, D, bh, n, fh, { w: 1.0, h: 1.9, sill: 0.7, rec: 0.15, frame: 0.8 }, wm); const bw = (W - 0.9) / 5;
  for (let k = 0; k < n; k++) for (let i = 0; i < 5; i++) { const c = -W / 2 + 0.45 + bw * (i + 0.5); balcony(g, c - 0.85, c + 0.85, bh + k * fh + 0.18, 0.38); }
  const H = bh + n * fh; cornice(g, W, D, H + 0.4, 1.1, 0.7); own(g, [0.17, 0.19, 0.22], L.ROOF); const y0 = H + 0.4, y1 = H + 3.3, a = W / 2, k = 1.1; g.quad([-a, y0, 0], [a, y0, 0], [a - k, y1, -k], [-a + k, y1, -k]); g.quad([a, y0, 0], [a, y0, -D], [a - k, y1, -D + k], [a - k, y1, -k]); g.quad([-a, y0, -D], [-a, y0, 0], [-a + k, y1, -k], [-a + k, y1, -D + k]); g.quad([a, y0, -D], [-a, y0, -D], [-a + k, y1, -D + k], [a - k, y1, -D + k]); g.quad([-a + k, y1, -k], [a - k, y1, -k], [a - k, y1, -D + k], [-a + k, y1, -D + k]);
  for (let i = 0; i < 5; i++) { const c = -W / 2 + 0.45 + bw * (i + 0.5); own(g, TRIM, L.PLASTER); g.box(c - 0.75, y0 + 0.3, -1.2, c + 0.75, y0 + 2.4, -0.05, 'ZxXY'); pane(g, c - 0.52, y0 + 0.5, c + 0.52, y0 + 2.1, -0.03, 0, 0.8); } own(g, [0.4, 0.2, 0.14], L.BRICK); g.box(a - 2.4, y1 - 0.6, -7, a - 1.2, y1 + 1.8, -5); return [g, W, D, y1];
};
T.depo = () => { // rıhtım ambarı
  const W = 25, D = 22, bh = 5.6, n = 2, fh = 3.8, g = new Geo(6000), wm = (q) => main(q, L.BRICK); plinth(g, W, D); arcade(g, W, bh, 5, L.BRICK);
  wall(g, W, bh, n, fh, 8, { w: 1.7, h: 2.5, sill: 0.6, rec: 0.3, sl: 1, frame: 0.1, arch: 1, type: 22 / 255 }, wm); flanks(g, W, D, bh, n, fh, { w: 1.5, h: 2.2, sill: 0.7, rec: 0.2, frame: 0.1 }, wm); const H = bh + n * fh; own(g, TRIM, L.STONE); band(g, W, D, bh + fh - 0.1, 0.2, 0.12); cap(g, W, D, H, H + 0.6, wm); hip(g, W, D, H + 0.6, 3.4, 0.6, [0.20, 0.20, 0.21]); return [g, W, D, H + 2.5];
};
T.ev = () => { // kiremit çatılı yamaç evi
  const W = 9.5, D = 12, bh = 3.4, n = 2, fh = 3.15, g = new Geo(4000), wm = (q) => main(q, L.PLASTER); plinth(g, W, D); wm(g); strip(g, -W / 2, -4, 0, bh); strip(g, -1.1, 0.4, 0, bh); strip(g, 1.6, 2.3, 0, bh); strip(g, 3.9, W / 2, 0, bh); strip(g, -4, -1.1, 2.5, bh); strip(g, 0.4, 1.6, 2.6, bh); strip(g, 2.3, 3.9, 0, 0.9); strip(g, 2.3, 3.9, 2.6, bh);
  own(g, [0.62, 0.60, 0.55], L.SIDING); strip(g, -4, -1.1, 0, 2.5, -0.15); g.setMat(L.PLASTER, 0.25, 0, ACC).setColor(0.7, 0.7, 0.7); strip(g, 0.4, 1.6, 0, 2.6, -0.25); pane(g, 2.3, 0.9, 3.9, 2.6, -0.16, 22 / 255, 0.8); own(g, TRIM, L.PLASTER); g.box(0.1, 2.7, 0, 1.9, 2.85, 0.9, 'ZyYxX');
  wall(g, W, bh, n, fh, 3, { w: 1.35, h: 1.75, sill: 0.8, rec: 0.18, sl: 1, frame: 0.8, type: 22 / 255 }, wm); flanks(g, W, D, bh, n, fh, { w: 1, h: 1.5, sill: 0.9, rec: 0.12, frame: 0.8, sp: 4 }, wm); balcony(g, -W / 2 + 0.6, -0.4, bh + fh + 0.1, 1.1); hip(g, W, D, bh + n * fh, 2.6, 0.55); own(g, [0.55, 0.5, 0.45], L.PLASTER); g.box(2.2, bh + n * fh + 0.6, -7, 3, bh + n * fh + 3.2, -6.2); return [g, W, D, bh + n * fh + 1.5];
};
T.uzak = () => { const W = 24, D = 24, H = 80, g = new Geo(300); g.setColor(1, 1, 1).setMat(L.FAR, 0, 0, MAIN); g.box(-W / 2, -20, -D, W / 2, H, 0, 'ZxXz'); g.box(-W / 2 + 4, H, -D + 4, W / 2 - 4, H + 9, -4, 'ZxXz'); own(g, [0.3, 0.3, 0.3], L.ROOF); g.box(-W / 2, H - 0.1, -D, W / 2, H, 0, 'Y'); g.box(-W / 2 + 4, H + 8.9, -D + 4, W / 2 - 4, H + 9, -4, 'Y'); return [g, W, D, H]; };
T.uzakcam = () => { const W = 26, D = 26, H = 100, g = new Geo(300); g.setColor(1, 1, 1).setMat(L.CURTAIN, 0, 0, MAIN); g.box(-W / 2, -20, -D, W / 2, H, 0, 'ZxXz'); own(g, [0.3, 0.3, 0.3], L.METAL); g.box(-W / 2, H - 0.1, -D, W / 2, H, 0, 'Y'); g.box(-3, H, -D + 6, 3, H + 7, -8); g.rod([0, H + 7, -13], [0, H + 26, -13], 0.3, 5, 0.06); return [g, W, D, H]; };

export function buildPrototypes() {
  const out = {}; for (const k in T) { const [g, W, D, H] = T[k](); out[k] = { geo: g.build(), W, D, H, tris: g.tris }; } return out;
}
export { M4, own, TRIM, DARK, IRON, neon };
