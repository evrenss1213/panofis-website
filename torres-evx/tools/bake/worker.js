// Işık hesabı işçisi: verilen alıcı noktalar için, sabit yön kümesiyle gök (tavan/duvar/zemin) ve iç ışıkları toplar.
import { parentPort, workerData as D } from 'node:worker_threads';
import { aim, trace, through, hit } from './bvh.js';

const { P, N, J, scenes, floor, ceil } = D;
const FL = floor, sampleFloor = (x, z, s) => { const u = (x - FL.x0) / FL.dx, v = (Math.abs(z) - FL.z0) / FL.dz; if (u < 0 || v < 0 || u >= FL.nx - 1 || v >= FL.nz - 1) return 1; const i = u | 0, j = v | 0, f = u - i, g = v - j, a = FL.data, o = s * FL.nx * FL.nz + j * FL.nx + i; return (a[o] * (1 - f) + a[o + 1] * f) * (1 - g) + (a[o + FL.nx] * (1 - f) + a[o + FL.nx + 1] * f) * g; };

parentPort.on('message', (m) => {
  if (m.type === 'dirs') { // m: { from, to, scene, dirs, wt, out, bounce, state }
    const { list, a, b, scene, dirs, out, B, state, near } = m, S = scenes[scene], nd = dirs.length / 3, W = 4 / nd;
    for (let d = m.d0; d < m.d1; d++) {
      const dx = dirs[d * 3], dy = dirs[d * 3 + 1], dz = dirs[d * 3 + 2], f = aim(S.bvh, dx, dy, dz);
      for (let k = a; k < b; k++) {
        const i = list[k], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], c = nx * dx + ny * dy + nz * dz; if (c <= 0) continue; const o = k * 8, w = c * W;
        const jj = i * 12 + ((d * 7 + k * 3) & 3) * 3, jt = (d * 0.6180340 + k * 0.37) % 1, ox = P[i * 3] + nx * 0.0005 + J[jj] * jt, oy = P[i * 3 + 1] + ny * 0.0005 + J[jj + 1] * jt, oz = P[i * 3 + 2] + nz * 0.0005 + J[jj + 2] * jt; let L0 = 0, L1 = 0, L2 = 0, T = 60;
        const tf = dy < -1e-4 ? -oy / dy : 60;
        const h = f(ox, oy, oz, tf);
        if (h) { T = hit.t; if (T < 0.003) near[k] += w; if (B && !hit.back) { const t = hit.i, id = S.bvh.id[t] * 3, u = hit.u, v = hit.v, w0 = 1 - u - v, q = S.idx, i0 = q[id] * 3, i1 = q[id + 1] * 3, i2 = q[id + 2] * 3; L0 = B[i0] * w0 + B[i1] * u + B[i2] * v; L1 = B[i0 + 1] * w0 + B[i1 + 1] * u + B[i2 + 1] * v; L2 = B[i0 + 2] * w0 + B[i1 + 2] * u + B[i2 + 2] * v; } }
        else if (dy < 0) L2 = sampleFloor(ox + dx * tf, oz + dz * tf, state);
        else { const t = (ceil.y - oy) / dy, x = ox + dx * t, z = oz + dz * t; if (Math.abs(x - ceil.x) < ceil.hx && Math.abs(z) < ceil.hz) L0 = 1; else L1 = 1; }
        if (L0 + L1 + L2 > 0 && S.glass) { const tr = through(S.glass, S.trans, ox, oy, oz, dx, dy, dz, h ? T : 60); L0 *= tr; L1 *= tr; L2 *= tr; }
        out[o] += L0 * w; out[o + 1] += L1 * w; out[o + 2] += L2 * w; const s = (L0 * 1.0 + L1 * 0.6 + L2 * 0.35) * w; out[o + 3] += dx * s; out[o + 4] += dy * s; out[o + 5] += dz * s; out[o + 6] += w;
      }
    }
  } else if (m.type === 'emit') { // nokta kümesi: iç ambiyans şeridi, tavan lambası, ekranlar
    const { list, a, b, scene, em, out } = m, S = scenes[scene], ne = em.length / 8;
    for (let k = a; k < b; k++) {
      const i = list[k], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], ox = P[i * 3] + nx * 0.0008, oy = P[i * 3 + 1] + ny * 0.0008, oz = P[i * 3 + 2] + nz * 0.0008;
      for (let e = 0; e < ne; e++) { const q = e * 8; let dx = em[q] - ox, dy = em[q + 1] - oy, dz = em[q + 2] - oz; const r2 = dx * dx + dy * dy + dz * dz; if (r2 > 6) continue; const r = Math.sqrt(r2); dx /= r; dy /= r; dz /= r; const c = nx * dx + ny * dy + nz * dz; if (c <= 0) continue; const ce = em[q + 3] || em[q + 4] || em[q + 5] ? -(em[q + 3] * dx + em[q + 4] * dy + em[q + 5] * dz) : 1; if (ce <= 0) continue; if (r > 0.02 && trace(S.bvh, ox, oy, oz, dx, dy, dz, r - 0.012, true)) continue; out[k * 3 + em[q + 7]] += em[q + 6] * c * ce / (r2 + 0.0008); }
    }
  }
  parentPort.postMessage('ok');
});
parentPort.postMessage('ready');
