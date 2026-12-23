// Dış gövde panelleri. Çizgiler, gerçek arabanın fotoğraflarından kamera eşleştirmeyle ölçülen noktalardır (metre).
import { clamp, lerp, sstep, rounded, v3, inside, curve, area2, TAU } from './math.js';
import { Geo, MAT as M, BONE as K, panel, sweep, loop, inset, rrect, ring, meet, sub } from './geo.js';
import { frame, fr, at, plate, lathe } from './prim.js';
import { rbx } from './soft.js';
import { S, LOW, UP, CH, L, HW, XF, XR, R, push, polyDist, surf, yB, zB, W, E1, RD, sideG, Rx, BG, roof, Ty, CH as C } from './surface.js';

// noktalardan geçen yumuşak çizgi (merkezcil Catmull-Rom)
export function smooth(p, h = 0.012) {
  const o = [], n = p.length, g = (i) => p[clamp(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) {
    const a = i ? g(i - 1) : p[0].map((v, k) => 2 * v - p[1][k]), b = g(i), c = g(i + 1), d = i < n - 2 ? g(i + 2) : p[n - 1].map((v, k) => 2 * v - p[n - 2][k]);
    const D = (u, v) => Math.pow(Math.max(1e-9, u.reduce((s, q, k) => s + (q - v[k]) ** 2, 0)), 0.25), t1 = D(a, b), t2 = t1 + D(b, c), t3 = t2 + D(c, d), len = Math.hypot(...b.map((v, k) => v - c[k])), m = Math.max(1, Math.ceil(len / h));
    for (let j = 0; j < m; j++) { const t = t1 + (t2 - t1) * j / m, mix = (u, v, x, y) => u.map((q, k) => (q * (y - t) + v[k] * (t - x)) / (y - x)), A = mix(a, b, 0, t1), B = mix(b, c, t1, t2), E = mix(c, d, t2, t3), F = mix(A, B, 0, t2), G = mix(B, E, t1, t3); o.push(mix(F, G, t1, t2)); }
  }
  o.push(p[n - 1].slice()); return o;
}
export const to = (ch, pts3) => pts3.map((p) => CH[ch].inv(...p));                 // 3B -> harita
export const conv = (l, a, b, d = S) => (a === b ? l : d.conv(l, a, b));           // harita -> harita
export const cre = (l, w = 0.003) => [-w, w].map((k) => ({ c: false, p: l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], q = Math.hypot(x, y) || 1; return [p[0] - y / q * k, p[1] + x / q * k]; }) }));
export const ext = (l, a, b = a) => { const e = (p, q, d) => { const x = p[0] - q[0], y = p[1] - q[1], k = d / (Math.hypot(x, y) || 1); return [p[0] + x * k, p[1] + y * k]; }; return [e(l[0], l[1], a), ...l, e(l[l.length - 1], l[l.length - 2], b)]; };

