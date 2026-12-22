// Rota: şehir merkezinden sahile, oradan Körfez Tüneli'ne inen yol.
// Her şey "pist uzayında" tutulur: s = yol boyunca metre, t = yanal metre (+ sağ).
import * as THREE from '../vendor/three.module.min.js';
import { clamp, lerp } from './util.js';

export const ROAD = 7.6;        // yarım yol genişliği
export const WALK = 4.6;        // kaldırım genişliği
export const WALL = ROAD + WALK; // bina cephe çizgisi
export const S0 = -170;         // başlangıç tünelinin içi
export const FINISH = 3400;     // Körfez Tüneli ağzı
export const S1 = 3840;         // tünel içi
const DS = 2;

// [uzunluk, bitiş yönü (derece, + sağ)]
const PLAN = [
  [150 - S0, 0], [250, -25], [120, -25], [280, 30], [200, 30], [250, -10], [150, -10], [200, 15],
  [650, 15], [230, -30], [200, -14], [200, -14], [170, -30], [100, -30], [250, 4], [440, 4],
];
// [s, yükseklik]
const ELEV = [
  [-170, 26], [-20, 33.4], [40, 34], [250, 34], [500, 31], [752, 30], [1004, 31], [1256, 35], [1500, 41], [1612, 47.5],
  [1700, 52.5], [1760, 54], [1800, 53.5], [1878, 44.6], [1906, 44], [1992, 33.6], [2022, 33], [2110, 22.4], [2140, 21.8],
  [2228, 11.2], [2262, 10.2], [2420, 5], [3360, 5], [3420, 4.2], [3840, -14],
];
// Yan sokak kavşakları (yarı genişlik 8 m)
export const CROSS_HALF = 8;
export const CROSSINGS = [
  { s: 130, n: 'ÇARŞI CD.' }, { s: 250, n: 'FENER SK.' }, { s: 378, n: 'LİMAN CD.' }, { s: 500, n: 'TERZİ SK.' },
  { s: 628, n: 'OPERA CD.' }, { s: 752, n: 'BANKA SK.' }, { s: 878, n: 'MEYDAN CD.' }, { s: 1004, n: 'KULE SK.' },
  { s: 1130, n: 'ÇINAR CD.' }, { s: 1256, n: 'SARNIÇ SK.' }, { s: 1380, n: 'YOKUŞ SK.' }, { s: 1500, n: 'TEPE CD.' },
  { s: 1770, n: 'SEYİR SK.' }, { s: 1892, n: 'MERDİVEN SK.' }, { s: 2007, n: 'KÖRFEZ CD.' },
  { s: 2125, n: 'BALIKÇI SK.' }, { s: 2246, n: 'İSKELE CD.' }, { s: 2420, n: 'SAHİL YOLU' },
];
export const SEA_START = 2436; // sağ taraf bu noktadan sonra deniz

const N = Math.round((S1 - S0) / DS) + 1;
const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), H = new Float32Array(N), K = new Float32Array(N), G = new Float32Array(N);

function smooth(a, r) {
  const o = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) {
    let s = 0, w = 0;
    for (let j = -r * 2; j <= r * 2; j++) { const q = Math.exp((-j * j) / (r * r)), k = clamp(i + j, 0, a.length - 1); s += a[k] * q; w += q; }
    o[i] = s / w;
  }
  return o;
}
(function build() {
  const rawH = new Float32Array(N), rawY = new Float32Array(N);
  let seg = 0, sAcc = S0, h0 = 0;
  for (let i = 0; i < N; i++) {
    const s = S0 + i * DS;
    while (seg < PLAN.length - 1 && s > sAcc + PLAN[seg][0]) { sAcc += PLAN[seg][0]; h0 = PLAN[seg][1]; seg++; }
    rawH[i] = lerp(h0, PLAN[seg][1], clamp((s - sAcc) / PLAN[seg][0])) * (Math.PI / 180);
    let e = 0; while (e < ELEV.length - 2 && s > ELEV[e + 1][0]) e++;
    rawY[i] = lerp(ELEV[e][1], ELEV[e + 1][1], clamp((s - ELEV[e][0]) / (ELEV[e + 1][0] - ELEV[e][0])));
  }
  H.set(smooth(rawH, 12)); Y.set(smooth(rawY, 4));
  // s=0 noktası dünya merkezinde
  const i0 = Math.round(-S0 / DS); let x = 0, z = 0;
  for (let i = i0; i < N; i++) { X[i] = x; Z[i] = z; x += Math.sin(H[i]) * DS; z -= Math.cos(H[i]) * DS; }
  x = 0; z = 0;
  for (let i = i0 - 1; i >= 0; i--) { x -= Math.sin(H[i]) * DS; z += Math.cos(H[i]) * DS; X[i] = x; Z[i] = z; }
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), d = (b - a) * DS;
    K[i] = (H[b] - H[a]) / d; G[i] = (Y[b] - Y[a]) / d;
  }
})();

const samp = (A, s) => { const f = clamp((s - S0) / DS, 0, N - 1.001), i = f | 0; return A[i] + (A[i + 1] - A[i]) * (f - i); };
export const trackY = (s) => samp(Y, s);
export const heading = (s) => samp(H, s);
export const curvature = (s) => samp(K, s);
export const grade = (s) => samp(G, s);
export const trackX = (s) => samp(X, s);
export const trackZ = (s) => samp(Z, s);

// (s,t,h) → dünya konumu
export function pos(s, t = 0, h = 0, out = new THREE.Vector3()) {
  const a = samp(H, s);
  return out.set(samp(X, s) + Math.cos(a) * t, samp(Y, s) + h, samp(Z, s) + Math.sin(a) * t);
}
export function forward(s, out = new THREE.Vector3()) {
  const a = samp(H, s), g = samp(G, s), l = 1 / Math.sqrt(1 + g * g);
  return out.set(Math.sin(a) * l, g * l, -Math.cos(a) * l);
}
export function normal(s, out = new THREE.Vector3()) {
  const a = samp(H, s), g = samp(G, s), l = 1 / Math.sqrt(1 + g * g);
  return out.set(-Math.sin(a) * g * l, l, Math.cos(a) * g * l);
}
export const nearCrossing = (s, pad = 0) => { for (const c of CROSSINGS) if (Math.abs(s - c.s) < CROSS_HALF + pad) return c; return null; };
export const bounds = (() => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < N; i++) { a = Math.min(a, X[i]); b = Math.max(b, X[i]); c = Math.min(c, Z[i]); d = Math.max(d, Z[i]); } return { x0: a, x1: b, z0: c, z1: d }; })();
