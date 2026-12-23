// Kaput altı: koruma kapağı, ön travers, doldurma ağızları, göğüs sacı; kaputun iç yüzü. Bagaj kapağı amortisörleri ve kaliperler.
import { v3, lerp, rounded, sstep, TAU, DEG } from './math.js';
import { MAT as M, BONE as K, panel, sweep, inset, ring, rrect } from './geo.js';
import { S, CH } from './surface.js';
import { frame, fr, at, box, plate, lathe, text } from './prim.js';
import { rbx } from './soft.js';
import { caliper } from './wheel.js';
import { RIG0 } from './rig.js';

export function bay(G, X) {
  const o = (mat, ao = 1, bone = 0) => ({ mat, bone, grp: bone, ao, ao2: 0.05 * ao }), UPF = (x, y, z, sl = 0) => frame([x, y, z], [0, 0, 1], [1, sl, 0]); // z yukarı
  // tava ve yanlar
  const m = G.mark(); plate(G, UPF(0.70, 0.800, 0, 0.05), [[0, -0.52], [0.66, -0.52], [0.70, -0.30], [0.62, 0.00], [0.62, 0.42], [0, 0.50]], 0, 0, 0, o(M.liner, 0.5), { h: 0.12, hb: 0.06, sides: false });
  G.grid(14, 3, (a, b) => { const x = lerp(0.27, 1.24, a), z = lerp(Math.min(0.640, 0.60 + 0.04 * sstep(0.27, 0.4, x)), 0.742 - 0.105 * sstep(0.52, 0.24, x), b), y = lerp(0.800, 0.925 + 0.11 * sstep(0.2, 1.2, x), b ** 0.6); return [[x, y, z], a, b]; }, o(M.plastic, 0.7), false, true);
  G.grid(3, 8, (a, b) => { const z = lerp(0, 0.72, b); return [[lerp(1.205, 1.150, a) - 0.04 * (z / 0.72) ** 2 * 0, lerp(1.045, 0.78, a), z], a, z]; }, o(M.liner, 0.6), false, false);
  // ön travers kapağı
  plate(G, UPF(0.262, 0.912, 0, 0.10), rounded([[0, -0.085], [0.42, -0.070], [0.600, -0.020, 0.03], [0.640, 0.060, 0.03], [0.50, 0.075, 0.02], [0, 0.075]], 0, 0.02, true), -0.02, 0.004, 0.003, o(M.plastic), { h: 0.06, hb: 0.03 }); for (const z of [0.12, 0.30, 0.48]) lathe(G, UPF(0.215 + (z > 0.4 ? 0.02 : 0), 0.9120, z, 0.10), [[0.0095, 0.003], [0.0090, 0.0065], [0.0065, 0.0075, 1], [0, 0.0070]], 14, o(M.gloss));
  // amortisör kulesi
  lathe(G, UPF(0.955, 0.930, 0.560), [[0.085, -0.10], [0.082, -0.004], [0.070, 0.004], [0.030, 0.006, 1], [0.028, 0.014], [0.018, 0.018], [0, 0.018]], 26, o(M.plastic, 0.8)); for (let i = 0; i < 3; i++) lathe(G, UPF(0.955 + Math.cos(i * 2.094) * 0.055, 0.935, 0.560 + Math.sin(i * 2.094) * 0.055), [[0.0075, 0], [0.0072, 0.007], [0.005, 0.009], [0, 0.009]], 8, o(M.metal));
  // kaput iç sacı
  const hd = X.hood.map((p) => [p[0], p[1]]); panel(G, S, 'T', inset(hd, 0.020).map((p) => [p[0], Math.max(0, p[1])]), [], { h: 0.07, hb: 0.03, lev: (x, z) => -0.024, mat: M.paint, bone: K.hood, grp: K.hood, flip: true, seam: [[[-1, 0], [6, 0]]], ao: 0.9, ao2: 0.05 });
  const pad = rounded([[0.360, -0.05], [0.360, 0.44, 0.05], [0.52, 0.56, 0.06], [0.98, 0.56, 0.06], [1.02, 0.40, 0.06], [1.02, -0.05]], 0, 0.02, false); panel(G, S, 'T', [[0.360, 0], ...pad.slice(1, -1), [1.02, 0]], [], { h: 0.06, hb: 0.03, lev: -0.030, mat: M.felt, bone: K.hood, grp: K.hood, flip: true, seam: [[[-1, 0], [6, 0]]], hem: [[-0.006, 0.004]], ao: 0.9, ao2: 0.05 });
  // kapak amortisörü
  { const { from: a, to: b } = RIG0.strL, d = v3.sub(b, a), L = v3.len(d), F = frame(a, v3.norm(v3.cross(d, [0, 0, 1])), v3.norm(v3.cross(d, v3.cross(d, [0, 0, 1])))), Z = v3.dot(F.z, d) > 0 ? F : frame(a, F.y, F.x), e = o(M.gloss, 0.8, K.strL); lathe(G, Z, [[0, 0], [0.0125, 0.0002, 1], [0.0128, L * 0.66], [0.0110, L * 0.675, 1], [0.0062, L * 0.676]], 16, e); lathe(G, Z, [[0.0060, L * 0.67], [0.0060, L * 0.985], [0, L]], 12, o(M.chrome, 0.8, K.strL)); for (const [q, bn] of [[a, 0], [b, K.gate]]) box(G, frame(q, [1, 0, 0]), 0.013, 0.013, 0.012, 0.004, o(M.metal, 0.8, bn)); }
  caliper(G, false, K.kFL, [0.935, 0.364, 0.905]); caliper(G, true, 0, [3.615, 0.364, 0.905]);
  G.mirror(m);
  // orta koruma kapağı ve ayrıntılar (tek)
  const C = UPF(0.640, 0.905, 0, 0.075); plate(G, C, rounded([[-0.50, -0.265, 0.05], [0.50, -0.265, 0.05], [0.520, 0.10, 0.06], [0.42, 0.330, 0.06], [-0.42, 0.330, 0.06], [-0.520, 0.10, 0.06]], 0, 0.015), -0.06, 0.012, 0.010, o(M.plastic), { h: 0.06, hb: 0.03, dome: (a, b) => 0.022 * (1 - (a / 0.55) ** 2) });
  plate(G, at(C, 0, 0.015, 0.028), rounded([[-0.27, -0.175, 0.03], [0.27, -0.175, 0.03], [0.30, 0.155, 0.04], [-0.30, 0.155, 0.04]], 0, 0.01), -0.01, 0.012, 0.006, o(M.gloss), { h: 0.05, hb: 0.025, dome: (a, b) => 0.010 * (1 - (a / 0.32) ** 2) }); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) rbx(G, at(C, s * 0.175, -0.10 + i * 0.045, 0.0465 - 0.003), [0.060, 0.0065, 0.004], 0.0035, [2, 1, 1], o(M.plastic));
  text(G, at(C, 0, 0.020, 0.0498, [-1, 0, 0], [0, -1, 0]), 'eVX', 0.050, o(M.satin), { w: 0.20, d: 0.0025, gap: 0.12, sx: 1.25, r: 0.0006 });
  { const B = UPF(0.560, 0.930, 0.575, 0.05); plate(G, B, rounded([[-0.075, -0.115, 0.012], [0.055, -0.115, 0.012], [0.055, 0.115, 0.012], [-0.075, 0.115, 0.012]], 0, 0.008), -0.10, 0.004, 0.004, o(M.plastic), { h: 0.05, hb: 0.03 }); rbx(G, at(B, -0.045, 0.085, 0.012), [0.022, 0.018, 0.012], 0.005, [1, 1, 1], o(M.red)); box(G, at(B, 0.030, -0.085, 0.010), 0.014, 0.014, 0.008, 0.003, o(M.metal)); }
  for (const [x, z, mt] of [[0.330, 0.560, M.plastic], [0.455, -0.575, M.plastic]]) { const B = UPF(x, 0.925, z, 0.05); lathe(G, B, [[0.036, -0.06], [0.036, 0.000], [0.034, 0.004, 1], [0.030, 0.004], [0.030, 0.020], [0.027, 0.024, 1], [0, 0.024]], 28, o(mt)); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; box(G, at(B, Math.cos(a) * 0.030, Math.sin(a) * 0.030, 0.012, [Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0]), 0.002, 0.0025, 0.007, 0.001, o(mt)); } }
  { const B = UPF(0.640, 0.935, -0.575, 0.05); plate(G, B, rounded([[-0.065, -0.10, 0.012], [0.070, -0.10, 0.012], [0.070, 0.12, 0.012], [-0.065, 0.12, 0.012]], 0, 0.008), -0.10, 0.006, 0.005, o(M.plastic), { h: 0.05, hb: 0.03 }); for (const v of [-0.06, 0.0, 0.06]) box(G, at(B, 0, v, 0.0068), 0.045, 0.0025, 0.0012, 0.0008, o(M.gloss)); }
  for (const s of [-1, 1]) { const p = [[0.38, 0.905, 0.46 * s], [0.42, 0.925, 0.50 * s], [0.62, 0.930, 0.505 * s], [0.86, 0.955, 0.49 * s], [1.08, 0.970, 0.42 * s]]; sweep(G, p.flatMap((q, i) => (i < p.length - 1 ? Array.from({ length: 6 }, (_, k) => v3.lerp(q, p[i + 1], k / 6)) : [q])), () => ring(0.0095, 10), o(M.orange, 0.9)); }
  box(G, frame([0.205, 0.925, 0], [1, 0.1, 0]), 0.030, 0.007, 0.040, 0.004, o(M.metal)); sweep(G, [[0.200, 0.955, -0.018], [0.200, 0.932, -0.018], [0.200, 0.932, 0.018], [0.200, 0.955, 0.018]], () => ring(0.004, 8), { mat: M.metal, bone: K.hood, ao: 0.8, ao2: 0.05 });
}