// ---------- çizgiler (S haritası: x, y)
export const LN = {};
LN.arFo = smooth([[0.446, 0.24], [0.441, 0.335], [0.441, 0.41], [0.448, 0.49], [0.463, 0.572], [0.489, 0.655], [0.521, 0.725], [0.557, 0.782], [0.604, 0.829], [0.655, 0.858], [0.72, 0.877], [0.81, 0.890], [0.91, 0.896], [1.01, 0.895], [1.09, 0.887], [1.158, 0.869], [1.212, 0.840], [1.262, 0.796], [1.313, 0.735], [1.366, 0.668], [1.425, 0.588], [1.485, 0.510], [1.558, 0.414], [1.60, 0.356]]);
LN.arFi = smooth([[0.540, 0.20], [0.539, 0.30], [0.541, 0.401], [0.548, 0.484], [0.568, 0.592], [0.604, 0.684], [0.652, 0.743], [0.704, 0.780], [0.775, 0.799], [0.88, 0.804], [0.99, 0.800], [1.075, 0.788], [1.138, 0.767], [1.192, 0.729], [1.236, 0.680], [1.302, 0.581], [1.370, 0.455], [1.405, 0.359], [1.418, 0.20]]);
LN.arRo = smooth([[3.012, 0.300], [3.022, 0.38], [3.038, 0.455], [3.060, 0.535], [3.100, 0.625], [3.165, 0.722], [3.250, 0.810], [3.335, 0.862], [3.43, 0.891], [3.53, 0.905], [3.65, 0.909], [3.76, 0.905], [3.86, 0.893], [3.935, 0.862], [4.010, 0.790], [4.068, 0.704], [4.108, 0.610], [4.132, 0.516], [4.150, 0.40], [4.155, 0.25]]);
LN.arRi = smooth([[3.140, 0.20], [3.152, 0.362], [3.180, 0.455], [3.227, 0.555], [3.314, 0.690], [3.385, 0.757], [3.465, 0.793], [3.57, 0.811], [3.68, 0.817], [3.775, 0.816], [3.868, 0.803], [3.926, 0.768], [3.968, 0.702], [4.005, 0.610], [4.028, 0.51], [4.040, 0.40], [4.045, 0.25]]);
LN.dF = smooth([[1.432, 0.362], [1.427, 0.50], [1.419, 0.62], [1.412, 0.74], [1.411, 0.85], [1.414, 0.95], [1.421, 1.04], [1.433, 1.10], [1.448, 1.137], [1.4665, 1.1645]]);
LN.frA = [[1.4665, 1.1645], [1.519, 1.217], [1.632, 1.298], [1.764, 1.386], [1.917, 1.480], [2.066, 1.571]];
LN.sp = smooth([[2.594, 1.571], [2.566, 1.46], [2.550, 1.333], [2.540, 1.185], [2.533, 1.14], [2.526, 1.095], [2.517, 1.024], [2.507, 0.895], [2.500, 0.766], [2.497, 0.636], [2.499, 0.50], [2.503, 0.362]]);
LN.dR = smooth([[3.372, 1.571], [3.408, 1.488], [3.455, 1.374], [3.503, 1.268], [3.526, 1.207], [3.546, 1.150], [3.553, 1.09], [3.545, 1.01], [3.534, 0.94], [3.525, 0.90], [3.508, 0.845], [3.493, 0.804], [3.475, 0.76]]);
LN.sillF = rounded([[1.558, 0.414], [1.795, 0.415, 0.012], [1.838, 0.466, 0.012], [2.128, 0.481, 0.05], [2.499, 0.497]], 0, 0.006, false);
LN.sillR = rounded([[2.499, 0.497], [2.732, 0.500, 0.012], [2.845, 0.449, 0.012], [3.036, 0.449]], 0, 0.006, false);
LN.flap = rounded([[1.065, 1.026, 0.030], [1.286, 1.024, 0.060], [1.336, 0.93, 0.10], [1.316, 0.848, 0.036], [1.225, 0.847, 0.05], [1.150, 0.882, 0.05], [1.072, 0.902, 0.026], [1.058, 0.965, 0.10]], 0, 0.006);
LN.qtr = rounded([[3.503, 1.2705], [3.984, 1.282, 0.012], [4.111, 1.2235, 0.012], [4.432, 1.2245]], 0, 0.008, false);
LN.cg2 = [[3.775, 1.625], [3.809, 1.548], [3.8375, 1.500], [3.867, 1.446], [3.932, 1.344], [3.984, 1.282]];
// 3B çizgiler
export const L3 = {
  hoodF: [[0.126, 0.982, 0], [0.132, 0.982, 0.237], [0.145, 0.983, 0.344], [0.170, 0.983, 0.488], [0.247, 0.982, 0.611], [0.332, 0.986, 0.676], [0.424, 0.999, 0.734], [0.484, 1.010, 0.782]],
  hoodE: [[0.484, 1.010, 0.782], [0.482, 0.988, 0.812], [0.470, 0.962, 0.836], [0.467, 0.949, 0.846]],
  barT: [[0.076, 0.933, 0], [0.080, 0.934, 0.15], [0.092, 0.936, 0.30], [0.116, 0.940, 0.467], [0.183, 0.943, 0.610], [0.275, 0.946, 0.710], [0.401, 0.949, 0.808], [0.467, 0.949, 0.847]],
  barB: [[0.062, 0.868, 0], [0.062, 0.868, 0.17], [0.080, 0.868, 0.42], [0.147, 0.870, 0.611], [0.254, 0.877, 0.737], [0.386, 0.892, 0.825], [0.411, 0.896, 0.837]],
  bcut: [[0.467, 0.949, 0.847], [0.512, 0.910, 0.880], [0.557, 0.868, 0.907], [0.604, 0.829, 0.924]],
  hoodS: [[0.484, 0, 0.782], [0.56, 0, 0.803], [0.65, 0, 0.822], [0.78, 0, 0.838], [0.92, 0, 0.848], [1.05, 0, 0.850], [1.105, 0, 0.845], [1.155, 0, 0.827], [1.205, 0, 0.800], [1.250, 0, 0.768], [1.291, 0, 0.734]],
  lamp: [[4.592, 1.1155, 0.722], [4.503, 1.1165, 0.796], [4.402, 1.1165, 0.822], [4.318, 1.1165, 0.832], [4.303, 1.100, 0.842], [4.329, 1.066, 0.848], [4.446, 1.060, 0.837], [4.486, 1.050, 0.832], [4.497, 1.020, 0.833], [4.499, 0.925, 0.838], [4.501, 0.865, 0.833], [4.513, 0.826, 0.821], [4.553, 0.787, 0.785], [4.599, 0.752, 0.733]],
  bcutR: [[4.499, 0.962, 0.837], [4.373, 0.911, 0.863], [4.252, 0.865, 0.877], [4.127, 0.818, 0.897], [4.022, 0.776, 0.921]],
  gateS: [[4.432, 1.2245, 0.660], [4.489, 1.185, 0.719], [4.525, 1.145, 0.747], [4.546, 1.1165, 0.765]],
  gateB: [[4.599, 0.752, 0.733], [4.632, 0.745, 0.695], [4.659, 0.740, 0.640], [4.681, 0.736, 0.50], [4.692, 0.733, 0.30], [4.697, 0.733, 0]],
  clR: [[4.132, 0.516, 0.903], [4.278, 0.526, 0.873], [4.421, 0.543, 0.848], [4.517, 0.556, 0.815], [4.592, 0.564, 0.759], [4.640, 0.570, 0.697], [4.662, 0.606, 0.668], [4.679, 0.640, 0.640], [4.690, 0.652, 0.605], [4.700, 0.652, 0.50], [4.71, 0.652, 0]],
};
const GAP = 0.0019, HEM = [[0.0014, 0], [0.004, 0.0003], [0.030, 0.0005]], HEMS = [[0.0014, 0], [0.004, 0.0003], [0.020, 0.0005]];
export const cat = (...a) => { const o = []; for (const l of a) for (const p of l) { const q = o[o.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 2e-4) o.push(p); } if (Math.hypot(o[0][0] - o[o.length - 1][0], o[0][1] - o[o.length - 1][1]) < 2e-4) o.pop(); return o; };
export const rev = (l) => l.slice().reverse();
// l çizgisini a ve b çizgileriyle kesişimleri arasında kırp
export const cut = (l, a, b) => { const p = meet(l, a), q = meet(l, b); return sub(l, p[0], q[0]); };

