// Torres EVX dış yüzeyi. x: önden arkaya (ön tampon 0), y: yukarı, z: yana (sol +). Metre.
// Gövde tek bir kapalı fonksiyondur: f < 0 içerisi. Panel çizgileri bu yüzeyin üstünden kesilir.
import { curve, lut, ramp, rmin, sstep, clamp, lerp } from './math.js';

export const L = 4.715, HW = 0.945, H = 1.725, XF = 0.935, XR = 3.615, R = 0.364, WB = XR - XF;
const LU = (p, m0 = null, m1 = null) => lut(curve(p, m0, m1), -0.4, 5.1, 420);
const LY = (f) => lut(f, 0.1, 1.8, 900);
// köşeleri yuvarlatılmış kırık çizgi: [t, değer, yarıçap]
export const facet = (p) => (t) => {
  let m = (p[1][1] - p[0][1]) / (p[1][0] - p[0][0]), v = p[0][1] + m * (t - p[0][0]);
  for (let i = 1; i < p.length - 1; i++) { const n = (p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]); v += (n - m) * ramp(t - p[i][0], p[i][2] ?? 0.01); m = n; }
  return v;
};
const round = (a, b, r) => { const u = a + r, v = b + r; return u <= 0 || v <= 0 ? Math.max(a, b) : Math.sqrt(u * u + v * v) - r; };

