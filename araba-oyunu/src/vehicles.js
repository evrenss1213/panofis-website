// Trafik araçları ve nostaljik tramvay
import * as THREE from '../vendor/three.module.min.js';
import { Geo, clamp, lerp, sstep, TAU } from './util.js';
import { MAT, carMaterial, plateTexture } from './car.js';
import { L } from './cityshader.js';
import { own, neon } from './buildings.js';

const pl = (pts) => (x) => { let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++; const [a, b] = [pts[i], pts[i + 1]]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]))); };
const sm = (pts, w = 0.12) => { const f = pl(pts); return (x) => (f(x - w) + 2 * f(x) + f(x + w)) / 4; };

// l: arkadan öne (m). belt(l): gövde üst hattı, roof(l): tavan, hw(l): yarı genişlik
function shell(o) {
  const g = new Geo(9000), { len, belt, roof, hw, y0, glass, wheels, R } = o, N = o.n || 40, z = (l) => len / 2 - l, th = o.tumble ?? 0.17;
  const sec = (l) => { const w = hw(l), b = belt(l), t = Math.max(roof(l), b + 0.001), k = clamp((t - b) / 0.45), wg = w - 0.05 - 0.04 * k, wt = w - 0.05 - th * k - 0.02;
    return [[w * 0.93, y0 + 0.02], [w, y0 + 0.16], [w, lerp(y0, b, 0.62)], [w * 0.985, b - 0.05], [w - 0.06, b], [wg, b + 0.012 * k], [wt, t - 0.07 * k], [wt * 0.86, t - 0.012 * k], [0, t]]; };
  const S = []; for (let i = 0; i <= N; i++) S.push(sec((i / N) * len));
  const P = (i, j) => { const q = S[clamp(i, 0, N)][clamp(j, 0, 8)]; return [q[0], q[1], z((clamp(i, 0, N) / N) * len)]; };
  const Nn = (i, j) => { const a = P(i, j - 1), b = P(i, j + 1), c = P(i - 1, j), d = P(i + 1, j); const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2]; const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n) || 1; return n.map((v) => -v / l); };
  for (const s of [1, -1]) for (let i = 0; i < N; i++) for (let j = 0; j < 8; j++) {
    const l = ((i + 0.5) / N) * len, m = glass(l, j); let arch = 0; if (j < 3) for (const w of wheels) { const y = (P(i, j)[1] + P(i, j + 1)[1]) / 2; if (Math.hypot(l - w, y - R) < R + 0.045 && j < 2) arch = 1; }
    if (arch) { g.setColor(0.01, 0.01, 0.01).setMat(MAT.MATTE); } else if (m === 'g') g.setColor(0.012, 0.014, 0.018).setMat(MAT.GLASS); else if (m === 'k') g.setColor(0.02, 0.021, 0.022).setMat(MAT.GLOSS); else if (Array.isArray(m)) g.setColor(...m).setMat(MAT.PAINT, 0, 0, 1); else g.setColor(1, 1, 1).setMat(MAT.PAINT);
    const b = g.nv, C = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; for (const [a, c] of C) { const p = P(a, c), n = Nn(a, c), d = arch ? 0.10 : 0; g.vert((p[0] - d) * s, p[1], p[2], n[0] * s, n[1], n[2], 0, 0, 0.35 + 0.65 * sstep(0.15, 0.8, p[1])); }
    if (s > 0) g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); else g.idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  // burun ve kuyruk kapakları
  for (const [i, nz] of [[0, 1], [N, -1]]) { g.setColor(1, 1, 1).setMat(MAT.PAINT); const zz = z((i / N) * len), q = S[i]; for (let j = 0; j < 8; j++) { const a = q[j], c = q[j + 1], b = g.nv; for (const [x, y] of [[a[0], a[1]], [c[0], c[1]], [-c[0], c[1]], [-a[0], a[1]]]) g.vert(x, y, zz, 0, 0, nz, 0, 0, 0.35 + 0.65 * sstep(0.15, 0.8, y)); if (nz > 0) g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); else g.idx.push(b, b + 2, b + 1, b, b + 3, b + 2); } }
  // tekerlekler
  for (const l of wheels) for (const s of [1, -1]) { const x = hw(l) - 0.13; g.setXf(new THREE.Matrix4().makeRotationZ(-Math.PI / 2 * s).setPosition(x * s, R, z(l))); g.setColor(0.02, 0.02, 0.021).setMat(MAT.TIRE); g.lathe([[R * 0.62, 0.11], [R * 0.94, 0.12], [R, 0.09], [R, -0.1]], 18); g.setColor(0.14, 0.14, 0.15).setMat(MAT.RIM, 0, 0, 1); g.lathe([[R * 0.62, 0.11], [R * 0.55, 0.07], [R * 0.2, 0.05], [0, 0.06]], 14); g.setXf(null); }
  g.setColor(0.008, 0.008, 0.008).setMat(MAT.MATTE); const wm = hw(len / 2) - 0.02; g.quad([-wm, y0 + 0.02, -len / 2 + 0.2], [wm, y0 + 0.02, -len / 2 + 0.2], [wm, y0 + 0.02, len / 2 - 0.2], [-wm, y0 + 0.02, len / 2 - 0.2]);
  return { g, z };
}
const lamps = (g, z, len, w, yT, yH, tw = 0.36, th2 = 0.13) => { for (const s of [1, -1]) { const a = s > 0 ? w - tw : -w, b = s > 0 ? w : -w + tw; g.setColor(1, 0.03, 0.015).setMat(MAT.TAIL); g.box(a, yT, z(0) - 0.05, b, yT + th2, z(0) + 0.025, 'ZxXY'); g.setColor(1, 0.96, 0.88).setMat(MAT.HEAD); g.box(a, yH, z(len) - 0.025, b, yH + 0.12, z(len) + 0.05, 'zxXY'); }
  g.setColor(1, 1, 1).setMat(MAT.PLATE); g.quad([-0.24, 0.48, z(0) + 0.02], [0.24, 0.48, z(0) + 0.02], [0.24, 0.59, z(0) + 0.02], [-0.24, 0.59, z(0) + 0.02], [0, 0, 1, 1]); };

