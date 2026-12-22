// Trafik: şerit takip eden, çarpınca savrulan, çukura düşen araçlar
import * as THREE from '../vendor/three.module.min.js';
import { clamp, damp, RNG } from './util.js';
import { U } from './glsl.js';
import * as T from './track.js';
import { VEH, PAINTS, vehicleMaterial } from './vehicles.js';
import { Inst } from './inst.js';

const MASS = { sedan: 1.2, taxi: 1.2, suv: 1.7, dolmus: 2.3, bus: 7 };
const KINDS = ['sedan', 'sedan', 'sedan', 'sedan', 'taxi', 'taxi', 'suv', 'suv', 'dolmus', 'bus'];
export const LANES = [-5.7, -1.94, 1.94, 5.7];

export function makeTraffic(scene) {
  const mat = vehicleMaterial(), inst = {}; for (const k in VEH) inst[k] = new Inst(VEH[k].g.build(), mat, 12, scene);
  const cars = []; let slots = [], next = 0, seed = 1;
  const m = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3();
  const make = (k, s, t, o = {}) => { const g = VEH[k], r = o.r ?? Math.random(), pal = PAINTS[k]; cars.push({ k, s, t, lane: t, v: 0, dir: t > 0 ? 1 : -1, yaw: t > 0 ? 0 : Math.PI, y: 0, vy: 0, vt: 0, ry: 0, rx: 0, rz: 0, wy: 0, wx: 0, wz: 0, state: 'drive', brake: 0, blink: 0, tint: pal[Math.floor(r * pal.length)], L: g.len, w: g.w, h: g.h, m: MASS[k], hit: 0, near: 0, smoke: 0, wob: r * 6, ...o }); return cars[cars.length - 1]; };

  // busy: [[s0, s1, şerit maskesi]] → bu aralıklarda araç doğmaz
  function plan(stage, busy, dens) {
    const r = RNG(900 + stage * 77); slots = []; seed = r();
    for (let s = 70; s < T.FINISH - 40; s += r.range(24, 46) / dens) { const l = Math.floor(r() * 4), k = r.pick(KINDS); if (busy.some((b) => s > b[0] && s < b[1] && (b[2] >> l) & 1)) continue; slots.push({ s, l, k: k === 'bus' && (l === 1 || l === 2) ? 'sedan' : k, v: l > 1 ? r.range(13, 19) : -r.range(12, 17), still: r() < 0.22, r: r(), a: r.range(-0.35, 0.35) }); }
  }
  function reset(s) { cars.length = 0; next = 0; while (next < slots.length && slots[next].s < s + 55) next++; }

  function update(dt, hero, front, inHole, blocked) {
    while (next < slots.length && slots[next].s < hero.s + 340) { const q = slots[next++]; if (cars.length < 30) { const c = make(q.k, q.s, LANES[q.l], { r: q.r }); if (q.still) { c.state = 'park'; c.blink = 1; c.yaw += q.a; c.brake = 0; } else c.v = q.v; } }
    for (let i = cars.length - 1; i >= 0; i--) {
      const c = cars[i]; c.hit = Math.max(0, c.hit - dt);
      if (c.s < hero.s - 45 || c.s > hero.s + 420 || c.y < -30) { cars.splice(i, 1); continue; }
      if (c.state === 'drive') {
        let want = Math.abs(c.v0 ?? (c.v0 = c.v)); const ahead = 12 + want; for (const q of cars) if (q !== c) { const d = (q.s - c.s) * c.dir; if (d > 0 && d < ahead && Math.abs(q.t - c.t) < 2) want = Math.min(want, Math.max(0, d < 9 ? 0 : Math.abs(q.state === 'drive' ? q.v : 0) * 0.9)); }
        if (blocked(c.s, c.s + c.dir * (22 + Math.abs(c.v)), c.t)) want = 0; const v = Math.abs(c.v), nv = damp(v, want, want < v ? 2.6 : 0.8, dt); c.brake = nv < v - 0.02 ? 1 : 0; c.v = nv * c.dir; c.s += c.v * dt; c.t = damp(c.t, c.lane + Math.sin(U.uTime.value * 0.7 + c.wob) * 0.16, 2, dt);
      } else if (c.state === 'wreck' || c.state === 'fall') {
        c.vy -= 19 * dt; c.y += c.vy * dt; c.s += c.v * dt; c.t += c.vt * dt; c.yaw += c.wy * dt; c.rx += c.wx * dt; c.rz += c.wz * dt;
        if (c.y < 0 && c.state === 'wreck') { c.y = 0; const h = -c.vy; c.vy = h > 2.5 ? h * 0.34 : 0; if (h > 3) c.wx *= 0.5; const f = Math.exp(-1.5 * dt); c.v *= f; c.vt *= f; c.wy *= Math.exp(-1.8 * dt); c.wx *= Math.exp(-5 * dt); c.wz *= Math.exp(-5 * dt); const fl = Math.round(c.rz / Math.PI) * Math.PI; c.rz = damp(c.rz, fl, 5, dt); c.rx = damp(c.rx, 0, 5, dt); c.lift = Math.abs(Math.sin(c.rz)) * c.w + (Math.abs(fl) % (2 * Math.PI) > 1 ? c.h * (1 - Math.cos(c.rz)) / 2 : 0); }
        const lim = T.WALL - c.w; if (Math.abs(c.t) > lim && c.s < T.SEA_START) { c.t = clamp(c.t, -lim, lim); c.vt *= -0.35; }
      }
      if (c.state !== 'fall' && (front > c.s + 2 || inHole(c.s, c.t, 0.1))) { c.state = 'fall'; c.vy = -1; c.wx = 0.7; c.wz = (c.r ?? 0.3) - 0.5; }
    }
  }
  function draw() {
    for (const k in inst) inst[k].begin();
    for (const c of cars) { T.pos(c.s, c.t, c.y + (c.lift || 0), P); e.set(Math.atan(T.grade(c.s)) * Math.cos(c.yaw) + c.rx, -(T.heading(c.s) + c.yaw), c.rz); m.makeRotationFromEuler(e).setPosition(P); inst[c.k].add(m.elements, c.tint, null, [c.s, c.t, c.brake, c.blink]); }
    for (const k in inst) inst[k].end();
  }
  return { cars, plan, reset, update, draw, make };
}