// --- yan yüz
export const yB = LU([[0.9, 1.138], [1.46, 1.160], [2.0, 1.169], [2.54, 1.179], [3.39, 1.204], [4.1, 1.221], [4.45, 1.224], [4.7, 1.222]]);
export const zB = LU([[0.9, 0.765], [1.46, 0.786], [2.0, 0.797], [2.54, 0.798], [3.39, 0.782], [4.1, 0.742], [4.45, 0.700], [4.7, 0.655]]);
export const ySh = LU([[0.9, 1.030], [1.46, 1.056], [2.54, 1.086], [3.4, 1.106], [4.1, 1.112], [4.6, 1.104]]);
const P = LU([[0.2, 0.868], [0.33, 0.880], [0.47, 0.888], [0.65, 0.899], [0.935, 0.907], [1.3, 0.902], [1.6, 0.894], [2.1, 0.890], [2.6, 0.889], [3.1, 0.892], [3.615, 0.900], [4.0, 0.893], [4.3, 0.874], [4.55, 0.846], [4.75, 0.815]]);
const YM = 0.80, CL = 0.22, cu = LU([[0.3, 0.22], [1.0, 0.20], [1.6, 0.28], [2.4, 0.30], [4.7, 0.30]]);
// alt kapı kıvrımı: üst çizgi (yU) ile alt keskin çizgi (yE) arasında yukarı bakan üçgen yüz
export const yE = (x) => lerp(0.512, 0.580, (x - 1.58) / 1.48);
const uw = curve([[1.58, 0], [1.9, 0.045], [2.3, 0.080], [2.62, 0.106], [2.76, 0.104], [2.9, 0.062], [3.06, 0]]);
export const yU = (x) => yE(x) + clamp(uw(clamp(x, 1.58, 3.06)), 0, 1);
const s5 = lut((x) => { const y = yB(x); return (P(x) - cu(x) * (y - YM) ** 2 - zB(x)) / ramp(y - ySh(x), 0.02); }, -0.4, 5.1, 300);
export const flare = (x, y) => { let w = 0; for (const [cx, a] of [[XF, 0.034], [XR, 0.036]]) { const r = Math.hypot((x - cx) * 0.93, y - R) - 0.50; if (r < 0.5) w += a * Math.exp(-(r > 0 ? r * r : 0) / 0.020); } return w; };
export const W = (x, y) => {
  const q = y - YM; let w = P(x) - (q > 0 ? cu(x) : CL) * q * q - s5(x) * ramp(y - ySh(x), 0.02) - (x < 0.62 ? 0.22 * sstep(0.62, 0.36, x) * ramp(y - 0.82, 0.04) : 0);
  if (y < 0.8 && x > 1.4 && x < 3.25) {
    const e = yE(x), u = yU(x), k = sstep(1.56, 1.95, x) * (1 - sstep(3.0, 3.2, x)), d = u - e;
    w += k * (0.20 * ramp(u - y, 0.022) - (0.20 + 0.30) * ramp(e - y, 0.005)) * sstep(0, 0.03, d + 0.02);
  }
  return w + flare(x, y);
};
// --- ön yüz: üst kabuk (ışık bandı -> keskin kıvrım -> alt kenar E1), alt kabuk (sırt -> raf)
const fU = LY(facet([[0.60, 0.092], [0.700, 0.052], [0.760, 0.033, 0.0035], [0.87, 0.060, 0.05], [0.935, 0.078, 0.02], [0.985, 0.110, 0.03], [1.05, 0.175]]));
const fL = LY(facet([[0.18, 0.16], [0.27, 0.066, 0.02], [0.325, 0.036, 0.012], [0.48, 0.040, 0.05], [0.595, 0.034, 0.03], [0.633, 0.018, 0.004], [0.80, 0.010]]));
const fB = LY(facet([[0.18, 0.16], [0.27, 0.068, 0.04], [0.35, 0.036, 0.05], [0.50, 0.032, 0.1], [0.66, 0.032, 0.1], [0.76, 0.042, 0.08], [0.87, 0.062, 0.06], [0.935, 0.078, 0.02], [0.985, 0.110, 0.03], [1.05, 0.175]]));
export const E1 = lut(curve([[0, 0.700], [0.2, 0.701], [0.43, 0.707], [0.56, 0.716], [0.673, 0.727], [0.771, 0.738], [0.86, 0.745]]), 0, 0.95, 200);
export const RD = lut(curve([[0, 0.633], [0.3, 0.633], [0.44, 0.636], [0.50, 0.645], [0.579, 0.668], [0.673, 0.698], [0.771, 0.731], [0.86, 0.760]]), 0, 0.95, 200);
export const Fx = (y, z) => {
  const a = Math.abs(z), k = sstep(0.46, 0.80, a); let v;
  if (y > E1(a)) v = lerp(fU(y), fB(y), k); else { const r = RD(a), e = a < 0.4 ? 0 : (r - 0.633); v = lerp(fL(y - e * 0.8), fB(y), k); if (y > r) v += 0.72 * (y - r) * (1 - sstep(0.74, 0.83, a)); }
  return v + 0.11 * z * z;
};
// --- kaput
const yC = LU([[0.05, 0.955], [0.11, 0.987], [0.17, 1.012], [0.27, 1.039], [0.45, 1.066], [0.7, 1.090], [0.95, 1.112], [1.2, 1.133], [1.4, 1.142]]);
const yO = LU([[0.1, 0.955], [0.3, 0.990], [0.474, 1.030], [0.7, 1.074], [0.95, 1.120], [1.27, 1.170], [1.46, 1.176], [2.0, 1.172], [2.54, 1.182], [3.39, 1.206], [4.1, 1.224], [4.45, 1.226], [4.7, 1.224]]);
const plat = (x) => lerp(0.405, 0.392, x / 1.1);
export const Ty = (x, z) => {
  const a = Math.abs(z), c = x < 1.4 ? yC(x) : yO(x), g = sstep(0.42, 0.79, a), k = x < 1.35 ? sstep(0.05, 0.25, x) * (1 - sstep(1.2, 1.35, x)) : 0;
  return lerp(c, yO(x), g) - 0.020 * a * a - k * 0.014 * sstep(-0.012, 0.034, a - plat(x));
};
// --- arka yüz
const rD = LY(facet([[0.18, 4.52], [0.27, 4.60, 0.02], [0.36, 4.655, 0.03], [0.46, 4.690, 0.03], [0.60, 4.708, 0.02], [0.650, 4.715, 0.006], [0.700, 4.712, 0.02], [0.738, 4.703, 0.008], [0.752, 4.674, 0.004], [0.93, 4.672, 0.02], [1.10, 4.652, 0.04], [1.19, 4.612, 0.02], [1.26, 4.545]]));
export const Rx = (y, z) => rD(y) - 0.055 * z * z;
// --- cam bölge
export const WS = { x: 1.205, y: 1.150, a: 33.9 * Math.PI / 180, cw: 0.285, sag: 0.016, len: 0.80 };
export const BG = { x: 4.548, y: 1.232, a: 66.0 * Math.PI / 180, cw: 0.28, sag: 0.008, len: 0.42 };
export const roof = LU([[1.70, 1.552], [1.82, 1.590], [1.95, 1.619], [2.15, 1.648], [2.5, 1.674], [2.95, 1.686], [3.4, 1.682], [3.9, 1.664], [4.3, 1.636], [4.5, 1.618]]);
const ca = Math.cos(WS.a), sa = Math.sin(WS.a), cb = Math.cos(BG.a), sb = Math.sin(BG.a);
export const sideG = (x, y) => { const v = Math.max(y - yB(x), -0.03); return zB(x) - 0.010 - 0.345 * v - 0.27 * v * Math.abs(v); };
export const windF = (x, y, z) => { const X = x - WS.x - WS.cw * z * z, Y = y - WS.y, q = X * ca + Y * sa; return Y * ca - X * sa - WS.sag * 4 * q * (WS.len - q) / (WS.len * WS.len); };
export const backF = (x, y, z) => { const X = x - BG.x + BG.cw * z * z, Y = y - BG.y, q = Y * sb - X * cb; return X * sb + Y * cb - BG.sag * 4 * q * (BG.len - q) / (BG.len * BG.len); };
export const roofF = (x, y, z) => y - roof(x) + z * z * (0.105 + 0.12 * z * z);