function sedan(taxi) {
  const len = 4.55, o = shell({ len, y0: 0.2, R: 0.32, wheels: [0.86, 3.62], hw: sm([[0, 0.78], [0.3, 0.88], [2.2, 0.9], [4.1, 0.86], [4.55, 0.66]]), belt: sm([[0, 0.86], [0.1, 0.94], [0.9, 0.97], [1.6, 0.95], [3.1, 0.92], [4.2, 0.74], [4.5, 0.6]]), roof: sm([[0, 0.8], [0.62, 0.95], [1.35, 1.40], [2.3, 1.45], [2.65, 1.41], [3.45, 0.92], [4.5, 0.55]], 0.08), glass: (l, j) => { if (j === 5) return l > 0.75 && l < 3.35 ? (Math.abs(l - 2.12) < 0.06 ? 'k' : 'g') : 0; if (j > 5) return (l > 0.68 && l < 1.32) || (l > 2.62 && l < 3.38) ? 'g' : 0; return j === 0 ? 'k' : 0; } });
  const { g, z } = o; lamps(g, z, len, 0.76, 0.66, 0.56); g.setColor(0.02, 0.02, 0.022).setMat(MAT.GLOSS); g.box(-0.5, 0.34, z(len) - 0.02, 0.5, 0.52, z(len) + 0.05, 'z');
  for (const s of [1, -1]) { g.setColor(1, 1, 1).setMat(MAT.PAINT); g.box(s > 0 ? 0.88 : -1.03, 0.94, z(3.02), s > 0 ? 1.03 : -0.88, 1.06, z(2.9)); }
  if (taxi) { g.setColor(1, 0.86, 0.5).setMat(MAT.HEAD); g.box(-0.24, 1.46, z(2.15), 0.24, 1.6, z(1.98)); g.setColor(0.93, 0.6, 0.03).setMat(MAT.PAINT, 0, 0, 1); for (const s of [1, -1]) for (let i = 0; i < 12; i++) if (i % 2) { const a = 0.95 + i * 0.2; g.quad(...(s > 0 ? [[0.914, 0.7, z(a)], [0.914, 0.7, z(a + 0.2)], [0.914, 0.8, z(a + 0.2)], [0.914, 0.8, z(a)]] : [[-0.914, 0.7, z(a + 0.2)], [-0.914, 0.7, z(a)], [-0.914, 0.8, z(a)], [-0.914, 0.8, z(a + 0.2)]])); } }
  return { g, len, w: 0.92, h: 1.45 };
}
function suv() {
  const len = 4.7, o = shell({ len, y0: 0.27, R: 0.37, wheels: [0.88, 3.72], tumble: 0.13, hw: sm([[0, 0.86], [0.2, 0.93], [2.2, 0.95], [4.2, 0.91], [4.7, 0.76]]), belt: sm([[0, 1.0], [0.2, 1.06], [2.5, 1.04], [3.4, 1.03], [4.4, 0.93], [4.7, 0.76]]), roof: sm([[0, 1.0], [0.12, 1.2], [0.5, 1.68], [1.2, 1.74], [2.7, 1.70], [3.5, 1.04], [4.7, 0.7]], 0.07), glass: (l, j) => { if (j === 5) return l > 0.45 && l < 3.4 ? (Math.abs(l - 2.3) < 0.07 || Math.abs(l - 1.2) < 0.07 ? 'k' : 'g') : 0; if (j > 5) return l < 0.42 || (l > 2.76 && l < 3.44) ? 'g' : 0; return j === 0 ? 'k' : 0; } });
  const { g, z } = o; lamps(g, z, len, 0.84, 0.86, 0.7, 0.3, 0.2); g.setColor(0.02, 0.02, 0.022).setMat(MAT.GLOSS); g.box(-0.55, 0.45, z(len) - 0.02, 0.55, 0.74, z(len) + 0.05, 'z'); g.setColor(0.03, 0.03, 0.03).setMat(MAT.GLOSS); for (const s of [0.68, -0.68]) g.rod([s, 1.78, z(0.7)], [s, 1.76, z(2.6)], 0.025, 5); return { g, len, w: 0.97, h: 1.74 };
}
function dolmus() { // sarı-lacivert minibüs
  const B = [0.03, 0.08, 0.26], len = 5.7, o = shell({ len, y0: 0.26, R: 0.35, wheels: [1.05, 4.55], tumble: 0.1, n: 44, hw: sm([[0, 0.96], [0.15, 1.0], [4.6, 1.0], [5.4, 0.94], [5.7, 0.8]]), belt: sm([[0, 1.18], [4.4, 1.18], [5.1, 1.1], [5.7, 0.9]]), roof: sm([[0, 2.2], [0.1, 2.34], [0.5, 2.42], [4.2, 2.38], [4.6, 2.2], [5.35, 1.12], [5.7, 0.85]], 0.06), glass: (l, j) => { if (j === 5) return l > 0.25 && l < 5.1 ? ((l * 1.02) % 1.1 < 0.1 ? 0 : 'g') : 0; if (j > 5) return l > 4.36 && l < 5.3 ? 'g' : 0; return j === 0 ? 'k' : j === 2 ? B : 0; } });
  const { g, z } = o; lamps(g, z, len, 0.92, 0.9, 0.66, 0.16, 0.34); g.setColor(0.012, 0.014, 0.018).setMat(MAT.GLASS); g.box(-0.8, 1.25, z(0) - 0.02, 0.8, 2.05, z(0) + 0.02, 'Z'); g.setColor(1, 0.75, 0.3).setMat(MAT.HEAD); g.box(-0.5, 2.36, z(4.3), 0.5, 2.56, z(4.2)); return { g, len, w: 1.02, h: 2.42 };
}
function bus() {
  const len = 11.4, o = shell({ len, y0: 0.32, R: 0.48, wheels: [2.6, 8.7], tumble: 0.03, n: 60, hw: sm([[0, 1.2], [0.2, 1.25], [11.1, 1.25], [11.4, 1.18]], 0.06), belt: pl([[0, 1.3], [11.4, 1.24]]), roof: sm([[0, 2.96], [0.25, 3.08], [11, 3.08], [11.4, 2.94]], 0.1), glass: (l, j) => { if (j === 5) return (l * 0.98) % 1.62 < 0.12 ? 'k' : 'g'; return j === 0 ? 'k' : j > 5 ? [0.72, 0.70, 0.66] : 0; } });
  const { g, z } = o; lamps(g, z, len, 1.15, 0.8, 0.66, 0.2, 0.4); g.setColor(0.012, 0.014, 0.018).setMat(MAT.GLASS); g.box(-1.08, 1.45, z(0) - 0.02, 1.08, 2.6, z(0) + 0.03, 'Z'); g.box(-1.12, 1.0, z(len) - 0.04, 1.12, 2.62, z(len) + 0.02, 'z'); g.setColor(1, 0.62, 0.12).setMat(MAT.HEAD); g.box(-0.8, 2.68, z(len) - 0.05, 0.8, 2.92, z(len), 'z'); g.box(-0.45, 2.7, z(0), 0.45, 2.9, z(0) + 0.04, 'Z'); g.setColor(0.2, 0.2, 0.2).setMat(MAT.MATTE); g.box(-0.9, 3.05, z(8.5), 0.9, 3.3, z(6)); g.box(-0.9, 3.05, z(4), 0.9, 3.28, z(1.6)); return { g, len, w: 1.27, h: 3.08 };
}
// Kırmızı nostaljik tramvay (şehir gölgelendiricisi). Yerel z: boyuna, +z arka
export function tramGeo() {
  const g = new Geo(5000), Lh = 4.4, W = 1.12, RED = [0.44, 0.035, 0.028], CR = [0.74, 0.66, 0.50], GOLD = [0.62, 0.42, 0.10];
  const wallRow = (y0, y1, c, lay = L.METAL, gl = 0.55, p = 0) => { own(g, c, lay, gl); const e = 0.45, w = W + p, l = Lh + p, C = [[w, -l + e], [w, l - e], [w - e, l], [-w + e, l], [-w, l - e], [-w, -l + e], [-w + e, -l], [w - e, -l]]; for (let i = 0; i < 8; i++) { const a = C[(i + 1) % 8], b = C[i]; g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); } return C; };
  wallRow(0.42, 1.36, RED); wallRow(1.36, 1.44, GOLD, L.METAL, 0.6, 0.02); wallRow(1.44, 1.52, CR); wallRow(2.42, 2.78, CR); wallRow(0.36, 0.44, GOLD, L.METAL, 0.6, 0.03); wallRow(2.76, 2.84, RED, L.METAL, 0.5, 0.09); own(g, [0.04, 0.04, 0.04], L.METAL); wallRow(0.12, 0.38, [0.03, 0.03, 0.03], L.METAL, 0, -0.12);
  // pencereler + dikmeler
  const seed = 0.4; for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const a = -Lh + 0.45 + i * ((2 * Lh - 0.9) / 7), b = a + (2 * Lh - 0.9) / 7; g.setColor((b - a) / 16, 0.9 / 16, 0.8).setMat(L.GLASS, 0, 0, 0.93); if (s > 0) g.quad([W - 0.01, 1.52, b], [W - 0.01, 1.52, a], [W - 0.01, 2.42, a], [W - 0.01, 2.42, b], [0, 0, 1, 1]); else g.quad([-W + 0.01, 1.52, a], [-W + 0.01, 1.52, b], [-W + 0.01, 2.42, b], [-W + 0.01, 2.42, a], [0, 0, 1, 1]); own(g, CR, L.METAL, 0.4); g.box(s * W - 0.03, 1.5, a - 0.04, s * W + 0.03, 2.44, a + 0.04, 'xXzZ'); }
  for (const s of [1, -1]) { const z = s * Lh, e = 0.45; g.setColor(1.3 / 16, 0.9 / 16, 0.8).setMat(L.GLASS, 22 / 255, 0, 0.5); const q = (a, b) => (s > 0 ? g.quad([a[0], 1.52, a[1]], [b[0], 1.52, b[1]], [b[0], 2.42, b[1]], [a[0], 2.42, a[1]], [0, 0, 1, 1]) : g.quad([b[0], 1.52, b[1]], [a[0], 1.52, a[1]], [a[0], 2.42, a[1]], [b[0], 2.42, b[1]], [0, 0, 1, 1])); q([-W + e, z], [W - e, z]); g.setColor(0.6 / 16, 0.9 / 16, 0.8).setMat(L.GLASS, 0, 0, 0.7); q([W - e, z], [W, z - s * e]); q([-W, z - s * e], [-W + e, z]); own(g, CR, L.METAL, 0.4); for (const x of [-W + e, W - e]) g.box(x - 0.035, 1.5, z - 0.03, x + 0.035, 2.44, z + 0.04);
    own(g, [1, 0.86, 0.6], L.LIGHT, 0.7, 1); g.setXf(new THREE.Matrix4().makeRotationX(s * Math.PI / 2).setPosition(0, 1.02, z)); g.lathe([[0.17, 0.05], [0.15, 0.09], [0, 0.10]], 14); own(g, GOLD, L.METAL, 0.6); g.lathe([[0.2, 0], [0.2, 0.08], [0.17, 0.09]], 14); g.setXf(null); own(g, [0.05, 0.05, 0.05], L.METAL, 0.3); g.box(-0.75, 0.3, z - 0.1, 0.75, 0.46, z + s * 0.28 + (s > 0 ? 0 : 0)); g.setColor(1, 1, 1).setMat(L.SIGN, 63 / 255, 0, 0); if (s > 0) g.quad([-0.55, 2.86, z - 0.1], [0.55, 2.86, z - 0.1], [0.55, 3.1, z - 0.1], [-0.55, 3.1, z - 0.1], [0.3, 0, 0.7, 1]); else g.quad([0.55, 2.86, z + 0.1], [-0.55, 2.86, z + 0.1], [-0.55, 3.1, z + 0.1], [0.55, 3.1, z + 0.1], [0.3, 0, 0.7, 1]); }
  // tavan: yuvarlatılmış + fenerlik
  own(g, [0.30, 0.28, 0.25], L.METAL, 0.2); const n = 8; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, P = (t, z) => [Math.cos(t) * (W + 0.05), 2.82 + Math.sin(t) * 0.3, z]; g.quad(P(a, Lh), P(a, -Lh), P(b, -Lh), P(b, Lh)); } own(g, CR, L.METAL, 0.3); g.box(-0.55, 3.05, -3.4, 0.55, 3.34, 3.4, 'xXyYzZ'); own(g, [0.05, 0.05, 0.05], L.METAL); g.rod([0, 3.34, 0.4], [0, 4.5, -0.7], 0.03, 5); g.rod([0, 4.5, -0.7], [0, 5.72, 0.3], 0.025, 5); g.rod([-0.7, 5.72, 0.3], [0.7, 5.72, 0.3], 0.025, 5);
  own(g, GOLD, L.METAL, 0.6); return g;
}

export const VEH = { sedan: sedan(false), taxi: sedan(true), suv: suv(), dolmus: dolmus(), bus: bus() };
export const PAINTS = { sedan: [[0.55, 0.56, 0.57], [0.035, 0.036, 0.04], [0.28, 0.03, 0.03], [0.05, 0.10, 0.22], [0.62, 0.60, 0.55], [0.18, 0.19, 0.20]], taxi: [[0.03, 0.42, 0.42]], suv: [[0.05, 0.055, 0.06], [0.5, 0.5, 0.5], [0.10, 0.14, 0.10], [0.36, 0.30, 0.22]], dolmus: [[0.86, 0.52, 0.03]], bus: [[0.62, 0.05, 0.04], [0.05, 0.22, 0.42]] };
export function vehicleMaterial() { return carMaterial({ tPlate: { value: plateTexture('34 KRF 07') }, uHeat: { value: 0 }, uDirt: { value: 0.3 }, uTrF: { value: new THREE.Vector3(0, 0, -1) }, uTrR: { value: new THREE.Vector3(1, 0, 0) }, uCarSt: { value: new THREE.Vector2() } }, { INST: 1 }); }
