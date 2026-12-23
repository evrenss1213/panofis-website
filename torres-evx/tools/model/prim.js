// Küçük parçalar için yapı taşları: pahlı kutu, plaka, boru, torna, yazı.
import { v3, clamp, inside, area2, rounded, TAU } from './math.js';
import { mesh2d } from './region.js';
import { inset } from './geo.js';

// çerçeve: o merkez, x/y/z birim eksenler
export const frame = (o, x = [1, 0, 0], y = [0, 1, 0]) => { const X = v3.norm(x), Z = v3.norm(v3.cross(X, y)), Y = v3.cross(Z, X); return { o, x: X, y: Y, z: Z }; };
export const fr = (F, a, b, c) => [F.o[0] + F.x[0] * a + F.y[0] * b + F.z[0] * c, F.o[1] + F.x[1] * a + F.y[1] * b + F.z[1] * c, F.o[2] + F.x[2] * a + F.y[2] * b + F.z[2] * c];
export const fd = (F, a, b, c) => [F.x[0] * a + F.y[0] * b + F.z[0] * c, F.x[1] * a + F.y[1] * b + F.z[1] * c, F.x[2] * a + F.y[2] * b + F.z[2] * c];
export const at = (F, a, b, c, x, y) => ({ ...(x ? frame([0, 0, 0], fd(F, ...x), fd(F, ...(y || [0, 1, 0]))) : F), o: fr(F, a, b, c) });

