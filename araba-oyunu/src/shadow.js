// Güneş gölgesi: her zemin noktası için "bu yüksekliğin üstü güneş alır" değeri (yarım float doku).
// Binalar sabit olduğundan gerçek zamanlı gölge haritasına gerek kalmaz.
import * as THREE from '../vendor/three.module.min.js';
import { bounds, S0, S1, trackX, trackZ } from './track.js';
import { U } from './glsl.js';

const W = 512, H = 3072, PAD = 95;
const x0 = bounds.x0 - PAD, x1 = bounds.x1 + PAD, z0 = bounds.z0 - 70, z1 = bounds.z1 + 70;
const dx = (x1 - x0) / W, dz = (z1 - z0) / H;
let mask = null, tex = null;

function rasterize(boxes) {
  const hf = new Float32Array(W * H).fill(-1e3);
  for (const b of boxes) { // b: {x,z,ax,az (cephe yönü birim), w, d, top} – köşe merkezli OBB
    const R = Math.hypot(b.w, b.d) / 2 + 1.5, i0 = Math.max(0, ((b.x - R - x0) / dx) | 0), i1 = Math.min(W - 1, ((b.x + R - x0) / dx) | 0), j0 = Math.max(0, ((b.z - R - z0) / dz) | 0), j1 = Math.min(H - 1, ((b.z + R - z0) / dz) | 0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x0 + (i + 0.5) * dx - b.x, pz = z0 + (j + 0.5) * dz - b.z, u = px * b.ax + pz * b.az, v = -px * b.az + pz * b.ax;
      if (Math.abs(u) <= b.w / 2 && Math.abs(v) <= b.d / 2) { const k = j * W + i; if (b.top > hf[k]) hf[k] = b.top; }
    }
  }
  return hf;
}
export function bakeShadow(boxes, sun) {
  if (!mask) {
    mask = new Uint8Array(W * H);
    for (let s = S0; s < S1; s += 6) {
      const cx = trackX(s), cz = trackZ(s), R = 62; const i0 = Math.max(0, ((cx - R - x0) / dx) | 0), i1 = Math.min(W - 1, ((cx + R - x0) / dx) | 0), j0 = Math.max(0, ((cz - 5 - z0) / dz) | 0), j1 = Math.min(H - 1, ((cz + 5 - z0) / dz) | 0);
      for (let j = j0; j <= j1; j++) mask.fill(1, j * W + i0, j * W + i1 + 1);
    }
    tex = new THREE.DataTexture(new Uint16Array(W * H), W, H, THREE.RedFormat, THREE.HalfFloatType);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.generateMipmaps = false;
    U.uShadowH.value = tex; U.uShadowXf.value.set(1 / (x1 - x0), 1 / (z1 - z0), -x0 / (x1 - x0), -z0 / (z1 - z0));
  }
  const hf = rasterize(boxes), out = tex.image.data, hz = Math.hypot(sun.x, sun.z), ux = sun.x / hz, uz = sun.z / hz, tan = sun.y / hz, step = 2.4, top = 130;
  const lo = THREE.DataUtils.toHalfFloat(-900), si = (ux * step) / dx, sj = (uz * step) / dz;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i; if (!mask[k]) { out[k] = lo; continue; }
    let h = -900, x = i + 0.5, y = j + 0.5;
    for (let n = 1; n < 95; n++) {
      x += si; y += sj; const d = n * step * tan; if (top - d < h) break;
      const a = x | 0, b = y | 0; if (a < 0 || b < 0 || a >= W || b >= H) break;
      const q = hf[b * W + a] - d; if (q > h) h = q;
    }
    out[k] = h <= -899 ? lo : THREE.DataUtils.toHalfFloat(h);
  }
  tex.needsUpdate = true;
}
// Işlemci tarafında aynı sorgu (araba ışığı, parçacıklar için)
export function sunAt(p) {
  if (!tex) return 1; const i = ((p.x - x0) / dx) | 0, j = ((p.z - z0) / dz) | 0; if (i < 0 || j < 0 || i >= W || j >= H) return 1;
  const h = THREE.DataUtils.fromHalfFloat(tex.image.data[j * W + i]); return Math.min(1, Math.max(0, (p.y - h + 0.9) / 1.8));
}
