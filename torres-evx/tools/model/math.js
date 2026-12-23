// Üreteç için matematik: eğriler, yumuşak birleşimler, vektörler. three.js'e bağlı değil (işçi içinde çalışır).
export const TAU = Math.PI * 2, DEG = Math.PI / 180;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ramp = (t, r) => 0.5 * (t + Math.sqrt(t * t + r * r)); // yumuşak "0'dan büyükse"

// İki yüzeyin kesişimi, kenarı r yarıçapıyla yuvarlatılmış (eğriliği daireden biraz daha yumuşak)
export function rmax(a, b, r) {
  const u = a + r, v = b + r;
  if (u <= 0 || v <= 0) return a > b ? a : b;
  return Math.pow(Math.pow(u, 2.3) + Math.pow(v, 2.3), 1 / 2.3) - r;
}
export const rmin = (a, b, r) => -rmax(-a, -b, r);

// Doğal kübik eğri: verilen noktalardan geçer, eğriliği süreklidir. Uçlarda düz devam eder.
export function curve(p, m0 = null, m1 = null) {
  const n = p.length;
  if (n === 1) { const c = p[0][1]; return () => c; }
  const X = new Float64Array(n), Y = new Float64Array(n), M = new Float64Array(n), a = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n), d = new Float64Array(n);
  for (let i = 0; i < n; i++) { X[i] = p[i][0]; Y[i] = p[i][1]; }
  const h = (i) => X[i + 1] - X[i], s = (i) => (Y[i + 1] - Y[i]) / h(i);
  b[0] = 1; b[n - 1] = 1;
  if (m0 !== null) { b[0] = 2 * h(0); c[0] = h(0); d[0] = 6 * (s(0) - m0); }
  if (m1 !== null) { a[n - 1] = h(n - 2); b[n - 1] = 2 * h(n - 2); d[n - 1] = 6 * (m1 - s(n - 2)); }
  for (let i = 1; i < n - 1; i++) { a[i] = h(i - 1); b[i] = 2 * (h(i - 1) + h(i)); c[i] = h(i); d[i] = 6 * (s(i) - s(i - 1)); }
  for (let i = 1; i < n; i++) { const w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; d[i] -= w * d[i - 1]; }
  M[n - 1] = d[n - 1] / b[n - 1];
  for (let i = n - 2; i >= 0; i--) M[i] = (d[i] - c[i] * M[i + 1]) / b[i];
  const e0 = s(0) - h(0) * (2 * M[0] + M[1]) / 6, e1 = s(n - 2) + h(n - 2) * (M[n - 2] + 2 * M[n - 1]) / 6;
  return (x) => {
    if (x <= X[0]) return Y[0] + e0 * (x - X[0]);
    if (x >= X[n - 1]) return Y[n - 1] + e1 * (x - X[n - 1]);
    let i = 0; while (x > X[i + 1]) i++;
    const H = X[i + 1] - X[i], A = (X[i + 1] - x) / H, B = 1 - A;
    return A * Y[i] + B * Y[i + 1] + ((A * A * A - A) * M[i] + (B * B * B - B) * M[i + 1]) * H * H / 6;
  };
}
// Hızlı arama tablosu: pahalı eğriyi eşit aralıklarla örnekler, kübik ara değer verir
export function lut(f, a, b, n = 220) {
  const T = new Float64Array(n + 3), h = (b - a) / n, k = 1 / h; for (let i = 0; i < n + 3; i++) T[i] = f(a + (i - 1) * h);
  return (x) => {
    let u = (x - a) * k; if (u < 0) return T[1] + (T[1] - T[0]) * u; if (u > n) return T[n + 1] + (T[n + 1] - T[n]) * (u - n);
    let i = u | 0; if (i >= n) i = n - 1; const t = u - i, p0 = T[i], p1 = T[i + 1], p2 = T[i + 2], p3 = T[Math.min(i + 3, n + 2)];
    return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  };
}
// Taşmayan geçiş: noktalar arası yumuşak adım
export function steps(p) {
  return (x) => {
    if (x <= p[0][0]) return p[0][1];
    for (let i = 0; i < p.length - 1; i++) if (x <= p[i + 1][0]) return lerp(p[i][1], p[i + 1][1], sstep(p[i][0], p[i + 1][0], x));
    return p[p.length - 1][1];
  };
}

export const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: (a) => Math.hypot(a[0], a[1], a[2]),
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};

export function RNG(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f(); f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}
export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

// --- 2B çokgen yardımcıları
export const area2 = (l) => { let s = 0; for (let i = 0, n = l.length; i < n; i++) { const a = l[i], b = l[(i + 1) % n]; s += a[0] * b[1] - a[1] * b[0]; } return s / 2; };
export function inside(l, x, y) { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[i], b = l[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
// Köşeleri yuvarlatılmış çokgen. Nokta: [x, y, yarıçap?]
export function rounded(pts, r0 = 0, h = 0.012, closed = true) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], r = p[2] ?? r0; if (!closed && (i === 0 || i === n - 1) || r <= 0) { out.push([p[0], p[1]]); continue; }
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; let ax = a[0] - p[0], ay = a[1] - p[1], bx = b[0] - p[0], by = b[1] - p[1];
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by); ax /= la; ay /= la; bx /= lb; by /= lb;
    const ang = Math.acos(clamp(ax * bx + ay * by, -1, 1)); if (ang > 3.1) { out.push([p[0], p[1]]); continue; }
    const t = Math.min(r / Math.tan(ang / 2), la * 0.49, lb * 0.49), k = Math.max(2, Math.ceil(t * 2 / h));
    for (let j = 0; j <= k; j++) { const s = j / k, q = 1 - s, w = q * q + 2 * q * s * 0.9 + s * s; out.push([(q * q * (p[0] + ax * t) + 1.8 * q * s * p[0] + s * s * (p[0] + bx * t)) / w, (q * q * (p[1] + ay * t) + 1.8 * q * s * p[1] + s * s * (p[1] + by * t)) / w]); }
  }
  return out;
}
export const sample = (f, a, b, n) => { const o = []; for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n; o.push([t, f(t)]); } return o; };
export const arc = (cx, cy, r, a0, a1, n = 24, ry = r) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * ry]); } return o; };
