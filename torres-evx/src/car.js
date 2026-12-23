// Araba verisi: dosyaları okur, çözer, aynalı ve tekrarlı parçaları açar; dokunulan parçayı bulur.
import * as THREE from '../vendor/three.module.min.js';
import { unpack, bytes } from './codec.js';
import { Rig } from './rig.js';

const tick = () => new Promise((r) => setTimeout(r));
export async function fetchJSON(url, size, onp) { // ilerleme bilgili okuma
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body || !r.body.getReader) { const t = await r.text(); onp(size); return JSON.parse(t); }
  const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onp(Math.min(size, n)); } onp(size);
  return JSON.parse(await new Blob(parts).text());
}
async function decode(J) { // satırlar → akışlar
  const m = J[0], S = {}; let q = 1, k = 0;
  for (const [name, lines] of m.s) {
    let s = ''; for (let i = 0; i < lines; i++) s += J[q++]; const b = bytes(s);
    S[name] = name === 'floor' ? b : name === 'lo' || name === 'hi' ? unpack(b, m.idx, false) : unpack(b, m.n, true); if (++k % 5 === 0) await tick();
  }
  for (const n of ['x', 'y', 'z', 'nu', 'nv', 'u', 'v', 'du', 'dv']) { const a = S[n]; for (let i = 0; i < a.length; i++) a[i] = (a[i] << 16) >> 16; } return { m, S };
}
const fold = (a, b, one) => [(one - Math.abs(b)) * (a < 0 ? -1 : 1), (one - Math.abs(a)) * (b < 0 ? -1 : 1)]; // sekizyüzlü normalde z işaretini çevir

