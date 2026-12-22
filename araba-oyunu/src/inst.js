// Örneklenmiş çizim yardımcısı: her örnek 3×4 matris + üç renk/durum vektörü taşır.
import * as THREE from '../vendor/three.module.min.js';

const ALL = [];
export const reflectNear = (s) => { for (const q of ALL) q.near = s; };          // bu konumdan ötesi yansımada çizilmez
export const reflectBegin = () => { for (const q of ALL) q.geo.instanceCount = q.nn; };
export const reflectEnd = () => { for (const q of ALL) q.geo.instanceCount = q.n; };

export class Inst {
  constructor(geo, mat, cap, scene, layer = 0) {
    this.near = 1e9; this.nn = 0; ALL.push(this);
    const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    this.cap = cap; this.a = []; const names = ['i0', 'i1', 'i2', 'iT', 'iA', 'iS'];
    for (const n of names) { const b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); this.a.push(b); }
    g.instanceCount = 0; this.geo = g; this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.layers.set(layer); if (scene) scene.add(this.mesh); this.n = 0; this.mesh.visible = false;
  }
  begin() { this.n = this.nn = 0; }
  // e: THREE.Matrix4.elements (sütun öncelikli)
  add(e, T, A, S) {
    const i = this.n; if (i >= this.cap) return; this.n++; const o = i * 4, [r0, r1, r2, t, c, s] = this.a.map((x) => x.array);
    r0[o] = e[0]; r0[o + 1] = e[4]; r0[o + 2] = e[8]; r0[o + 3] = e[12]; r1[o] = e[1]; r1[o + 1] = e[5]; r1[o + 2] = e[9]; r1[o + 3] = e[13]; r2[o] = e[2]; r2[o + 1] = e[6]; r2[o + 2] = e[10]; r2[o + 3] = e[14];
    if (T) { t[o] = T[0]; t[o + 1] = T[1]; t[o + 2] = T[2]; t[o + 3] = T[3] ?? 0; } if (A) { c[o] = A[0]; c[o + 1] = A[1]; c[o + 2] = A[2]; c[o + 3] = A[3] ?? 0; } if (S) { s[o] = S[0]; s[o + 1] = S[1]; s[o + 2] = S[2]; s[o + 3] = S[3] ?? 0; if (S[0] < this.near) this.nn = this.n; }
  }
  end() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) for (const b of this.a) { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * 4); b.needsUpdate = true; } }
}
