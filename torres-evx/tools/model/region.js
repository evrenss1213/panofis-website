// Bir yüzey haritasının (chart) üstünde, sınır çizgilerine tam oturan üçgen ağ. Bölge = pred(u, v) doğru olan yer.
import Delaunator from '../../vendor/delaunator.js';

function resample(l, h, closed) {
  const o = [], n = l.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = l[i], b = l[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 1e-7) continue;
    const k = Math.max(1, Math.ceil(d / h - 0.2)); for (let j = 0; j < k; j++) o.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
  }
  if (!closed) o.push([l[n - 1][0], l[n - 1][1]]);
  // çok sık noktaları seyrelt
  const q = []; for (let i = 0; i < o.length; i++) { const p = q[q.length - 1]; if (!p || Math.hypot(o[i][0] - p[0], o[i][1] - p[1]) > h * 0.22 || (!closed && i === o.length - 1)) q.push(o[i]); }
  if (closed && q.length > 3 && Math.hypot(q[0][0] - q[q.length - 1][0], q[0][1] - q[q.length - 1][1]) < h * 0.22) q.pop();
  return q;
}
function cross(A, B) { // iki çizginin kesişim noktalarını ikisine de ekle
  const ia = new Map(), ib = new Map(), na = A.p.length, nb = B.p.length, ma = A.c ? na : na - 1, mb = B.c ? nb : nb - 1;
  const add = (m, i, t, p) => { if (t < 1e-4 || t > 1 - 1e-4) return; (m.get(i) || m.set(i, []).get(i)).push([t, p]); };
  for (let i = 0; i < ma; i++) {
    const a = A.p[i], b = A.p[(i + 1) % na], x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    for (let j = 0; j < mb; j++) {
      const c = B.p[j], d = B.p[(j + 1) % nb]; if (Math.max(c[0], d[0]) < x0 || Math.min(c[0], d[0]) > x1 || Math.max(c[1], d[1]) < y0 || Math.min(c[1], d[1]) > y1) continue;
      const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], k = rx * sy - ry * sx; if (Math.abs(k) < 1e-12) continue;
      const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const p = [a[0] + rx * t, a[1] + ry * t]; add(ia, i, t, p); add(ib, j, u, p);
    }
  }
  for (const [L, m] of [[A, ia], [B, ib]]) if (m.size) { const o = []; L.p.forEach((p, i) => { o.push(p); const q = m.get(i); if (q) { q.sort((x, y) => x[0] - y[0]); for (const e of q) o.push(e[1]); } }); L.p = o; }
}

