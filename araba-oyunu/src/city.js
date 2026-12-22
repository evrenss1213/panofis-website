// Şehir yerleşimi: bina sıraları, yan sokaklar, uzak kuleler, gölge kutuları ve araba yansımaları için silüet dokusu
import * as THREE from '../vendor/three.module.min.js';
import { RNG, clamp, sstep } from './util.js';
import { U } from './glsl.js';
import { cityMaterial } from './cityshader.js';
import { buildPrototypes } from './buildings.js';
import { Inst } from './inst.js';
import { WALL, CROSSINGS, CROSS_HALF, SEA_START, FINISH, pos, heading, trackY } from './track.js';

const STONE = [[0.62, 0.53, 0.38], [0.55, 0.48, 0.37], [0.60, 0.55, 0.45], [0.47, 0.41, 0.32], [0.66, 0.60, 0.50]];
const BRICK = [[0.33, 0.10, 0.065], [0.29, 0.12, 0.078], [0.39, 0.18, 0.11], [0.23, 0.085, 0.062], [0.43, 0.27, 0.18]];
const PLASTER = [[0.68, 0.56, 0.38], [0.62, 0.40, 0.27], [0.48, 0.54, 0.48], [0.72, 0.66, 0.55], [0.56, 0.36, 0.20], [0.40, 0.49, 0.52], [0.62, 0.32, 0.24], [0.70, 0.60, 0.46]];
const SIDING = [[0.46, 0.60, 0.60], [0.70, 0.60, 0.40], [0.62, 0.33, 0.27], [0.36, 0.45, 0.55], [0.72, 0.70, 0.64], [0.44, 0.52, 0.36], [0.56, 0.43, 0.55], [0.66, 0.46, 0.30]];
const PAL = { ofis: STONE, tugla: BRICK, kose: STONE, sinema: BRICK, cumba: SIDING, cumba2: SIDING, cam: [[0.25, 0.36, 0.44], [0.30, 0.33, 0.35], [0.16, 0.25, 0.27]], deco: [[0.62, 0.52, 0.38], [0.52, 0.48, 0.42], [0.60, 0.42, 0.30]], otel: PLASTER, dukkan: PLASTER, beton: [[0.46, 0.45, 0.42], [0.40, 0.40, 0.39], [0.52, 0.47, 0.40]], apart: PLASTER, depo: BRICK, ev: PLASTER, uzak: [[0.50, 0.45, 0.37], [0.42, 0.40, 0.37], [0.36, 0.24, 0.18], [0.55, 0.50, 0.42]], uzakcam: [[0.22, 0.32, 0.40], [0.28, 0.31, 0.33], [0.15, 0.22, 0.25]] };
const ACCENT = [[0.42, 0.04, 0.03], [0.04, 0.20, 0.14], [0.05, 0.12, 0.28], [0.62, 0.40, 0.06], [0.09, 0.09, 0.10], [0.52, 0.20, 0.05], [0.05, 0.25, 0.28]];
// Bölgeler: [bitiş s, {tip: ağırlık}]
const ZONES = [
  [400, { ofis: 3, deco: 2, cam: 1.6, tugla: 2, kose: 2, apart: 1, sinema: 0.6 }],
  [900, { ofis: 2, tugla: 3, kose: 2, sinema: 1, apart: 2, otel: 1.6, cam: 0.7, deco: 1, beton: 0.8 }],
  [1500, { tugla: 3, apart: 3, dukkan: 2.4, kose: 1.4, beton: 1.4, cumba2: 1.5, otel: 1, ofis: 0.6 }],
  [2236, { cumba: 5, cumba2: 3, ev: 3, apart: 1.4, dukkan: 1.3, tugla: 0.8 }],
  [2440, { depo: 2, otel: 2, tugla: 2, dukkan: 1.4, kose: 1 }],
  [9999, { otel: 3, depo: 2, apart: 2, dukkan: 1.5, kose: 1.2, cumba2: 1 }],
];