export const T3 = (n, ch) => smooth(to(ch, L3[n]), 0.015);
// Şarj yuvası (CCS2): cep, priz, iki DC ucu, kapak menteşesi
function chargePort(G, flapP) {
  const q = inset(flapP, 0.010), n = q.length, rg = [-0.004, -0.050].map((d) => q.map((p) => S.lift('P', p[0], p[1], d))), P = { mat: M.plastic, bone: 0, ao: 0.7 }; G.grid(n, 1, (a, b) => [rg[Math.round(b)][Math.round(a * n) % n], a, b], P, false, area2(q) > 0); panel(G, S, 'P', q, [], { h: 0.04, hb: 0.03, lev: -0.050, mat: M.plastic, bone: 0, ao: 0.6 });
  const c2 = q.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]), c = S.lift('P', c2[0], c2[1], -0.050), N = S.normal(...S.lift('P', c2[0], c2[1])), F = frame(c, v3.cross([0, 1, 0], N), [0, 1, 0]), o = (mat, ao = 1) => ({ mat, bone: 0, ao }), hole = (x, y, r, k = 20) => Array.from({ length: k }, (_, i) => [x + Math.cos(i / k * TAU) * r, y + Math.sin(i / k * TAU) * r]);
  const D = [[-0.0330, 0.0430, 0.006], [0.0330, 0.0430, 0.006], [0.0355, 0.0100, 0.02], [0.0240, -0.0100, 0.01], [0.0310, -0.0200, 0.006], [0.0310, -0.0430, 0.014], [-0.0310, -0.0430, 0.014], [-0.0310, -0.0200, 0.006], [-0.0240, -0.0100, 0.01], [-0.0355, 0.0100, 0.02]], body = rounded(D, 0, 0.004);
  plate(G, F, rounded([[-0.052, -0.058, 0.012], [0.052, -0.058, 0.012], [0.052, 0.060, 0.012], [-0.052, 0.060, 0.012]], 0, 0.006), 0, 0.006, 0.003, o(M.plastic), { h: 0.05, hb: 0.03 }); plate(G, F, body, 0.004, 0.020, 0.0016, o(M.gloss), { h: 0.05, hb: 0.02, holes: [inset(body, 0.0042)] }); plate(G, at(F, 0, 0, 0.0065), inset(body, 0.003), 0, 0, 0, o(M.liner, 0.5), { h: 0.05, hb: 0.03, sides: false });
  const pin = (x, y, r, h = 0.017) => { lathe(G, at(F, x, y, 0.0062), [[r * 1.75, 0], [r * 1.70, h - 0.001], [r * 1.5, h, 1], [r * 1.12, h, 1], [r * 1.12, 0.004]], 18, o(M.plastic)); lathe(G, at(F, x, y, 0.0062), [[r, 0], [r, h - 0.003], [r * 0.5, h - 0.001], [0, h - 0.001]], 14, o(M.satin, 0.8)); };
  for (const [x, y, r] of [[0, 0.0180, 0.0030], [-0.0175, 0.0180, 0.0030], [0.0175, 0.0180, 0.0030], [-0.0090, 0.0035, 0.0030], [0.0090, 0.0035, 0.0030], [-0.0085, 0.0320, 0.0019], [0.0085, 0.0320, 0.0019]]) pin(x, y, r); for (const x of [-0.0140, 0.0140]) pin(x, -0.0300, 0.0044);
  for (const y of [0.0515]) rbx(G, at(F, 0, y, 0.006), [0.020, 0.0022, 0.0018], 0.0015, [2, 1, 1], { mat: M.ambient, bone: 0, grp: 30 }); 
}

