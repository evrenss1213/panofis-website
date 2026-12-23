// Yön düzeltme: üçgen sırası normallerle uyuşsun; içi dışına dönmüş kapalı kabuklar (tutamak gibi) tümüyle çevrilsin.
export function orient(G, sec, log = null) {
  let swapped = 0, turned = 0; const geo = (a, b, c) => { const P = G.P, e = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]], f = [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]]; return [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; };
  for (const L of [G.I, G.IG]) for (let t = 0; t < L.length; t += 3) { const n = geo(L[t], L[t + 1], L[t + 2]); let d = 0; for (let k = 0; k < 3; k++) { const i = L[t + k] * 3; d += n[0] * G.N[i] + n[1] * G.N[i + 1] + n[2] * G.N[i + 2]; } if (d < 0) { const q = L[t + 1]; L[t + 1] = L[t + 2]; L[t + 2] = q; swapped++; } }
  // konuma göre kaynakla, bağlı parçaları bul
  const n = G.n, key = new Map(), w = new Int32Array(n); for (let i = 0; i < n; i++) { const k = Math.round(G.P[i * 3] * 2e4) + '_' + Math.round(G.P[i * 3 + 1] * 2e4) + '_' + Math.round(G.P[i * 3 + 2] * 2e4) + '_' + G.M[i * 4 + 1]; let v = key.get(k); if (v === undefined) key.set(k, v = key.size); w[i] = v; }
  const par = new Int32Array(key.size).map((_, i) => i), find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }; const secT = []; for (const s of sec) for (let t = s.i[0]; t < s.i[1]; t += 3) { const a = find(w[G.I[t]]), b = find(w[G.I[t + 1]]), c = find(w[G.I[t + 2]]); par[b] = a; par[find(c)] = a; }
  const C = new Map(); for (let t = 0; t < G.I.length; t += 3) { const r = find(w[G.I[t]]); let c = C.get(r); if (!c) C.set(r, c = { t: [], e: new Map(), V: 0, A: 0 }); c.t.push(t); }
  for (const c of C.values()) {
    if (c.t.length < 8 || c.t.length > 6000) continue; const i0 = G.I[c.t[0]] * 3, o = [G.P[i0], G.P[i0 + 1], G.P[i0 + 2]];
    for (const t of c.t) { const v = [0, 1, 2].map((k) => w[G.I[t + k]]); for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if (a === b) continue; const q = a < b ? a + ',' + b : b + ',' + a; c.e.set(q, (c.e.get(q) || 0) + 1); } const nn = geo(G.I[t], G.I[t + 1], G.I[t + 2]), p = G.I[t] * 3; c.V += ((G.P[p] - o[0]) * nn[0] + (G.P[p + 1] - o[1]) * nn[1] + (G.P[p + 2] - o[2]) * nn[2]) / 6; c.A += Math.hypot(...nn) / 2; }
    let open = 0; for (const k of c.e.values()) if (k !== 2) open++; const closed = open / c.e.size < 0.02; if (!closed || c.V >= 0) continue;
    const vs = new Set(); for (const t of c.t) { for (let k = 0; k < 3; k++) vs.add(G.I[t + k]); const q = G.I[t + 1]; G.I[t + 1] = G.I[t + 2]; G.I[t + 2] = q; } for (const i of vs) { G.N[i * 3] *= -1; G.N[i * 3 + 1] *= -1; G.N[i * 3 + 2] *= -1; } turned++; if (log) log(c, i0 / 3);
  }
  return { swapped, turned };
}