const lower = (x, y, z) => {
  let g = round(z - W(x, y), Fx(y, z) - x, 0.42);
  g = round(g, x - Rx(y, z), lerp(0.25, 0.165, sstep(0.75, 1.05, y)));
  g = round(g, y - Ty(x, z), lerp(0.045, 0.022, sstep(0.8, 1.3, x)));
  return round(g, 0.185 - y, 0.05);
};
const upper = (x, y, z) => {
  let g = round(windF(x, y, z), roofF(x, y, z), 0.12);
  g = round(g, backF(x, y, z), 0.03);
  g = round(g, z - sideG(x, y), 0.055);
  return Math.max(g, 0.95 - y);
};
const body = (x, y, z) => { z = Math.abs(z); const a = lower(x, y, z); return y < 1.02 ? a : rmin(a, upper(x, y, z), 0.012); };

// Işın aileleri (haritalar): (u, v) -> içeriden dışarı ışın
const H2 = Math.PI / 2;
const wrap = (X0, sgn, rho, zc = HW - 0.36) => {
  const xf = typeof X0 === 'function' ? X0 : () => X0, s1 = zc + rho * H2;
  return {
    ray: (s, y) => { const xc = xf(y); return s <= zc ? [xc + sgn * 0.45, y, s, -sgn, 0, 0, 2] : s < s1 ? [xc, y, zc, -sgn * Math.cos((s - zc) / rho), 0, Math.sin((s - zc) / rho), 1.6] : [xc + sgn * (s - s1), y, 0, 0, 0, 1, 1.4]; },
    inv: (x, y, z) => { const X = (x - xf(y)) * sgn; return X >= 0 && z > zc - 0.05 ? [s1 + X, y] : z <= zc ? [z, y] : [zc + rho * Math.atan2(z - zc, -X), y]; }, s1, zc,
  };
};
const YA = 0.70, RHO = 0.85, GA = [3.9, 1.02, 0.62];
const xgw = lut((y) => Math.min(Rx(y, 0.42), BG.x - BG.cw * 0.18 - (y - BG.y) / Math.tan(BG.a)) - 0.30, 0.2, 1.75, 300);
export const CH = {
  S: { ray: (x, y) => [x, y, 0, 0, 0, 1, 1.4], inv: (x, y) => [x, y] },
  T: { ray: (x, z) => [x, 0.35, z, 0, 1, 0, 2.2], inv: (x, y, z) => [x, z] },
  F: { ray: (z, y) => [1.0, y, z, -1, 0, 0, 1.6], inv: (x, y, z) => [z, y] },
  R: { ray: (z, y) => [L - 0.9, y, z, 1, 0, 0, 1.6], inv: (x, y, z) => [z, y] },
  FW: wrap(0.45, 1, 0.36), RW: wrap(L - 0.36, -1, 0.36), GW: wrap(xgw, -1, 0.30, 0.44),
  P: { ray: (x, v) => [x, YA, 0, 0, Math.sin(v / RHO), Math.cos(v / RHO), 1.9], inv: (x, y, z) => [x, Math.atan2(y - YA, z) * RHO] },
  W: { ray: (z, q) => [WS.x + WS.cw * z * z + ca * q + sa * 0.5, WS.y + sa * q - ca * 0.5, z, -sa, ca, 0, 1.2], inv: (x, y, z) => [z, (x - WS.x - WS.cw * z * z) * ca + (y - WS.y) * sa] },
  B: { ray: (z, q) => [BG.x - BG.cw * z * z - cb * q - sb * 0.35, BG.y + sb * q - cb * 0.35, z, sb, cb, 0, 1.0], inv: (x, y, z) => [z, (y - BG.y) * sb - (x - BG.x + BG.cw * z * z) * cb] },
  G: { ray: (z, v) => [GA[0], GA[1], z, Math.cos(v / GA[2]), Math.sin(v / GA[2]), 0, 1.8], inv: (x, y, z) => [z, Math.atan2(y - GA[1], x - GA[0]) * GA[2]] },
};
// Bir fonksiyondan yüzey nesnesi: haritadan yüzeye kaldırma, normal, harita çevirimi
export let miss = 0;
export function surf(f, ch = CH) {
  const root = (r, lev) => {
    const [ox, oy, oz, dx, dy, dz, t1] = r, F = (t) => f(ox + dx * t, oy + dy * t, oz + dz * t) - lev;
    let a = 0, b = t1, fa = F(a), fb = F(b), sd = 0;
    if (!(fa < 0 && fb > 0)) { // köşeli durum: işaret değişimini ara, yoksa en yakın noktayı al
      let m = Infinity, tm = b, prev = fa, ok = false; for (let i = 1; i <= 60; i++) { const t = t1 * i / 60, v = F(t); if (prev < 0 && v > 0) { a = t1 * (i - 1) / 60; b = t; fa = prev; fb = v; ok = true; break; } if (Math.abs(v) < m) { m = Math.abs(v); tm = t; } prev = v; }
      if (!ok) { miss++; let lo = Math.max(0, tm - t1 / 60), hi = Math.min(t1, tm + t1 / 60); for (let i = 0; i < 40; i++) { const p = lo + (hi - lo) / 3, q = hi - (hi - lo) / 3; if (Math.abs(F(p)) < Math.abs(F(q))) hi = q; else lo = p; } return (lo + hi) / 2; }
    }
    for (let i = 0; i < 40; i++) {
      let t = i > 14 ? (a + b) / 2 : b - fb * (b - a) / (fb - fa); if (!(t > a && t < b)) t = (a + b) / 2; const v = F(t);
      if (Math.abs(v) < 2e-6 || b - a < 1e-6) return t;
      if (v > 0) { b = t; fb = v; if (sd === 1) fa *= 0.5; sd = 1; } else { a = t; fa = v; if (sd === -1) fb *= 0.5; sd = -1; }
    }
    return (a + b) / 2;
  };
  const d = { f, ch };
  d.normal = (x, y, z) => { const e = 1.0e-3, a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
  d.lift = (c, u, v, lev = 0) => { const r = (typeof c === 'string' ? ch[c] : c).ray(u, v), t = root(r, lev); return [r[0] + r[3] * t, r[1] + r[4] * t, r[2] + r[5] * t]; };
  d.conv = (l, from, to) => l.map((p) => ch[to].inv(...d.lift(from, p[0], p[1])));
  return d;
}
export const S = surf(body), LOW = surf((x, y, z) => lower(x, y, Math.abs(z))), UP = surf((x, y, z) => upper(x, y, Math.abs(z)));
// Yüzeyi yerel olarak dışarı (+) / içeri (-) iten türev yüzey
export const push = (base, disp) => surf((x, y, z) => base.f(x, y, z) - disp(x, y, Math.abs(z)), base.ch);
// 2B çokgene işaretli uzaklık (içerisi +)
export function polyDist(l) {
  const n = l.length; return (x, y) => { let m = 1e9, c = false; for (let i = 0, j = n - 1; i < n; j = i++) { const a = l[i], b = l[j], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)); m = Math.min(m, (a[0] + dx * t - x) ** 2 + (a[1] + dy * t - y) ** 2); if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c ? Math.sqrt(m) : -Math.sqrt(m); };
}