export class CarData {
  constructor() { this.parts = []; }
  // Dosyayı aç: her küme için ayrı üçgen aralığı
  async add(J, meta0) {
    const { m, S } = await decode(J), M = meta0 || m; if (!meta0) { this.meta = m; this.rig = new Rig(m.rig); const nm = Object.keys(m.bone), sw = {}; nm.forEach((n) => { const o = n.includes('L') ? n.replace(/L$/, 'R') : n; if (o !== n && o in m.bone) { sw[m.bone[n]] = m.bone[o]; sw[m.bone[o]] = m.bone[n]; } }); this.swap = sw; this.floor = S.floor; }
    const swap = this.swap, W = M.wheels; let nv = 0, ni = 0; for (const c of m.chunks) { const k = c.kind === 1 ? 2 : c.kind === 2 ? W.filter((w) => w[5] & c.axle).length : 1; c.rep = k; nv += c.nv * k; ni += (c.ni + c.ng) * k; }
    const P = new Int16Array(nv * 4), Q = new Int16Array(nv * 4), L = new Uint8Array(nv * 4), O = new Uint8Array(nv * 4), E = new Uint8Array(nv * 4), sets = {};
    let v0 = 0, i0 = 0, o = 0; const put = (o, i, x, y, z, nu, nv, du, dv, bone, grp) => {
      const a = o * 4; P[a] = x; P[a + 1] = y; P[a + 2] = z; P[a + 3] = S.mat[i] + bone * 64; Q[a] = nu; Q[a + 1] = nv; Q[a + 2] = S.u[i]; Q[a + 3] = S.v[i];
      L[a] = S.c0[i]; L[a + 1] = S.c1[i]; L[a + 2] = S.c2[i]; L[a + 3] = grp + S.zone[i] * 51; O[a] = S.o0[i]; O[a + 1] = S.o1[i]; O[a + 2] = S.o2[i]; O[a + 3] = du + 128; E[a] = S.e0[i]; E[a + 1] = S.e1[i]; E[a + 2] = S.e2[i]; E[a + 3] = dv + 128;
    };
    const jobs = [];
    for (const c of m.chunks) {
      const reps = c.kind === 1 ? [0, 1] : c.kind === 2 ? W.filter((w) => w[5] & c.axle) : [0];
      // indisleri çöz
      const N = c.ni + c.ng, ix = new Uint32Array(N); let hw = 0; for (let t = 0; t < N; t++) { const d = S.lo[i0 + t] + (S.hi ? S.hi[i0 + t] * 65536 : 0), v = hw - d; ix[t] = v; if (v >= hw) hw = v + 1; }
      reps.forEach((r, k) => {
        const b = o;
        for (let j = 0; j < c.nv; j++, o++) {
          const i = v0 + j;
          if (c.kind === 2) { const s = r[3]; let a = S.nu[i], e = S.nv[i], g = S.du[i], h = S.dv[i]; if (s < 0) { [a, e] = fold(a, e, 2047); a = -a; [g, h] = fold(g, h, 127); g = -g; } put(o, i, (r[0] - 2.5) * 8000 + S.x[i] * s, (r[1] - 0.9) * 8000 + S.y[i], r[2] * 8000 + S.z[i] * s, a, e, g, h, r[4], S.grp[i]); }
          else if (k) { const [a, e] = fold(S.nu[i], S.nv[i], 2047), [g, h] = fold(S.du[i], S.dv[i], 127); put(o, i, S.x[i], S.y[i], -S.z[i], a, e, g, h, swap[S.bone[i]] ?? S.bone[i], swap[S.grp[i]] ?? S.grp[i]); }
          else put(o, i, S.x[i], S.y[i], S.z[i], S.nu[i], S.nv[i], S.du[i], S.dv[i], S.bone[i], S.grp[i]);
        }
        jobs.push({ set: c.set, b, ix, ni: c.ni, flip: c.kind === 1 && k === 1 });
      }); v0 += c.nv; i0 += N; await tick();
    }
    const I = new Uint32Array(ni); let q = 0; // kümelere göre sırala: önce opak, sonra cam
    const rng = []; for (const set of [...new Set(m.chunks.map((c) => c.set))]) for (const g of [0, 1]) { const s0 = q; for (const j of jobs) if (j.set === set) { const a = g ? j.ni : 0, e = g ? j.ix.length : j.ni; for (let t = a; t < e; t += 3) { I[q++] = j.b + j.ix[t]; I[q++] = j.b + j.ix[t + (j.flip ? 2 : 1)]; I[q++] = j.b + j.ix[t + (j.flip ? 1 : 2)]; } } if (q > s0) rng.push({ set, glass: !!g, start: s0, count: q - s0 }); }
    const at = (A, n) => new THREE.BufferAttribute(A, n, false), attr = { aP: at(P, 4), aQ: at(Q, 4), aL: at(L, 4), aO: at(O, 4), aE: at(E, 4) }, index = new THREE.BufferAttribute(I, 1);
    for (const r of rng) { const g = new THREE.BufferGeometry(); for (const k in attr) g.setAttribute(k, attr[k]); g.setIndex(index); g.setDrawRange(r.start, r.count); r.geo = g; r.P = P; r.Q = Q; r.L = L; r.I = I; this.parts.push(r); } return this;
  }
  // --- dokunma: üçgen kümeleri (aynı kemik, en çok 96 üçgen) + kutular
  *clusters() { for (const r of this.parts) { if (r.cl) continue; const cl = [], { P, I } = r; let c = null; for (let t = r.start; t < r.start + r.count; t += 3) { const b = P[I[t] * 4 + 3] >> 6; if (!c || c.b !== b || t - c.s >= 288) { c = { b, s: t, e: t, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }; cl.push(c); } c.e = t + 3; for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) { const v = P[I[t + k] * 4 + a]; if (v < c.lo[a]) c.lo[a] = v; if (v > c.hi[a]) c.hi[a] = v; } if (cl.length % 64 === 0) yield; } r.cl = cl; } }
  pick(o, d, visible, skip) { // dünya ışını → { t, mat, bone, grp, p (yerel) , set }
    for (const _ of this.clusters()); const rays = [], best = { t: 1e9 }; const S = 8000;
    for (let b = 0; b < this.rig.n; b++) { const m = this.rig.m[b], M = new THREE.Matrix4().fromArray(m).invert(), p = new THREE.Vector3(...o).applyMatrix4(M), v = new THREE.Vector3(...d).transformDirection(M), l = new THREE.Vector3(...d).applyMatrix3(new THREE.Matrix3().setFromMatrix4(M)).length(); v.multiplyScalar(l); rays.push([(p.x - 2.5) * S, (p.y - 0.9) * S, p.z * S, v.x * S, v.y * S, v.z * S]); }
    for (const r of this.parts) { if (!visible(r)) continue; const { P, I } = r;
      for (const c of r.cl) {
        const [ox, oy, oz, dx, dy, dz] = rays[c.b]; let lo = 0, hi = best.t; for (let a = 0; a < 3; a++) { const q = [ox, oy, oz][a], e = [dx, dy, dz][a] || 1e-9; let u = (c.lo[a] - 8 - q) / e, w = (c.hi[a] + 8 - q) / e; if (u > w) { const x = u; u = w; w = x; } if (u > lo) lo = u; if (w < hi) hi = w; } if (lo > hi) continue;
        for (let t = c.s; t < c.e; t += 3) {
          const i = I[t] * 4, j = I[t + 1] * 4, k = I[t + 2] * 4, ax = P[i], ay = P[i + 1], az = P[i + 2], ex = P[j] - ax, ey = P[j + 1] - ay, ez = P[j + 2] - az, fx = P[k] - ax, fy = P[k + 1] - ay, fz = P[k + 2] - az, px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (det > -1e-6 && det < 1e-6) continue;
          const q = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * q; if (u < 0 || u > 1) continue; const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (dx * qx + dy * qy + dz * qz) * q; if (v < 0 || u + v > 1) continue; const T = (fx * qx + fy * qy + fz * qz) * q;
          if (T > 0.01 && T < best.t) { const mb = P[i + 3], g = r.L[i + 3] % 51; if (skip && skip(mb & 63, mb >> 6, g)) continue; best.t = T; best.mat = mb & 63; best.bone = mb >> 6; best.grp = g; best.set = r.set; best.p = [2.5 + (ox + dx * T) / S, 0.9 + (oy + dy * T) / S, (oz + dz * T) / S]; best.uv = [0, 1].map((c) => (r.Q[i + 2 + c] * (1 - u - v) + r.Q[j + 2 + c] * u + r.Q[k + 2 + c] * v) / 4000); }
        }
      } }
    if (best.t > 1e8) return null; best.w = [0, 1, 2].map((a) => o[a] + d[a] * best.t); return best;
  }
}
