// Jant, lastik ve fren. Yerel eksen: z dışarı bakar (sol taraf), y yukarı. Merkez (0,0,0).
import { v3, lerp, clamp, sstep, rounded, TAU, DEG } from './math.js';
import { MAT as M, BONE as K, ring } from './geo.js';
import { frame, fr, fd, at, box, plate, lathe } from './prim.js';

const F0 = frame([0, 0, 0], [1, 0, 0], [0, 1, 0]);
// düz yüzeyli çokgen (yelpaze), sık bölünmüş
function facet(G, pts, o, sub = 1) {
  let n = [0, 0, 0]; const c = v3.mul(pts.reduce(v3.add, [0, 0, 0]), 1 / pts.length); for (let i = 0; i < pts.length; i++) n = v3.add(n, v3.cross(v3.sub(pts[i], c), v3.sub(pts[(i + 1) % pts.length], c))); n = v3.norm(n);
  const b = G.n; for (const p of pts) G.vert(p, n, p[0] * 4, p[1] * 4, o); for (let i = 1; i < pts.length - 1; i++) G.tri(b, b + i, b + i + 1, o.mat);
}
// iki çizgi arası şerit; normaller yumuşatılmadan
function strip(G, a, b, o, smoothN = false) {
  const n = a.length; let N = []; for (let i = 0; i < n - 1; i++) N.push(v3.norm(v3.add(v3.cross(v3.sub(a[i + 1], a[i]), v3.sub(b[i], a[i])), v3.cross(v3.sub(a[i + 1], b[i + 1]), v3.sub(b[i], b[i + 1])).map((v) => -v * -1))));
  N = []; for (let i = 0; i < n - 1; i++) { let q = v3.cross(v3.sub(a[i + 1], a[i]), v3.sub(b[i], a[i])); if (v3.len(q) < 1e-12) q = v3.cross(v3.sub(a[i + 1], b[i + 1]), v3.sub(b[i], b[i + 1])); N.push(v3.norm(q)); }
  for (let i = 0; i < n - 1; i++) { const n0 = smoothN && i ? v3.norm(v3.add(N[i - 1], N[i])) : N[i], n1 = smoothN && i < n - 2 ? v3.norm(v3.add(N[i], N[i + 1])) : N[i], v = G.n; G.vert(a[i], n0, 0, 0, o); G.vert(a[i + 1], n1, 0, 1, o); G.vert(b[i], n0, 1, 0, o); G.vert(b[i + 1], n1, 1, 1, o); G.tri(v, v + 1, v + 2, o.mat); G.tri(v + 1, v + 3, v + 2, o.mat); }
}
const rot = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; };

