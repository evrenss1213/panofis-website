// Yumuşak gövdeler: yuvarlatılmış kutu + şekil fonksiyonu (koltuk, kolçak, başlık), profil uzatma, simge plakaları.
import { v3, clamp, lerp, area2, inside } from './math.js';
import { mesh2d } from './region.js';
import { inset } from './geo.js';
import { fr, fd } from './prim.js';

const axis = (h, r, n, k) => { const o = [], a = h - r; for (let i = k; i > 0; i--) o.push(-(a + r * Math.tan(Math.PI / 4 * i / k))); for (let i = 0; i <= n; i++) o.push(-a + 2 * a * i / n); for (let i = 1; i <= k; i++) o.push(a + r * Math.tan(Math.PI / 4 * i / k)); return o; };
// yarım boylar h=[x,y,z], yarıçap r, bölme n=[x,y,z], k: köşe bölmesi. def(p, n) -> yeni nokta. skip: atlanacak yüzler ('z-' gibi)
export function rbx(G, F, h, r, n, o, { def = null, k = 3, skip = '', uv = 1 } = {}) {
  r = Math.min(r, h[0] * 0.999, h[1] * 0.999, h[2] * 0.999); const L = [0, 1, 2].map((a) => axis(h[a], r, n[a], k)), e = 6e-4, D = def || ((p) => p);
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    if (skip.includes('xyz'[a] + (s > 0 ? '+' : '-'))) continue; const u = (a + 1) % 3, v = (a + 2) % 3, U = L[u], V = L[v], W = U.length, b = G.n;
    for (const vv of V) for (const uu of U) {
      const p = [0, 0, 0]; p[a] = s * h[a]; p[u] = uu; p[v] = vv; const q = p.map((c, i) => clamp(c, -(h[i] - r), h[i] - r)), d = v3.norm(v3.sub(p, q)), P = v3.mad(q, d, r);
      const t1 = v3.norm(Math.abs(d[1]) < 0.9 ? v3.cross([0, 1, 0], d) : v3.cross([1, 0, 0], d)), t2 = v3.cross(d, t1), Q = D(P, d); let N = d;
      if (def) { const a1 = v3.sub(D(v3.mad(P, t1, e), d), D(v3.mad(P, t1, -e), d)), a2 = v3.sub(D(v3.mad(P, t2, e), d), D(v3.mad(P, t2, -e), d)); N = v3.norm(v3.cross(a1, a2)); }
      const ao = typeof o.ao === 'function' ? o.ao(Q) : o.ao ?? 1; G.vert(fr(F, ...Q), fd(F, ...N), (a === 0 ? P[2] : P[0]) * uv, (a === 1 ? P[2] : P[1]) * uv, o, ao);
    }
    for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < W - 1; i++) { const x = b + j * W + i, y = x + W; if (s > 0) { G.tri(x, x + 1, y, o.mat); G.tri(x + 1, y + 1, y, o.mat); } else { G.tri(x, y, x + 1, o.mat); G.tri(x + 1, y, y + 1, o.mat); } }
  }
}
// Profil uzatma: prof(z) -> [[x,y]...]. out: dış yüz, profil yönünün solunda. Köşe sertliği: aynı noktayı iki kez ver.
export function extrude(G, prof, zs, o, out = true, uv = null) {
  const flip = (zs[zs.length - 1] > zs[0]) !== out;
  const P = zs.map((z, i) => prof(z, i)), m = P[0].length; let k = 0;
  while (k < m - 1) { // sert köşelerde (çift nokta) böl
    let e = k + 1; while (e < m - 1 && Math.hypot(P[0][e][0] - P[0][e + 1][0], P[0][e][1] - P[0][e + 1][1]) > 1e-9) e++;
    const s = k, n = e - k; let len = [0]; for (let i = 1; i <= n; i++) len.push(len[i - 1] + Math.hypot(P[0][s + i][0] - P[0][s + i - 1][0], P[0][s + i][1] - P[0][s + i - 1][1]));
    if (n > 0) G.grid(zs.length - 1, n, (a, b) => { const i = Math.round(a * (zs.length - 1)), j = Math.round(b * n), q = P[i][s + j]; return [[q[0], q[1], q[2] ?? zs[i]], uv ? uv(zs[i], len[j])[0] : zs[i], uv ? uv(zs[i], len[j])[1] : len[j]]; }, o, false, flip);
    k = e + (e < m - 1 ? 1 : 0); if (e >= m - 1) break;
  }
}
// Eğri yüzeye oturan plaka: map(u,v) -> konum, sgn: normal yönü. poly/holes (u,v) düzleminde; d0..d1 kalınlık, r pah
export function skin(G, map, poly, d0, d1, r, o, { holes = [], h = 0.04, hb = 0.02, sgn = 1, uv = null } = {}) {
  const e = 1e-4, N = (u, v) => v3.norm(v3.mul(v3.cross(v3.sub(map(u + e, v), map(u - e, v)), v3.sub(map(u, v + e), map(u, v - e))), sgn)), P = (u, v, d) => v3.mad(map(u, v), N(u, v), d), fix = (l, s) => (area2(l) * s < 0 ? l.slice().reverse() : l);
  const dens = (l) => l.flatMap((p, i) => { const q = l[(i + 1) % l.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / hb)); return Array.from({ length: n }, (_, k) => [lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)]); });
  const O = dens(fix(poly, sgn)), Hs = holes.map((l) => dens(fix(l, -sgn))), top = [O, ...Hs].map((l, i) => (r > 0 ? inset(l, i ? -r : r) : l)), m = mesh2d(top.map((p) => ({ p })), (x, y) => inside(top[0], x, y) && !top.slice(1).some((q) => inside(q, x, y)), h, hb), b = G.n, ao = o.ao ?? 1;
  for (let i = 0; i < m.uv.length; i += 2) { const u = m.uv[i], v = m.uv[i + 1], t = uv ? uv(u, v) : [u, v]; G.vert(P(u, v, d1), N(u, v), t[0], t[1], o, ao); } for (let i = 0; i < m.tri.length; i += 3) sgn > 0 ? G.tri(b + m.tri[i], b + m.tri[i + 1], b + m.tri[i + 2], o.mat) : G.tri(b + m.tri[i], b + m.tri[i + 2], b + m.tri[i + 1], o.mat);
  [O, ...Hs].forEach((l, k) => { const n = l.length, t = top[k]; for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = [P(...l[i], d0), P(...l[j], d0), P(...l[i], d1 - r), P(...l[j], d1 - r), P(...t[i], d1), P(...t[j], d1)]; const w = v3.norm(v3.cross(v3.sub(A[1], A[0]), v3.sub(A[2], A[0]))), len = v3.len(v3.sub(A[1], A[0])); if (!(len > 1e-7)) continue; const q = G.n; for (const a of [0, 1, 2, 3]) G.vert(A[a], w, (a & 1) * len, a > 1 ? 1 : 0, o, ao); G.tri(q, q + 1, q + 3, o.mat); G.tri(q, q + 3, q + 2, o.mat); if (r > 0) { const c = G.n; G.vert(A[2], w, 0, 0, o, ao); G.vert(A[3], w, len, 0, o, ao); G.vert(A[4], N(...t[i]), 0, 1, o, ao); G.vert(A[5], N(...t[j]), len, 1, o, ao); G.tri(c, c + 1, c + 3, o.mat); G.tri(c, c + 3, c + 2, o.mat); } } });
}
// Simge/etiket plakası: F düzleminde w×h, atlas hücresi (ad)
export const ICONS = ['blank', 'power', 'hazard', 'auto', 'ac', 'defF', 'defR', 'heatL', 'heatR', 'recirc', 'fanUp', 'fanDn', 'tempL', 'fan', 'tempR', 'gears', 'hold', 'epb', 'mode', 'volume', 'mute', 'src', 'call', 'voice', 'cruise', 'lane', 'set', 'res', 'arrU', 'arrD', 'win', 'winlock', 'lock', 'unlock', 'mirL', 'mirFold', 'gate', 'usb', 'wifi', 'airbag', 'lightstalk', 'wipstalk', 'seatpos', 'camera', 'dome', 'sos', 'roofbtn', 'ok', 'plateF', 'sill', 'charge', 'vent'];
export const COLS = 8;
export function decal(G, F, w, h, name, o, lift = 0.0004) {
  const i = Math.max(0, ICONS.indexOf(name)), cx = i % COLS, cy = (i / COLS) | 0, b = G.n; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) G.vert(fr(F, x * w / 2, y * h / 2, lift), fd(F, 0, 0, 1), cx + (x + 1) / 2, cy + (1 - y) / 2, o, o.ao ?? 1); G.tri(b, b + 1, b + 2, o.mat); G.tri(b, b + 2, b + 3, o.mat);
}
