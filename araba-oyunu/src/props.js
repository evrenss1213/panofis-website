// Sokak eşyaları: üç küreli lambalar, ağaçlar, palmiyeler, trafik ışıkları, tramvay telleri, duraklar, yol levhaları
import * as THREE from '../vendor/three.module.min.js';
import { Geo, RNG, TAU, clamp, lerp } from './util.js';
import { COMMON, material, U } from './glsl.js';
import { L, OWN, ACC, INST_VS, cityMaterial } from './cityshader.js';
import { own, IRON, DARK } from './buildings.js';
import { Inst } from './inst.js';
import { ROAD, WALL, CROSSINGS, CROSS_HALF, SEA_START, FINISH, pos, heading, trackY, nearCrossing } from './track.js';
import { PROMENADE } from './road.js';

const r = RNG(515), GREEN = [0.028, 0.045, 0.038];

function lamp() {
  const g = new Geo(900); own(g, GREEN, L.METAL, 0.35);
  g.lathe([[0.24, 0], [0.24, 0.16], [0.17, 0.22], [0.15, 0.7], [0.10, 0.82], [0.075, 1], [0.06, 4.2], [0.09, 4.28], [0.05, 4.4], [0.045, 5.0]], 8);
  for (const s of [-1, 1]) { g.rod([0, 4.35, 0], [s * 0.42, 4.55, 0], 0.03, 5); g.rod([s * 0.42, 4.5, 0], [s * 0.42, 4.72, 0], 0.035, 5); }
  g.lathe([[0.02, 4.98], [0.09, 5.02], [0.09, 5.08]], 8); for (const s of [-1, 1]) g.lathe([[0.02, 4.68], [0.08, 4.72], [0.08, 4.76]], 8, s * 0.42);
  own(g, [1, 0.80, 0.54], L.LIGHT, 0.11, 0.85); const ball = (x, y, R) => { const P = []; for (let i = 0; i <= 7; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 7; P.push([Math.cos(a) * R, y + Math.sin(a) * R]); } g.lathe(P, 12, x); };
  ball(0, 5.27, 0.21); ball(-0.42, 4.94, 0.19); ball(0.42, 4.94, 0.19); return g;
}
// Ayaklı trafik ışığı: kol yolun üstüne uzanır (yerel +x = yola doğru, +z = gelen sürücüye bakan yüz)
function signal() {
  const g = new Geo(1200); own(g, [0.05, 0.055, 0.058], L.METAL, 0.3); g.lathe([[0.2, 0], [0.2, 0.3], [0.11, 0.4], [0.09, 6.2]], 8); g.rod([0, 6, 0], [6.4, 6.35, 0], 0.075, 6, 0.05); g.rod([0, 5.1, 0], [2.0, 6.08, 0], 0.03, 4);
  const head = (x, y) => { own(g, [0.02, 0.021, 0.022], L.METAL, 0.2); g.box(x - 0.2, y - 0.55, -0.12, x + 0.2, y + 0.55, 0.12, 'xXyYzZ'); g.box(x - 0.34, y - 0.7, -0.02, x + 0.34, y + 0.7, 0, 'zZ'); for (let k = 0; k < 3; k++) { const on = k === 2, c = [[1, 0.06, 0.03], [1, 0.55, 0.04], [0.06, 1, 0.42]][k]; own(g, on ? c : c.map((v) => v * 0.09), on ? L.LIGHT : L.METAL, on ? 0.55 : 0.4, on ? 0.9 : 0); disc(g, x, y + 0.36 - k * 0.36, 0.125, 0.125); own(g, [0.02, 0.021, 0.022], L.METAL); g.box(x - 0.15, y + 0.49 - k * 0.36, 0.12, x + 0.15, y + 0.51 - k * 0.36, 0.3, 'yY'); } };
  head(2.4, 5.75); head(6.1, 5.95); head(0.35, 3.1); return g;
}
function mirrorX(g) { for (let i = 0; i < g.nv; i++) { g.p[i * 3] *= -1; g.n[i * 4] *= -1; } for (let i = 0; i < g.idx.length; i += 3) { const t = g.idx[i + 1]; g.idx[i + 1] = g.idx[i + 2]; g.idx[i + 2] = t; } return g; }
function disc(g, x, y, z, R, n = 12) { const i = g.nv; g.vert(x, y, z, 0, 0, 1, 0.5, 0.5); for (let k = 0; k <= n; k++) { const a = (k / n) * TAU; g.vert(x + Math.cos(a) * R, y + Math.sin(a) * R, z, 0, 0, 1, 0, 0); } for (let k = 1; k <= n; k++) g.idx.push(i, i + k, i + k + 1); }
function hydrant() { const g = new Geo(400); own(g, [0.55, 0.055, 0.035], L.METAL, 0.35); g.lathe([[0.17, 0], [0.17, 0.05], [0.12, 0.07], [0.115, 0.52], [0.15, 0.55], [0.13, 0.62], [0.06, 0.74], [0.04, 0.76], [0.04, 0.82], [0, 0.82]], 10); g.rod([-0.2, 0.42, 0], [0.2, 0.42, 0], 0.055, 7); g.rod([0, 0.42, 0], [0, 0.42, 0.2], 0.07, 7); return g; }
function bin() { const g = new Geo(300); own(g, GREEN, L.METAL, 0.3); g.lathe([[0.27, 0.05], [0.3, 0.9], [0.32, 0.92], [0.32, 0.97], [0.2, 1.08], [0, 1.1]], 10); return g; }
function bench() { const g = new Geo(400); own(g, [0.22, 0.115, 0.05], L.SIDING); for (let i = 0; i < 3; i++) g.box(-0.85, 0.44, -0.2 + i * 0.17, 0.85, 0.48, -0.06 + i * 0.17, 'ZzYyxX'); for (let i = 0; i < 2; i++) g.box(-0.85, 0.62 + i * 0.18, -0.3, 0.85, 0.75 + i * 0.18, -0.26, 'ZzYyxX'); own(g, IRON, L.METAL); for (const x of [-0.7, 0.7]) { g.box(x - 0.03, 0, -0.28, x + 0.03, 0.95, -0.22); g.box(x - 0.03, 0, 0.22, x + 0.03, 0.44, 0.28); g.box(x - 0.03, 0.40, -0.25, x + 0.03, 0.44, 0.28); } return g; }
function busStop() { // yerel +z yola bakar
  const g = new Geo(800); own(g, [0.07, 0.08, 0.085], L.METAL, 0.4); for (const x of [-2.1, 2.1]) for (const z of [-0.65, 0.65]) g.box(x - 0.05, 0, z - 0.05, x + 0.05, 2.5, z + 0.05); g.box(-2.3, 2.5, -0.85, 2.3, 2.62, 0.95, 'xXyYzZ'); g.box(-1.4, 0.45, -0.55, 1.2, 0.52, -0.15, 'xXyYzZ');
  g.setColor(4 / 16, 2 / 16, 0.1).setMat(L.GLASS, 0, 0, 0.3); g.quad([-2.05, 0.35, -0.66], [2.05, 0.35, -0.66], [2.05, 2.4, -0.66], [-2.05, 2.4, -0.66], [0, 0, 1, 1]);
  own(g, [0.9, 0.24, 0.12], L.LIGHT, 0.075, 0.24); g.box(1.55, 0.4, -0.6, 1.62, 2.2, 0.55, 'xX'); own(g, [0.07, 0.08, 0.085], L.METAL, 0.4); g.box(1.5, 0.3, -0.65, 1.67, 0.4, 0.6); g.box(1.5, 2.2, -0.65, 1.67, 2.3, 0.6); g.box(1.5, 0.4, 0.55, 1.67, 2.2, 0.62); own(g, [1, 0.92, 0.75], L.LIGHT, 0.06, 0.5); g.box(-2, 2.47, -0.1, 1.4, 2.5, 0.1, 'y'); return g;
}
function kiosk() { const g = new Geo(900); own(g, [0.04, 0.16, 0.12], L.METAL, 0.3); g.lathe([[1.15, 0], [1.15, 0.8], [1.05, 0.85], [1.05, 2.5], [1.45, 2.6], [1.4, 2.75], [0.7, 3.4], [0.2, 3.7], [0.06, 4.3], [0, 4.3]], 8); own(g, [1, 0.82, 0.5], L.LIGHT, 0.09, 0.45); g.lathe([[1.07, 1.0], [1.07, 2.35]], 8, 0, 0, 0, Math.PI * 0.12, Math.PI * 0.88); return g; }
function wires() { // 31 m'lik tramvay teli açıklığı; yerel z boyunca
  const g = new Geo(300); own(g, [0.02, 0.02, 0.022], L.METAL); for (const x of [-1.94]) { g.box(x - 0.007, 5.725, -15.6, x + 0.007, 5.741, 15.6, 'xXyY'); for (let i = 0; i < 6; i++) { const a = -15.5 + (31 * i) / 6, b = a + 31 / 6, h = (z) => 5.85 + 0.55 * (z / 15.5) ** 2; g.rod([x, h(a), a], [x, h(b), b], 0.006, 3); } }
  for (const [y, k] of [[6.4, 0.5], [6.4, 0]]) { const n = 8, h = (x) => y - k * (1 - (x / 8.2) ** 2); for (let i = 0; i < n; i++) { const a = -8.2 + (16.4 * i) / n, b = a + 16.4 / n; g.rod([a, h(a), 0], [b, h(b), 0], 0.008, 3); } } return g;
}
function rail() { // sahil korkuluğu, 4 m
  const g = new Geo(400); own(g, [0.52, 0.52, 0.49], L.METAL, 0.3); for (const y of [0.45, 0.75, 1.05]) g.rod([0, y, -2], [0, y, 2], y > 1 ? 0.045 : 0.025, 6); g.lathe([[0.09, 0], [0.09, 0.08], [0.05, 0.12], [0.045, 1.05], [0.08, 1.1], [0.05, 1.2], [0, 1.22]], 7); return g;
}
function pole() { const g = new Geo(300); own(g, [0.05, 0.05, 0.052], L.METAL, 0.2); g.lathe([[0.13, 0], [0.13, 0.6], [0.085, 0.7], [0.07, 7]], 7); return g; }

