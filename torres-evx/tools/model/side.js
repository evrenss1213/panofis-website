// Yan taraf: çamurluk ve kapı kaplamaları, marşpiyel, kollar, aynalar, raylar, camlar, direkler, kapı boşlukları.
import { v3, lerp, clamp, sstep, rounded, inside, area2, DEG, TAU } from './math.js';
import { MAT as M, BONE as K, panel, sweep, inset, loop, rrect, ring, meet, sub } from './geo.js';
import { S, UP, LOW, CH, push, surf, yB, polyDist, roof, WS } from './surface.js';
import { frame, fr, fd, at, box, plate, lathe, loft } from './prim.js';
import { LN, smooth, to, conv, cat, rev, cut, cre, ext, T3 } from './body.js';

// Nokta çevresinden kubbe haritası: kapalı küçük gövdeler (ayna, başlık) için tek parça ağ
export const dome = (c, fwd, up = [0, 1, 0], far = 0.6) => { const f = v3.norm(fwd), r = v3.norm(v3.cross(f, up)), u = v3.cross(r, f); return { ray: (a, b) => { const t = Math.hypot(a, b), s = t > 1e-9 ? Math.sin(t) / t : 1, k = Math.cos(t), d = [0, 1, 2].map((i) => f[i] * k + r[i] * a * s + u[i] * b * s); return [...c, ...d, far]; }, inv: (x, y, z) => { const d = v3.norm([x - c[0], y - c[1], z - c[2]]), k = clamp(v3.dot(d, f), -1, 1), t = Math.acos(k), a = v3.dot(d, r), b = v3.dot(d, u), h = Math.hypot(a, b) || 1; return [a / h * t, b / h * t]; } }; };
export const rbox = (x, y, z, hx, hy, hz, r) => { const a = Math.abs(x) - hx + r, b = Math.abs(y) - hy + r, c = Math.abs(z) - hz + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; };
export const circ = (cx, cy, r, n = 24, ry = r) => Array.from({ length: n }, (_, i) => [cx + Math.cos(i / n * TAU) * r, cy + Math.sin(i / n * TAU) * ry]);