export const RR = 0.262; // jant yüzü yarıçapı (20")
export function wheel20(G) {
  const Rr = RR, bright = { mat: M.rim, bone: 0 }, dark = { mat: M.rim2, bone: 0 }, zr = 0.004;
  // kesit yükseklikleri: göbekte içeride, çembere doğru dışarı
  const zf = (r) => lerp(-0.021, zr, sstep(0.18, 0.95, r / Rr));
  for (let s = 0; s < 5; s++) {
    const A = s * TAU / 5 + 8 * DEG, P = (x, y, dz = 0) => rot([x * Rr, y * Rr, zf(Math.hypot(x, y) * Rr) + dz], A), pol = (a, r, dz = 0) => P(Math.sin(a * DEG) * r, Math.cos(a * DEG) * r, dz);
    const hw = 0.034, vy = 0.575, aL = -26, aR = 25, ro = 0.982, n = 9;
    const arcPts = Array.from({ length: n + 1 }, (_, i) => pol(lerp(aL, aR, i / n), ro)), ridge = P(0, vy, 0.0025), rO = pol(0, ro, 0.0028);
    // parlak yüz: kol + iki kanatlı kama
    const hL = P(-hw, 0.27), hR = P(hw, 0.27), vL = P(-hw, vy - 0.03), vR = P(hw, vy - 0.03), top = (l) => l.map((p) => p);
    facet(G, [hR, vR, vL, hL], bright);
    const left = arcPts.slice(0, n / 2 + 1 | 0), right = arcPts.slice((n / 2 | 0) + 1);
    facet(G, [vL, vR, rO, ...left.slice().reverse()], bright); facet(G, [vR, ...right.slice().reverse(), rO], bright);
    // pah çizgileri (kenar parıltısı) + yanaklar
    const Lt = [hL, vL, arcPts[0]], Lm = [P(-hw - 0.012, 0.265, -0.004), P(-hw - 0.013, vy - 0.020, -0.004), pol(aL - 0.9, ro, -0.004)], Lb = [P(-hw - 0.150, 0.315, -0.030), P(-hw - 0.165, vy + 0.045, -0.036), pol(aL - 6.5, 0.965, -0.034)], Ld = [P(-hw - 0.165, 0.32, -0.062), P(-hw - 0.185, vy + 0.06, -0.066), pol(aL - 8, 0.955, -0.064)];
    strip(G, Lt, Lm, bright); strip(G, Lm, Lb, dark); strip(G, Lb, Ld, dark);
    const Rt = [hR, vR, arcPts[n]], Rm = [P(hw + 0.010, 0.265, -0.0035), P(hw + 0.011, vy - 0.034, -0.0035), pol(aR + 0.8, ro, -0.0035)], Rb = [P(hw + 0.040, 0.29, -0.058), P(hw + 0.045, vy - 0.03, -0.062), pol(aR + 3.5, 0.96, -0.060)];
    strip(G, Rm, Rt, bright); strip(G, Rb, Rm, dark);
    // kol arkası (arka yüz kapansın)
    facet(G, [Ld[0], Rb[0], Rb[1], Ld[1]], dark); facet(G, [Ld[1], Rb[1], Rb[2], Ld[2]], dark);
    // kolun göbeğe bağlandığı ek yüz
    facet(G, [P(-0.20, 0.24, -0.026), P(0, 0.20, -0.006), P(-hw - 0.012, 0.265, -0.004), P(-hw - 0.150, 0.315, -0.030)], dark);
  }
  // göbek
  lathe(G, F0, [[0.0, -0.0195, 1], [0.0245, -0.0195], [0.0265, -0.0215, 1], [0.0265, -0.026, 1], [0.040, -0.0265], [0.058, -0.0275], [0.071, -0.031], [0.078, -0.044], [0.078, -0.09]], 60, dark, { flip: true, mats: [M.gloss, M.gloss, M.rim2] });
  lathe(G, F0, [[0.0265, -0.0212], [0.0285, -0.0205], [0.0300, -0.0215], [0.0300, -0.027]], 48, { mat: M.satin, bone: 0 }, { flip: true });
  for (let s = 0; s < 5; s++) { const a = (s * 72 + 8 + 40) * DEG, F = at(F0, Math.sin(-a) * 0.0572, Math.cos(-a) * 0.0572, -0.029); lathe(G, F, [[0.0128, 0.0015], [0.0118, -0.006, 1], [0, -0.006]], 14, { mat: M.gloss, bone: 0 }); lathe(G, F, [[0, 0.0135], [0.0045, 0.0128], [0.0062, 0.0105, 1], [0.0088, 0.0095, 1], [0.0088, -0.008]], 6, { mat: M.chrome, bone: 0 }, { flip: true }); }
  barrel(G, dark);
}
function barrel(G, dark) {
  const Rr = RR; lathe(G, F0, [[Rr * 0.984, 0.0035], [Rr * 1.004, 0.0062], [Rr * 1.018, 0.0045], [Rr * 1.024, -0.001], [Rr * 1.02, -0.006]], 96, { mat: M.rim2, bone: 0 }, { flip: true });
  lathe(G, F0, [[Rr * 0.984, 0.0035], [Rr * 0.972, -0.012], [Rr * 0.955, -0.030], [Rr * 0.94, -0.060], [Rr * 0.92, -0.12], [Rr * 0.925, -0.205], [Rr * 0.97, -0.222]], 72, { mat: M.rim2, bone: 0 });
}
// 18" ikinci jant: çatallı ince kollar, koyu kaburgalı ara yüzler
export function wheel18(G) {
  const Rr = RR * 0.90, bright = { mat: M.rim, bone: 0 }, dark = { mat: M.rim2, bone: 0 }, zf = (r) => lerp(-0.020, 0.003, sstep(0.18, 0.95, r / Rr));
  for (let s = 0; s < 5; s++) {
    const A = s * TAU / 5, P = (x, y, dz = 0) => rot([x * Rr, y * Rr, zf(Math.hypot(x, y) * Rr) + dz], A), pol = (a, r, dz = 0) => P(Math.sin(a * DEG) * r, Math.cos(a * DEG) * r, dz);
    // iki kol: biri dik, biri rüzgârgülü gibi eğik
    const arm = (p0, p1, p2, w0, w1) => { const mid = [p0, p1, p2], n = 2, sd = mid.map((p, i) => { const a = mid[Math.max(0, i - 1)], b = mid[Math.min(n, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return [y / l, -x / l]; }), w = [w0, (w0 + w1) / 2, w1]; const L = mid.map((p, i) => P(p[0] - sd[i][0] * w[i], p[1] - sd[i][1] * w[i])), R = mid.map((p, i) => P(p[0] + sd[i][0] * w[i], p[1] + sd[i][1] * w[i])), L2 = mid.map((p, i) => P(p[0] - sd[i][0] * (w[i] + 0.03), p[1] - sd[i][1] * (w[i] + 0.03), -0.045)), R2 = mid.map((p, i) => P(p[0] + sd[i][0] * (w[i] + 0.03), p[1] + sd[i][1] * (w[i] + 0.03), -0.045)); for (let i = 0; i < n; i++) facet(G, [R[i], R[i + 1], L[i + 1], L[i]], bright); strip(G, L, L2, dark); strip(G, R2, R, dark); };
    const q = (a, r) => [Math.sin(a * DEG) * r, Math.cos(a * DEG) * r];
    arm(q(-6, 0.24), q(-9, 0.60), q(-19, 0.985), 0.030, 0.034); arm(q(6, 0.24), q(13, 0.62), q(21, 0.985), 0.030, 0.034);
    // koyu tarak: kolların arasındaki kaburgalar
    for (let i = 0; i < 7; i++) { const r = 0.52 + i * 0.066, a0 = -8 - (r - 0.5) * 20, a1 = 11 + (r - 0.5) * 18, h = 0.017; facet(G, [pol(a1, r - h, -0.010), pol(a1, r + h, -0.010), pol(a0, r + h, -0.010), pol(a0, r - h, -0.010)], dark); strip(G, [pol(a0, r + h, -0.010), pol(a1, r + h, -0.010)], [pol(a0, r + h + 0.012, -0.03), pol(a1, r + h + 0.012, -0.03)].map((p) => p), dark); strip(G, [pol(a0, r - h - 0.012, -0.03), pol(a1, r - h - 0.012, -0.03)], [pol(a0, r - h, -0.010), pol(a1, r - h, -0.010)], dark); }
    facet(G, [pol(14, 0.46, -0.03), pol(22, 0.97, -0.03), pol(0, 0.98, -0.03), pol(-20, 0.97, -0.03), pol(-10, 0.46, -0.03)], dark);
  }
  lathe(G, F0, [[0.0, -0.0185, 1], [0.0245, -0.0185], [0.0265, -0.0205, 1], [0.0265, -0.025, 1], [0.045, -0.0245], [0.060, -0.0255], [0.071, -0.029], [0.076, -0.044], [0.076, -0.09]], 60, dark, { flip: true, mats: [M.gloss, M.gloss, M.rim2] });
  for (let s = 0; s < 5; s++) { const a = (s * 72 + 36) * DEG, F = at(F0, Math.sin(a) * 0.0572, Math.cos(a) * 0.0572, -0.027); lathe(G, F, [[0, 0.0135], [0.0045, 0.0128], [0.0062, 0.0105, 1], [0.0088, 0.0095, 1], [0.0088, -0.008]], 6, { mat: M.chrome, bone: 0 }, { flip: true }); }
  const k = 0.90; lathe(G, F0, [[Rr * 0.975, 0.002], [Rr * 1.004, 0.0052], [Rr * 1.024, 0.0045], [Rr * 1.030, -0.001], [Rr * 1.026, -0.006]], 96, { mat: M.rim, bone: 0 }, { flip: true });
  lathe(G, F0, [[Rr * 0.975, 0.002], [Rr * 0.965, -0.012], [Rr * 0.95, -0.030], [Rr * 0.94, -0.060], [Rr * 0.925, -0.12], [Rr * 0.93, -0.205], [Rr * 0.97, -0.222]], 72, { mat: M.rim2, bone: 0 });
}
export function tyre(G, rim = RR) {
  const r0 = rim * 1.015, R = 0.364, o = { mat: M.rubber, bone: 0 }, t = { mat: M.tire2, bone: 0 }, zc = -0.108, hw = 0.116;
  // yanak: jant kenarından omuza; üstünde ince kabartma halkalar
  const side = (s) => { const z = (d) => zc + s * d, h = R - r0; return [[r0 - 0.004, z(0.098)], [r0 + 0.004, z(0.1095)], [r0 + 0.010, z(0.1135)], [r0 + 0.0135, z(0.1130)], [r0 + h * 0.30, z(0.1200)], [r0 + h * 0.31, z(0.1212)], [r0 + h * 0.36, z(0.1214)], [r0 + h * 0.37, z(0.1203)], [r0 + h * 0.55, z(0.1195)], [r0 + h * 0.72, z(0.1160)], [r0 + h * 0.725, z(0.1172)], [r0 + h * 0.76, z(0.1163)], [r0 + h * 0.765, z(0.1150)], [r0 + h * 0.88, z(0.1090)], [R - 0.0052, z(0.1020)], [R - 0.0018, z(0.0960)]]; };
  lathe(G, F0, side(1), 96, o, { flip: true }); lathe(G, F0, side(-1), 48, o);
  const g = [[0.096, -0.0018], [0.088, -0.0006], [0.066, 0]], gr = 0.0068, tr = []; // sırt ve dört çevresel oluk
  const add = (z, r, s) => tr.push([R + r, zc + z, s]); add(0.096, -0.0018); add(0.088, -0.0004); for (const c of [0.056, 0.018, -0.018, -0.056]) { add(c + 0.0055, 0, 1); add(c + 0.0042, -gr, 1); add(c - 0.0042, -gr, 1); add(c - 0.0055, 0, 1); } add(-0.088, -0.0004); add(-0.096, -0.0018);
  lathe(G, F0, tr, 96, t, { flip: true });
}
export function brake(G, rear = false) { // disk + kaliper (kampana göbeği); jant arkasında
  const r = rear ? 0.152 : 0.165; lathe(G, F0, [[0.078, -0.062], [0.080, -0.066, 1], [r, -0.066, 1], [r, -0.076, 1], [0.09, -0.076], [0.088, -0.13]], 60, { mat: M.disc, bone: 0 }, { flip: true });
  lathe(G, F0, [[0.0, -0.052], [0.070, -0.054], [0.078, -0.062]], 40, { mat: M.disc, bone: 0 }, { flip: true });
  const sh = [[0, -0.100], [0.105, -0.100], [0.135, -0.0865], [0.150, -0.0865], [0.205, -0.0865], [0.208, -0.0885]]; lathe(G, F0, sh, 48, { mat: M.under, bone: 0 }, { flip: true }); lathe(G, F0, sh.map((p) => [p[0], p[1] - 0.003]), 48, { mat: M.under, bone: 0 }); // fren sacı: kolların arasından karşı taraf görünmesin
}
export function caliper(G, rear, bone, C) { // dönmez: gövde koordinatında (C merkez)
  const a = rear ? 25 : -8, F = frame(C, [Math.cos(a * DEG), Math.sin(a * DEG), 0], [-Math.sin(a * DEG), Math.cos(a * DEG), 0]), o = { mat: M.caliper, bone }, s = rear ? 1 : 1, x = 0.128;
  const sec = rounded([[0.10, -0.075, 0.012], [0.150, -0.070, 0.02], [0.178, -0.035, 0.03], [0.182, 0.035, 0.03], [0.150, 0.070, 0.02], [0.10, 0.075, 0.012]], 0.01, 0.01);
  plate(G, F, sec, -0.115, -0.050, 0.007, o, { h: 0.05, hb: 0.02, dome: (u, v) => 0.006 * (1 - (v / 0.075) ** 2) });
  box(G, at(F, 0.134, 0, -0.047), 0.010, 0.045, 0.004, 0.002, o);
}
