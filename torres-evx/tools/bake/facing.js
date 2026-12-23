// Görünürlükle yön bulma: gözler arabanın çevresine ve içine konur; bir parça hep arkasından görünüyorsa çevrilir.
import { buildBVH, trace, hit } from './bvh.js';
export function facing(G, sec, scenes, log = null) {
  // indisle bağlı parçalar (her kıvrım şeridi ayrı parça)
  const n = G.n, par = new Int32Array(n).map((_, i) => i), find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }; for (let t = 0; t < G.I.length; t += 3) { const a = find(G.I[t]); par[find(G.I[t + 1])] = a; par[find(G.I[t + 2])] = a; }
  const F = new Float64Array(n), K = new Float64Array(n); let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const { S, eyes, rays } of scenes) { const b = buildBVH(S.P, S.I); for (const [e, lo, hi] of eyes) for (let k = 0; k < rays; k++) { const q = [0, 1, 2].map((a) => lo[a] + rnd() * (hi[a] - lo[a]) - e[a]), l = Math.hypot(...q); if (l < 1e-6) continue; if (!trace(b, ...e, q[0] / l, q[1] / l, q[2] / l, 30)) continue; if (hit.t < 0.05) continue; const v = S.src[S.I[b.id[hit.i] * 3]], c = find(v), w = Math.min(1, hit.t * hit.t); (hit.back ? K : F)[c] += w; } }
  const flip = new Uint8Array(n); let m = 0; const mixed = []; for (let i = 0; i < n; i++) if (find(i) === i && F[i] + K[i] > 0) { const r = K[i] / (F[i] + K[i]); if (r > 0.6) { flip[i] = 1; m++; } else if (r > 0.2 && F[i] + K[i] > 200) mixed.push([i, F[i], K[i]]); }
  for (const s of sec) for (const L of [[G.I, s.i]]) for (let t = L[1][0]; t < L[1][1]; t += 3) if (flip[find(L[0][t])]) { const q = L[0][t + 1]; L[0][t + 1] = L[0][t + 2]; L[0][t + 2] = q; }
  for (let i = 0; i < n; i++) if (flip[find(i)]) for (let k = 0; k < 3; k++) G.N[i * 3 + k] *= -1; if (log) log(find, flip, mixed); return m;
}
// Göz noktaları
export function eyes() {
  const o = [], lo = [-0.1, 0.05, -1.05], hi = [4.75, 1.75, 1.05]; for (const y of [0.35, 0.9, 1.6, 2.8]) for (let k = 0; k < 14; k++) { const a = k / 14 * 6.2832 + y, r = y > 2 ? 2.6 : 3.4; o.push([[2.36 + Math.cos(a) * (r + 1.2), y, Math.sin(a) * r], lo, hi]); } o.push([[2.36, 6, 0], lo, hi], [[-2.2, 0.5, 0.5], [0, 0.2, -0.9], [0.4, 0.8, 0.9]], [[6.9, 0.5, -0.5], [4.3, 0.2, -0.9], [4.7, 1.0, 0.9]], [[0.935, 0.4, 2.2], [0.45, 0.02, 0.6], [1.45, 0.85, 0.95]], [[3.615, 0.4, 2.2], [3.1, 0.02, 0.6], [4.15, 0.85, 0.95]]);
  const c0 = [1.2, 0.35, -0.80], c1 = [4.5, 1.62, 0.80], inn = [[2.36, 1.245, 0.365], [2.36, 1.245, -0.365], [2.25, 1.30, 0], [3.12, 1.25, 0.30], [3.12, 1.25, -0.30], [2.6, 1.2, 0], [2.30, 1.05, 0.30], [2.30, 1.05, -0.30]].map((e) => [e, c0, c1]);
  const op = [[[1.9, 1.3, 2.2], [1.2, 0.3, 0.1], [2.6, 1.6, 0.9]], [[1.9, 1.3, -2.2], [1.2, 0.3, -0.9], [2.6, 1.6, -0.1]], [[3.0, 1.3, 2.2], [2.4, 0.3, 0.0], [3.7, 1.6, 0.9]], [[3.0, 1.3, -2.2], [2.4, 0.3, -0.9], [3.7, 1.6, 0.0]], [[6.2, 1.35, 0], [3.5, 0.7, -0.75], [4.7, 1.6, 0.75]], [[5.6, 1.15, 0.5], [3.7, 1.0, -0.8], [5.2, 2.2, 0.8]], [[-0.7, 1.9, 0.6], [0.1, 0.7, -0.75], [1.3, 1.2, 0.75]], [[-0.9, 1.2, -0.4], [0.2, 1.0, -0.8], [1.3, 2.0, 0.8]], [[1.2, 1.2, 2.0], [1.0, 0.8, 0.8], [1.4, 1.05, 0.95]], [[3.9, 1.15, 0], [3.6, 0.7, -0.75], [4.7, 1.6, 0.75]]]; return { ext: o, inn, op };
}