export function body(G, Q = 1) {
  const m0 = G.mark(), h = 0.030 / Q, hb = 0.017 / Q, base = { h, hb, gap: GAP, hem: HEM, mat: M.paint, bone: 0 }, X = {};
  // --- kaput
  const hoodF = T3('hoodF', 'T'), hoodS = smooth(L3.hoodS.map((p) => [p[0], p[2]]), 0.015);
  const cowl = smooth([[1.291, 0.734], [1.262, 0.690], [1.218, 0.60], [1.172, 0.45], [1.140, 0.30], [1.122, 0.15], [1.118, 0]], 0.02);
  X.hood = cat(hoodF, hoodS, cowl); X.cowl = cowl;
  const plat = smooth([[0.14, 0.415], [0.5, 0.411], [0.9, 0.405], [1.16, 0.398]], 0.03), vent = rounded([[1.030, -0.02], [1.030, 0.318, 0.014], [1.098, 0.330, 0.014], [1.098, -0.02]], 0, 0.006, false); X.vent = vent;
  const seam = [[-1, 0], [6, 0]];
  panel(G, S, 'T', X.hood, [cat([[1.030, 0]], vent.slice(1, -1), [[1.098, 0]])], { ...base, bone: K.hood, grp: K.hood, seam: [seam], hem: [...HEM, [0.031, 0.03]], lines: [...cre(plat, 0.012), ...cre(plat, 0.026)] });
  // --- kaput önü (ışık bandının üstündeki dar panel)
  const FW = (n) => T3(n, 'FW'), barT = FW('barT'), barB = FW('barB'), bc = FW('bcut'), hoodE = FW('hoodE');
  panel(G, S, 'FW', cat(barT, rev(hoodE), rev(FW('hoodF'))), [], { ...base, h: 0.018 / Q, hb: 0.014 / Q, seam: [[[0, -1], [0, 2]]], hem: [[0.0014, 0], [0.004, 0.0003], [0.03, 0.0005]] });
  // --- ön tampon
  const slit = X.slit = cat(smooth([0, 0.2, 0.43, 0.56].map((z) => [z, E1(z) + 0.0026]), 0.015), smooth(to('FW', [[0.100, 0.7186, 0.56], [0.164, 0.7300, 0.673], [0.257, 0.7410, 0.771], [0.305, 0.7450, 0.806]]), 0.012), smooth(to('FW', [[0.305, 0.7375, 0.806], [0.257, 0.733, 0.771], [0.164, 0.7215, 0.673], [0.115, 0.712, 0.590]]), 0.012), [[0.560, 0.705], [0.520, 0.672], [0.4, 0.670], [0.2, 0.669], [0, 0.669]]);
  X.pock = rounded(to('FW', [[0.104, 0.594, 0.583], [0.335, 0.700, 0.835], [0.350, 0.392, 0.831], [0.330, 0.369, 0.812], [0.178, 0.371, 0.664], [0.112, 0.480, 0.590]]).map((p, i) => [...p, [0.02, 0.012, 0.012, 0.012, 0.02, 0.03][i]]), 0, 0.006);
  const lowF = smooth(to('FW', [[0.441, 0.337, 0.86], [0.367, 0.337, 0.827], [0.243, 0.337, 0.725], [0.147, 0.337, 0.615]]), 0.015), grT = rounded([[0.615, 0.337], [0.498, 0.455, 0.02], [0.455, 0.470, 0.02], [0, 0.470]], 0, 0.01, false); X.grT = grT; X.lowF = lowF;
  const arB = LN.arFo.map((p) => [...S.lift('S', p[0], p[1])]), arFW = to('FW', arB); X.barT = barT; X.barB = barB; X.arFW = arFW;
  const ring1 = loop([[0, -1], [0, 2]], barB.concat([barT[barT.length - 1]]), bc, arFW, lowF, grT);
  const ridge = smooth([[0, RD(0)], [0.3, RD(0.3)], [0.44, RD(0.44)], [0.5, RD(0.5)], [0.56, RD(0.56)]], 0.02).concat(smooth(to('FW', [[0.104, 0.668, 0.579], [0.164, 0.698, 0.673], [0.257, 0.731, 0.771]]), 0.015));
  const creU = smooth([[0, 0.760], [0.3, 0.760], [0.55, 0.760]], 0.02).concat(smooth(to('FW', [[0.11, 0.760, 0.60], [0.18, 0.760, 0.69], [0.25, 0.760, 0.76]]), 0.02));
  panel(G, S, 'FW', ring1, [slit, X.pock], { ...base, seam: [[[0, -1], [0, 2]], [...X.pock, X.pock[0]]], lines: [...cre(ridge, 0.0035), ...cre(creU, 0.0035)] });
  // --- ön çamurluk
  const hsP = hoodS.map((p) => CH.P.inv(...S.lift('T', p[0], p[1]))), P = (n) => conv(LN[n], 'S', 'P'), topF = to('P', [[1.291, 1.154, 0.734], [1.35, 1.158, 0.752], [1.41, 1.162, 0.766], [1.4665, 1.1645, 0.777]].map((p) => S.lift('T', p[0], p[2])));
  const arFP = P('arFo'), dFP = P('dF'), flapP = P('flap'); X.flapP = flapP;
  X.fend = loop(hsP, topF, dFP, arFP, conv(to('S', L3.bcut), 'S', 'P'), T3('hoodE', 'P'));
  // --- kapılar: dış sac ve cam çerçevesi
  const bot = [[1.2, 0.362], [3.3, 0.362]], frT = [[1.9, 1.571], [3.5, 1.571]];
  X.DF = loop(rev(LN.dF), rev(bot), rev(LN.sp), rev(frT), rev(LN.frA)); X.DR = loop(LN.sp, bot, LN.arRi, rev(LN.dR), rev(frT));
  X.beltF = []; for (let x = 1.40; x <= 3.60; x += 0.02) X.beltF.push([x, yB(x) + 0.004]);
  X.WF = rounded([[1.560, 1.196, 0.010], [2.446, 1.196, 0.014], [2.474, 1.318, 0.2], [2.498, 1.416, 0.2], [2.530, 1.540, 0.016], [2.085, 1.540, 0.030]], 0, 0.008);
  X.WR = rounded([[2.621, 1.202, 0.014], [3.318, 1.224, 0.014], [3.336, 1.40, 0.3], [3.336, 1.540, 0.016], [2.676, 1.540, 0.016], [2.648, 1.38, 0.3]], 0, 0.008);
  const shell = [[0.0014, 0], [0.004, 0.0003], [0.014, 0.0005], [0.0155, 0.050], [0.094, 0.055]];
  const doors = [['DF', 'sillF', 'arFo', K.dFL, X.WF], ['DR', 'sillR', 'arRo', K.dRL, X.WR]];
  const HD = [[2.340, 0.9915], [3.357, 1.0265]], bell = (x, y, c) => { const r = ((x - c[0]) / 0.090) ** 2 + ((y - c[1]) / 0.037) ** 2; return r < 1 ? (1 - r) * (1 - r) : 0; }, SD = push(S, (x, y) => -0.017 * (bell(x, y, HD[0]) + bell(x, y, HD[1])));
  for (const [n, sill, ar, b, win] of doors) {
    const D = conv(X[n], 'S', 'P'), belt = conv(X.beltF, 'S', 'P'), o = { ...base, bone: b, grp: b }, low = n === 'DF' ? cat(cut(LN.arFo, LN.dF, LN.sillF), LN.sillF) : cat(LN.sillR, cut(LN.arRo, LN.sillR, LN.dR)), lowP = conv(ext(low, 0.02), 'S', 'P');
    const yAt = (l) => (u) => { let i = 0; if (l[0][0] > l[l.length - 1][0]) l = rev(l); while (i < l.length - 2 && l[i + 1][0] < u) i++; const a = l[i], c = l[i + 1]; return a[1] + (c[1] - a[1]) * clamp((u - a[0]) / (c[0] - a[0] || 1), -0.5, 1.5); }, bv = yAt(belt), lv = yAt(lowP);
    const f1 = smooth(Array.from({ length: 24 }, (_, i) => { const x = 1.5 + i * 0.07; return [x, 0]; }), 1).map((p) => p[0]);
    const lE = [], lU = [], lS = []; for (const x of f1) { if (x > 1.6 && x < 3.05) { lE.push([x, yEx(x)]); lU.push([x, yUx(x)]); } lS.push([x, ySx(x)]); }
    const hc = HD[n === 'DF' ? 0 : 1], el = [0.30, 0.58, 0.82, 1.02].map((r) => ({ c: true, p: conv(Array.from({ length: 26 }, (_, i) => [hc[0] + Math.cos(i / 26 * 6.28319) * 0.090 * r, hc[1] + Math.sin(i / 26 * 6.28319) * 0.037 * r]), 'S', 'P') }));
    panel(G, SD, 'P', D, [], { ...o, pred: (u, v) => v < bv(u) && v > lv(u), lines: [...el, { p: belt, c: false }, { p: lowP, c: false }, ...cre(conv(lE, 'S', 'P'), 0.004), ...cre(conv(lS, 'S', 'P'), 0.012), ...cre(conv(lU, 'S', 'P'), 0.014)], hem: shell, seam: [belt, lowP] });
    panel(G, S, 'P', D, [conv(win, 'S', 'P', UP)], { ...o, mat: M.gloss, pred: (u, v) => v > bv(u), lines: [{ p: belt, c: false }], hem: [[0.0014, 0], [0.004, 0.0003], [0.014, 0.0005], [0.0155, 0.022], [0.050, 0.024]], seam: [belt] });
    X[n + 'P'] = D; X[n + 'low'] = low;
  }
  // --- A direği kaplaması (siyah)
  X.ws = smooth([[0.734, 0.045], [0.722, 0.12], [0.700, 0.22], [0.665, 0.36], [0.626, 0.50], [0.590, 0.62], [0.570, 0.695]], 0.02); // (z, q) W haritası
  const wsP = conv(X.ws, 'W', 'P', UP), frAP = P('frA'), cA = wsP[wsP.length - 1], cB = CH.P.inv(...UP.lift('S', 2.066, 1.571)), aTop = Array.from({ length: 9 }, (_, i) => [lerp(cA[0], cB[0], i / 8), lerp(cA[1], cB[1], i / 8)]);
  X.aPil = cat(rev(wsP), cut(topF, wsP, frAP), frAP, rev(aTop));
  panel(G, S, 'P', X.aPil, [], { ...base, mat: M.gloss, hem: HEMS });
  // --- tavan (yan ray altı dahil)
  const TX = (l) => l.map((p) => CH.P.inv(...UP.lift('T', p[0], p[1]))), SX = (l) => conv(l, 'S', 'P', UP);
  X.rfF = smooth([[0.570, 0.695], [0.50, 0.718], [0.36, 0.735], [0.18, 0.745], [0, 0.748]], 0.02); X.rfB = smooth([[4.215, 0], [4.212, 0.2], [4.200, 0.4], [4.188, 0.5], [4.172, 0.57]], 0.02); X.rfBs = [[4.167, 1.575], [4.165, 1.5475]];
  const rfFP = conv(X.rfF, 'W', 'P', UP), rfB = TX(X.rfB).concat(SX(X.rfBs)), top = CH.P.inv(2, 2, 0)[1], mid = [[1.0, top], [5, top]];
  const edge = SX(Array.from({ length: 40 }, (_, i) => [lerp(2.066, 3.372, i / 39), 1.571])); X.cg = [[3.372, 1.571], [3.358, 1.606]]; X.cgT = [[3.350, 0.572], [3.340, 0.548], [3.55, 0.543], [3.742, 0.540], [3.760, 0.560]]; X.cgE = [[3.785, 1.607], [3.811, 1.5475]];
  const qT = SX(Array.from({ length: 12 }, (_, i) => [lerp(3.811, 4.165, i / 11), 1.5475])); X.pano = rounded([[1.985, -0.1], [1.985, 0.415, 0.05], [3.245, 0.420, 0.05], [3.245, -0.1]], 0, 0.012, false); X.panoP = TX(cat([[1.985, 0]], X.pano.slice(1, -1), [[3.245, 0]]));
  X.roof = cat([[rfFP[rfFP.length - 1][0], top]], rev(rfFP), aTop, edge, SX(X.cg), TX(X.cgT), SX(X.cgE), qT, rev(rfB));
  panel(G, UP, 'P', X.roof, [X.panoP], { ...base, h: 0.045 / Q, hb: 0.02 / Q, mat: M.roof, seam: [mid] });
  // --- arka çamurluk
  const lampP = T3('lamp', 'P'), qtrP = P('qtr'), dRP = P('dR');
  X.quarter = loop(rev(dRP), qtrP, conv(L3.gateS.map((p) => [p[0], p[1]]), 'S', 'P'), lampP, T3('bcutR', 'P'), rev(P('arRo')));
  panel(G, S, 'P', X.quarter, [], { ...base, lines: [...cre(conv(Array.from({ length: 30 }, (_, i) => [3.45 + i * 0.033, ySx(3.45 + i * 0.033)]), 'S', 'P'), 0.012), ...cre(conv(Array.from({ length: 36 }, (_, i) => [3.45 + i * 0.028, yB(3.45 + i * 0.028) + 0.002]), 'S', 'P'), 0.008)] });
  // --- arka tampon (boyalı kısım)
  const RWl = (n) => T3(n, 'RW'), lampR = RWl('lamp'), gbR = RWl('gateB'), clR = RWl('clR'), arR = to('RW', LN.arRo.map((p) => S.lift('S', p[0], p[1])));
  X.bumpR = loop([[0, -1], [0, 2]], rev(gbR), rev(lampR.slice(-30)), RWl('bcutR'), arR, clR);
  panel(G, S, 'RW', X.bumpR, [], { ...base, seam: [[[0, -1], [0, 2]]], lines: [...cre([[0, 0.738], [1.0, 0.738]], 0.006)] });
  // --- bagaj kapağı: çıkıntılı orta süs, plaka yuvası
  X.hex = rounded([[-0.3, 1.262], [0.262, 1.262, 0.012], [0.305, 1.243, 0.010], [0.445, 1.115, 0.030], [0.447, 1.04, 0.05], [0.430, 0.945, 0.010], [-0.3, 0.945]], 0, 0.008); X.plr = rounded([[-0.3, 0.925], [0.418, 0.925, 0.010], [0.372, 0.785, 0.020], [0.335, 0.757, 0.020], [-0.3, 0.757]], 0, 0.008);
  const dH = polyDist(X.hex), dP = polyDist(X.plr), GS = X.GS = push(S, (x, y, z) => (x < 4.2 ? 0 : 0.024 * sstep(0, 0.017, dH(z, y)) - 0.026 * sstep(0, 0.020, dP(z, y))));
  const GWl = (n) => T3(n, 'GW'), gS = GWl('gateS'), gB = GWl('gateB'), gL = [], lampG = GWl('lamp').slice(0, 6); for (const p of smooth([[4.592, 1.1155, 0.722], [4.608, 1.05, 0.732], [4.613, 0.994, 0.735], [4.610, 0.876, 0.736], [4.599, 0.752, 0.733]], 0.015)) gL.push(CH.GW.inv(...p));
  const gBelt = [[0, 1.2325], [0.2, 1.232], [0.44, 1.230]].concat(to('GW', [S.lift('S', 4.432, 1.2245)])), gTopL = smooth(gBelt, 0.015); X.gTopL = gTopL;
  X.gate = cat(gTopL, cut(gS, gTopL, lampG), cut(rev(GWl('lamp')).slice(-14), gS, gL), gL, gB);
  const clip = (l) => l.filter((p) => p[0] > 0.0005).map((p) => p);
  panel(G, GS, 'GW', X.gate, [], { ...base, h: 0.026 / Q, bone: K.gate, grp: K.gate, seam: [[[0, -1], [0, 2]], gTopL], hem: [...HEM, [0.031, 0.03]], lines: [{ p: clip(X.hex), c: false }, { p: clip(inset(X.hex, 0.0085)), c: false }, { p: clip(inset(X.hex, 0.017)), c: false }, { p: clip(X.plr), c: false }, { p: clip(inset(X.plr, 0.010)), c: false }, { p: clip(inset(X.plr, 0.020)), c: false }, ...[0.0125, 0.0175, 0.023, 0.030, 0.039].flatMap((d) => { const o = [[]]; for (const p of clip(gTopL)) { const q = [p[0], p[1] - d], e = dH(q[0], q[1]); if (e < -0.006 || e > 0.024) o[o.length - 1].push(q); else o.push([]); } return o.filter((l) => l.length > 1).map((p) => ({ p, c: false })); })] }); // cam altındaki dar kıvrım: parlama çizik çizik kırılmasın
  // --- spoyler (kapakla birlikte açılır)
  const spE = smooth([[4.422, 0], [4.419, 0.2], [4.407, 0.36], [4.396, 0.45], [4.385, 0.505]], 0.02), RF = surf((x, y, z) => { z = Math.abs(z); const a = y - roof(x) + z * z * (0.105 + 0.12 * z * z), b = z - sideG(x, y), u = a + 0.055, v = b + 0.055; return u <= 0 || v <= 0 ? Math.max(a, b) : Math.sqrt(u * u + v * v) - 0.055; }, CH);
  const RX = (l) => l.map((p) => CH.P.inv(...RF.lift('T', p[0], p[1]))); const eP = smooth(RX(spE).filter((_, i) => i % 3 === 0).concat(conv([[4.372, 1.574], [4.352, 1.552]], 'S', 'P', RF)), 0.012), lo = conv([[4.165, 1.5475], [4.25, 1.5475], [4.330, 1.5475]], 'S', 'P', RF);
  X.spo = cat(rfB, lo, rev(eP)); X.RF = RF;
  panel(G, RF, 'P', X.spo, [], { ...base, h: 0.035 / Q, hb: 0.016 / Q, mat: M.roof, bone: K.gate, grp: K.gate, seam: [mid], hem: [[0.0015, -0.0008], [0.005, 0.0], [0.016, 0.002], [0.0215, 0.007]] });
  panel(G, RF, 'P', inset(X.spo, 0.0065).map((p) => [p[0], Math.min(p[1], top)]), [], { ...base, h: 0.05 / Q, hb: 0.03 / Q, lev: -0.0213, flip: true, gap: 0, mat: M.plastic, bone: K.gate, grp: K.gate, hem: [] });
  G.mirror(m0); X.lampR = lampR;
  // --- çamurluklar: şarj kapağı yalnız solda (sürücü tarafı)
  panel(G, S, 'P', X.fend, [flapP], { ...base, hem: base.hem }); panel(G, S, 'P', flapP, [], { ...base, h: 0.024 / Q, bone: K.flap, grp: K.flap, hem: [...HEMS, [0.021, 0.02]] }); { const T = new Geo(); panel(T, S, 'P', X.fend, [], { ...base }); G.append(T, true); }
  chargePort(G, flapP);
  return X;
}
import { yE as yEx, yU as yUx, ySh as ySx } from './surface.js';
