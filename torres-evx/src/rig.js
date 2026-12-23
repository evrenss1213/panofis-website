// Kemik matrisleri: her hareketli parça, menteşesi çevresinde döner; üst parçasını izler.
const DEG = Math.PI / 180;
const mul = (a, b, o = new Float64Array(16)) => { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const rot = (p, a, t) => { const c = Math.cos(t), s = Math.sin(t), k = 1 - c, [x, y, z] = a, m = [c + x * x * k, y * x * k + z * s, z * x * k - y * s, 0, x * y * k - z * s, c + y * y * k, z * y * k + x * s, 0, x * z * k + y * s, y * z * k - x * s, c + z * z * k, 0, 0, 0, 0, 1]; for (let i = 0; i < 3; i++) m[12 + i] = p[i] - (m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2]); return m; };
export const apply = (m, p) => [0, 1, 2].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]);
const I = () => { const m = new Float64Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
export class Rig {
  constructor(def, count = 40) { this.def = def; this.n = count; this.pose = {}; this.m = Array.from({ length: count }, I); this.data = new Float32Array(count * 16); this.names = {}; for (const k in def) this.names[def[k].id] = k; }
  local(k, d, v) {
    if (d.t) { const m = I(); for (let i = 0; i < 3; i++) m[12 + i] = d.t[i] * v; return m; }
    if (d.s) { const m = I(); for (let i = 0; i < 3; i++) { const s = 1 + (d.s[i] - 1) * v; m[i * 5] = s; m[12 + i] = d.p[i] * (1 - s); } return m; }
    return rot(d.p, d.a, d.max ? d.max * DEG * v : v);
  }
  update() {
    this.m[0] = I();
    const done = new Set(), go = (id) => { const k = this.names[id]; if (!k || done.has(id)) return this.m[id]; done.add(id); const d = this.def[k]; if (d.from) return this.m[id]; const L = this.local(k, d, this.pose[k] || 0); this.m[id] = d.up !== undefined ? mul(go(d.up), L) : L; return this.m[id]; };
    for (const k in this.def) go(this.def[k].id);
    for (const k in this.def) { const d = this.def[k]; if (!d.from) continue; // amortisör: iki ucu iki ayrı parçaya bağlı, boyu uzar
      const A = d.from, B0 = d.to, B = apply(this.m[d.up], B0), u = B0.map((v, i) => v - A[i]), w = B.map((v, i) => v - A[i]), lu = Math.hypot(...u), lw = Math.hypot(...w), a = u.map((v) => v / lu), b = w.map((v) => v / lw), x = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], s = Math.hypot(...x), c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], R = s > 1e-6 ? rot(A, x.map((v) => v / s), Math.atan2(s, c)) : I(), k1 = lw / lu - 1, S = I();
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) S[j * 4 + i] += k1 * a[i] * a[j]; for (let i = 0; i < 3; i++) S[12 + i] = A[i] - (S[i] * A[0] + S[4 + i] * A[1] + S[8 + i] * A[2]); this.m[d.id] = mul(R, S); }
    if (this.body) { // gövde salınımı: tekerlekler dışında her şeye uygulanır
      const b = this.body, A = rot([2.3, 0.45, 0], [0, 0, 1], b.pitch || 0), Q = rot([0, 0.45, 0], [1, 0, 0], b.roll || 0), M = mul(A, Q); M[13] += b.y || 0; for (let i = 0; i < this.n; i++) if (!this.skip || !this.skip.has(i)) this.m[i] = mul(M, this.m[i]); }
    for (let i = 0; i < this.n; i++) this.data.set(this.m[i], i * 16); return this.data;
  }
}