export function buildCity(scene) {
  const P = buildPrototypes(), r = RNG(707), mat = cityMaterial({ defines: { BLDG: 1 } }), items = [], far = [], boxes = [];
  const weights = (s) => { for (const z of ZONES) if (s < z[0]) return z[1]; };
  const choose = (w) => { let t = 0; for (const k in w) t += w[k]; let q = r() * t; for (const k in w) if ((q -= w[k]) <= 0) return k; };
  const f = new THREE.Vector3(), p = new THREE.Vector3();

  // gx,gz: cephe yönü (birim), merkez cephe noktası p
  function put(k, p, zx, zz, y, s, side, sx = 1, sy = 1, o = {}) {
    const q = P[k], X = [zz, 0, -zx], m = new THREE.Matrix4().set(X[0] * sx, 0, zx, p.x, 0, sy, 0, y, X[2] * sx, 0, zz, p.z, 0, 0, 0, 1), H = q.H * sy, D = q.D, W = q.W * sx;
    const tint = r.pick(PAL[k]), j = 0.92 + r() * 0.16, ac = r.pick(ACCENT);
    const it = { k, m, s, side, y, H, W, D, R: Math.hypot(W / 2, D, H / 2) + 2, cx: p.x - zx * D / 2, cy: y + H / 2, cz: p.z - zz * D / 2, zx, zz, T: [tint[0] * j, tint[1] * j, tint[2] * j, 0], A: [...ac, 0], S: [s, side, r(), 0], tilt: r.range(-1, 1), lean: r.range(0.5, 1.2), dly: r.range(-0.15, 0.35), ...o };
    (o.far ? far : items).push(it);
    if (!o.far) boxes.push({ x: it.cx, z: it.cz, ax: -zx, az: -zz, w: D, d: W, top: y + H });
    return it;
  }
  const row = (sd, a, b) => { // iki kavşak arasını binalarla doldur
    const len = b - a; if (len < 9) return; let best = null;
    for (let tr = 0; tr < 60; tr++) { const L = []; let w = 0; for (let n = 0; n < 24; n++) { const k = choose(weights(a + w + 5)); if (k === L[L.length - 1] && r() < 0.8) continue; if (w + P[k].W > len) continue; if ((k === 'sinema' || k === 'cam') && L.includes(k)) continue; L.push(k); w += P[k].W; } if (!best || len - w < best[1]) best = [L, len - w]; if (best[1] < 1.2) break; }
    const [Ls, left] = best, tot = len - left, st = Math.min(1.075, len / tot), gap = (len - tot * st) / Math.max(1, Ls.length - 1 || 1); let s = a;
    for (const k of Ls) { const W = P[k].W * st, c = s + W / 2, h = heading(c); pos(c, sd * WALL, 0, p); const y = Math.max(trackY(c - W / 2), trackY(c + W / 2)) + 0.17; put(k, p, -Math.cos(h) * sd, -Math.sin(h) * sd, y, c, sd, st, r.range(0.96, 1.08)); s += W + gap; }
  };
  for (const sd of [-1, 1]) {
    const end = sd > 0 ? SEA_START - 26 : FINISH - 26, cuts = CROSSINGS.map((c) => c.s).filter((s) => s < end); let a = 2;
    for (const c of cuts) { row(sd, a, c - CROSS_HALF); a = c + CROSS_HALF; } row(sd, a, end);
  }
  // yan sokaklar: iki sıra + sonu kapatan yapı
  for (const c of CROSSINGS) for (const sd of [-1, 1]) {
    if (c.s > SEA_START - 20 && sd > 0) continue; const h = heading(c.s), rx = Math.cos(h) * sd, rz = Math.sin(h) * sd, fx = Math.sin(h), fz = -Math.cos(h), y0 = trackY(c.s);
    for (const e of [-1, 1]) { let q = WALL + 24.5; for (let n = 0; n < 2; n++) { const k = r.pick(['tugla', 'apart', 'beton', 'otel']), W = P[k].W; q += W / 2; pos(c.s, 0, 0, p); p.x += rx * q + fx * e * CROSS_HALF; p.z += rz * q + fz * e * CROSS_HALF; put(k, p, -fx * e, -fz * e, trackY(c.s + e * 8) + 0.1, c.s, 0, 1, r.range(0.9, 1.15), { sideSt: 1 }); q += W / 2; } }
    pos(c.s, sd * (WALL + 58), 0, p); put(r.pick(['ofis', 'deco', 'kose', 'uzak']), p, -rx, -rz, y0, c.s, 0, 1, r.range(0.8, 1.1), { sideSt: 1 });
  }
  // uzak siluet
  for (let s = -60; s < 3350; s += r.range(26, 46)) for (const sd of [-1, 1]) { if (sd > 0 && s > SEA_START - 60) continue; const down = s < 1100, t = sd * r.range(62, 150), h = heading(s); pos(s, t, 0, p); put(r() < (down ? 0.45 : 0.2) ? 'uzakcam' : 'uzak', p, -Math.cos(h) * sd, -Math.sin(h) * sd, trackY(s) - 2, s, 0, r.range(0.75, 1.3), down ? r.range(0.55, 1.35) : r.range(0.28, 0.75), { far: 1 }); }
  items.sort((a, b) => a.s - b.s); far.sort((a, b) => a.s - b.s);

  // araba/cam yansımaları için silüet: satır 0 = sol, 1 = sağ; rgb = renk, a = yükseklik
  const N = 1024, S_LEN = 3600, sk = new Uint16Array(N * 2 * 4), hf = THREE.DataUtils.toHalfFloat, one = hf(1);
  for (let i = 0; i < N * 2; i++) { sk[i * 4 + 3] = hf(0); sk[i * 4] = sk[i * 4 + 1] = sk[i * 4 + 2] = hf(0.3); }
  for (const b of items) if (b.side) { const i0 = Math.ceil((b.s - b.W / 2) / S_LEN * N), i1 = Math.floor((b.s + b.W / 2) / S_LEN * N); for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) { const o = ((b.side > 0 ? N : 0) + i) * 4; for (let c = 0; c < 3; c++) sk[o + c] = hf(b.T[c]); sk[o + 3] = hf(b.H); } }
  const skt = new THREE.DataTexture(sk, N, 2, THREE.RGBAFormat, THREE.HalfFloatType); skt.magFilter = skt.minFilter = THREE.LinearFilter; skt.wrapS = THREE.ClampToEdgeWrapping; skt.needsUpdate = true; U.uSkyline.value = skt; U.uSkylineXf.value.set(1 / S_LEN, 0, 0, 0);

  const inst = {}, cnt = {}; for (const k in P) { inst[k] = new Inst(P[k].geo, mat, k.startsWith('uzak') ? 90 : 40, scene); cnt[k] = 0; }
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sp = new THREE.Sphere(), m2 = new THREE.Matrix4(), rot = new THREE.Matrix4(), ax = new THREE.Vector3(), e2 = new THREE.Matrix4();
  const lo = (arr, s) => { let a = 0, b = arr.length; while (a < b) { const m = (a + b) >> 1; if (arr[m].s < s) a = m + 1; else b = m; } return a; };

  return {
    items, far, boxes, mat, P, inst,
    // front: çöküş cephesinin konumu; geçtiği binalar devrilip gömülür (durum yalnızca konuma bağlı → geri sarılabilir)
    update(cam, s, front, back = 60, ahead = 560) {
      pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm);
      for (const k in inst) inst[k].begin();
      const pass = (arr, a, b) => { for (let i = lo(arr, a); i < arr.length && arr[i].s < b; i++) {
        const q = arr[i]; sp.center.set(q.cx, q.cy, q.cz); sp.radius = q.R; if (!fr.intersectsSphere(sp)) continue;
        const tau = Math.max((front - q.s + 4) / 46 - q.dly - (q.far ? 1.2 : 0), q.tr === undefined ? -1 : U.uTime.value - q.tr); if (tau <= 0) { inst[q.k].add(q.m.elements, q.T, q.A, q.S); continue; }
        if (tau > 6) continue; const k = tau * tau, sink = 1.4 * k + 0.5 * tau, an = Math.min(0.85, 0.045 * k * q.lean + 0.02 * tau); // yola doğru yatarak gömülür
        ax.set(q.zz, 0, -q.zx).applyAxisAngle(THREE.Object3D.DEFAULT_UP, q.tilt * 0.7); rot.makeRotationAxis(ax, an); m2.copy(q.m); const X = q.m.elements[12] - q.zx * q.D * 0.4, Y = q.y, Z = q.m.elements[14] - q.zz * q.D * 0.4;
        m2.premultiply(e2.makeTranslation(-X, -Y, -Z)).premultiply(rot).premultiply(e2.makeTranslation(X, Y - sink * 1.6, Z)); q.S[3] = clamp(tau * 0.55, 0, 1.6); inst[q.k].add(m2.elements, q.T, q.A, q.S); q.S[3] = 0;
      } };
      pass(items, s - back, s + ahead); pass(far, s - 60, s + 1150);
      for (const k in inst) inst[k].end();
    },
  };
}
