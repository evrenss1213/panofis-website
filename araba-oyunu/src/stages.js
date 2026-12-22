// Bölümler: aynı kaçış yolu, dört ayrı ışık ve zorluk
import * as THREE from '../vendor/three.module.min.js';
import { U } from './glsl.js';
import { bakeShadow } from './shadow.js';

export const STAGES = [
  { id: 'altin', name: 'ALTIN SAAT', az: 40, el: 17, sun: [2.35, 1.62, 0.95], top: [0.17, 0.235, 0.34], hor: [0.78, 0.66, 0.47], glow: [1.7, 1.05, 0.5], ground: [0.085, 0.072, 0.06], fog: 0.00115, night: 0, cloud: [0.5, 0.26, 0.9], lit: [1.05, 0.8, 0.56], dark: [0.33, 0.31, 0.32], disc: 1,
    tint: [1.02, 1, 0.97], shadow: [0.0, 0.004, 0.012], sat: 1.12, expo: 1.04, rain: 0, front: 47, dens: 1, gap: 92 },
  { id: 'aksam', name: 'ALACAKARANLIK', az: 30, el: 6, sun: [1.75, 0.72, 0.34], top: [0.085, 0.11, 0.235], hor: [0.62, 0.33, 0.27], glow: [1.9, 0.72, 0.28], ground: [0.05, 0.045, 0.055], fog: 0.0013, night: 0.5, cloud: [0.47, 0.24, 0.95], lit: [1.15, 0.46, 0.34], dark: [0.16, 0.13, 0.20], disc: 1,
    tint: [1.02, 0.98, 1.02], shadow: [0.008, 0.002, 0.020], sat: 1.16, expo: 1.12, rain: 0, front: 49.5, dens: 1.15, gap: 84 },
  { id: 'gece', name: 'GECE', az: -28, el: 34, sun: [0.13, 0.17, 0.26], top: [0.010, 0.016, 0.040], hor: [0.055, 0.060, 0.095], glow: [0.05, 0.06, 0.09], ground: [0.018, 0.017, 0.020], fog: 0.0015, night: 1, cloud: [0.52, 0.26, 0.8], lit: [0.10, 0.105, 0.135], dark: [0.022, 0.024, 0.036], disc: 1.6,
    tint: [0.98, 1, 1.05], shadow: [0.002, 0.005, 0.016], sat: 1.14, expo: 1.28, rain: 0, front: 51.5, dens: 1.3, gap: 78 },
  { id: 'firtina', name: 'FIRTINA', az: 60, el: 32, sun: [0.18, 0.20, 0.23], top: [0.060, 0.075, 0.095], hor: [0.150, 0.170, 0.190], glow: [0.05, 0.05, 0.05], ground: [0.035, 0.037, 0.040], fog: 0.0030, night: 0.72, cloud: [0.30, 0.34, 1], lit: [0.22, 0.24, 0.27], dark: [0.055, 0.065, 0.080], disc: 0,
    tint: [0.96, 1.01, 1.05], shadow: [0.000, 0.006, 0.014], sat: 1.04, expo: 1.22, rain: 1, front: 53, dens: 1.45, gap: 74 },
];

export function applyStage(i, { sky, post, boxes, scene }) {
  const q = STAGES[i], a = q.az * Math.PI / 180, e = q.el * Math.PI / 180, sun = U.uSunDir.value;
  const moved = applyStage.last === undefined || STAGES[applyStage.last].az !== q.az || STAGES[applyStage.last].el !== q.el; applyStage.last = i;
  sun.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
  U.uSunCol.value.fromArray(q.sun); U.uSkyTop.value.fromArray(q.top); U.uSkyHor.value.fromArray(q.hor); U.uSkySun.value.fromArray(q.glow); U.uGround.value.fromArray(q.ground);
  U.uFog.value.x = q.fog; U.uNight.value = q.night; U.uCarLight.value.w = q.night > 0.2 ? q.night : 0;
  sky.uniforms.uCloud.value.fromArray(q.cloud); sky.uniforms.uCloudLit.value.fromArray(q.lit); sky.uniforms.uCloudDark.value.fromArray(q.dark); sky.uniforms.uDisc.value = q.disc;
  post.u.tint.value.fromArray(q.tint); post.u.shadowTint.value.fromArray(q.shadow); post.u.sat_.value = q.sat; post.u.expo.value = q.expo;
  if (moved) bakeShadow(boxes, sun); sky.bakeEnv(scene); return q;
}
