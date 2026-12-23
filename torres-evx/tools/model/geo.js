// Ağ toplayıcı ve panel yapıcı. Her köşe: konum, normal, uv, [malzeme, kemik, grup, ışık], [ao açık, ao kapalı]
import { mesh2d } from './region.js';
import { v3, inside, clamp } from './math.js';

export const MAT = Object.fromEntries(('paint roof gloss plastic chrome satin rubber rim rim2 disc caliper felt liner leather leather2 dash trim piano screen cluster ambient drl lens housing reflector tail turn redin plate garnish grille belt metal gun alu orange carpet jamb seal white stitch mirror wood knit led bulb red under tire2 text ' +
  'gWind gSide gBack gLamp gTail gRoof gScreen').split(' ').map((n, i) => [n, i]));
export const GLASS0 = MAT.gWind;
export const BONE = Object.fromEntries('body hood dFL dFR dRL dRR gate wFL wFR wRL wRR sFL sFR gFL gFR gRL gRR steer mL mR wipA wipB wipR hFL hFR hRL hRR flap armL shelf seatR frunk kFL kFR strL strR'.split(' ').map((n, i) => [n, i]));
const SWAP = {}; for (const [a, b] of [['dFL', 'dFR'], ['dRL', 'dRR'], ['wFL', 'wFR'], ['wRL', 'wRR'], ['sFL', 'sFR'], ['gFL', 'gFR'], ['gRL', 'gRR'], ['mL', 'mR'], ['hFL', 'hFR'], ['hRL', 'hRR'], ['kFL', 'kFR'], ['strL', 'strR']]) { SWAP[BONE[a]] = BONE[b]; SWAP[BONE[b]] = BONE[a]; }
export const mirrorBone = (b) => SWAP[b] ?? b;

