// Büyük sahnelerin modelleri: raydan çıkan tramvay, üst geçit, saat kulesi
import * as THREE from '../vendor/three.module.min.js';
import { Geo, TAU, clamp, lerp } from './util.js';
import { L, cityMaterial } from './cityshader.js';
import { own, IRON } from './buildings.js';
import { tramGeo } from './vehicles.js';
import { FONT, textPlates, plateMaterial } from './props.js';
import { heading, pos, trackY } from './track.js';

const V4 = (a, b, c, d) => ({ value: new THREE.Vector4(a, b, c, d) });
const mat = (s, tint = [1, 1, 1]) => cityMaterial({ inst: false, uniforms: { iT: V4(...tint, 0), iA: V4(0.4, 0.05, 0.04, 0), iS: V4(s, 0, 0.4, 0) } });
const mk = (g, m, parent) => { const q = new THREE.Mesh(g.build(), m); q.frustumCulled = false; parent.add(q); return q; };

// Pist çerçevesine oturan grup: yerel x = sağ, y = yukarı, z = geriye
function frame(scene, s) { const g = new THREE.Group(), p = pos(s, 0, 0); g.position.copy(p); g.rotation.y = -heading(s); scene.add(g); return g; }

function bridgePart(g, x0, x1) {
  const Y = 6.1, H = 2.9, D = 1.7, w = x1 - x0; own(g, [0.42, 0.40, 0.37], L.CONC); g.box(x0, Y, -D, x1, Y + 0.42, D, 'xXyYzZ'); own(g, [0.30, 0.09, 0.05], L.METAL, 0.3); for (const z of [-D, D]) { g.box(x0, Y + 0.42, z - 0.07, x1, Y + 0.62, z + 0.07, 'xXyYzZ'); g.box(x0, Y + H, z - 0.08, x1, Y + H + 0.2, z + 0.08, 'xXyYzZ'); }
  const n = Math.max(2, Math.round(w / 1.8)); for (let i = 0; i <= n; i++) { const x = lerp(x0 + 0.06, x1 - 0.06, i / n); for (const z of [-D, D]) { g.box(x - 0.06, Y + 0.6, z - 0.06, x + 0.06, Y + H, z + 0.06, 'xXzZ'); if (i < n) { const xb = lerp(x0 + 0.06, x1 - 0.06, (i + 1) / n); g.rod(i % 2 ? [x, Y + H, z] : [x, Y + 0.6, z], i % 2 ? [xb, Y + 0.6, z] : [xb, Y + H, z], 0.045, 4); } } }
  for (let i = 0; i < n; i++) for (const s of [1, -1]) { const a = lerp(x0, x1, i / n) + 0.08, b = lerp(x0, x1, (i + 1) / n) - 0.08; g.setColor((b - a) / 16, 2.2 / 16, 0.1).setMat(L.GLASS, 0, 0, (i * 0.31 + (s > 0 ? 0.2 : 0.6)) % 1); if (s > 0) g.quad([a, Y + 0.65, D - 0.03], [b, Y + 0.65, D - 0.03], [b, Y + H, D - 0.03], [a, Y + H, D - 0.03], [0, 0, 1, 1]); else g.quad([b, Y + 0.65, -D + 0.03], [a, Y + 0.65, -D + 0.03], [a, Y + H, -D + 0.03], [b, Y + H, -D + 0.03], [0, 0, 1, 1]); }
  own(g, [0.20, 0.21, 0.21], L.METAL, 0.2); g.box(x0 - 0.1, Y + H + 0.2, -D - 0.35, x1 + 0.1, Y + H + 0.34, D + 0.35, 'xXyYzZ'); own(g, [1, 0.86, 0.6], L.LIGHT, 0.05, 0.4); g.box(x0 + 0.3, Y - 0.04, -0.12, x1 - 0.3, Y, 0.12, 'y');
}
export function buildBridge(scene, s) {
  const G = frame(scene, s), m = mat(s), st = new Geo(3000);
  for (const sd of [-1, 1]) { own(st, [0.44, 0.42, 0.38], L.CONC); for (const z of [-1.3, 1.3]) st.box(sd * 11.4 - 0.4, 0, z - 0.4, sd * 11.4 + 0.4, 6.1, z + 0.4, 'xXzZ'); own(st, [0.36, 0.34, 0.31], L.CONC); for (let i = 0; i < 16; i++) st.box(sd * 11.4 - 0.75, i * 0.37, -1.9 - i * 0.3, sd * 11.4 + 0.75, i * 0.37 + 0.37, -1.55 - i * 0.3, 'xXyYzZ'); own(st, IRON, L.METAL); st.rod([sd * 10.7, 1, -1.8], [sd * 10.7, 7.1, -6.6], 0.04, 5); }
  mk(st, m, G); const parts = []; for (const [a, b] of [[-12.4, -3.7], [-3.7, 3.4], [3.4, 12.4]]) { const g = new Geo(4000); bridgePart(g, a, b); const c = (a + b) / 2; for (let i = 0; i < g.nv; i++) { g.p[i * 3] -= c; g.p[i * 3 + 1] -= 6.1; } const q = mk(g, m, G); q.userData.c = c; parts.push(q); }
  const tt = textPlates(['MEYDAN ÜST GEÇİDİ'], 1024, 110, (x, t, W, H) => { x.fillStyle = '#7d1c12'; x.fillRect(0, 0, W, H); x.fillStyle = '#f6efe0'; x.font = `700 84px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '12px'; x.fillText(t, W / 2, H * 0.55, W - 40); });
  const pg = new Geo(20); pg.quad([-3.4, 2.98, 1.83], [3.4, 2.98, 1.83], [3.4, 3.71, 1.83], [-3.4, 3.71, 1.83], [0, 0, 1, 1]); const pl = new THREE.Mesh(pg.build(), plateMaterial(tt, 0.12)); pl.frustumCulled = false; parts[1].add(pl);
  const set = (T) => { // T: tetiklenmeden sonra geçen süre (sn), <0 ise sağlam
    const [A, B, C] = parts; for (const q of parts) { q.position.set(q.userData.c, 6.1, 0); q.rotation.set(0, 0, 0); } if (T <= 0) return;
    const f = (t, h) => Math.min(h, 9 * t * t), sh = Math.min(1, T * 2) * 0.03 * Math.sin(T * 60); for (const q of parts) q.position.y += sh * (T < 1.2 ? 1 : 0);
    const tb = Math.max(0, T - 0.55), yb = 5.75 - f(tb, 5.75), land = Math.max(0, tb - 0.8); B.position.y = 0.35 + yb; B.rotation.z = Math.min(0.10, tb * 0.13) * (land > 0 ? 0.6 : 1); B.rotation.y = Math.min(0.16, tb * 0.2); B.rotation.x = Math.min(0.07, tb * 0.1); if (land > 0) B.position.y += Math.max(0, 0.45 * Math.sin(Math.min(1, land * 2.6) * Math.PI)) * 0.6;
    const ta = Math.max(0, T - 0.8), an = Math.min(0.60, 1.0 * ta * ta); A.rotation.z = -an; A.position.set(-12.4 + 4.35 * Math.cos(an), 6.1 - 4.35 * Math.sin(an), 0); const tc = Math.max(0, T - 0.6); C.rotation.z = Math.min(0.075, tc * 0.1) + Math.sin(tc * 7) * 0.02 * Math.exp(-tc); };
  set(-1); return { G, parts, set };
}

export function buildTower(scene, s) { // sol yan sokağın ağzında saat kulesi
  const G = frame(scene, s), piv = new THREE.Group(), m = mat(s); piv.position.set(-17.5, 0, 0); G.add(piv); const W = 3.1, H = 30, g = new Geo(6000), ST = [0.60, 0.50, 0.36], TR = [0.74, 0.68, 0.56];
  own(g, [0.42, 0.37, 0.30], L.RUSTIC); g.box(-W - 0.5, -3, -W - 0.5, W + 0.5, 4.2, W + 0.5, 'xXzZY'); own(g, ST, L.STONE); g.box(-W, 4.2, -W, W, H - 8, W, 'xXzZ'); own(g, TR, L.STONE); for (const x of [-W, W]) for (const z of [-W, W]) g.box(x - 0.42, 4.2, z - 0.42, x + 0.42, H - 8, z + 0.42, 'xXzZ'); for (const y of [4.2, 11, 17, H - 8.4]) g.box(-W - 0.55, y, -W - 0.55, W + 0.55, y + 0.5, W + 0.55, 'xXyYzZ');
  const win = (y, h, w) => { for (let k = 0; k < 4; k++) { const c = Math.cos(k * Math.PI / 2), q = Math.sin(k * Math.PI / 2), P = (x, yy, z) => [x * c + z * q, yy, -x * q + z * c]; g.setColor((2 * w) / 16, h / 16, 0.1).setMat(L.GLASS, 0, 0, (k * 0.23 + y * 0.07) % 1); g.quad(P(-w, y, W + 0.02), P(w, y, W + 0.02), P(w, y + h, W + 0.02), P(-w, y + h, W + 0.02), [0, 0, 1, 1]); own(g, TR, L.STONE); for (const x of [-w - 0.15, w + 0.15]) g.quad(P(x - 0.15, y - 0.2, W + 0.1), P(x + 0.15, y - 0.2, W + 0.1), P(x + 0.15, y + h + 0.3, W + 0.1), P(x - 0.15, y + h + 0.3, W + 0.1)); } }; win(5.8, 3.6, 0.7); win(12.3, 3.4, 0.7);
  mk(g, m, piv);
  const hd = new THREE.Group(); hd.position.y = H - 8; piv.add(hd); const h = new Geo(6000); own(h, ST, L.STONE); h.box(-W - 0.15, 0, -W - 0.15, W + 0.15, 7, W + 0.15, 'xXzZ'); own(h, TR, L.STONE); h.box(-W - 0.8, 7, -W - 0.8, W + 0.8, 7.7, W + 0.8, 'xXyYzZ'); h.box(-W - 0.6, -0.1, -W - 0.6, W + 0.6, 0.45, W + 0.6, 'xXyYzZ');
  for (let k = 0; k < 4; k++) { h.setXf(new THREE.Matrix4().makeRotationY(k * Math.PI / 2)); const z = W + 0.2, disc = (R, zz, n = 28) => { const i = h.nv; h.vert(0, 3.7, zz, 0, 0, 1); for (let j = 0; j <= n; j++) { const a = (j / n) * TAU; h.vert(Math.cos(a) * R, 3.7 + Math.sin(a) * R, zz, 0, 0, 1); } for (let j = 1; j <= n; j++) h.idx.push(i, i + j, i + j + 1); }; own(h, [0.10, 0.085, 0.05], L.METAL, 0.4); disc(2.65, z + 0.02); own(h, [1, 0.93, 0.78], L.LIGHT, 0.085, 0.26); disc(2.35, z + 0.06); own(h, [0.03, 0.03, 0.035], L.METAL); for (let j = 0; j < 12; j++) { const a = (j / 12) * TAU, c = Math.cos(a), q = Math.sin(a), l = j % 3 ? 0.28 : 0.5; h.rod([c * 2.15, 3.7 + q * 2.15, z + 0.09], [c * (2.15 - l), 3.7 + q * (2.15 - l), z + 0.09], j % 3 ? 0.05 : 0.08, 4); } h.rod([0, 3.7, z + 0.13], [0.95, 4.75, z + 0.13], 0.09, 4, 0.05); h.rod([0, 3.7, z + 0.15], [-0.35, 5.6, z + 0.15], 0.065, 4, 0.04); }
  h.setXf(null); own(h, [0.10, 0.27, 0.23], L.METAL, 0.2); const R = W + 0.7, ap = [0, 14.4, 0]; for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 + Math.PI / 4, b = a + Math.PI / 2, q = R * Math.SQRT2; h.quad([Math.cos(b) * q, 7.7, Math.sin(b) * q], [Math.cos(a) * q, 7.7, Math.sin(a) * q], [Math.cos(a) * 0.5, 13.6, Math.sin(a) * 0.5], [Math.cos(b) * 0.5, 13.6, Math.sin(b) * 0.5]); } own(h, [0.62, 0.42, 0.10], L.METAL, 0.6); h.lathe([[0.5, 13.5], [0.18, 13.9], [0.32, 14.4], [0.05, 14.8], [0.03, 16.4]], 8); mk(h, m, hd);
  // açı: 0 dik → ~1.0 karşı binaya yaslı → 1.5 yere serili
  const set = (a, br = 0) => { piv.rotation.z = -a; piv.position.y = -Math.max(0, a - 1.0) * 1.6; hd.rotation.z = -br * 0.5; hd.position.set(br * 0.9, H - 8 - br * 0.4, 0); }; set(0); return { G, piv, hd, H, set, tip: (o, y = H) => o.set(0, y, 0).applyMatrix4(piv.matrixWorld) };
}

export function buildTram(scene) {
  const g = tramGeo(), m = mat(420), G = new THREE.Group(), body = new THREE.Group(); G.add(body); mk(g, m, body); scene.add(G); G.visible = false; return { G, body };
}
