// Engeller: açılan çukurlar, kabaran yol, yıkılan binalar, terk edilmiş araçlar, takviye tüpleri.
// Her biri oyuncu yaklaşınca tetiklenir; kontrol noktasına dönünce kurulu haline geri sarılır.
import * as THREE from '../vendor/three.module.min.js';
import { Geo, RNG, clamp, sstep } from './util.js';
import { U } from './glsl.js';
import * as T from './track.js';
import { L } from './cityshader.js';
import { own } from './buildings.js';
import { Inst } from './inst.js';

// Çukur kalıpları: [merkez t, yarı genişlik]
const HOLE = { R: [8.6, 5.7], L: [-8.6, 5.7], RR: [6.7, 7.1], LL: [-6.7, 7.1], M: [0, 3.6] };
export const DUST = [0.52, 0.45, 0.36];
const P = new THREE.Vector3(), Q = new THREE.Vector3(), F = new THREE.Vector3();

export function makeHazards({ scene, city, cityMat, fx, traffic, emit }) {
  let list = [], picks = [], rng = RNG(5); const jets = [];
  const holeSlot = new Array(8).fill(null), zoneSlot = new Array(6).fill(null);

  // --- nitro tüpü
  const g = new Geo(600); own(g, [0.10, 0.42, 1], L.LIGHT, 0.20, 0.30); g.lathe([[0, -0.42], [0.19, -0.42], [0.21, -0.36], [0.21, 0.2], [0.13, 0.36], [0.07, 0.4]], 14); own(g, [1, 0.78, 0.12], L.LIGHT, 0.24, 0.34); g.lathe([[0.215, -0.16], [0.222, -0.14], [0.222, 0.04], [0.215, 0.06]], 14); own(g, [0.7, 0.72, 0.75], L.METAL, 0.8); g.lathe([[0.07, 0.4], [0.07, 0.5], [0.1, 0.5], [0.1, 0.56], [0, 0.56]], 10);
  own(g, [1, 0.72, 0.08], L.LIGHT, 0.20, 0.26); for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, b = ((k + 1) / 24) * Math.PI * 2, R = 0.78; g.quad([Math.cos(b) * R, -0.68, Math.sin(b) * R], [Math.cos(a) * R, -0.68, Math.sin(a) * R], [Math.cos(a) * (R + 0.07), -0.68, Math.sin(a) * (R + 0.07)], [Math.cos(b) * (R + 0.07), -0.68, Math.sin(b) * (R + 0.07)]); }
  const can = new Inst(g.build(), cityMat, 12, scene), m = new THREE.Matrix4();

  const add = (o) => { list.push({ on: false, T: 0, ...o }); };
  function plan(stage) {
    list = []; picks = []; const r = RNG(41 + stage * 17), space = [100, 88, 80, 74][stage];
    // büyük sahnelere ait sabit parçalar
    add({ s: 566, kind: 'build', side: 1 }); add({ s: 1652, kind: 'build', side: -1, far: 1 }); add({ s: 1690, kind: 'build', side: 1, far: 1 });
    add({ s: 2572, kind: 'hole', t: 11.4, ht: 8.6, hs: 15 }); add({ s: 2655, kind: 'hole', t: 11, ht: 9.6, hs: 18 });
    add({ s: 3262, kind: 'hole', t: -8.6, ht: 5.7, hs: 13 }); add({ s: 3322, kind: 'hole', t: 9.4, ht: 7, hs: 12 });
    for (const [a, b, set] of [[110, 330, 'B R L Z M'], [500, 780, 'R LL C M B Z RR'], [945, 1150, 'M B L RR C'], [1372, 1545, 'R Z B L M'], [1940, 2010, 'C Z'], [2262, 2500, 'L M B Z LL'], [2760, 3190, 'M RR L B C Z LL R']]) {
      const pool = set.split(' '); let k = Math.floor(r() * pool.length), last = ''; if (a === 110) k = 0;
      for (let s = a + r.range(6, 22); s < b; s += space * r.range(0.86, 1.18)) { const q = pool[k++ % pool.length]; if (q === last) continue; last = q; if (T.nearCrossing(s, 6) && q === 'B') s += 24;
        if (HOLE[q]) { const sea = s > T.SEA_START && HOLE[q][0] > 0; add({ s, kind: 'hole', t: HOLE[q][0] + (sea ? 2.2 : 0), ht: HOLE[q][1] + (sea ? 2.2 : 0), hs: r.range(7.5, 10.5 + stage) }); }
        else if (q === 'Z') add({ s, kind: 'zone', half: r.range(24, 34), safe: r.pick([-5.7, -1.94, 1.94, 5.7]), str: r.range(0.8, 1.1) });
        else if (q === 'B') add({ s, kind: 'build', side: s > T.SEA_START - 40 ? -1 : r() < 0.5 ? 1 : -1 });
        else add({ s, kind: 'cars', free: Math.floor(r() * 4), r: r() }); }
    }
    list.sort((a, b) => a.s - b.s);
    for (let s = 215; s < T.FINISH - 60; s += r.range(120, 185)) { let S = s; const h = list.find((q) => q.kind === 'hole' && Math.abs(q.s - S) < 40); const t = h ? (Math.abs(h.t) < 1 ? 5.7 * (r() < 0.5 ? 1 : -1) : h.t > 0 ? r.pick([-5.7, -1.94]) : r.pick([1.94, 5.7])) : r.pick([-5.7, -1.94, 1.94, 5.7]); if (S > 1600 && S < 1760) S = 1800; picks.push({ s: S, t, got: false }); }
    // trafiğin doğmayacağı aralıklar [s0, s1, şeritler (bit: L2=1, L1=2, R1=4, R2=8)]
    const busy = [[-200, 100, 15], [300, 660, 3], [395, 460, 15], [690, 885, 15], [1130, 1345, 15], [1375, 1735, 12], [1560, 1960, 15], [2060, 2190, 15], [2540, 2690, 15], [3290, 3400, 15]];
    for (const q of list) busy.push([q.s - 34, q.s + 34, 15]); return busy;
  }

  const free = (slots, s) => { let i = slots.findIndex((q) => !q); if (i < 0) { i = 0; for (let k = 1; k < slots.length; k++) if (slots[k].s < slots[i].s) i = k; if (slots[i].s > s - 30) return -1; } return i; };
  function openHole(o) { const i = free(holeSlot, o.s); if (i < 0) return; holeSlot[i] = o; o.slot = i; U.uHole.value[i].set(o.s, o.t, o.hs, o.ht); U.uHoleT.value[i] = 0; o.T = 0; }
  function openZone(o) { const i = free(zoneSlot, o.s); if (i < 0) return; zoneSlot[i] = o; o.slot = i; U.uZone.value[i].set(o.s, o.half, o.safe, o.str); U.uZoneT.value[i] = 0; }
  const groundFn = (s0, x0, z0) => { T.forward(s0, F); const fx0 = F.x, fz0 = F.z; return (b) => { const s = s0 + (b.x - x0) * fx0 + (b.z - z0) * fz0; const a = T.heading(s), t = (b.x - T.trackX(s)) * Math.cos(a) + (b.z - T.trackZ(s)) * Math.sin(a); b.s = s; b.t = t; return inHole(s, t, 0) ? -200 : T.trackY(s) + (Math.abs(t) > T.ROAD ? 0.17 : 0); }; };

  function collapse(o, far) { // yakın binaları devir, toz ve moloz at
    const sd = o.side, now = U.uTime.value; for (const q of city.items) if (q.side === sd && Math.abs(q.s - o.s) < (far ? 26 : 17)) q.tr = now + Math.abs(q.s - o.s) * 0.012;
    const n = far ? 8 : 15; for (let i = 0; i < n; i++) { const s = o.s + rng.range(-15, 15), y = rng.range(6, 20); T.pos(s, sd * 11, y, P); T.normal(s, Q); const a = T.heading(s), v = -sd * rng.range(3, 9.5), sz = rng.range(0.32, 0.95) * (far ? 1.2 : 1), c = 0.6 + rng() * 0.5; fx.chunk(P.x, P.y, P.z, Math.cos(a) * v, rng.range(-3, 3), Math.sin(a) * v, sz, [0.42 * c, 0.36 * c, 0.29 * c], groundFn(s, P.x, P.z), 15); }
  }
  function trigger(o, hero) {
    o.on = true; o.T = 0;
    if (o.kind === 'hole') { openHole(o); emit('crack', o); } else if (o.kind === 'zone') { openZone(o); emit('quake', o); } else if (o.kind === 'build') { collapse(o, o.far); emit('building', o); }
    else if (o.kind === 'cars') { const r = RNG(Math.floor(o.r * 1e6)); for (let l = 0; l < 4; l++) if (l !== o.free && (l !== (o.free + 2) % 4 || r() < 0.5)) { const c = traffic.make(r.pick(['sedan', 'taxi', 'suv', 'sedan']), o.s + r.range(-9, 9), [-5.7, -1.94, 1.94, 5.7][l] + r.range(-0.4, 0.4), { r: r() }); c.state = 'park'; c.blink = 1; c.yaw += r.range(-0.7, 0.7); } }
  }

  // Oyuncu bir çukurun üstünde mi? pad: güvenlik payı
  function inHole(s, t, minT = 0.28, pad = 0) { for (const o of holeSlot) if (o && !o.small && o.T > minT && Math.abs(s - o.s) < o.hs * 0.94 - pad && Math.abs(t - o.t) < o.ht - pad) return o; return null; }
  function rough(s, t) { let k = 0; for (const o of zoneSlot) if (o && o.T > 0.1) { const d = Math.abs(s - o.s); if (d < o.half) k = Math.max(k, o.str * sstep(o.half, o.half * 0.6, d) * sstep(1.9, 4.2, Math.abs(t - o.safe))); } return k; }
  const blocked = (a, b, t) => { const lo = Math.min(a, b), hi = Math.max(a, b); for (const o of list) if (o.on && o.kind === 'hole' && o.s + o.hs > lo - 3 && o.s - o.hs < hi && Math.abs(t - o.t) < o.ht + 1) return true; return false; };

  return {
    get list() { return list; }, get picks() { return picks; }, plan, inHole, rough, blocked, openHole, openZone, collapse, groundFn, jets,
    reset(s) { // s'den sonrası yeniden kurulur
      for (const o of list) { o.on = o.s < s; o.T = 0; o.slot = -1; } for (const q of picks) q.got = q.s < s; holeSlot.fill(null); zoneSlot.fill(null); U.uHoleT.value.fill(-1); U.uZoneT.value.fill(-1); for (const q of city.items) q.tr = undefined; jets.length = 0; U.uRampH.value = 0; U.uRamp.value.x = -1e5; rng = RNG(5 + (s | 0));
    },
    update(dt, hero) {
      const lead = clamp(hero.v * 2.25, 88, 165); for (const o of list) if (!o.on && o.s - hero.s < lead + (o.kind === 'cars' ? 150 : o.kind === 'build' ? (o.far ? 60 : 12) : o.hs || 10)) trigger(o, hero);
      for (let i = 0; i < 8; i++) { const o = holeSlot[i]; if (!o) continue; o.T += dt; U.uHoleT.value[i] = o.T; if (o.s < hero.s - 260) { holeSlot[i] = null; U.uHoleT.value[i] = -1; } }
      for (let i = 0; i < 6; i++) { const o = zoneSlot[i]; if (!o) continue; o.T += dt; U.uZoneT.value[i] = o.T; if (o.s < hero.s - 200) { zoneSlot[i] = null; U.uZoneT.value[i] = -1; } }
      for (const o of list) { // tozlar
        if (!o.on || o.s < hero.s - 30 || o.s > hero.s + 240) continue; if (o.kind !== 'hole' && o.kind !== 'zone') o.T += dt;
        if (o.kind === 'hole' && o.T < 1.3 && Math.random() < dt * 26) { const e = Math.random() < 0.5 ? -1 : 1, s = o.s + (Math.random() < 0.5 ? e * o.hs : (Math.random() * 2 - 1) * o.hs), t = clamp(o.t + (Math.random() * 2 - 1) * o.ht, -11.5, 15); T.pos(s, t, 0.1, P); fx.smoke.add(P.x, P.y, P.z, (Math.random() - 0.5) * 3, 1.6 + Math.random() * 3, (Math.random() - 0.5) * 3, 1.5 + Math.random(), 0.8, 4.4, ...DUST, 0.42); }
        if (o.kind === 'build' && o.T < 3.4 && Math.random() < dt * (o.far ? 16 : 30)) { const s = o.s + (Math.random() - 0.5) * 34, a = T.heading(s), v = -o.side * (2 + Math.random() * 6); T.pos(s, o.side * (11.4 + Math.random() * 2), Math.random() * 9, P); fx.smoke.add(P.x, P.y, P.z, Math.cos(a) * v, 0.6 + Math.random() * 3, Math.sin(a) * v, 2.2 + Math.random() * 1.6, 2.2, 9 + Math.random() * 4, ...DUST, 0.5); }
      }
      can.begin(); for (const q of picks) if (!q.got && q.s > hero.s - 12 && q.s < hero.s + 260) { T.pos(q.s, q.t, 0.82 + Math.sin(U.uTime.value * 3 + q.s) * 0.08, P); m.makeRotationY(U.uTime.value * 2.4 + q.s); m.setPosition(P); can.add(m.elements, [1, 1, 1, 0], [1, 1, 1, 0], [q.s, 0, 0.5, 0]); } can.end();
    },
  };
}
