// Üçgen ağacı (SAH, kutulu) ve ışın izleme. Diziler paylaşımlı belleğe konur; işçiler aynı ağacı okur.
export function buildBVH(P, I) { // P: Float32 konumlar, I: Uint32 üçgenler
  const n = I.length / 3, C = new Float32Array(n * 3), B = new Float32Array(n * 6), order = new Uint32Array(n);
  for (let t = 0; t < n; t++) { order[t] = t; for (let k = 0; k < 3; k++) { const a = P[I[t * 3] * 3 + k], b = P[I[t * 3 + 1] * 3 + k], c = P[I[t * 3 + 2] * 3 + k], lo = Math.min(a, b, c), hi = Math.max(a, b, c); B[t * 6 + k] = lo; B[t * 6 + 3 + k] = hi; C[t * 3 + k] = (lo + hi) / 2; } }
  const box = [], node = []; // düğüm: [ilk/sol, adet] ; adet>0 yaprak
  const NB = 12, cnt = new Int32Array(NB), bb = new Float32Array(NB * 6), area = (b, o) => { const x = b[o + 3] - b[o], y = b[o + 4] - b[o + 1], z = b[o + 5] - b[o + 2]; return x < 0 ? 0 : x * y + y * z + z * x; };
  const mk = (s, e) => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = s; i < e; i++) { const t = order[i] * 6; for (let k = 0; k < 3; k++) { if (B[t + k] < b[k]) b[k] = B[t + k]; if (B[t + 3 + k] > b[3 + k]) b[3 + k] = B[t + 3 + k]; } } box.push(...b); node.push(0, 0); return node.length / 2 - 1; };
  const root = mk(0, n), st = [[root, 0, n]], R = new Float32Array(NB), g = new Float32Array(6);
  while (st.length) {
    const [id, s, e] = st.pop(), c = e - s; if (c <= 3) { node[id * 2] = s; node[id * 2 + 1] = c; continue; }
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = s; i < e; i++) for (let k = 0; k < 3; k++) { const v = C[order[i] * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    let best = 1e18, ax = -1, sp = 0;
    for (let k = 0; k < 3; k++) {
      const w = hi[k] - lo[k]; if (w < 1e-9) continue; cnt.fill(0); for (let q = 0; q < NB; q++) for (let j = 0; j < 3; j++) { bb[q * 6 + j] = 1e9; bb[q * 6 + 3 + j] = -1e9; }
      for (let i = s; i < e; i++) { const t = order[i], q = Math.min(NB - 1, Math.floor((C[t * 3 + k] - lo[k]) / w * NB)); cnt[q]++; for (let j = 0; j < 3; j++) { if (B[t * 6 + j] < bb[q * 6 + j]) bb[q * 6 + j] = B[t * 6 + j]; if (B[t * 6 + 3 + j] > bb[q * 6 + 3 + j]) bb[q * 6 + 3 + j] = B[t * 6 + 3 + j]; } }
      const add = (q) => { for (let j = 0; j < 3; j++) { if (bb[q * 6 + j] < g[j]) g[j] = bb[q * 6 + j]; if (bb[q * 6 + 3 + j] > g[3 + j]) g[3 + j] = bb[q * 6 + 3 + j]; } }, clr = () => { g[0] = g[1] = g[2] = 1e9; g[3] = g[4] = g[5] = -1e9; };
      clr(); let m = 0; for (let q = NB - 1; q > 0; q--) { add(q); m += cnt[q]; R[q] = area(g, 0) * m; } clr(); m = 0;
      for (let q = 0; q < NB - 1; q++) { add(q); m += cnt[q]; if (!m || m === c) continue; const v = area(g, 0) * m + R[q + 1]; if (v < best) { best = v; ax = k; sp = q; } }
    }
    let m; if (ax < 0) m = (s + e) >> 1; else { const w = hi[ax] - lo[ax]; let i = s, j = e - 1; while (i <= j) { const q = Math.min(NB - 1, Math.floor((C[order[i] * 3 + ax] - lo[ax]) / w * NB)); if (q <= sp) i++; else { const t = order[i]; order[i] = order[j]; order[j] = t; j--; } } m = i; if (m === s || m === e) m = (s + e) >> 1; }
    const l = mk(s, m), r = mk(m, e); node[id * 2] = l; node[id * 2 + 1] = 0; st.push([r, m, e], [l, s, m]);
  }
  const sh = (A, a) => { const b = new A(new SharedArrayBuffer(a.length * A.BYTES_PER_ELEMENT)); b.set(a); return b; };
  const T = sh(Float32Array, new Float32Array(n * 9)); for (let i = 0; i < n; i++) { const t = order[i] * 3; for (let k = 0; k < 3; k++) { const a = P[I[t] * 3 + k]; T[i * 9 + k] = a; T[i * 9 + 3 + k] = P[I[t + 1] * 3 + k] - a; T[i * 9 + 6 + k] = P[I[t + 2] * 3 + k] - a; } }
  // iki çocuğun kutusu yan yana (min/max işarete göre seçilir); çocuk < 0 ise yaprak: ~(ilk * 4 + adet)
  const nn = node.length / 2, W = new Float32Array(nn * 12), K = new Int32Array(nn * 2); for (let i = 0; i < nn; i++) { if (node[i * 2 + 1]) continue; for (let c = 0; c < 2; c++) { const q = node[i * 2] + c; K[i * 2 + c] = node[q * 2 + 1] ? ~(node[q * 2] * 4 + node[q * 2 + 1]) : q; for (let k = 0; k < 6; k++) W[i * 12 + c * 6 + k] = box[q * 6 + k]; } }
  return { box: sh(Float32Array, box), node: sh(Uint32Array, node), tri: T, id: sh(Uint32Array, order), W: sh(Float32Array, W), K: sh(Int32Array, K) };
}

