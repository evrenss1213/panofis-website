// Arka yüz, ön/arka/tavan camları, silecekler, kaput tutamakları, alt gövde.
import { v3, lerp, clamp, sstep, rounded, inside, area2, DEG, TAU } from './math.js';
import { MAT as M, BONE as K, panel, sweep, inset, loop, rrect, ring, meet, sub } from './geo.js';
import { S, UP, LOW, CH, push, surf, yB, roof, WS } from './surface.js';
import { frame, fr, fd, at, box, plate, lathe, loft, text } from './prim.js';
import { LN, smooth, to, conv, cat, rev, cut, cre, ext, T3 } from './body.js';

const SE = [[0, -1], [0, 2]], rect = (a, b, c, d, r = 0, h = 0.006) => (r ? rounded([[a, b, r], [c, b, r], [c, d, r], [a, d, r]], 0, h) : [[a, b], [c, b], [c, d], [a, d]]);
export function rear(G, X, Q = 1) {
  const m0 = G.mark(), h = 0.03 / Q, RW = (l) => to('RW', l), P = (o, hol, lev, mat, hem = [], e = {}) => panel(G, S, 'RW', o, hol, { h, hb: 0.016 / Q, lev, mat, bone: 0, hem, seam: [SE], ...e });
  // ---- stop lambası: siyah gövde, iki öbek üçlü dikey çubuk, arada ince yatay çizgi
  const lp = X.lampR; X.lp = lp; P(inset(lp, -0.002), [], -0.030, M.housing); P(inset(lp, 0.0022), [], 0.0004, M.gTail, [[0.0008, 0.0005], [0.006, 0.0008]], { h: 0.025 });
  const s0 = 0.787, dw = 0.0405, bars = (y0, y1, lo) => { for (let i = 0; i < 3; i++) { const a = s0 + i * (dw + 0.0035), b = a + dw - 0.0015, dy = (k) => (lo ? 0.030 * Math.max(0, k - 1.35) ** 1.4 : 0); const q = lo ? [[a, y0 + 0.004 + dy(i), 0.010], [b, y0 + 0.004 + dy(i + 1), 0.010], [b, y1, 0.012], [a, y1, 0.006]] : [[a, y0, 0.004], [b, y0, 0.004], [b, y1 - 0.002 * i, 0.014], [a, y1 - 0.002 * i, 0.006]];
    const l = rounded(q, 0, 0.004); P(l, [], (u, v) => -0.0145 + 0.0055 * Math.sqrt(Math.max(0, 1 - ((u - (a + b) / 2) / (dw * 0.52)) ** 2)), M.tail, [[0.001, 0.0004], [0.016, 0.0015]], { h: 0.011, hb: 0.0085, grp: i, uv: (u, v) => [(u - a) / dw, (v - y0) / (y1 - y0)] }); } };
  bars(0.986, 1.0905, false); bars(0.786, 0.9385, true);
  P(rounded([[s0 - 0.002, 0.9465, 0.003], [s0 + 0.130, 0.9465, 0.003], [s0 + 0.130, 0.9755, 0.003], [s0 - 0.002, 0.9755, 0.003]], 0, 0.004), [], -0.0085, M.turn, [[0.001, 0.0006], [0.016, 0.001]], { h: 0.014, hb: 0.01, grp: 3, uv: (u, v) => [(u - s0) / 0.13, (v - 0.9465) / 0.029] });
  for (let i = 0; i < 6; i++) P(rect(0.945 + i * 0.026, 1.078, 0.950 + i * 0.026, 1.104), [], -0.016, M.gloss, [[0.012, 0]], { h: 0.05 });
  // ---- alt tampon: siyah kaplama, saten yamuk çerçeve, tırtıklı panel, gümüş koruma
  const clR = T3('clR', 'RW'), arR = RW(LN.arRo.filter((p) => p[0] > 4.12 && p[1] < 0.53).map((p) => S.lift('S', p[0], p[1]))), hemC = [[0.002, 0.0008], [0.006, 0.0016], [0.030, 0.002]];
  const legO = smooth(RW([[4.700, 0.655, 0.48], [4.692, 0.645, 0.585], [4.672, 0.600, 0.655], [4.625, 0.490, 0.712], [4.557, 0.385, 0.752]]), 0.012), legI = smooth(RW([[4.700, 0.602, 0.44], [4.690, 0.590, 0.535], [4.664, 0.545, 0.592], [4.632, 0.450, 0.645], [4.585, 0.370, 0.688]]), 0.012);
  const topO = [[0, 0.6545], [0.2, 0.6545], [0.46, 0.6545]], topI = [[0, 0.6015], [0.2, 0.6015], [0.42, 0.6015]];
  P(cat([[0, 0.655], ...legO], [[legO[legO.length - 1][0] + 0.02, 0.33]], arR.slice(-1).map((p) => [p[0], 0.33]), [[arR[arR.length - 1][0], 0.262]].concat(rev(arR)), clR.slice(1, -24)), [], 0.002, M.plastic, hemC, { gap: 0.0005 });
  const lvF = (u, v) => 0.016 * (1 - sstep(0.62, 0.86, u) * 0.75);
  P(cat(topI, legI, rev(legO), rev(topO)), [], lvF, M.gun, [[0.002, 0.0006], [0.007, 0.0022], [0.036, 0.004]], { h: 0.016, hb: 0.013 });
  const inn = cat(topI, legI, [[legI[legI.length - 1][0] - 0.05, 0.365], [0.52, 0.360], [0, 0.355]]); P(inn, [], -0.014, M.plastic, [], { h: 0.05 });
  P(rounded([[-0.1, 0.505], [0.465, 0.505, 0.012], [0.485, 0.520, 0.01], [0.458, 0.583, 0.012], [-0.1, 0.583]], 0, 0.006).map((p) => [Math.max(0, p[0]), p[1]]), [], -0.006, M.plastic, [[0.0015, 0.001], [0.01, 0.002]], { hb: 0.02 });
  for (let i = 0; i < 6; i++) { const y = 0.514 + i * 0.0118; P(rect(0, y, 0.470 - i * 0.002, y + 0.0045), [], -0.0025, M.plastic, [[0.0008, 0.0006], [0.004, 0.001]], { h: 0.06, hb: 0.03 }); }
  const sk = [[0, 0.470], [0.27, 0.470], [0.30, 0.452], [0.42, 0.452], [0.452, 0.470], [0.575, 0.470], [0.640, 0.402], [0.55, 0.340], [0.42, 0.318], [0.40, 0.305], [0.24, 0.302], [0.22, 0.316], [0, 0.316]], hol = [rounded([[0.105, 0.368, 0.004], [0.200, 0.368, 0.004], [0.190, 0.402, 0.004], [0.115, 0.402, 0.004]], 0, 0.005), rounded([[0.335, 0.366, 0.004], [0.445, 0.366, 0.004], [0.435, 0.400, 0.004], [0.345, 0.400, 0.004]], 0, 0.005)];
  P(rounded(sk.map((p) => [...p, 0.006]).map((p) => (p[0] ? p : [p[0], p[1]])), 0, 0.006), hol, (u, v) => 0.004 + 0.012 * sstep(0.47, 0.43, v) - 0.010 * sstep(0.36, 0.31, v), M.satin, [[0.0014, 0.0005], [0.005, 0.0016], [0.024, 0.002]], { h: 0.02, hb: 0.012 });
  P(rounded([[0.437, 0.408, 0.003], [0.585, 0.408, 0.002], [0.660, 0.410, 0.003], [0.660, 0.425, 0.003], [0.437, 0.424, 0.003]], 0, 0.006), [], 0.0165, M.redin, [[0.001, 0.0006], [0.008, 0.001]], { h: 0.02, hb: 0.016 });
  for (const [z, y] of [[0.30, 0.690], [0.80, 0.665]]) { const c = S.lift('RW', z, y), n = S.normal(...c), F = frame(c, v3.cross([0, 1, 0], n), [0, 1, 0]); lathe(G, F, [[0.0115, -0.002], [0.0112, 0.0012], [0.0098, 0.0019], [0, 0.0021]], 20, { mat: M.paint, bone: 0 }); lathe(G, F, [[0.0135, 0.0004], [0.0118, 0.0006]], 20, { mat: M.gloss, bone: 0 }); }
  // ---- arka cam
  const g = K.gate, gt = X.gTopL, GW = (l) => to('GW', l), gc = smooth(GW([[4.1535, 1.541, 0.590], [4.250, 1.383, 0.652], [4.3345, 1.238, 0.700]]), 0.02).map((p) => [p[0] - 0.0045, p[1]]), eg = gt.map((p) => [p[0], p[1] + 0.0045]);
  X.gg = cat(eg.slice(0, -2), rev(gc), [[0.50, 1.572], [0.25, 1.598], [0, 1.606]]); const cg = { h: 0.05, hb: 0.03, bone: g, grp: g, seam: [SE] };
  panel(G, S, 'GW', X.gg, [], { ...cg, lev: -0.001, mat: M.gBack, hem: [[0.001, 0.0003], [0.005, 0.0005]] }); const ring0 = cat([[0, 1.2375 + 0.052], [0.45, 1.236 + 0.052], [0.548, 1.236 + 0.055], [0.555, 1.36], [0.535, 1.505], [0, 1.512]]);
  panel(G, S, 'GW', inset(X.gg, 0.0005).map((p) => [Math.max(0, p[0]), p[1]]), [], { ...cg, h: 0.03, lev: -0.0055, mat: M.felt, pred: (u, v) => !inside(ring0, u, v), lines: [{ p: ring0.slice(), c: false }], ao: 0.6 });
  // ---- ön cam
  const ws = cat([[0, -0.012], [0.3, -0.010], [0.6, 0.004], [0.725, 0.040]], X.ws.map((p) => [p[0] - 0.003, p[1]]), X.rfF.map((p) => [p[0], p[1] - 0.004])); X.wsO = ws;
  panel(G, UP, 'W', ws, [], { h: 0.05, hb: 0.03, lev: -0.0008, mat: M.gWind, bone: 0, seam: [SE], hem: [[0.001, 0.0003], [0.005, 0.0004]] });
  const vis = cat([[0, 0.092], [0.45, 0.094], [0.655, 0.105]], smooth([[0.664, 0.14], [0.640, 0.28], [0.602, 0.42], [0.560, 0.55], [0.528, 0.650]], 0.03), [[0.30, 0.680], [0.112, 0.684], [0.082, 0.612], [0, 0.612]]);
  panel(G, UP, 'W', inset(ws, 0.0005).map((p) => [Math.max(0, p[0]), p[1]]), [], { h: 0.03, hb: 0.02, lev: -0.0065, mat: M.felt, bone: 0, seam: [SE], pred: (u, v) => !inside(vis, u, v), lines: [{ p: vis, c: false }], ao: 0.5 });
  // ---- cam tavan
  const topv = CH.P.inv(2, 2, 0)[1], mid = [[1.0, topv], [5, topv]];
  panel(G, UP, 'P', inset(X.panoP, 0.002).map((p) => [p[0], Math.min(p[1], topv)]), [], { h: 0.06, hb: 0.03, lev: -0.0025, mat: M.gRoof, bone: 0, seam: [mid], hem: [[0.001, 0.0003], [0.004, 0.0005]] });
  // ---- cam altı ızgara (cowl)
  const cw = X.cowl; panel(G, LOW, 'T', cat([[1.100, 0], ...rev(cw).map((p) => [p[0] - 0.02, p[1]])], [[1.330, 0.745], [1.372, 0.742], [1.350, 0.66], [1.300, 0.50], [1.262, 0.30], [1.248, 0]]), [], { h: 0.04, hb: 0.02, lev: -0.017, mat: M.plastic, bone: 0, seam: [SE], ao: 0.8 });
  for (let i = 0; i < 13; i++) { const z = 0.03 + i * 0.045, x = 1.152 + 0.27 * z * z; const c = LOW.lift('T', x, z, -0.0155); box(G, frame(c, [1, 0, 0], [0, 1, 0]), 0.026, 0.0015, 0.0045, 0.001, { mat: M.liner, bone: 0 }); }
  // ---- kaput havalandırması (siyah, kaburgalı) + yıkama fıskiyesi
  panel(G, S, 'T', cat([[1.026, 0]], inset(X.vent, -0.002).slice(1, -1), [[1.102, 0]]), [], { h: 0.04, hb: 0.02, lev: -0.011, mat: M.plastic, bone: K.hood, grp: K.hood, seam: [SE] });
  for (let i = 0; i < 9; i++) { const z = 0.022 + i * 0.035; if (i === 5) continue; const c = S.lift('T', 1.064, z, -0.007); box(G, frame(c, [1, 0.10, 0], [0, 1, 0]), 0.027, 0.0035, 0.0115, 0.0015, { mat: M.plastic, bone: K.hood, grp: K.hood }); }
  { const c = S.lift('T', 1.062, 0.1975, -0.004); box(G, frame(c, [1, 0.10, 0], [0, 1, 0]), 0.024, 0.006, 0.0165, 0.003, { mat: M.gloss, bone: K.hood, grp: K.hood }); }
  // ---- kaput tutamakları: gümüş köprü, altı siyah
  { const pt = (x, z, d) => { const p = S.lift('T', x, z); return [p[0], p[1] + d, p[2]]; }, top = smooth([pt(0.975, 0.585, 0.002), pt(1.040, 0.600, 0.0125), pt(1.110, 0.617, 0.0245), pt(1.175, 0.636, 0.031), pt(1.215, 0.650, 0.030), pt(1.246, 0.662, 0.0225), pt(1.262, 0.668, 0.010)], 0.012), n = top.length - 1, wd = (t) => 0.021 * Math.min(1, 0.45 + 2.2 * t) * (t > 0.9 ? 1 - 0.35 * ((t - 0.9) / 0.1) ** 2 : 1);
    sweep(G, top, (t) => { const w = wd(t), q = 0.0046; return rounded([[w, -q, 0.002], [w * 0.96, q * 0.4, 0.002], [w * 0.6, q, 0.003], [-w * 0.6, q, 0.003], [-w * 0.96, q * 0.4, 0.002], [-w, -q, 0.002]], 0, 0.002); }, { mat: M.satin, bone: K.hood, grp: K.hood }, { up: [0, 1, 0] });
    for (const t of [0.30, 0.86]) { const p = top[Math.round(t * n)], b = S.lift('T', p[0], p[2]); box(G, frame([p[0], (p[1] + b[1]) / 2 - 0.004, p[2]], v3.sub(top[Math.min(n, Math.round(t * n) + 2)], p), [0, 1, 0]), t < 0.5 ? 0.034 : 0.016, (p[1] - b[1]) / 2 + 0.002, 0.012, 0.003, { mat: M.plastic, bone: K.hood, grp: K.hood }); } }
  // ---- plaka lambaları ve kapak alt kenar gölgesi
  // bagaj aydınlatması: iki yan döşemede, tavan ışıklarıyla birlikte yanar
  for (const s of [-1, 1]) { const F = frame([3.905, 0.905, 0.5120 * s], [-s, 0, 0], [0, 1, 0]); plate(G, F, rect(-0.046, -0.022, 0.046, 0.022, 0.007), -0.002, 0.0020, 0.001, { mat: M.gloss, bone: 0, ao: 1 }); plate(G, F, rect(-0.040, -0.016, 0.040, 0.016, 0.005), 0, 0.0034, 0.001, { mat: M.bulb, bone: 0, grp: 20, ao: 1 }); }
  for (const z of [0.13]) { const c = X.GS.lift('GW', z, 0.9365); box(G, frame([c[0] - 0.012, 0.938, z], [1, 0, 0]), 0.012, 0.004, 0.022, 0.002, { mat: M.bulb, bone: g, grp: g }); }
  // ---- alt gövde
  // köşe tavaları: tampon altından bakınca (ve zemin yansımasında) içerisi görünmesin
  for (const [y, zi, l] of [[0.236, 0.36, [[0.16, 0.450], [0.20, 0.482], [0.25, 0.558], [0.30, 0.630], [0.35, 0.696], [0.40, 0.750], [0.45, 0.785], [0.52, 0.825]]], [0.346, 0.38, [[4.05, 0.850], [4.15, 0.842], [4.25, 0.842], [4.30, 0.828], [4.35, 0.806], [4.40, 0.786], [4.45, 0.760], [4.50, 0.728], [4.55, 0.690], [4.60, 0.600], [4.65, 0.480]]]]) G.grid(l.length - 1, 2, (a, b) => { const q = l[Math.round(a * (l.length - 1))]; return [[q[0], y, lerp(zi, q[1], b)], q[0], b]; }, { mat: M.under, bone: 0, ao: 0.25 }, false, false);
  const u = { mat: M.under, bone: 0, ao: 0.25 }; box(G, frame([2.28, 0.214, 0.0], [1, 0, 0]), 0.95, 0.040, 0.70, 0.02, { ...u }, { skip: 'z-' }); box(G, frame([0.62, 0.245, 0], [1, 0.05, 0]), 0.46, 0.012, 0.42, 0.01, u); box(G, frame([3.86, 0.330, 0], [1, 0.03, 0]), 0.64, 0.012, 0.45, 0.01, u); box(G, frame([0.95, 0.50, 0], [1, 0, 0]), 0.36, 0.25, 0.50, 0.03, u); box(G, frame([3.62, 0.46, 0], [1, 0, 0]), 0.36, 0.20, 0.50, 0.03, u);
  G.mirror(m0);
  // ---- tek parçalar: arka
  const o = (mat, b = g) => ({ mat, bone: b, grp: b }), c0 = X.GS.lift('GW', 0, 1.09), n0 = X.GS.normal(...c0), F = frame([c0[0], 1.09, 0], [0, 0, -1], v3.cross(n0, [0, 0, -1])), onG = (z, y) => { const p = X.GS.lift('GW', Math.abs(z), y); p[2] = z; let n = X.GS.normal(p[0], p[1], Math.abs(z)); if (z < 0) n = [n[0], n[1], -n[2]]; const xa = v3.norm(v3.cross([0, 1, 0], n)); return frame(p, xa, v3.cross(n, xa)); };
  text(G, at(onG(0.252, 1.066), 0, 0, -0.0005), 'TORRES', 0.0215, o(M.gun), { w: 0.21, d: 0.0024, skew: 0.18, gap: 0.34, sx: 1.68, r: 0.0004 }); text(G, at(onG(0.012, 1.075), 0, 0, -0.0005), 'eVX', 0.0385, o(M.gun), { w: 0.20, d: 0.0026, skew: 0.16, gap: 0.20, sx: 1.90, r: 0.0005 });
  text(G, at(onG(-0.578, 0.816), 0, 0, -0.0005), 'eVX', 0.0165, o(M.gun), { w: 0.20, d: 0.002, skew: 0.16, gap: 0.20, sx: 1.6, r: 0.0003 });
  { // kapak kolu: sağda, gövde renginde blok; altından tutulur
    const f = onG(-0.4485, 1.020), l = rounded([[-0.138, -0.0215, 0.007], [0.138, -0.0215, 0.010], [0.128, 0.0255, 0.010], [-0.112, 0.0275, 0.012], [-0.138, 0.012, 0.012]], 0, 0.005); plate(G, f, l, -0.03, 0.036, 0.006, o(M.paint), { h: 0.05, hb: 0.02, dome: (a, b) => -0.35 * a * a }); plate(G, at(f, 0, -0.026, 0), rounded([[-0.125, -0.010, 0.004], [0.128, -0.010, 0.004], [0.128, 0.006, 0.004], [-0.125, 0.006, 0.004]], 0, 0.005), -0.02, 0.020, 0.002, o(M.plastic), { h: 0.06, hb: 0.03 }); }
  // plaka
  { const f0 = X.GS.lift('GW', 0, 0.842), FP = frame([f0[0] - 0.001, 0.842, 0], [0, 0, -1], [-0.05, 1, 0]); plate(G, FP, rect(-0.268, -0.0625, 0.268, 0.0625, 0.010, 0.004), -0.012, 0.006, 0.0015, o(M.plastic), { h: 0.2, hb: 0.05 }); plate(G, FP, rect(-0.260, -0.055, 0.260, 0.055, 0.008, 0.004), 0.004, 0.0082, 0.0006, o(M.plate), { h: 0.2, hb: 0.05 }); const c = X.GS.lift('GW', 0, 0.9335); lathe(G, frame([c[0] - 0.004, 0.932, 0], [0, 0, -1], [0.6, 0.8, 0]), [[0.011, -0.004], [0.011, 0.007, 1], [0.0085, 0.0085, 1], [0.006, 0.007], [0.003, 0.0085], [0, 0.009]], 18, o(M.gloss)); }
  // üçüncü stop lambası ve spoyler altı
  { const RF = X.RF, e = RF.lift('T', 4.405, 0); plate(G, frame([4.4135, e[1] - 0.0145, 0], [0, 0, -1], [-0.1, 1, 0]), rect(-0.155, -0.0045, 0.155, 0.0045, 0.0035, 0.003), -0.02, 0.0065, 0.001, o(M.tail), { h: 0.05, hb: 0.02, curveZ: (a) => -0.05 * a * a });
}
  // arka silecek
  { const p0 = S.lift('GW', 0.02, 1.262), n = S.normal(...p0), f = frame([p0[0], p0[1], -0.02], [0, 0, -1], v3.cross(n, [0, 0, -1])), w = o(M.plastic, K.wipR); w.grp = g; (X.wip ??= {}).wipR = { p: f.o, a: f.z, max: 105, up: 'gate' }; lathe(G, f, [[0.022, -0.003], [0.021, 0.008], [0.016, 0.014], [0, 0.0155]], 20, w); const pt = (t) => fr(f, lerp(0.0, 0.335, t), lerp(0, 0.062, t), lerp(0.012, 0.016, Math.sin(t * Math.PI)) + 0.002); sweep(G, Array.from({ length: 10 }, (_, i) => pt(i / 9 * 0.72)), (t) => rrect(lerp(0.024, 0.010, t), 0.007, 0.002, 1), w, { up: n }); sweep(G, Array.from({ length: 10 }, (_, i) => { const q = fr(f, lerp(0.055, 0.345, i / 9), lerp(0.018, 0.070, i / 9), 0.0065 - 0.006 * (2 * i / 9 - 1) ** 2); return q; }), () => rrect(0.009, 0.0085, 0.002, 1), { ...w, mat: M.rubber }, { up: n }); }
  // ön silecekler: soldan sağa yatar
  for (const [z0, len, b, tilt] of [[0.565, 0.60, K.wipA, 0.085], [-0.045, 0.56, K.wipB, 0.070]]) {
    const on = (z, q, d) => { const p = UP.lift('W', Math.abs(z), q), n = UP.normal(...p); p[2] = z; if (z < 0) n[2] *= -1; return v3.mad(p, n, d); }, n = UP.normal(...on(z0, 0.02, 0)), w = { mat: M.plastic, bone: b, grp: 0 }, q0 = -0.030, qe = (t) => q0 + 0.012 + tilt * 0.62 * t; const pv = on(z0, 0.0, -0.004); (X.wip ??= {})[b === K.wipA ? 'wipA' : 'wipB'] = { p: [pv[0] - 0.02, pv[1] - 0.012, z0], a: n, max: -92 }; lathe(G, frame([pv[0] - 0.02, pv[1] - 0.012, z0], v3.cross([0, 1, 0], n), [0, 1, 0]), [[0.017, -0.03], [0.0165, 0.008], [0.012, 0.013], [0, 0.014]], 16, w);
    const arm = [[pv[0] - 0.020, pv[1] - 0.004, z0], ...Array.from({ length: 11 }, (_, i) => { const t = (i + 1) / 11; return on(z0 - len * 0.56 * t, qe(t * 0.56) + 0.004, 0.020 + 0.006 * Math.sin(t * Math.PI)); })]; sweep(G, arm, (t) => rrect(lerp(0.021, 0.011, t), 0.0065, 0.002, 1), w, { up: n });
    sweep(G, Array.from({ length: 16 }, (_, i) => { const t = i / 15; return on(z0 - len * lerp(0.08, 1.0, t), qe(t), 0.0085 + 0.004 * Math.sin(t * Math.PI)); }), (t) => { const e = Math.min(1, 0.5 + 6 * Math.min(t, 1 - t)); return [[0.007 * e, -0.007], [0.0075 * e, -0.001], [0.0028, 0.0085 * e], [-0.0028, 0.0085 * e], [-0.0075 * e, -0.001], [-0.007 * e, -0.007]]; }, { ...w, mat: M.rubber }, { up: n });
  }
}