export function side(G, X, Q = 1) {
  const m0 = G.mark(), GAP = 0.0019, hC = [[0.0022, 0.0004], [0.005, 0.0014], [0.036, 0.0018]], h = 0.03 / Q, hb = 0.017 / Q, cl = { h, hb, lev: 0.0075, mat: M.plastic, bone: 0, hem: hC, gap: GAP };
  // ---- kaplamalar
  const Y = (y, a = 0, b = 6) => [[a, y], [b, y]], dF = ext(LN.dF, 0.02, 0), bF = [[1.36, 0.356], [1.445, 0.356]];
  panel(G, S, 'S', loop(LN.arFo, rev(dF), bF.slice().reverse(), rev(LN.arFi), Y(0.246, 0.2, 0.7)), [], cl);
  const lowB = Y(0.356, 1.3, 3.3); const spX = ext(LN.sp, 0, 0.03); X.cladF = loop(X.DFlow, spX, rev(lowB), dF); X.cladR = loop(X.DRlow, rev(LN.dR), LN.arRi, rev(lowB), spX);
  panel(G, S, 'S', X.cladF, [], { ...cl, bone: K.dFL, grp: K.dFL }); panel(G, S, 'S', X.cladR, [], { ...cl, bone: K.dRL, grp: K.dRL });
  panel(G, S, 'S', loop(LN.arRo, Y(0.262, 3.9, 4.4), rev(LN.arRi), LN.dR), [], { ...cl, gap: 0.0005 });
  panel(G, S, 'S', [[1.404, 0.3525], [3.156, 0.3525], [3.146, 0.212], [1.420, 0.212]], [], { ...cl, lev: -0.004, gap: 0, h: 0.05, hem: [[0.004, 0.002], [0.02, 0.006], [0.12, 0.02]] });
  // ---- davlumbaz
  for (const [l, cx] of [[LN.arFi, 0.935], [LN.arRi, 3.615]]) {
    const p = l.filter((q) => q[1] > 0.22), out = p.map((q) => { const s = S.lift('S', q[0], q[1], -0.004); return s; }), R0 = 0.425, mid = p.map((q) => { const a = Math.atan2(q[1] - 0.364, q[0] - cx), r = Math.max(R0, Math.hypot(q[0] - cx, q[1] - 0.364)); return [cx + Math.cos(a) * r, 0.364 + Math.sin(a) * r, 0.78]; }), zi = cx > 2 ? 0.690 : 0.52, inn = mid.map((q) => [q[0], q[1], zi]);
    loft(G, [out, mid.map((q, i) => v3.lerp(out[i], q, 0.3)), mid, inn], { mat: M.liner, bone: 0, ao: 0.5 }, { close: false, flip: true }); const c = G.n, o = { mat: M.liner, bone: 0 }; G.vert([cx, 0.42, zi], [0, 0, 1], 0, 0, o, 0.3); inn.forEach((q) => G.vert(q, [0, 0, 1], 0, 0, o, 0.4)); for (let i = 0; i < inn.length - 1; i++) G.tri(c, c + 2 + i, c + 1 + i, M.liner);
    lathe(G, frame([cx, 0.364, 0.60], [1, 0, 0]), [[0.045, -0.1], [0.045, 0.16], [0.075, 0.17], [0.075, 0.2]], 20, { mat: M.metal, bone: 0, ao: 0.4 }); // aks
  }
  // ---- kapı kolları
  for (const [xc, yc, b, d] of [[2.345, 0.9925, K.hFL, K.dFL], [3.362, 1.0275, K.hRL, K.dRL]]) {
    const c = S.lift('S', xc, yc), a = S.lift('S', xc - 0.12, yc), e = S.lift('S', xc + 0.12, yc), tx = v3.norm(v3.sub(e, a)), n = S.normal(...c), F = frame(c, tx, v3.cross(n, tx)); const nS = 26, rings = [];
    for (let i = 0; i <= nS; i++) { const t = -1 + 2 * i / nS, u = t * 0.126, q = Math.abs(t), z = 0.0305 * (1 - sstep(0.62, 1.0, q)) + 0.0035, hh = lerp(0.0150, 0.0118, q ** 2) * (q > 0.94 ? Math.sqrt(1 - ((q - 0.94) / 0.062) ** 2) : 1), th = lerp(0.0075, 0.0058, q) , slope = Math.sin(clamp((q - 0.62) / 0.38) * Math.PI) * 0.35 * Math.sign(t); const r = []; for (let k = 0; k < 18; k++) { const w = k / 18 * TAU, cw = Math.cos(w), sw = Math.sin(w), sg = (v, p) => Math.sign(v) * Math.abs(v) ** p; const y = sg(cw, 0.62) * hh, zz = sg(sw, 0.8) * th * (sw > 0 ? 1 : 0.8); r.push(fr(F, u + zz * slope, y + 0.002 * (1 - q), z + zz)); } rings.push(r); }
    loft(G, rings, { mat: M.paint, bone: b, grp: d }, { flip: true, cap0: true, cap1: true });
    if (d === K.dFL) lathe(G, at(F, 0.112, 0.001, 0.0085), [[0.0052, -0.004], [0.0050, 0.0012, 1], [0.0044, 0.0012, 1], [0.0044, 0.0004], [0, 0.0004]], 14, { mat: M.chrome, bone: d, grp: d });
  }
  // ---- aynalar
  { const c = [1.700, 1.2165, 0.894], DC = { M: dome(c, [-1, 0, 0.05]) }, g = (x, y, z) => { const w = (z - 0.768) / 0.250, x0 = 1.556 + 0.060 * Math.max(0, w) ** 2.4 + 0.10 * Math.max(0, w - 0.72) ** 1.6, cy = 1.2135 + 0.006 * w, hy = lerp(0.0555, 0.0525, w), a = rbox(x - (x0 + 0.13), y - cy - 0.06 * (x - 1.64) * 0.3, z - 0.8885, 0.13, hy, 0.1205, 0.028); return Math.max(a, x - 1.712 + 0.012 * w); }, mS = surf(g, DC), rim = []; for (let i = 0; i < 72; i++) { const w = i / 72 * TAU, y = 1.2165 + Math.sin(w) * 0.2, z = 0.894 + Math.cos(w) * 0.3; const e = [Math.cos(w), Math.sin(w)]; let lo = 0.6, hi = 2.4; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2, p = mS.lift('M', e[0] * m, e[1] * m), w2 = (p[2] - 0.768) / 0.25; if (p[0] < 1.709 - 0.012 * w2) lo = m; else hi = m; } rim.push([e[0] * lo, e[1] * lo]); }
    const zy = (pts) => pts.map((p) => { let q = [1.56, p[1], p[0]]; for (let k = 0; k < 6; k++) { const uv = DC.M.inv(...q), r = mS.lift('M', ...uv); q = [r[0], p[1], p[0]]; } return DC.M.inv(...q); }), o = { h: 0.10, hb: 0.05, bone: K.mL, grp: K.mL };
    // sınyal ve gümüş blok: ön yüzde (z, y)
    const blk = zy(rounded([[0.905, 1.1905, 0.006], [1.0035, 1.1910, 0.004], [1.0035, 1.2440, 0.004], [0.905, 1.2460, 0.008]], 0, 0.006)), ind = zy(rounded([[0.950, 1.2025, 0.004], [1.0020, 1.2030, 0.002], [1.0020, 1.2265, 0.002], [0.950, 1.2270, 0.004]], 0, 0.005)), hm = [[0.0008, 0.0012], [0.004, 0.0016]];
    const lowL = zy(smooth([[0.77, 1.1815], [0.86, 1.1790], [0.93, 1.1785], [1.0155, 1.1820]], 0.02));
    panel(G, mS, 'M', rim, [blk], { ...o, mat: M.paint, gap: 0.0009, hem: [...hm, [0.008, 0.004]] }); panel(G, mS, 'M', blk, [ind], { ...o, mat: M.satin, gap: 0.0009, hem: hm, lev: 0.0004 }); panel(G, mS, 'M', ind, [zy(rounded([[0.957, 1.2095, 0.003], [1.0005, 1.2100, 0.001], [1.0005, 1.2198, 0.001], [0.957, 1.2198, 0.003]], 0, 0.005))], { ...o, mat: M.gloss, gap: 0.0005, hem: hm }); panel(G, mS, 'M', zy([[0.956, 1.2088], [1.0008, 1.2093], [1.0008, 1.2204], [0.956, 1.2204]]), [], { ...o, mat: M.turn, lev: -0.0012, grp: 9 });
    const FM = frame([1.7025, 1.2145, 0.8885], [0.03, 0, -1], [0, 1, 0]); // cam geriye bakar
    plate(G, FM, rounded([[-0.112, -0.047, 0.026], [0.112, -0.049, 0.026], [0.112, 0.049, 0.026], [-0.112, 0.047, 0.026]], 0, 0.006), -0.004, 0.0015, 0.001, { mat: M.mirror, bone: K.mL, grp: K.mL }, { h: 0.05, hb: 0.03, dome: (a, b) => 0.002 - 0.12 * (a * a + b * b) });
    plate(G, FM, rounded([[-0.1195, -0.0545, 0.029], [0.1195, -0.0560, 0.029], [0.1195, 0.0560, 0.029], [-0.1195, 0.0545, 0.029]], 0, 0.006), -0.03, 0.0005, 0.001, { mat: M.plastic, bone: K.mL, grp: K.mL }, { holes: [rounded([[-0.113, -0.048, 0.027], [0.113, -0.050, 0.027], [0.113, 0.050, 0.027], [-0.113, 0.048, 0.027]], 0, 0.006)], h: 0.05, hb: 0.02 });
    // ayak: kapıdan gövdeye eğik kol
    const sec = (t) => { const o0 = v3.lerp([1.534, 1.046, 0.845], [1.592, 1.176, 0.905], t); return o0; }, rg = []; for (let i = 0; i <= 8; i++) { const t = i / 8, o0 = sec(t), w = lerp(0.052, 0.050, t), d = lerp(0.024, 0.028, t), r = []; for (let k = 0; k < 20; k++) { const a = k / 20 * TAU, ca = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7, sa = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7; r.push([o0[0] + ca * w - 0.004, o0[1] - sa * d * 0.55 + (1 - t) * sa * -0.018, o0[2] + sa * d]); } rg.push(r); }
    loft(G, rg, { mat: M.paint, bone: K.mL, grp: K.mL }, { flip: false });
  }
  // ---- tavan rayı
  { const p = smooth([[1.935, 1.560, 0.602], [2.000, 1.600, 0.600], [2.070, 1.638, 0.597], [2.150, 1.663, 0.594], [2.300, 1.679, 0.590], [2.60, 1.690, 0.586], [2.90, 1.6925, 0.584], [3.20, 1.687, 0.582], [3.40, 1.676, 0.580], [3.52, 1.664, 0.578], [3.64, 1.645, 0.575], [3.745, 1.614, 0.570]], 0.04), n = p.length - 1; const sec = rrect(0.026, 0.040, 0.008, 3);
    sweep(G, p, (t) => { const k = Math.min(1, Math.min(t, 1 - t) / 0.07), e = lerp(0.6, 1, Math.sqrt(k)); return sec.map(([a, b]) => [a * lerp(0.8, 1, k), b * e]); }, { mat: M.plastic, bone: 0 });
    for (const [x, w] of [[2.055, 0.080], [3.60, 0.12], [2.86, 0.05]]) { const y0 = UP.lift('T', x, 0.575)[1]; const top = p.reduce((b, q) => (Math.abs(q[0] - x) < Math.abs(b[0] - x) ? q : b)); const F = frame([x, (y0 + top[1]) / 2 - 0.008, top[2] - 0.004], [1, 0, 0]); box(G, F, w, Math.max(0.01, (top[1] - y0) / 2 + 0.006), 0.0115, 0.006, { mat: M.plastic, bone: 0 }, { tx: 0.8, tz: 0.9 }); } }
  // ---- bel çıtaları
  for (const [d, x0, x1] of [[K.dFL, 1.500, 2.5275], [K.dRL, 2.5395, 3.512]]) { const up = [], dn = []; for (let i = 0; i <= 40; i++) { const x = lerp(x0, x1, i / 40); up.push([x + (d === K.dFL ? 0.004 : 0.003) * (i / 40), yB(x) + 0.0175]); dn.push([x, yB(x) - 0.0025]); } panel(G, UP, 'S', cat(dn, rev(up)), [], { h: 0.02, hb: 0.02, lev: 0.0042, mat: M.gloss, bone: d, grp: d, hem: [[0.0015, 0.0006], [0.004, 0.0014], [0.012, 0.0018]] }); }
  // ---- C direği süsü (dokulu siyah)
  const SX = (l) => conv(l, 'S', 'P', UP), TX = (l) => l.map((p) => CH.P.inv(...UP.lift('T', p[0], p[1])));
  const dRP = SX(cut(LN.dR, [[3.3, 1.571], [3.45, 1.571]], [[3.4, 1.2705], [3.6, 1.2705]])); X.garn = cat(SX(X.cg), TX(X.cgT), SX(X.cgE), SX([[3.809, 1.548], [3.8375, 1.500], [3.867, 1.446], [3.932, 1.344], [3.978, 1.290]]), conv([[3.970, 1.2815], [3.75, 1.2765], [3.503, 1.2705]], 'S', 'P'), rev(dRP).slice(1));
  panel(G, S, 'P', X.garn, [], { h: 0.03, hb: 0.016, gap: GAP, mat: M.garnish, bone: 0, hem: [[0.0014, 0], [0.004, 0.0003], [0.030, 0.0005]] });
  // ---- camlar
  const gl = (o) => ({ h: 0.05, hb: 0.03, bone: 0, ...o });
  const gate = smooth([[4.158, 1.534], [4.256, 1.377], [4.340, 1.232]], 0.02); X.gcut = gate;
  X.qg = cat([[3.820, 1.5455], [3.8415, 1.500], [3.871, 1.446], [3.936, 1.344], [3.990, 1.2865]], [[4.112, 1.2275], [4.3385, 1.2275]], rev(gate), [[4.150, 1.5455]]);
  panel(G, UP, 'S', X.qg, [], gl({ lev: -0.0005, mat: M.gSide, hem: [[0.001, 0.0003]] })); panel(G, UP, 'S', inset(X.qg, -0.002), [inset(X.qg, 0.030)], { h: 0.03, hb: 0.03, lev: -0.0050, mat: M.felt, bone: 0, ao: 0.6 });
  for (const [w, b, d, x0, x1] of [[X.WF, K.gFL, K.dFL, 0, 0], [X.WR, K.gRL, K.dRL, 0, 0]]) { const g = inset(w, -0.011).map((p) => (p[1] < 1.23 ? [p[0], p[1] - 0.030] : p)); panel(G, UP, 'S', g, [], gl({ lev: -0.0072, mat: M.gSide, bone: b, grp: d })); // fitil
    const run = inset(w, 0.0005); for (const [o, dd] of [[0, -0.004]]) { const pts = []; for (let i = 0; i < run.length; i++) { const p = run[i], q = run[(i + 1) % run.length], k = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.05)); for (let j = 0; j < k; j++) pts.push([lerp(p[0], q[0], j / k), lerp(p[1], q[1], j / k)]); } const P3 = pts.map((p) => UP.lift('S', p[0], p[1], dd)); sweep(G, P3, () => ring(0.0042, 6), { mat: M.rubber, bone: d, grp: d }, { close: true, up: (t, p) => UP.normal(...p) }); } }
  // ---- kapı boşluğu çerçevesi ve fitiller
  const ap = (D) => { const n = D.length, s = area2(D) > 0 ? 1 : -1; return D.map((p, i) => { const a = D[(i + n - 1) % n], b = D[(i + 1) % n], x = b[0] - a[0], y = b[1] - a[1], q = Math.hypot(x, y) || 1, d = lerp(0.043, 0.015, sstep(yB(p[0]) - 0.06, yB(p[0]) + 0.04, p[1])) * s; return [p[0] - y / q * d, p[1] + x / q * d]; }); }, even = (l, st) => { const o = []; for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length], k = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / st)); for (let j = 0; j < k; j++) o.push([lerp(p[0], q[0], j / k), lerp(p[1], q[1], j / k)]); } return o; }, soft = (l, k) => { for (let i = 0; i < k; i++) l = l.map((p, j) => { const a = l[(j + l.length - 1) % l.length], b = l[(j + 1) % l.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; }); return l; };
  const DFo = loop(rev(LN.dF), Y(0.372, 1.2, 3.4), rev(LN.sp), Y(1.571, 1.9, 3.5).reverse(), rev(LN.frA)), DRo = loop(LN.sp, Y(0.372, 1.2, 3.4), [[3.10, 0.30], [3.140, 0.44], [3.19, 0.56], [3.28, 0.70], [3.36, 0.775], [3.45, 0.815], [3.52, 0.83]], rev(LN.dR), Y(1.571, 1.9, 3.5).reverse());
  X.apF = soft(even(ap(DFo), 0.02), 3); X.apR = soft(even(ap(DRo), 0.02), 3);
  const outl = loop([[1.40, 0.30], [1.395, 0.75], [1.395, 1.04], [1.44, 1.16], [1.50, 1.225], [1.75, 1.40], [2.03, 1.590]], [[1.98, 1.588], [3.44, 1.588]], [[3.385, 1.60], [3.42, 1.50], [3.52, 1.268], [3.57, 1.12], [3.55, 0.93], [3.505, 0.80], [3.40, 0.74]], [[3.52, 0.812], [3.45, 0.79], [3.36, 0.745], [3.28, 0.67], [3.20, 0.545], [3.155, 0.43], [3.145, 0.28]], [[3.3, 0.335], [1.3, 0.335]]);
  const oP = conv(outl, 'S', 'P'), aFP = conv(X.apF, 'S', 'P'), aRP = conv(X.apR, 'S', 'P');
  panel(G, S, 'P', oP, [aFP, aRP], { h: 0.05, hb: 0.022, lev: -0.026, mat: M.jamb, bone: 0, hem: [[0.003, 0.0004], [0.010, 0.002], [0.085, 0.006]], ao: 1, ao2: 0.05 });
  for (const l of [aFP, aRP]) { const p3 = l.filter((_, i) => i % 2 === 0).map((p) => { const q = S.lift('P', p[0], p[1], -0.021); return q; }); sweep(G, p3, () => ring(0.0070, 7), { mat: M.seal, bone: 0, ao: 1, ao2: 0.1 }, { close: true, up: (t, p) => S.normal(...p) }); }
  G.mirror(m0);
  // ---- köpekbalığı anten (tek)
  { const c = UP.lift('T', 3.905, 0), rg = [], n = 14; for (let i = 0; i <= n; i++) { const t = i / n, y = 0.056 * t, x0 = -0.082 + 0.118 * t ** 0.85, x1 = 0.062 - 0.006 * t, w = 0.030 * (1 - t) ** 0.55 + 0.0022, r = []; for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, cx = (x0 + x1) / 2, hx = (x1 - x0) / 2; r.push([c[0] + cx + Math.cos(a) * hx, c[1] - 0.003 + y - 0.0003 * i, Math.sin(a) * w * (0.55 + 0.45 * Math.sin(Math.acos(Math.cos(a)) / 1.0) ** 0.5) * (0.75 + 0.25 * Math.cos(a))]); } rg.push(r); } loft(G, rg, { mat: M.gloss, bone: 0 }, { cap1: true }); }
}