// ------------------------------------------------------------ yapraklar
function leafTexture(palm) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), q = RNG(palm ? 3 : 4);
  if (palm) { // hurma yaprağı: orta damar + yaprakçıklar (u boyunca)
    x.lineCap = 'round'; for (let i = 0; i < 46; i++) { const u = 8 + i * 5.2, L2 = 112 * Math.sin(Math.PI * clamp(0.12 + (i / 46) * 0.86)) + 6; for (const s of [-1, 1]) { x.strokeStyle = `rgb(${q.int(62, 104)},${q.int(98, 140)},${q.int(34, 56)})`; x.lineWidth = q.range(2.2, 3.6); x.beginPath(); x.moveTo(u, S / 2); x.quadraticCurveTo(u + 10, S / 2 + s * L2 * 0.5, u + 26, S / 2 + s * L2); x.stroke(); } } x.strokeStyle = 'rgb(140,130,70)'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, S / 2); x.lineTo(S - 6, S / 2); x.stroke();
  } else for (let i = 0; i < 210; i++) { // dal ucu yaprak kümesi
    const a = q() * TAU, d = Math.sqrt(q()) * 104, X = S / 2 + Math.cos(a) * d, Y = S / 2 + Math.sin(a) * d, w = q.range(7, 11), h = q.range(12, 19), t = q(); x.save(); x.translate(X, Y); x.rotate(q() * TAU); x.fillStyle = `rgb(${lerp(66, 132, t) | 0},${lerp(100, 158, t) | 0},${lerp(28, 52, t) | 0})`; x.beginPath(); x.moveTo(0, -h); x.quadraticCurveTo(w, 0, 0, h); x.quadraticCurveTo(-w, 0, 0, -h); x.fill(); x.restore();
  }
  // saydam kenarlarda koyu hale oluşmasın: rengi yay
  const im = x.getImageData(0, 0, S, S), d = im.data; let R = 0, G = 0, B = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; } R /= n; G /= n; B /= n;
  const px = new Uint8Array(S * S * 4); for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; px[i] = lerp(R, d[i], a); px[i + 1] = lerp(G, d[i + 1], a); px[i + 2] = lerp(B, d[i + 2], a); px[i + 3] = d[i + 3]; }
  const t = new THREE.DataTexture(px, S, S, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function crown(seed) { // birkaç lobdan oluşan düzensiz taç
  const g = new Geo(1600), q = RNG(seed), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), lobes = [[0, 5.2, 0, 1.5]];
  for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU + q(), R = q.range(0.9, 1.5); lobes.push([Math.cos(t) * R, q.range(3.9, 5.4), Math.sin(t) * R, q.range(0.85, 1.25)]); } lobes.push([q.range(-0.4, 0.4), 6.3, q.range(-0.4, 0.4), 1.05]);
  for (const L0 of lobes) for (let i = 0, m = Math.round(8 + L0[3] * 6); i < m; i++) {
    v.set(q() - 0.5, q() - 0.42, q() - 0.5).normalize(); const R = L0[3] * (0.6 + 0.45 * q()), P = [L0[0] + v.x * R, L0[1] + v.y * R * 0.85, L0[2] + v.z * R], s = q.range(0.5, 0.82); n.set(P[0], (P[1] - 4.9) * 1.1, P[2]).normalize().lerp(v, 0.5).normalize();
    a.set(q() - 0.5, q() - 0.5, q() - 0.5).cross(v).normalize(); b.crossVectors(v, a).addScaledVector(v, q.range(-0.7, 0.7)).normalize(); const t = q.range(0.6, 1.15), ao = clamp(0.30 + 0.34 * Math.hypot(P[0], P[2]) * 0.6 + 0.22 * (P[1] - 3.6) * 0.6), i0 = g.nv; g.setColor(t, t * q.range(0.9, 1.05), t * 0.95).setMat(0, 0, 0, q());
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.vert(P[0] + (a.x * x + b.x * y) * s, P[1] + (a.y * x + b.y * y) * s, P[2] + (a.z * x + b.z * y) * s, n.x, n.y * 0.8 + 0.3, n.z, x * 0.5 + 0.5, y * 0.5 + 0.5, ao); g.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  } return g;
}
function trunk() { const g = new Geo(400); own(g, [0.105, 0.075, 0.05], L.ROOF); g.lathe([[0.2, 0], [0.13, 0.35], [0.11, 2.4], [0.09, 3.4]], 7); for (let i = 0; i < 5; i++) { const a = i * 1.3; g.rod([0, 2.5 + i * 0.2, 0], [Math.cos(a) * 1.1, 4.1 + i * 0.25, Math.sin(a) * 1.1], 0.055, 4, 0.02); } own(g, [0.05, 0.05, 0.05], L.METAL); g.box(-0.6, 0, -0.6, 0.6, 0.02, 0.6, 'Y'); return g; }
function palmTrunk() { const g = new Geo(500), P = []; for (let i = 0; i <= 14; i++) P.push([0.2 - i * 0.006 + (i % 2) * 0.018 + (i === 0 ? 0.12 : 0), i * 0.52]); own(g, [0.20, 0.15, 0.10], L.ROOF); g.lathe(P, 8); g.setColor(0.12, 0.09, 0.05); g.lathe([[0.12, 7.1], [0.34, 7.35], [0.26, 7.7], [0.05, 7.9]], 8); return g; }
function palmCrown() {
  const g = new Geo(1500), q = RNG(12); for (let i = 0; i < 34; i++) { const a = (i / 34) * TAU * 3.03 + q() * 0.3, el = lerp(1.2, -0.75, (i % 12) / 11) + q.range(-0.1, 0.1), len = q.range(2.3, 2.9), dx = Math.cos(a), dz = Math.sin(a), n = 6; g.setColor(0.9, 0.95, 0.8).setMat(0, 0, 0, q()); let x = 0, y = 7.6, e = el; const w = 0.62;
    for (let k = 0; k <= n; k++) { const u = k / n, b = g.nv, dr = 0.22; g.vert(dx * x - dz * w, y - dr, dz * x + dx * w, dx * 0.3, 0.9, dz * 0.3, u, 0, 0.45 + 0.55 * u); g.vert(dx * x, y, dz * x, dx * 0.3, 0.9, dz * 0.3, u, 0.5, 0.45 + 0.55 * u); g.vert(dx * x + dz * w, y - dr, dz * x - dx * w, dx * 0.3, 0.9, dz * 0.3, u, 1, 0.45 + 0.55 * u); if (k) { const p = b - 3; g.idx.push(p, b, b + 1, p, b + 1, p + 1, p + 1, b + 1, b + 2, p + 1, b + 2, p + 2); } x += (Math.cos(e) * len) / n; y += (Math.sin(e) * len) / n; e -= 0.30 + u * 0.12; } } return g;
}
export function leafMaterial(tex) {
  return material({ side: THREE.DoubleSide, defines: { INST: 1 }, uniforms: { tLeaf: { value: tex } },
    vs: INST_VS + `attribute vec4 aCol, aMat; uniform float uTime; varying vec3 vP, vN; varying vec4 vC; varying vec2 vUv; void main(){ mat4 M = MODEL; vec3 p = position; float k = max(p.y - 2.5, 0.); vec4 w = M*vec4(p, 1.); w.x += sin(uTime*1.7 + w.z*.4 + p.y)*.035*k + sin(uTime*5.1 + p.x*4. + aMat.w*.1)*.02*k; w.z += cos(uTime*1.3 + w.x*.4)*.03*k; vP = w.xyz; vN = mat3(M)*normal; vC = vec4(aCol.rgb*iT.rgb, aCol.a); vUv = uv; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fs: COMMON + `uniform sampler2D tLeaf; varying vec3 vP, vN; varying vec4 vC; varying vec2 vUv; void main(){ vec4 t = texture2D(tLeaf, vUv); if(t.a < .42) discard; vec3 V = normalize(cameraPosition - vP), N = normalize(vN); vec3 b = t.rgb*t.rgb*vC.rgb; b = mix(vec3(dot(b, vec3(.35, .55, .1))), b, .72)*vec3(.92, .80, 1.1); float s = sunVis(vP + vec3(0., .5, 0.)), nl = dot(N, uSunDir); float tr = pow(max(dot(-V, uSunDir), 0.), 4.)*.9 + .4; vec3 c = b*(ambient(N)*(.35 + .65*vC.a)*1.1 + uSunCol*s*(max(nl, 0.)*.9 + sat(.5 - nl*.5)*tr*.75)*vC.a); c += b*vec3(1., .66, .34)*uNight*.35*vC.a; gl_FragColor = vec4(applyFog(c, vP), gl_FragCoord.w); }` });
}

// ------------------------------------------------------------ yazılı levhalar
export function textPlates(list, W, H, draw) { // tek atlas; her biri satır
  const c = document.createElement('canvas'), n = list.length; c.width = W; c.height = H * n; const x = c.getContext('2d'); list.forEach((t, i) => { x.save(); x.translate(0, i * H); x.beginPath(); x.rect(0, 0, W, H); x.clip(); draw(x, t, W, H); x.restore(); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
export const FONT = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';
export function plateMaterial(tex, emis = 0.05) {
  return material({ uniforms: { tT: { value: tex }, uE: { value: emis } }, vs: `varying vec3 vP, vN; varying vec2 vUv; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix)*normal; vUv = uv; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fs: COMMON + `uniform sampler2D tT; uniform float uE; varying vec3 vP, vN; varying vec2 vUv; void main(){ vec3 N = normalize(vN), t = texture2D(tT, vUv).rgb; t *= t; vec3 c = t*(ambient(N)*1.1 + uSunCol*sunVis(vP + N)*max(dot(N, uSunDir), 0.) + uE + uNight*.55); gl_FragColor = vec4(applyFog(c, vP), gl_FragCoord.w); }` });
}