const stack = new Int32Array(128);
export const hit = { t: 0, i: -1, u: 0, v: 0, back: false };
// En yakın çarpma. any=true: ilk çarpmada durur (gölge ışını)
export function trace(b, ox, oy, oz, dx, dy, dz, tmax, any = false) {
  const { box, node, tri } = b, ix = 1 / (Math.abs(dx) < 1e-12 ? 1e-12 : dx), iy = 1 / (Math.abs(dy) < 1e-12 ? 1e-12 : dy), iz = 1 / (Math.abs(dz) < 1e-12 ? 1e-12 : dz); let sp = 0, T = tmax; hit.i = -1; stack[sp++] = 0;
  while (sp) {
    const id = stack[--sp], o = id * 6; let a = (box[o] - ox) * ix, c = (box[o + 3] - ox) * ix, lo = a < c ? a : c, hi = a < c ? c : a; a = (box[o + 1] - oy) * iy; c = (box[o + 4] - oy) * iy; if (a > c) { const q = a; a = c; c = q; } if (a > lo) lo = a; if (c < hi) hi = c; a = (box[o + 2] - oz) * iz; c = (box[o + 5] - oz) * iz; if (a > c) { const q = a; a = c; c = q; } if (a > lo) lo = a; if (c < hi) hi = c;
    if (hi < lo || hi < 0 || lo > T) continue; const f = node[id * 2], n = node[id * 2 + 1];
    if (!n) { // yakın çocuğu önce gez
      const k = f + 1, mid = Math.abs(dx) > Math.abs(dy) ? (Math.abs(dx) > Math.abs(dz) ? 0 : 2) : (Math.abs(dy) > Math.abs(dz) ? 1 : 2), dir = mid === 0 ? dx : mid === 1 ? dy : dz, c0 = box[f * 6 + mid] + box[f * 6 + 3 + mid], c1 = box[k * 6 + mid] + box[k * 6 + 3 + mid]; if ((c0 < c1) === (dir > 0)) { stack[sp++] = k; stack[sp++] = f; } else { stack[sp++] = f; stack[sp++] = k; } continue;
    }
    for (let i = f; i < f + n; i++) {
      const q = i * 9, e1x = tri[q + 3], e1y = tri[q + 4], e1z = tri[q + 5], e2x = tri[q + 6], e2y = tri[q + 7], e2z = tri[q + 8], px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det > -1e-14 && det < 1e-14) continue;
      const inv = 1 / det, tx = ox - tri[q], ty = oy - tri[q + 1], tz = oz - tri[q + 2], u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue; const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (t > 1e-5 && t < T) { T = t; hit.t = t; hit.i = i; hit.u = u; hit.v = v; hit.back = det < 0; if (any) return true; }
    }
  }
  return hit.i >= 0;
}
// Aynı yöndeki ışınlar için hızlı izleyici: yön bir kez kurulur, çok sayıda başlangıç noktası denenir
export function aim(b, dx, dy, dz) {
  const { W, K, tri } = b, e = (v) => 1 / (Math.abs(v) < 1e-12 ? 1e-12 : v), ix = e(dx), iy = e(dy), iz = e(dz), x0 = ix < 0 ? 3 : 0, x1 = 3 - x0, y0 = iy < 0 ? 4 : 1, y1 = 5 - y0, z0 = iz < 0 ? 5 : 2, z1 = 7 - z0, st = new Int32Array(96), sd = new Float64Array(96);
  return (ox, oy, oz, tmax) => {
    let T = tmax, sp = 0, id = 0; hit.i = -1;
    for (;;) {
      if (id >= 0) {
        const o = id * 12, p = o + 6;
        let a = (W[o + x0] - ox) * ix, h = (W[o + x1] - ox) * ix, q = (W[o + y0] - oy) * iy; if (q > a) a = q; q = (W[o + y1] - oy) * iy; if (q < h) h = q; q = (W[o + z0] - oz) * iz; if (q > a) a = q; q = (W[o + z1] - oz) * iz; if (q < h) h = q;
        let c = (W[p + x0] - ox) * ix, g = (W[p + x1] - ox) * ix; q = (W[p + y0] - oy) * iy; if (q > c) c = q; q = (W[p + y1] - oy) * iy; if (q < g) g = q; q = (W[p + z0] - oz) * iz; if (q > c) c = q; q = (W[p + z1] - oz) * iz; if (q < g) g = q;
        const A = h >= a && h >= 0 && a <= T, C = g >= c && g >= 0 && c <= T, k = id * 2;
        if (A && C) { if (a <= c) { st[sp] = K[k + 1]; sd[sp++] = c; id = K[k]; } else { st[sp] = K[k]; sd[sp++] = a; id = K[k + 1]; } continue; } if (A) { id = K[k]; continue; } if (C) { id = K[k + 1]; continue; }
      } else {
        const r = ~id, f = r >> 2, n = r & 3;
        for (let i = f; i < f + n; i++) {
          const q = i * 9, e1x = tri[q + 3], e1y = tri[q + 4], e1z = tri[q + 5], e2x = tri[q + 6], e2y = tri[q + 7], e2z = tri[q + 8], px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det > -1e-14 && det < 1e-14) continue;
          const inv = 1 / det, tx = ox - tri[q], ty = oy - tri[q + 1], tz = oz - tri[q + 2], u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue; const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t > 1e-5 && t < T) { T = t; hit.t = t; hit.i = i; hit.u = u; hit.v = v; hit.back = det < 0; }
        }
      }
      do { if (!sp) return hit.i >= 0; sp--; } while (sd[sp] > T); id = st[sp];
    }
  };
}
// Yol üstündeki camların geçirgenliği (T: üçgen başına geçirgenlik)
export function through(b, trans, ox, oy, oz, dx, dy, dz, tmax) {
  const { box, node, tri, id: ID } = b, ix = 1 / (Math.abs(dx) < 1e-12 ? 1e-12 : dx), iy = 1 / (Math.abs(dy) < 1e-12 ? 1e-12 : dy), iz = 1 / (Math.abs(dz) < 1e-12 ? 1e-12 : dz); let sp = 0, k = 1; stack[sp++] = 0;
  while (sp) {
    const id = stack[--sp], o = id * 6; let a = (box[o] - ox) * ix, c = (box[o + 3] - ox) * ix, lo = Math.min(a, c), hi = Math.max(a, c); a = (box[o + 1] - oy) * iy; c = (box[o + 4] - oy) * iy; lo = Math.max(lo, Math.min(a, c)); hi = Math.min(hi, Math.max(a, c)); a = (box[o + 2] - oz) * iz; c = (box[o + 5] - oz) * iz; lo = Math.max(lo, Math.min(a, c)); hi = Math.min(hi, Math.max(a, c));
    if (hi < lo || hi < 0 || lo > tmax) continue; const f = node[id * 2], n = node[id * 2 + 1]; if (!n) { stack[sp++] = f; stack[sp++] = f + 1; continue; }
    for (let i = f; i < f + n; i++) {
      const q = i * 9, e1x = tri[q + 3], e1y = tri[q + 4], e1z = tri[q + 5], e2x = tri[q + 6], e2y = tri[q + 7], e2z = tri[q + 8], px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det > -1e-14 && det < 1e-14) continue;
      const inv = 1 / det, tx = ox - tri[q], ty = oy - tri[q + 1], tz = oz - tri[q + 2], u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue; const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t > 1e-4 && t < tmax) k *= trans[ID[i]];
    }
  }
  return k;
}