// pahlı kutu: yarım boylar hx, hy, hz; r pah. taper: üst yüzde (y+) x/z küçülmesi
export function box(G, F, hx, hy, hz, r, o, { tx = 1, tz = 1, skip = '' } = {}) {
  r = Math.min(r, hx * 0.98, hy * 0.98, hz * 0.98); const b = G.n, id = {}, H = [hx, hy, hz];
  const P = (s) => { const k = s[1] > 0 ? 1 : 0, w = [k ? tx : 1, 1, k ? tz : 1]; return [s[0] * H[0] * w[0], s[1] * H[1], s[2] * H[2] * w[2]]; };
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let a = 0; a < 3; a++) { const s = [sx, sy, sz], p = P(s), n = [0, 0, 0]; n[a] = s[a]; for (let k = 0; k < 3; k++) if (k !== a) p[k] -= s[k] * r; id[sx + ',' + sy + ',' + sz + ',' + a] = G.vert(fr(F, ...p), fd(F, ...n), p[(a + 1) % 3], p[(a + 2) % 3], o, o.ao ?? 1); }
  const q = (a, b2, c, d, flip) => { if (flip) { G.tri(a, c, b2, o.mat); G.tri(a, d, c, o.mat); } else { G.tri(a, b2, c, o.mat); G.tri(a, c, d, o.mat); } }, g = (s, a) => id[s.join(',') + ',' + a];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { if (skip.includes('xyz'[a] + (s > 0 ? '+' : '-'))) continue; const u = (a + 1) % 3, v = (a + 2) % 3, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const k = [0, 0, 0]; k[a] = s; k[u] = i; k[v] = j; return g(k, a); }); q(c[0], c[1], c[2], c[3], s < 0); }
  for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3; for (const i of [-1, 1]) for (const j of [-1, 1]) { const k0 = [0, 0, 0], k1 = [0, 0, 0]; k0[a] = -1; k1[a] = 1; k0[u] = k1[u] = i; k0[v] = k1[v] = j; q(g(k0, u), g(k1, u), g(k1, v), g(k0, v), i * j < 0); } }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const s = [sx, sy, sz], [i, j, k] = [0, 1, 2].map((a) => g(s, a)); sx * sy * sz > 0 ? G.tri(i, j, k, o.mat) : G.tri(i, k, j, o.mat); }
  return b;
}
// Plaka: 2B çokgen (saat yönünün tersi olsun diye düzeltilir), F.z yönünde d0..d1 arası, üst kenar pahı r. holes: iç delikler
export function plate(G, F, poly, d0, d1, r, o, { holes = [], h = 1, hb = 1, back = false, curveZ = null, uvS = 1, sides = true, matS, dome = null, cap = true } = {}) {
  if (h === 1) { const X = poly.map((p) => p[0]), Y = poly.map((p) => p[1]); h = hb = 0.25 * Math.max(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)); } // ölçü verilmediyse plakanın boyuna göre
  const fix = (l, s) => (area2(l) * s < 0 ? l.slice().reverse() : l), O = fix(poly, 1), Hs = holes.map((l) => fix(l, -1)), cz = curveZ || (() => 0), eps = 1.2e-3;
  const nz = (x, y, e = 0) => { if (!curveZ && !dome) return [0, 0, 1]; const f = (a, b) => cz(a, b) + (dome ? dome(a, b) : 0); return v3.norm([-(f(x + eps, y) - f(x - eps, y)) / (2 * eps), -(f(x, y + eps) - f(x, y - eps)) / (2 * eps), 1]); };
  const top = [O, ...Hs].map((l) => (r > 0 ? inset(l, l === O ? r : -r) : l)); // iç kenar
  const pred = (x, y) => inside(top[0], x, y) && !top.slice(1).some((q) => inside(q, x, y)), m = cap ? mesh2d(top.map((p) => ({ p })), pred, h, hb) : { uv: [], tri: [] }, b = G.n;
  for (let i = 0; i < m.uv.length; i += 2) { const x = m.uv[i], y = m.uv[i + 1], n = nz(x, y); G.vert(fr(F, x, y, d1 + cz(x, y) + (dome ? dome(x, y) : 0)), fd(F, ...n), x * uvS, y * uvS, o, o.ao ?? 1); }
  for (let i = 0; i < m.tri.length; i += 3) G.tri(b + m.tri[i], b + m.tri[i + 1], b + m.tri[i + 2], o.mat);
  if (back) { const c = G.n; for (let i = 0; i < m.uv.length; i += 2) G.vert(fr(F, m.uv[i], m.uv[i + 1], d0 + cz(m.uv[i], m.uv[i + 1])), fd(F, 0, 0, -1), m.uv[i] * uvS, m.uv[i + 1] * uvS, o, o.ao ?? 1); for (let i = 0; i < m.tri.length; i += 3) G.tri(c + m.tri[i], c + m.tri[i + 2], c + m.tri[i + 1], o.mat); }
  if (sides) for (const [k, l] of [O, ...Hs].entries()) { // yan duvar + pah
    const n = l.length, t = top[k], os = matS !== undefined ? { ...o, mat: matS } : o;
    for (let i = 0; i < n; i++) {
      const p = l[i], q = l[(i + 1) % n], tp = t[i], tq = t[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy); if (len < 1e-6) continue; const sN = (j) => { const a = l[(j + n - 1) % n], c = l[(j + 1) % n], e = l[j % n], u = [e[0] - a[0], e[1] - a[1]], w = [c[0] - e[0], c[1] - e[1]], lu = Math.hypot(...u) || 1, lw = Math.hypot(...w) || 1; const cs = (u[0] * w[0] + u[1] * w[1]) / lu / lw; if (cs < 0.80) return [dy / len, -dx / len]; const x = u[1] / lu + w[1] / lw, y = -(u[0] / lu + w[0] / lw), g = Math.hypot(x, y) || 1; return [x / g, y / g]; }, n0 = sN(i), n1 = sN((i + 1) % n), v = G.n;
      const e0 = dome ? dome(p[0], p[1]) : 0, e1 = dome ? dome(q[0], q[1]) : 0, z0 = cz(...p), z1 = cz(...q);
      G.vert(fr(F, p[0], p[1], d0 + z0), fd(F, n0[0], n0[1], 0), 0, 0, os, o.ao ?? 1); G.vert(fr(F, q[0], q[1], d0 + z1), fd(F, n1[0], n1[1], 0), len, 0, os, o.ao ?? 1);
      G.vert(fr(F, p[0], p[1], d1 - r + z0 + e0), fd(F, n0[0], n0[1], 0), 0, 1, os, o.ao ?? 1); G.vert(fr(F, q[0], q[1], d1 - r + z1 + e1), fd(F, n1[0], n1[1], 0), len, 1, os, o.ao ?? 1);
      G.tri(v, v + 1, v + 3, os.mat); G.tri(v, v + 3, v + 2, os.mat);
      if (r > 0) { const w = G.n, a0 = nz(...tp), a1 = nz(...tq); G.vert(fr(F, p[0], p[1], d1 - r + z0 + e0), fd(F, n0[0], n0[1], 0), 0, 1, o, o.ao ?? 1); G.vert(fr(F, q[0], q[1], d1 - r + z1 + e1), fd(F, n1[0], n1[1], 0), len, 1, o, o.ao ?? 1); G.vert(fr(F, tp[0], tp[1], d1 + cz(...tp) + (dome ? dome(...tp) : 0)), fd(F, ...a0), 0, 1, o, o.ao ?? 1); G.vert(fr(F, tq[0], tq[1], d1 + cz(...tq) + (dome ? dome(...tq) : 0)), fd(F, ...a1), len, 1, o, o.ao ?? 1); G.tri(w, w + 1, w + 3, o.mat); G.tri(w, w + 3, w + 2, o.mat); }
    }
  }
}
// Torna: profil [[r, z, sert?]...] F.z ekseni çevresinde. Sert köşeler (3. değer) keskin kalır.
export function lathe(G, F, prof, n, o, { a0 = 0, a1 = TAU, flip = false, mats } = {}) {
  const segs = []; let cur = [prof[0]]; for (let i = 1; i < prof.length; i++) { cur.push(prof[i]); if (prof[i][2] || i === prof.length - 1) { segs.push(cur); cur = [prof[i]]; } }
  const full = Math.abs(a1 - a0 - TAU) < 1e-6;
  segs.forEach((s, si) => {
    const nn = s.map((p, i) => { const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)], dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1; return [dz / l, -dr / l]; }), oo = mats && mats[si] !== undefined ? { ...o, mat: mats[si] } : o, b = G.n; let len = 0;
    s.forEach((p, i) => { if (i) len += Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]); for (let j = 0; j <= n; j++) { const a = a0 + (a1 - a0) * (full && j === n ? 0 : j / n), c = Math.cos(a), d = Math.sin(a), k = flip ? -1 : 1; G.vert(fr(F, c * p[0], d * p[0], p[1]), fd(F, c * nn[i][0] * k, d * nn[i][0] * k, nn[i][1] * k), j / n, len, oo, o.ao ?? 1); } });
    for (let i = 0; i < s.length - 1; i++) for (let j = 0; j < n; j++) { const x = b + i * (n + 1) + j, y = x + n + 1; if (!flip) { G.tri(x, x + 1, y + 1, oo.mat); G.tri(x, y + 1, y, oo.mat); } else { G.tri(x, y + 1, x + 1, oo.mat); G.tri(x, y, y + 1, oo.mat); } }
  });
}
// Kesitler arası örme: rings[i][j] noktaları; normaller yüzeyden
export function loft(G, rings, o, { close = true, flip = false, cap0 = false, cap1 = false, uv = null } = {}) {
  const nu = rings[0].length, nv = rings.length; G.grid(close ? nu : nu - 1, nv - 1, (a, b) => { const i = Math.round(a * (close ? nu : nu - 1)) % nu, j = Math.round(b * (nv - 1)); const t = uv ? uv(i, j) : [a, b]; return [rings[j][i], t[0], t[1]]; }, o, close, flip);
  for (const [on, r, s] of [[cap0, rings[0], 1], [cap1, rings[nv - 1], 0]]) if (on) { const c = v3.mul(r.reduce(v3.add, [0, 0, 0]), 1 / nu); let n = [0, 0, 0]; for (let i = 0; i < nu; i++) n = v3.add(n, v3.cross(v3.sub(r[i], c), v3.sub(r[(i + 1) % nu], c))); n = v3.norm(n); if (s !== (flip ? 1 : 0)) n = v3.mul(n, -1); const q = G.vert(c, n, 0, 0, o, o.ao ?? 1); r.forEach((p) => G.vert(p, n, 0, 0, o, o.ao ?? 1)); for (let i = 0; i < nu; i++) { const a = q + 1 + i, b = q + 1 + (i + 1) % nu; (s !== (flip ? 1 : 0)) ? G.tri(q, b, a, o.mat) : G.tri(q, a, b, o.mat); } }
}
// Sade blok harfler (çizgi kalınlığı w): birim yükseklik 1. Çokgen listesi döndürür
const GL = {
  T: [0.78, [[0, 1], [0.78, 1]], [[0.39, 1], [0.39, 0]]], O: [0.86, [[0.12, 0], [0.74, 0], [0.86, 0.12], [0.86, 0.88], [0.74, 1], [0.12, 1], [0, 0.88], [0, 0.12], [0.12, 0]]], R: [0.80, [[0, 0], [0, 1], [0.68, 1], [0.80, 0.88], [0.80, 0.56], [0.68, 0.44], [0, 0.44]], [[0.40, 0.44], [0.80, 0]]],
  E: [0.72, [[0.72, 1], [0, 1], [0, 0], [0.72, 0]], [[0, 0.5], [0.62, 0.5]]], S: [0.78, [[0.78, 1], [0.12, 1], [0, 0.88], [0, 0.62], [0.12, 0.5], [0.66, 0.5], [0.78, 0.38], [0.78, 0.12], [0.66, 0], [0, 0]]], V: [0.86, [[0, 1], [0.43, 0], [0.86, 1]]], X: [0.84, [[0, 0], [0.84, 1]], [[0, 1], [0.84, 0]]],
  K: [0.80, [[0, 0], [0, 1]], [[0.78, 1], [0.10, 0.48], [0.80, 0]]], G: [0.86, [[0.86, 0.86], [0.74, 1], [0.12, 1], [0, 0.88], [0, 0.12], [0.12, 0], [0.74, 0], [0.86, 0.12], [0.86, 0.5], [0.46, 0.5]]], M: [0.98, [[0, 0], [0, 1], [0.49, 0.42], [0.98, 1], [0.98, 0]]], ' ': [0.42], e: [1.0, [[0.02, 0.5], [1.0, 0.5], [1.0, 0.86], [0.86, 1], [0.16, 1], [0.02, 0.84], [0.02, 0.16], [0.16, 0], [1.0, 0]]],
};
export function text(G, F, str, hgt, o, { w = 0.17, d = 0.0015, skew = 0, gap = 0.26, sx = 1, r = 0, center = true } = {}) {
  let tot = 0; for (const c of str) tot += (GL[c][0] + gap) * hgt * sx; let x0 = center ? -(tot - gap * hgt * sx) / 2 : 0; const k = w / 2;
  for (const c of str) {
    const [cw, ...st] = GL[c];
    for (const s of st) { // her çizgi: gönyeli şerit
      const closed = Math.hypot(s[0][0] - s[s.length - 1][0], s[0][1] - s[s.length - 1][1]) < 1e-6, p = closed ? s.slice(0, -1) : s, n = p.length, A = [], B = [];
      for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], e = p[i]; let u = [e[0] - a[0], e[1] - a[1]], v = [b[0] - e[0], b[1] - e[1]]; if (!closed && i === 0) u = v; if (!closed && i === n - 1) v = u; const lu = Math.hypot(...u), lv = Math.hypot(...v), nu = [-u[1] / lu, u[0] / lu], nv = [-v[1] / lv, v[0] / lv], m = [nu[0] + nv[0], nu[1] + nv[1]], q = k * 2 / Math.max(0.35, m[0] * m[0] + m[1] * m[1]), m2 = [m[0] * q, m[1] * q], cl = (y) => k + clamp(y, 0, 1) * (1 - w); A.push([e[0] + m2[0], cl(e[1]) + m2[1]]); B.push([e[0] - m2[0], cl(e[1]) - m2[1]]); }
      const map = ([x, y]) => [x0 + (x * sx + y * skew) * hgt, (y - 0.5) * hgt];
      // üst yüz: çizgi ince olduğundan ağ yerine iki kenar arasında dörtgen şerit
      for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n; let q = [A[i], A[j], B[j], B[i]].map(map); if (area2(q) < 0) q = q.reverse(); const v = G.n; for (const [x, y] of q) G.vert(fr(F, x, y, d), fd(F, 0, 0, 1), x, y, o, o.ao ?? 1); G.tri(v, v + 1, v + 2, o.mat); G.tri(v, v + 2, v + 3, o.mat); }
      if (closed) { const [P, H] = Math.abs(area2(A)) > Math.abs(area2(B)) ? [A, B] : [B, A]; plate(G, F, P.map(map), 0, d, 0, o, { holes: [H.map(map)], cap: false }); } else plate(G, F, [...A, ...B.slice().reverse()].map(map), 0, d, 0, o, { cap: false });
    }
    x0 += (cw + gap) * hgt * sx;
  }
}