export function buildProps(scene, mat) {
  const G3 = { lamp: lamp(), signal: signal(), signalR: mirrorX(signal()), hydrant: hydrant(), bin: bin(), bench: bench(), busStop: busStop(), kiosk: kiosk(), wires: wires(), rail: rail(), pole: pole(), trunk: trunk(), palmTrunk: palmTrunk() };
  const caps = { lamp: 48, signal: 14, signalR: 14, hydrant: 14, bin: 20, bench: 16, busStop: 6, kiosk: 5, wires: 24, rail: 110, pole: 30, trunk: 50, palmTrunk: 40 }, inst = {}, all = [];
  const small = new Set(['hydrant', 'bin', 'bench', 'rail']); for (const k in G3) inst[k] = new Inst(G3[k].build(), mat, caps[k], scene, small.has(k) ? 1 : 0);
  const lm = leafMaterial(leafTexture(false)), pm = leafMaterial(leafTexture(true)); inst.crown0 = new Inst(crown(5).build(), lm, 40, scene); inst.crown1 = new Inst(crown(31).build(), lm, 40, scene); inst.palm = new Inst(palmCrown().build(), pm, 40, scene);
  const P = new THREE.Vector3(), m = new THREE.Matrix4(), e = new THREE.Euler();
  // yaw: 0 → yerel +z sürücüye (−ileri) bakar
  const add = (k, s, t, yaw = 0, sc = 1, o = {}) => { pos(s, t, 0, P); const h = heading(s); m.makeRotationFromEuler(e.set(0, -h + yaw, 0)); m.scale(P.clone().set(sc, sc, sc)); const y = trackY(s) + (Math.abs(t) > ROAD ? 0.17 : 0); m.setPosition(P.x, y, P.z); all.push({ k, s, t, e: m.elements.slice(), x: P.x, y, z: P.z, T: o.T || [1, 1, 1, 0], A: o.A || [0.3, 0.05, 0.04, 0], S: [s, Math.sign(t), r(), 0], solid: o.solid || 0 }); };
  const free = (s, pad) => !nearCrossing(s, pad), promen = (s) => s > SEA_START;
  for (let s = 15.5; s < FINISH - 20; s += 31) for (const sd of [-1, 1]) { // lambalar + aralarına ağaç
    if (free(s, 0.5)) add('lamp', s, sd * 8.15, Math.PI / 2, 1, { solid: 0.3 });
    for (const q of [9.5, 20.5]) { const S = s + q; if (!free(S, 3) || S > FINISH - 40) continue; const T = [r.range(0.85, 1.35), r.range(0.95, 1.2), r.range(0.7, 1)];
      if (S > 2380) { if (r() < 0.8) { const sc = r.range(0.85, 1.12), y = r() * 6; add('palmTrunk', S, sd * 8.7, y, sc, { solid: 0.4 }); add('palm', S, sd * 8.7, y, sc, { T }); } }
      else if (r() < (S < 1500 ? 0.62 : 0.4)) { const sc = r.range(0.82, 1.2), y = r() * 6; add('trunk', S, sd * 9, y, sc, { solid: 0.4 }); add(r() < 0.5 ? 'crown0' : 'crown1', S, sd * 9, y, sc, { T }); } }
    if (r() < 0.45 && free(s + 4, 2)) add('hydrant', s + 4, sd * 8.2, r() * 6, 1, { solid: 0.2 }); if (r() < 0.6 && free(s + 2.2, 2)) add('bin', s + 2.2, sd * 8.35, 0); if (r() < 0.4 && free(s + 13, 3)) add('bench', s + 13, sd * (promen(s) && sd > 0 ? 14.2 : 9.2), sd > 0 ? -Math.PI / 2 : Math.PI / 2);
  }
  for (let s = 15.5; s < 2400; s += 31) add('wires', s, 0, 0);
  for (const s of [205, 700, 1190, 1455, 2060, 2700]) for (const sd of [-1, 1]) if (free(s + sd * 9, 6)) add('busStop', s + sd * 9, sd * 10.2, sd > 0 ? -Math.PI / 2 : Math.PI / 2, 1, { solid: 1 });
  for (const s of [96, 470, 960, 1340, 2300, 2820, 3080]) add('kiosk', s, (r() < 0.5 && !promen(s) ? 1 : -1) * 10.4, r() * 6, 1, { solid: 1.1 });
  for (const c of CROSSINGS) { add('signalR', c.s + 10.2, 8.25, 0, 1, { solid: 0.3 }); add('signal', c.s + 10.2, -8.25, 0, 1, { solid: 0.3 }); }
  for (let s = SEA_START + 4; s < FINISH - 34; s += 4) add('rail', s, ROAD + PROMENADE - 0.35, 0);
  all.sort((a, b) => a.s - b.s);
  // sokak adları (her kavşakta iki levha)
  const names = CROSSINGS.map((c) => c.n), nt = textPlates(names, 512, 104, (x, t, W, H) => { x.fillStyle = '#0d5a41'; x.fillRect(0, 0, W, H); x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(6, 6, W - 12, H - 12); x.fillStyle = '#fff'; x.font = `700 74px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, W / 2, H * 0.55, W - 40); });
  const ng = new Geo(300), nR = names.length; CROSSINGS.forEach((c, i) => { const h = heading(c.s); for (const [t, w] of [[4.05, 2.5]]) { pos(c.s + 10.2, t, 0, P); ng.setXf(new THREE.Matrix4().makeRotationY(-h).setPosition(P.x, trackY(c.s + 10.2) + 5.62, P.z + 0)); ng.quad([-w / 2, 0, 0.12], [w / 2, 0, 0.12], [w / 2, w * 0.203, 0.12], [-w / 2, w * 0.203, 0.12], [0, 1 - (i + 1) / nR, 1, 1 - i / nR]); } });
  const nm = new THREE.Mesh(ng.build(), plateMaterial(nt)); nm.frustumCulled = false; scene.add(nm);
  // yeşil yön köprüleri
  const SG = [{ s: 306, a: 'KÖRFEZ TÜNELİ', b: 'SAHİL YOLU', d: 3.1 }, { s: 1066, a: 'KÖRFEZ TÜNELİ', b: 'TEPE CD.', d: 2.3 }, { s: 1968, a: 'KÖRFEZ TÜNELİ', b: 'İSKELE', d: 1.4 }, { s: 3150, a: 'KÖRFEZ TÜNELİ', b: '', d: 0.25 }];
  const gt = textPlates(SG.flatMap((q) => [q.a + '|' + String(q.d).replace('.', ',') + ' km', q.b + '|']), 768, 200, (x, t, W, H) => { const [a, d] = t.split('|'); x.fillStyle = '#0a5c40'; x.fillRect(0, 0, W, H); x.strokeStyle = '#f4f6f2'; x.lineWidth = 7; x.strokeRect(12, 12, W - 24, H - 24); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = `700 92px ${FONT}`; x.textAlign = 'left'; x.fillText(a, 128, d ? 70 : H / 2 + 4, W - 160); if (d) { x.font = `600 70px ${FONT}`; x.fillText(d, 128, 146); } x.lineWidth = 15; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); if (d) { x.moveTo(70, 152); x.lineTo(70, 52); x.moveTo(40, 84); x.lineTo(70, 50); x.lineTo(100, 84); } else { x.moveTo(46, 146); x.lineTo(92, 92); x.moveTo(58, 82); x.lineTo(98, 86); x.lineTo(94, 126); } x.stroke(); });
  const gg = new Geo(2000), pg = new Geo(100), nS = SG.length * 2; SG.forEach((q, i) => { const h = heading(q.s); pos(q.s, 0, 0, P); const M = new THREE.Matrix4().makeRotationY(-h).setPosition(P.x, trackY(q.s), P.z); gg.setXf(M); pg.setXf(M); own(gg, [0.34, 0.345, 0.34], L.METAL, 0.35); for (const x of [-9, 9]) g2(gg, x); for (const [y, z] of [[6.3, 0], [7.5, 0]]) gg.rod([-9, y, z], [9, y, z], 0.09, 6); for (let k = 0; k < 14; k++) { const a = -9 + (18 * k) / 14, b = a + 18 / 14; gg.rod([a, k % 2 ? 7.5 : 6.3, 0], [b, k % 2 ? 6.3 : 7.5, 0], 0.045, 4); }
    const pl = (x, w, row) => { pg.quad([x - w / 2, 6.0, 0.2], [x + w / 2, 6.0, 0.2], [x + w / 2, 6.0 + w * 0.26, 0.2], [x - w / 2, 6.0 + w * 0.26, 0.2], [0, 1 - (row + 1) / nS, 1, 1 - row / nS]); own(gg, [0.3, 0.3, 0.3], L.METAL); gg.box(x - w / 2, 6.0, 0.1, x + w / 2, 6.0 + w * 0.26, 0.18, 'xXyYz'); }; pl(q.b ? 0.6 : 3.4, 7, i * 2); if (q.b) pl(6.6, 4.4, i * 2 + 1); });
  function g2(g, x) { g.box(x - 0.18, 0, -0.18, x + 0.18, 7.8, 0.18, 'xXzZY'); }
  const gm = new THREE.Mesh(gg.build(), cityMaterial({ inst: false, uniforms: { iT: { value: new THREE.Vector4(1, 1, 1, 0) }, iA: { value: new THREE.Vector4() }, iS: { value: new THREE.Vector4(0, 0, 0.5, 0) } } })), gp = new THREE.Mesh(pg.build(), plateMaterial(gt)); gm.frustumCulled = gp.frustumCulled = false; scene.add(gm, gp);

  const lo = (s) => { let a = 0, b = all.length; while (a < b) { const c = (a + b) >> 1; if (all[c].s < s) a = c + 1; else b = c; } return a; }, lowerBound = lo, m2 = new THREE.Matrix4();
  const far = { hydrant: 120, bin: 120, bench: 130, rail: 220, busStop: 240, wires: 300, signal: 300, signalR: 300, lamp: 420, trunk: 330, palmTrunk: 330 };
  return { all, inst, G3, lowerBound,
    update(s, front, knocked, extra) { for (const k in inst) inst[k].begin(); for (let i = lo(s - 26); i < all.length && all[i].s < s + 420; i++) { const q = all[i]; if (q.s - s > (far[q.k] || 420) || (knocked && knocked.has(q))) continue; const tau = (front - q.s) / 47 - 0.1; if (tau > 3) continue; if (tau > 0) { m2.fromArray(q.e); m2.elements[13] -= 7 * tau * tau; m2.elements[4] += tau * 0.25; inst[q.k].add(m2.elements, q.T, q.A, q.S); } else inst[q.k].add(q.e, q.T, q.A, q.S); } if (extra) for (const q of extra) inst[q.k].add(q.m.elements, q.T, q.A, q.S); for (const k in inst) inst[k].end(); } };
}