// lines: [{p:[[u,v]..], c:kapalı mı}]; h: iç nokta aralığı; hb: sınır aralığı
export function mesh2d(lines, pred, h, hb = h * 0.7) {
  const Ls = lines.map((l) => ({ p: resample(l.p, hb, l.c !== false), c: l.c !== false }));
  for (let i = 0; i < Ls.length; i++) for (let j = i + 1; j < Ls.length; j++) cross(Ls[i], Ls[j]);
  const P = [], key = new Map(), Q = 1e5;
  const put = (x, y) => { const kx = Math.round(x * Q / 20), ky = Math.round(y * Q / 20); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const g = key.get((kx + a) * 1e6 + ky + b); if (g !== undefined && Math.hypot(P[g * 2] - x, P[g * 2 + 1] - y) < 1.6e-4) return g; } const i = P.length / 2; P.push(x, y); key.set(kx * 1e6 + ky, i); return i; };
  let seg = []; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const l of Ls) { const id = l.p.map((p) => { u0 = Math.min(u0, p[0]); u1 = Math.max(u1, p[0]); v0 = Math.min(v0, p[1]); v1 = Math.max(v1, p[1]); return put(p[0], p[1]); }); const n = id.length; for (let i = 0; i < (l.c ? n : n - 1); i++) { const a = id[i], b = id[(i + 1) % n]; if (a !== b) seg.push([a, b]); } }
  // iç noktalar (altıgen ızgara), sınıra yakın olanlar elenir
  const cell = h, near = new Map(), nb = P.length / 2;
  for (let i = 0; i < nb; i++) { const k = Math.floor(P[i * 2] / cell) * 1e5 + Math.floor(P[i * 2 + 1] / cell); (near.get(k) || near.set(k, []).get(k)).push(i); }
  const free = (x, y) => { const cx = Math.floor(x / cell), cy = Math.floor(y / cell); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = near.get((cx + a) * 1e5 + cy + b); if (q) for (const i of q) { const dx = P[i * 2] - x, dy = P[i * 2 + 1] - y; if (dx * dx + dy * dy < h * h * 0.42) return false; } } return true; };
  const inner = []; let row = 0;
  for (let y = v0 + h * 0.4; y < v1; y += h * 0.866, row++) for (let x = u0 + h * (row & 1 ? 0.25 : 0.75); x < u1; x += h) if (pred(x, y) && free(x, y)) inner.push(x, y);
  for (const q of inner) P.push(q);
  let D, E;
  for (let it = 0; it < 7; it++) {
    D = new Delaunator(Float64Array.from(P)).triangles; E = new Set(); const n = P.length / 2;
    for (let i = 0; i < D.length; i += 3) { const a = D[i], b = D[i + 1], c = D[i + 2]; E.add(a < b ? a * n + b : b * n + a); E.add(b < c ? b * n + c : c * n + b); E.add(a < c ? a * n + c : c * n + a); }
    const next = []; let bad = 0;
    for (const [a, b] of seg) {
      if (E.has(a < b ? a * n + b : b * n + a)) { next.push([a, b]); continue; }
      bad++; const ax = P[a * 2], ay = P[a * 2 + 1], bx = P[b * 2], by = P[b * 2 + 1], l2 = (bx - ax) ** 2 + (by - ay) ** 2; let m = -1, best = 0.5;
      if (l2 < 4e-7) { next.push([a, b]); bad--; continue; }
      for (let i = 0; i < nb; i++) { if (i === a || i === b) continue; const t = ((P[i * 2] - ax) * (bx - ax) + (P[i * 2 + 1] - ay) * (by - ay)) / l2; if (t < 0.02 || t > 0.98) continue; const ex = ax + (bx - ax) * t - P[i * 2], ey = ay + (by - ay) * t - P[i * 2 + 1]; if (ex * ex + ey * ey < 9e-8 && Math.abs(t - 0.5) < best) { best = Math.abs(t - 0.5); m = i; } }
      if (m < 0) { m = P.length / 2; P.push((ax + bx) / 2, (ay + by) / 2); }
      next.push([a, m], [m, b]);
    }
    seg = next; if (!bad) break;
  }
  // bölge seçimi ve sınır zincirleri
  const T = [], n = P.length / 2, dir = new Map();
  for (let i = 0; i < D.length; i += 3) {
    let a = D[i], b = D[i + 1], c = D[i + 2]; const ax = P[a * 2], ay = P[a * 2 + 1], bx = P[b * 2], by = P[b * 2 + 1], cx = P[c * 2], cy = P[c * 2 + 1], ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(ar) < 1e-9 || !pred((ax + bx + cx) / 3, (ay + by + cy) / 3)) continue; if (ar < 0) { const t = b; b = c; c = t; }
    T.push(a, b, c);
  }
  for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) dir.set(T[i + k] * n + T[i + (k + 1) % 3], 1);
  const nxt = new Map(); for (const k of dir.keys()) { const a = Math.floor(k / n), b = k % n; if (!dir.has(b * n + a)) (nxt.get(a) || nxt.set(a, []).get(a)).push(b); }
  const chains = [];
  for (const s of [...nxt.keys()]) while (nxt.get(s)?.length) { const ch = [s]; let c = nxt.get(s).pop(); while (c !== s && nxt.get(c)?.length) { ch.push(c); c = nxt.get(c).pop(); } if (ch.length > 2) chains.push(ch); }
  // kullanılmayan noktaları at
  const map = new Int32Array(n).fill(-1), uv = []; const at = (i) => (map[i] < 0 ? (uv.push(P[i * 2], P[i * 2 + 1]), map[i] = uv.length / 2 - 1) : map[i]);
  return { tri: T.map(at), uv, chains: chains.map((c) => c.map(at)) };
}