export class Geo {
  constructor() { this.P = []; this.N = []; this.U = []; this.M = []; this.A = []; this.I = []; this.IG = []; this.R = []; } // R: aynalanan köşe aralıkları [ilk, son, kopyanın başı]
  get n() { return this.P.length / 3; }
  // köşe: p, n, u, v; ao: açıkken/kapalıyken
  vert(p, n, u, v, o, a1 = 1, a2 = a1) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.U.push(u, v); this.M.push(o.mat, o.bone | 0, o.grp | 0, o.lit | 0); this.A.push(a1, a2); return this.P.length / 3 - 1; }
  tri(a, b, c, mat) { (mat >= GLASS0 ? this.IG : this.I).push(a, b, c); }
  // [start] sonrasındaki köşeleri z'de aynala
  // başka bir ağı (istenirse z'de aynalayarak) ekle
  append(T, flip = false) { const b = this.n, k = flip ? -1 : 1; for (let i = 0; i < T.n; i++) { this.P.push(T.P[i * 3], T.P[i * 3 + 1], T.P[i * 3 + 2] * k); this.N.push(T.N[i * 3], T.N[i * 3 + 1], T.N[i * 3 + 2] * k); this.U.push(T.U[i * 2], T.U[i * 2 + 1]); const m = i * 4; this.M.push(T.M[m], flip ? mirrorBone(T.M[m + 1]) : T.M[m + 1], flip ? mirrorBone(T.M[m + 2]) : T.M[m + 2], T.M[m + 3]); this.A.push(T.A[i * 2], T.A[i * 2 + 1]); } for (const [L, l] of [[this.I, T.I], [this.IG, T.IG]]) for (let i = 0; i < l.length; i += 3) flip ? L.push(b + l[i], b + l[i + 2], b + l[i + 1]) : L.push(b + l[i], b + l[i + 1], b + l[i + 2]); }
  mirror(s) {
    const k = this.n - s.v, map = (i) => i + k; const e = this.n; this.R.push([s.v, e, e]);
    for (let i = s.v; i < e; i++) { const j = i * 3, m = i * 4; this.P.push(this.P[j], this.P[j + 1], -this.P[j + 2]); this.N.push(this.N[j], this.N[j + 1], -this.N[j + 2]); this.U.push(this.U[i * 2], this.U[i * 2 + 1]); this.M.push(this.M[m], mirrorBone(this.M[m + 1]), mirrorBone(this.M[m + 2]), this.M[m + 3]); this.A.push(this.A[i * 2], this.A[i * 2 + 1]); }
    for (const [L, a] of [[this.I, s.i], [this.IG, s.g]]) { const q = L.length; for (let i = a; i < q; i += 3) L.push(map(L[i]), map(L[i + 2]), map(L[i + 1])); }
  }
  mark() { return { v: this.n, i: this.I.length, g: this.IG.length }; }
  // Izgara: f(i, j) -> [konum, u, v]; normaller üçgenlerden
  grid(nu, nv, f, o, close = false, flip = false) {
    const b = this.n, W = nu + 1, pos = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(f(i / nu, j / nv));
    const at = (i, j) => pos[j * W + (close ? (i + nu) % nu : clamp(i, 0, nu))][0];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const q = pos[j * W + i]; let n = q[3]; if (!n) { let a = v3.sub(at(i + 1, j), at(i - 1, j)), c = v3.sub(pos[Math.min(nv, j + 1) * W + i][0], pos[Math.max(0, j - 1) * W + i][0]); if (v3.len(a) < 1e-7) { const jj = j === 0 ? 1 : j - 1; a = v3.sub(at(i + 1, jj), at(i - 1, jj)); } n = v3.norm(v3.cross(a, c)); if (flip) n = v3.mul(n, -1); }
      this.vert(q[0], n, q[1] ?? i / nu, q[2] ?? j / nv, o, q[4] ?? o.ao ?? 1, q[5] ?? q[4] ?? o.ao2 ?? o.ao ?? 1);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * W + i, c = a + W; if (flip) { this.tri(a, c, a + 1, o.mat); this.tri(a + 1, c, c + 1, o.mat); } else { this.tri(a, a + 1, c, o.mat); this.tri(a + 1, c + 1, c, o.mat); } }
  }
}

// --- çizgiler
export class Line {
  constructor(d, ch, p) { this.d = d; this.k = ch; this.c = { [ch]: p }; }
  in(ch) { return this.c[ch] || (this.c[ch] = this.d.conv(this.c[this.k], this.k, ch)); }
}
function meet(A, B) { // kesişim; yoksa en yakın nokta çifti
  let best = 1e9, r = null;
  for (let i = 0; i < A.length - 1; i++) {
    const a = A[i], b = A[i + 1], x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    for (let j = 0; j < B.length - 1; j++) {
      const c = B[j], e = B[j + 1]; if (Math.max(c[0], e[0]) < x0 || Math.min(c[0], e[0]) > x1 || Math.max(c[1], e[1]) < y0 || Math.min(c[1], e[1]) > y1) continue;
      const rx = b[0] - a[0], ry = b[1] - a[1], sx = e[0] - c[0], sy = e[1] - c[1], k = rx * sy - ry * sx; if (Math.abs(k) < 1e-14) continue;
      const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return [i + t, j + u];
    }
  }
  for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) { const q = (A[i][0] - B[j][0]) ** 2 + (A[i][1] - B[j][1]) ** 2; if (q < best) { best = q; r = [i, j]; } }
  return r;
}
const at = (l, t) => { const i = Math.min(l.length - 2, Math.floor(t)), f = t - i; return [l[i][0] + (l[i + 1][0] - l[i][0]) * f, l[i][1] + (l[i + 1][1] - l[i][1]) * f]; };
export function sub(l, a, b) { const o = [at(l, a)]; if (a < b) { for (let i = Math.floor(a) + 1; i < b; i++) o.push(l[i]); } else for (let i = Math.ceil(a) - 1; i > b; i--) o.push(l[i]); o.push(at(l, b)); return o; }
// Çizgileri sırayla kesişimlerinden bağlayıp kapalı çevrim yapar
export function loop(...ls) {
  const n = ls.length, J = ls.map((l, i) => meet(l, ls[(i + 1) % n])), o = [];
  for (let i = 0; i < n; i++) { const s = sub(ls[i], J[(i + n - 1) % n][1], J[i][0]); for (const p of s) { const q = o[o.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5) o.push(p); } }
  if (Math.hypot(o[0][0] - o[o.length - 1][0], o[0][1] - o[o.length - 1][1]) < 1e-5) o.pop();
  return o;
}
export { meet };
// Çevrimi haritada içeri/dışarı kaydır (küçük mesafeler)
export function inset(l, g) { const n = l.length; let s = 0; for (let i = 0; i < n; i++) { const a = l[i], b = l[(i + 1) % n]; s += a[0] * b[1] - a[1] * b[0]; } const k = s > 0 ? g : -g; return l.map((p, i) => { const a = l[(i + n - 1) % n], b = l[(i + 1) % n], x = b[0] - a[0], y = b[1] - a[1], q = Math.hypot(x, y) || 1; return [p[0] - y / q * k, p[1] + x / q * k]; }); }
const near = (l, x, y, e = 2.5e-4) => { for (let i = 0; i < l.length - 1; i++) { const a = l[i], b = l[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)); if (Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y) < e) return true; } return false; };

