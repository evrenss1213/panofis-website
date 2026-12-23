// Ön yüz: ışık bandı, hava yarığı, far çukurları, çeki kancası kapakları, plaka, ızgara, gümüş dudak.
import { v3, lerp, clamp, sstep, rounded, inside, area2, DEG } from './math.js';
import { MAT as M, BONE as K, panel, sweep, inset, loop, rrect, meet, sub } from './geo.js';
import { S, CH, push, surf } from './surface.js';
import { frame, fr, fd, at, box, plate, lathe, loft, text } from './prim.js';
import { smooth, to, conv, cat, rev, cut, cre, T3 } from './body.js';

const SE = [[0, -1], [0, 2]], rect = (a, b, c, d, r = 0, h = 0.006) => (r ? rounded([[a, b, r], [c, b, r], [c, d, r], [a, d, r]], 0, h) : [[a, b], [c, b], [c, d], [a, d]]);
export function front(G, X, Q = 1) {
  const m0 = G.mark(), h = 0.03 / Q, FW = (l) => to('FW', l), P = (o, hol, lev, mat, hem = [], e = {}) => panel(G, S, 'FW', o, hol, { h, hb: 0.016 / Q, lev, mat, bone: 0, hem, seam: [SE], ...e });
  // ---- ışık bandı
  const bar = cat(X.barB, rev(X.barT)), bIn = inset(bar, 0.003).map((p) => [Math.max(p[0], 0), p[1]]);
  P(inset(bar, -0.002).map((p) => [Math.max(p[0], 0), p[1]]), [], -0.029, M.housing);
  P(bIn, [], -0.0015, M.gLamp, [], { h: 0.04 / Q });
  const yc = 0.9015, dot = [0.0725, 0.2175, 0.3625], hr = [[0.0012, 0.0006], [0.020, 0.0006]];
  for (const z of dot) {
    P(rect(z - 0.0455, yc - 0.0215, z + 0.0455, yc + 0.0215, 0.005), [rect(z - 0.0385, yc - 0.0130, z + 0.0385, yc + 0.0130, 0.0012, 0.002)], -0.0065, M.gloss, hr, { hb: 0.012 });
    P(rect(z - 0.039, yc - 0.0135, z + 0.039, yc + 0.0135), [], -0.0085, M.drl, [], { hb: 0.012, grp: 0, uv: (u, v) => [u, (v - yc) / 0.0135] });
    P(rect(z - 0.036, yc + 0.0215, z + 0.036, yc + 0.0275), [], -0.0075, M.gloss, hr, { hb: 0.012 }); P(rect(z - 0.036, yc - 0.0285, z + 0.036, yc - 0.0215), [], -0.0075, M.gloss, hr, { hb: 0.012 });
  }
  for (const z of [0, 0.145, 0.290, 0.4345]) { // tırtıklı ara bloklar
    const a = z ? z - 0.0255 : 0, b = z + 0.0255; P(rect(a, yc - 0.024, b, yc + 0.024), [], -0.015, M.plastic, [[0.014, 0]], { hb: 0.014 });
    for (let i = 0; i < 4; i++) { const y = yc - 0.0165 + i * 0.011; P(rect(a, y - 0.0027, b, y + 0.0027), [], -0.0075, M.gloss, [[0.0008, 0.0005], [0.008, 0.0005]], { hb: 0.02 }); }
  }
  const cen = smooth(FW([[0.116, 0.9035, 0.468], [0.17, 0.9065, 0.61], [0.262, 0.9125, 0.71], [0.345, 0.9205, 0.782], [0.400, 0.9275, 0.822]]), 0.02), hw = (t) => lerp(0.0128, 0.0100, t), nC = cen.length - 1;
  const strip = (e, s0, s1) => { const up = cen.map((p, i) => [p[0], p[1] + hw(i / nC) + e]), dn = cen.map((p, i) => [p[0], p[1] - hw(i / nC) - e]); up[0][0] -= s0; dn[0][0] -= s0; up[nC][0] += s1 + 0.012; dn[nC][0] += s1; return cat(dn, rev(up)); };
  P(strip(0.0095, 0.007, 0.010), [strip(0, 0, 0)], -0.0065, M.gloss, hr, { hb: 0.014 });
  P(strip(0.0008, 0.0006, 0.0008), [], -0.0085, M.drl, [], { hb: 0.014, grp: 2, uv: (u, v) => [u, 0] });
  // ---- hava yarığı ve kamera
  P(inset(X.slit, -0.003).map((p) => [Math.max(p[0], 0), p[1]]), [], -0.034, M.liner);
  P(rounded([[0.050, 0.6735, 0.003], [0.430, 0.6755, 0.003], [0.432, 0.703, 0.003], [0.050, 0.6975, 0.003]], 0, 0.004), [rounded([[0.062, 0.6795, 0.003], [0.418, 0.6812, 0.003], [0.420, 0.6975, 0.003], [0.062, 0.6920, 0.003]], 0, 0.004)], -0.014, M.plastic, [[0.001, 0.0007], [0.018, 0.0007]]);
  P(rect(0.060, 0.678, 0.421, 0.6985), [], -0.0165, M.gloss, [], {}); P(rounded([[0.436, 0.6755], [0.516, 0.6765], [0.550, 0.7050], [0.436, 0.703]], 0, 0.004), [], -0.012, M.plastic, [[0.001, 0.0008], [0.02, 0.0008]]);
  P(rect(0, 0.6665, 0.043, 0.7035), [], -0.002, M.plastic, [[0.0015, 0.0012], [0.03, 0.0014]], { hb: 0.01 });
  { const c = S.lift('FW', 0, 0.685), F = frame([c[0], c[1], 0], [0, 0, 1], [0, 1, 0]); lathe(G, F, [[0.0088, -0.002], [0.0088, 0.0028], [0.0078, 0.0038, 1], [0.0060, 0.0030, 1], [0.0046, 0.0042], [0.0020, 0.0054], [0, 0.0056]], 20, { mat: M.gloss, bone: 0 }, { a0: -Math.PI / 2, a1: Math.PI / 2, mats: [M.gloss, M.gloss, M.lens] }); }
  // ---- far çukuru
  const RM = [[0.104, 0.594, 0.583], [0.335, 0.700, 0.835], [0.350, 0.392, 0.831], [0.330, 0.369, 0.812], [0.178, 0.371, 0.664], [0.112, 0.480, 0.590]], PD = [[0.234, 0.621, 0.675], [0.324, 0.691, 0.836], [0.339, 0.414, 0.834], [0.322, 0.401, 0.814], [0.285, 0.405, 0.684], [0.250, 0.474, 0.662]], RC = FW(RM), nR = RC.length;
  const mapP = (u, v) => { let b = 1e9, r; for (let i = 0; i < nR; i++) { const a = RC[i], c = RC[(i + 1) % nR], dx = c[0] - a[0], dy = c[1] - a[1], t = clamp(((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy)), d = Math.hypot(a[0] + dx * t - u, a[1] + dy * t - v); if (d < b) { b = d; r = v3.lerp(PD[i], PD[(i + 1) % nR], t); } } return r; };
  const dense = []; { const l = X.pock, n = l.length; for (let i = 0; i < n; i++) { const a = l[i], b = l[(i + 1) % n], k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.012)); for (let j = 0; j < k; j++) dense.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]); } }
  let pod = dense.map((p) => mapP(p[0], p[1])); for (let k = 0; k < 2; k++) pod = pod.map((p, i) => v3.mul(v3.add(v3.add(pod[(i + pod.length - 1) % pod.length], v3.mul(p, 2)), pod[(i + 1) % pod.length]), 0.25));
  const rim = dense.map((p) => S.lift('FW', p[0], p[1])), nrm = rim.map((p) => S.normal(...p)), wall = [[], [], [], [], [], [], []];
  rim.forEach((p, i) => { const q = pod[i], n = nrm[i]; let t = v3.sub(q, p); const L = v3.len(t); t = v3.norm(v3.mad(t, n, -v3.dot(t, n))); const e = Math.min(0.007, L * 0.3), p1 = v3.mad(p, t, e), w = v3.norm(v3.sub(q, p1)), p2 = v3.mad(p1, w, e); [0, 0.3, 0.65, 1].forEach((s, k) => wall[k].push(v3.add(v3.add(v3.mul(p, (1 - s) ** 2), v3.mul(p1, 2 * s * (1 - s))), v3.mul(p2, s * s)))); wall[4].push(v3.lerp(p2, q, 0.35)); wall[5].push(v3.lerp(p2, q, 0.7)); wall[6].push(q); });
  loft(G, wall, { mat: M.paint, bone: 0 }, { flip: true });
  // çukur dibindeki yerel çerçeve: düzlem uydurma
  const cP = v3.mul(pod.reduce(v3.add, [0, 0, 0]), 1 / pod.length); let ax = v3.norm(v3.sub(v3.mul(v3.add(PD[1], PD[2]), 0.5), v3.mul(v3.add(PD[0], PD[5]), 0.5))); const F0 = frame(cP, ax, [0, 1, 0]);
  const F = F0, loc = pod.map((p) => { const d = v3.sub(p, F.o); return [v3.dot(d, F.x), v3.dot(d, F.y), v3.dot(d, F.z)]; }), poly = loc.map((p) => [p[0], p[1]]), CCW = area2(poly) > 0 ? poly : rev(poly);
  let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sz = 0, sxz = 0, syz = 0; const nL = loc.length; for (const [a, b, c] of loc) { sx += a; sy += b; sz += c; sxx += a * a; syy += b * b; sxy += a * b; sxz += a * c; syz += b * c; } sx /= nL; sy /= nL; sz /= nL; const Cxx = sxx / nL - sx * sx, Cyy = syy / nL - sy * sy, Cxy = sxy / nL - sx * sy, Cxz = sxz / nL - sx * sz, Cyz = syz / nL - sy * sz, dt = Cxx * Cyy - Cxy * Cxy, ka = (Cxz * Cyy - Cyz * Cxy) / dt, kb = (Cyz * Cxx - Cxz * Cxy) / dt, pl = (a, b) => sz + ka * (a - sx) + kb * (b - sy);
  const deep = loc.map(([a, b, c]) => fr(F, a * 0.985, b * 0.985, c - 0.010)), deep2 = loc.map(([a, b]) => fr(F, a * 0.985, b * 0.985, pl(a, b) - 0.062)); loft(G, [pod, deep, deep2], { mat: M.housing, bone: 0 }, { flip: true });
  const o = (mat, e = {}) => ({ mat, bone: 0, ...e }), inP = inset(CCW, 0.0045), D = -0.012; // cam yüzey 1 cm içeride
  plate(G, F, inP, D, D, 0, o(M.gLamp), { h: 0.03, hb: 0.014, curveZ: (a, b) => pl(a, b), dome: (a, b) => 0.004 - 0.35 * (a * a + 0.4 * b * b), sides: false });
  plate(G, F, CCW, D - 0.012, D + 0.0005, 0.001, o(M.gloss), { holes: [inset(CCW, 0.0055)], h: 0.02, hb: 0.012, curveZ: pl });
  plate(G, F, CCW, -0.066, -0.060, 0, o(M.housing), { h: 0.05, hb: 0.03, curveZ: pl, sides: false });
  const yR = (a) => { let lo = 9, hi = -9; for (let i = 0, n = CCW.length; i < n; i++) { const p = CCW[i], q = CCW[(i + 1) % n]; if ((p[0] > a) !== (q[0] > a)) { const y = p[1] + (q[1] - p[1]) * (a - p[0]) / (q[0] - p[0]); lo = Math.min(lo, y); hi = Math.max(hi, y); } } return [lo, hi]; };
  const a0 = Math.min(...CCW.map((p) => p[0])), wid = Math.max(...CCW.map((p) => p[0])) - a0, pc = a0 + wid * 0.385, py = -0.012, pw = 0.047, ph = 0.072, Z = (a, b, d) => pl(a, b) + d;
  const bx = (a, b, d, hx, hy, hz, mat, r = 0.0008, grp = 0) => box(G, at(F, a, b, Z(a, b, d)), hx, hy, hz, r, o(mat, { grp }));
  for (let i = 0; i < 15; i++) { // dikey kanatçıklar
    const a = a0 + 0.010 + i * (wid - 0.018) / 14, [lo, hi] = yR(a), md = Math.abs(a - pc) < pw + 0.006; const seg = md ? [[lo + 0.007, py - ph - 0.008], [py + ph + 0.008, hi - 0.008]] : [[lo + 0.007, hi - 0.008]];
    for (const [y0, y1] of seg) if (y1 - y0 > 0.006) bx(a, (y0 + y1) / 2, -0.040, 0.0011, (y1 - y0) / 2, 0.018, M.gloss, 0.0004);
  }
  const oct = (w, q, c) => [[-w + c, -q], [w - c, -q], [w, -q + c], [w, q - c], [w - c, q], [-w + c, q], [-w, q - c], [-w, -q + c]], Fp = at(F, pc, py, Z(pc, py, -0.030));
  plate(G, Fp, oct(pw, ph, 0.016), -0.02, 0.004, 0.0012, o(M.chrome), { holes: [oct(pw - 0.0032, ph - 0.0032, 0.0148)], h: 0.02, hb: 0.02 });
  plate(G, Fp, oct(pw - 0.003, ph - 0.003, 0.0148), -0.014, -0.0135, 0, o(M.gloss), { h: 0.05, hb: 0.03, sides: false });
  plate(G, at(Fp, 0, 0, 0), rect(-pw + 0.004, -0.0030, pw - 0.004, 0.0030, 0.001, 0.002), -0.01, 0.0022, 0.0008, o(M.chrome), { h: 0.02, hb: 0.02 });
  for (const s of [1, -1]) { // iki mercek: üstte kısa, altta uzun huzme
    const yy = s * 0.0345, l = rect(-pw + 0.0065, yy - 0.0275, pw - 0.0065, yy + 0.0275, 0.009, 0.004); plate(G, Fp, l, -0.012, -0.004, 0.0015, o(M.lens), { h: 0.012, hb: 0.008, dome: (a, b) => 0.007 * (1 - (a / pw) ** 2) * (1 - ((b - yy) / 0.03) ** 2) });
    for (let i = -1; i <= 1; i++) { const q = rect(i * 0.0235 - 0.0095, yy - 0.013, i * 0.0235 + 0.0095, yy + 0.016, 0.003, 0.003); plate(G, at(Fp, 0, 0, 0.0002), q, -0.006, -0.0026, 0.001, o(s > 0 ? M.led : M.bulb), { h: 0.02, hb: 0.01, dome: (a, b) => 0.007 * (1 - (a / pw) ** 2) * (1 - ((b - yy) / 0.03) ** 2) }); }
  }
  const aL = a0 + wid * 0.70; { const [lo, hi] = yR(aL); bx(aL, (lo + hi) / 2, -0.020, 0.0016, (hi - lo) / 2 - 0.010, 0.006, M.chrome, 0.0006); const [l2, h2] = yR(a0 + 0.012); bx(a0 + 0.012, (l2 + h2) / 2 - 0.004, -0.022, 0.0013, (h2 - l2) / 2 - 0.022, 0.005, M.chrome, 0.0005); }
  { const a = a0 + wid * 0.86, [lo, hi] = yR(a); bx(a, (lo + hi) / 2, -0.028, 0.014, (hi - lo) / 2 - 0.014, 0.004, M.gloss, 0.002); plate(G, at(F, a, 0.05, Z(a, 0.05, -0.0235)), [[-0.006, -0.002], [0.002, 0.003], [-0.001, 0.003], [0.006, 0.010], [-0.002, 0.0045], [0.001, 0.0045]].reverse(), 0, 0.001, 0, o(M.chrome), { h: 0.02, hb: 0.02 }); }
  // ---- çeki kancası kapakları: siyah, üç yarıklı
  const hk = rounded([[0.348, 0.478, 0.006], [0.352, 0.596, 0.010], [0.362, 0.606, 0.008], [0.444, 0.606, 0.014], [0.462, 0.590, 0.014], [0.472, 0.478, 0.006]], 0, 0.004), slots = [0.379, 0.404, 0.429].map((z) => rounded([[z - 0.0062, 0.488, 0.004], [z + 0.0062, 0.488, 0.004], [z + 0.0062, 0.590, 0.004], [z - 0.0062, 0.590, 0.004]], 0, 0.003));
  P(hk, slots, 0.021, M.plastic, [[0.0018, 0.0002], [0.0052, 0.0022], [0.027, -0.004]], { h: 0.02, hb: 0.010 }); P(hk, [], 0.006, M.liner, [], { hb: 0.02 });
  P(rect(0.395, 0.532, 0.413, 0.548), [], 0.0165, M.plastic, [[0.01, 0]], {});
  // park sensörleri
  for (const [z, y] of [[0.312, 0.530], [0.545, 0.418]]) { const c = S.lift('FW', z, y), n = S.normal(...c); lathe(G, frame(c, v3.cross([0, 1, 0], n), [0, 1, 0]), [[0.0115, -0.002], [0.0112, 0.0012], [0.0098, 0.0019], [0, 0.0021]], 20, { mat: M.paint, bone: 0 }, { flip: false }); lathe(G, frame(c, v3.cross([0, 1, 0], n), [0, 1, 0]), [[0.0135, 0.0004], [0.0118, 0.0006]], 20, { mat: M.gloss, bone: 0 }); }
  // ---- alt ızgara
  const yT = 0.4735, grB = [[0, 0.3455], [0.46, 0.3435], [0.53, 0.334], [0.60, 0.312], [0.640, 0.318]], gr = [[0, yT], [0.4555, yT], [0.500, 0.458], [0.640, 0.318], [0.60, 0.306], [0.46, 0.330], [0, 0.332]];
  P(gr, [], -0.058, M.liner);
  P([[0, yT - 0.0055], [0.103, yT - 0.0055], [0.103, 0.345], [0, 0.345]], [], -0.008, M.plastic, [[0.0015, 0.001], [0.05, 0.001]]);
  P(rounded([[0.466, yT - 0.004], [0.498, 0.4535, 0.01], [0.612, 0.339], [0.575, 0.320], [0.472, 0.342]], 0, 0.006), [], -0.0045, M.plastic, [[0.0015, 0.001], [0.05, 0.001]], { seam: [] });
  for (let i = 0; i < 5; i++) { const y = 0.356 + i * 0.0255; P(rect(0.106, y - 0.0021, 0.470, y + 0.0021), [], -0.014 - i * 0.0008, M.grille, [[0.0008, 0.0006], [0.020, 0.0010]], { hb: 0.03 }); if (i < 4) for (let j = 0; j < 7; j++) { const z = 0.130 + j * 0.052 + (i & 1 ? 0.026 : 0); if (z < 0.466) P(rect(z - 0.0018, y + 0.002, z + 0.0018, y + 0.0235), [], -0.0175, M.grille, [[0.0006, 0.0005], [0.016, 0.0005]], { hb: 0.03 }); } }
  // ---- gümüş dudak ve siyah çene
  const seg = (p) => (t) => { for (let i = 1; i < p.length; i++) if (t <= p[i][0]) return lerp(p[i - 1][1], p[i][1], clamp((t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]))); return p[p.length - 1][1]; };
  const yt = seg([[0, 0.349], [0.44, 0.3475], [0.50, 0.343], [0.56, 0.3295], [0.62, 0.309], [0.665, 0.2935]]), yb = seg([[0, 0.3070], [0.038, 0.3070], [0.056, 0.3225], [0.176, 0.3220], [0.196, 0.3070], [0.352, 0.3060], [0.372, 0.3210], [0.478, 0.3195], [0.498, 0.3095], [0.566, 0.3015], [0.62, 0.2965], [0.665, 0.2915]]), dp = (t) => 0.0235 * (1 - sstep(0.50, 0.665, t)) + 0.0035;
  const ss = [...new Set([...Array.from({ length: 34 }, (_, i) => i * 0.0203), 0.038, 0.056, 0.176, 0.196, 0.352, 0.372, 0.478, 0.498].map((v) => Math.min(0.665, +v.toFixed(4))))].sort((a, b) => a - b), at2 = (t, y, d) => S.lift('FW', t, y, d), prof = [[0, -0.012], [0, 0.55], [0.10, 0.84], [0.45, 1.0], [0.86, 0.96], [0.985, 0.90]];
  const base2 = ss.map((t) => { const a = yt(t), b = yb(t), m = (a + b) / 2, c = S.lift('FW', t, 0.344), n = S.normal(...c); n[1] = 0; const nn = v3.norm(n); return { a, b, c, n: nn, d: dp(t) }; });
  G.grid(ss.length - 1, prof.length - 1, (i, j) => { const q = base2[Math.round(i * (ss.length - 1))], p = prof[Math.round(j * (prof.length - 1))], y = lerp(q.a, q.b, p[0]), d = p[1] < 0 ? p[1] : q.d * p[1]; const e = v3.mad([q.c[0], y, q.c[2]], q.n, d); return [e, i, j]; }, { mat: M.satin, bone: 0 }, false, true);
  G.grid(ss.length - 1, 1, (i, j) => { const q = base2[Math.round(i * (ss.length - 1))], e = v3.mad([q.c[0], lerp(q.a, q.b, 0.985 + 0.015 * j), q.c[2]], q.n, j ? -0.03 : q.d * 0.90); return [e, i, j]; }, { mat: M.satin, bone: 0, ao: 0.6 }, false, true);
  const arI = S.lift('S', 0.541, 0.30), chin = cat([[0, 0.3265], [0.46, 0.3255], [0.555, 0.320], [0.590, 0.3385], [0.63, 0.3385]], X.lowF ? [[0.66, 0.3365], ...[0.74, 0.80, 0.88, 0.95, 1.02].map((s) => [s, 0.3365])] : [], X.arFW.filter((p) => p[1] < 0.3365 && p[1] > 0.246).reverse(), [[X.arFW[0][0], 0.226], [0.95, 0.222], [0.6, 0.216], [0, 0.212]]);
  P(chin, [], -0.0035, M.plastic, [[0.002, 0.001], [0.03, 0.002]], { seam: [SE] });
  G.mirror(m0);
  // ---- plaka (tek parça, ayna yok)
  const FP = frame([0.0275, 0.5305, 0], [0, 0, 1], [0.045, 1, 0]);
  plate(G, FP, rect(-0.269, -0.0635, 0.269, 0.0635, 0.010, 0.004), -0.02, 0.004, 0.0015, { mat: M.plastic, bone: 0 }, { h: 0.2, hb: 0.05 });
  plate(G, FP, rect(-0.260, -0.055, 0.260, 0.055, 0.008, 0.004), 0.003, 0.0062, 0.0006, { mat: M.plate, bone: 0 }, { h: 0.2, hb: 0.05 });
}