// Yüzey üstünde bir panel. o: mat, bone, grp, h, hb, lev, gap (yarım boşluk), hem [[derinlik, içeri]...], seam [dikişsiz çizgiler], lines (ek iç çizgiler), flip, uv
export function panel(G, d, ch, outer, holes, o) {
  // orta çizgiye çok yakın kalan sınır noktaları tam dikişe otursun (yarıklar kapansın)
  if (o.seam) { const snap = (l) => l.map((q) => { for (const [a, b] of o.seam) { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2, e = Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / Math.sqrt(L2); if (e < 0.0035 && t >= 0 && t <= 1) return [a[0] + dx * t, a[1] + dy * t, ...q.slice(2)]; } return q; }); outer = snap(outer).filter((q, i, l) => { const r = l[(i + 1) % l.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-6; }); }
  const C = d.ch[ch], h = o.h, hb = o.hb ?? h * 0.45, lev = o.lev ?? 0, dirs = o.flip ? -1 : 1, levf = typeof lev === 'function' ? lev : null;
  const pred = (u, v) => inside(outer, u, v) && !holes.some((q) => inside(q, u, v)) && (!o.pred || o.pred(u, v));
  const m = mesh2d([{ p: outer }, ...holes.map((p) => ({ p })), ...(o.lines || []).map((l) => (l.p ? l : { p: l, c: false }))], pred, h, hb), n = m.uv.length / 2; if (!m.tri.length) return null;
  const pos = new Array(n), nor = new Array(n); const L = (u, v) => d.lift(C, u, v, levf ? levf(u, v) : lev);
  for (let i = 0; i < n; i++) { pos[i] = L(m.uv[i * 2], m.uv[i * 2 + 1]); nor[i] = d.normal(...pos[i]); }
  let sg = 0; for (let i = 0; i < Math.min(m.tri.length, 90); i += 3) { const a = pos[m.tri[i]], b = pos[m.tri[i + 1]], c = pos[m.tri[i + 2]]; sg += v3.dot(v3.cross(v3.sub(b, a), v3.sub(c, a)), nor[m.tri[i]]) > 0 ? 1 : -1; } sg = sg >= 0 ? 1 : -1;
  const gap = o.gap ?? 0, hem = o.hem || [], ch3 = [];
  for (const c of m.chains) {
    const k = c.length, P0 = c.map((i) => pos[i]), N0 = c.map((i) => nor[i]), B = [], S = [];
    for (let i = 0; i < k; i++) { const t = v3.norm(v3.sub(P0[(i + 1) % k], P0[(i + k - 1) % k])); B.push(v3.norm(v3.mul(v3.cross(N0[i], t), sg))); S.push((o.seam || []).some((l) => near(l, m.uv[c[i] * 2], m.uv[c[i] * 2 + 1]))); }
    if (gap) for (let i = 0; i < k; i++) { if (S[i]) { // dikiş ucunda yalnız dikiş boyunca kay
        const e = !S[(i + 1) % k] ? 1 : !S[(i + k - 1) % k] ? -1 : 0; if (!e) continue; const t = v3.norm(v3.sub(P0[(i - e + k) % k], P0[i])), q = C.inv(...v3.mad(P0[i], t, gap)); pos[c[i]] = L(q[0], q[1]); continue; }
      const q = C.inv(...v3.mad(P0[i], B[i], gap)); pos[c[i]] = L(q[0], q[1]); nor[c[i]] = d.normal(...pos[c[i]]); m.uv[c[i] * 2] = q[0]; m.uv[c[i] * 2 + 1] = q[1]; }
    ch3.push({ c, B, S });
  }
  // yüzeyin kırıldığı yerde (basamak, keskin kenar) hesaplanan yön yanlış çıkar: görünüş için çevredeki düzgün üçgenlerin yönü kullanılır
  const nS = nor.slice(); { const g = Array.from({ length: n }, () => [0, 0, 0]); for (let i = 0; i < m.tri.length; i += 3) { const [a, b, c] = [m.tri[i], m.tri[i + 1], m.tri[i + 2]], e0 = v3.sub(pos[b], pos[a]), e1 = v3.sub(pos[c], pos[a]), x = v3.mul(v3.cross(e0, e1), sg), L2 = Math.max(v3.dot(e0, e0), v3.dot(e1, e1), v3.dot(v3.sub(e1, e0), v3.sub(e1, e0))); if (v3.len(x) < 0.12 * L2) continue; for (const q of [a, b, c]) for (let k = 0; k < 3; k++) g[q][k] += x[k]; } for (let i = 0; i < n; i++) { const l = v3.len(g[i]); if (l > 1e-10 && v3.dot(nor[i], g[i]) / l < 0.86) nS[i] = v3.mul(g[i], 1 / l); } }
  const b = G.n, uv = o.uv || ((u, v) => [u, v]); for (let i = 0; i < n; i++) { const t = uv(m.uv[i * 2], m.uv[i * 2 + 1], pos[i]); G.vert(pos[i], dirs > 0 ? nS[i] : v3.mul(nS[i], -1), t[0], t[1], o, o.ao ?? 1, o.ao2 ?? o.ao ?? 1); }
  const fl = sg * dirs < 0; for (let i = 0; i < m.tri.length; i += 3) fl ? G.tri(b + m.tri[i], b + m.tri[i + 2], b + m.tri[i + 1], o.mat) : G.tri(b + m.tri[i], b + m.tri[i + 1], b + m.tri[i + 2], o.mat);
  // kenar kıvrımı
  if (hem.length) for (const { c, B, S } of ch3) {
    const k = c.length; let base = c.map((i) => pos[i]); const n0 = c.map((i) => nor[i]), nT = c.map((i) => nS[i]);
    let prev = base, pa = [1, 1], first = true;
    for (const [dep, ins, a1 = 0.7, a2 = 0.12, mt] of hem) {
      const cur = base.map((p, i) => v3.mad(v3.mad(p, n0[i], -dep * dirs), B[i], ins)), q = G.n, oo = mt !== undefined ? { ...o, mat: mt } : o;
      for (let i = 0; i <= k; i++) { const j = i % k, t = v3.sub(cur[(j + 1) % k], cur[(j + k - 1) % k]); let nn = v3.norm(v3.mul(v3.cross(t, v3.sub(cur[j], prev[j])), sg)); if (!(v3.len(nn) > 0.5)) nn = v3.mul(B[j], -1); const top = first ? (dirs > 0 ? nT[j] : v3.mul(nT[j], -1)) : nn; G.vert(prev[j], top, m.uv[c[j] * 2], m.uv[c[j] * 2 + 1], oo, pa[0], pa[1]); G.vert(cur[j], nn, m.uv[c[j] * 2], m.uv[c[j] * 2 + 1] + dep, oo, a1, a2); }
      for (let i = 0; i < k; i++) { if (S[i] && S[(i + 1) % k]) continue; const x = q + i * 2; if (sg > 0) { G.tri(x, x + 1, x + 2, oo.mat); G.tri(x + 2, x + 1, x + 3, oo.mat); } else { G.tri(x, x + 2, x + 1, oo.mat); G.tri(x + 2, x + 3, x + 1, oo.mat); } }
      prev = cur; pa = [a1, a2]; first = false;
    }
  }
  return m;
}

// Yol boyunca kesit süpürme. path: [[x,y,z]..], sec(t): [[a,b]..] (a: yan, b: yukarı), up: referans yön
export function sweep(G, path, sec, o, { up = [0, 1, 0], close = false, caps = true, secClosed = true } = {}) {
  const n = path.length, T = path.map((p, i) => v3.norm(v3.sub(path[close ? (i + 1) % n : Math.min(n - 1, i + 1)], path[close ? (i + n - 1) % n : Math.max(0, i - 1)])));
  const rings = path.map((p, i) => { const u0 = typeof up === 'function' ? up(i / (n - 1), p) : up, s = v3.norm(v3.cross(T[i], u0)), u = v3.cross(s, T[i]); return sec(i / (n - 1), i).map(([a, b]) => v3.mad(v3.mad(p, s, a), u, b)); });
  if (close) rings.push(rings[0]);
  const k = rings[0].length; let len = [0]; for (let i = 1; i < rings.length; i++) len.push(len[i - 1] + v3.len(v3.sub(path[i % n], path[i - 1])));
  G.grid(secClosed ? k : k - 1, rings.length - 1, (a, b) => { const i = Math.round(a * (secClosed ? k : k - 1)) % k, j = Math.round(b * (rings.length - 1)); return [rings[j][i], a, len[j]]; }, o, secClosed, false);
  if (caps && !close) for (const [r, t, f] of [[rings[0], v3.mul(T[0], -1), 1], [rings[n - 1], T[n - 1], 0]]) { const c = v3.mul(r.reduce(v3.add, [0, 0, 0]), 1 / k), q = G.vert(c, t, 0, 0, o, o.ao ?? 1, o.ao2 ?? o.ao ?? 1); r.forEach((p) => G.vert(p, t, 0, 0, o, o.ao ?? 1, o.ao2 ?? o.ao ?? 1)); for (let i = 0; i < k; i++) f ? G.tri(q, q + 1 + (i + 1) % k, q + 1 + i, o.mat) : G.tri(q, q + 1 + i, q + 1 + (i + 1) % k, o.mat); }
}
// Kesitler: yuvarlatılmış dikdörtgen (saat yönü tersine değil, sweep ile dışa bakacak yönde)
export const rrect = (w, h, r, k = 3) => { const o = [], X = w / 2 - r, Y = h / 2 - r; for (const [cx, cy, a] of [[X, Y, 0], [-X, Y, 90], [-X, -Y, 180], [X, -Y, 270]]) for (let i = 0; i <= k; i++) { const t = (a + 90 * i / k) * Math.PI / 180; o.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return o; };
export const ring = (r, k = 8, ry = r) => { const o = []; for (let i = 0; i < k; i++) { const t = i / k * Math.PI * 2; o.push([Math.cos(t) * r, Math.sin(t) * ry]); } return o; };
