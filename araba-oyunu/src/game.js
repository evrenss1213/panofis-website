// Oyun çekirdeği: sürüş fiziği, çöküş cephesi, büyük sahneler, puan ve durum akışı
import * as THREE from '../vendor/three.module.min.js';
import { clamp, lerp, damp, sstep } from './util.js';
import * as T from './track.js';
import { PROMENADE } from './road.js';
import { U } from './glsl.js';
import { STAGES } from './stages.js';
import { makeHazards, DUST } from './hazards.js';
import { makeCamera } from './camera.js';

export const EVENTS = [
  { id: 'tram', s: 430, name: 'TRAMVAY' }, { id: 'gecit', s: 858, name: 'ÜST GEÇİT' }, { id: 'su', s: 1250, name: 'SU BORUSU' }, { id: 'yarik', s: 1668, name: 'YARIK' },
  { id: 'kule', s: 2125, name: 'SAAT KULESİ' }, { id: 'iskele', s: 2612, name: 'İSKELE' }, { id: 'tunel', s: T.FINISH, name: 'TÜNEL' },
];
const CP = [-62, 486, 928, 1352, 1742, 2222, 2742]; // kontrol noktaları
const GR = 19, GEARS = [0, 11, 20, 29, 38, 47, 56];
const JETS = [{ s: 1206, t: 3.2 }, { s: 1232, t: -2.6 }, { s: 1262, t: 5.4 }, { s: 1284, t: -5.6 }, { s: 1308, t: 0.6 }];
const WATER = [0.80, 0.86, 0.90];

export function createGame(W, emit) {
  const { scene, hero, fx, props, city, traffic, tram, bridge, tower } = W;
  const input = { steer: 0, brake: false, nitro: false };
  const car = { s: 64, t: 1.94, v: 0, vt: 0, y: 0, vy: 0, ground: true, air: 0, curb: 0, yaw: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0, heave: 0, heaveV: 0, steer: 0, nitro: 0.5, nitroOn: false, nk: 0, brake: 0, rpm: 0.2, gear: 1, shift: 0, flood: 0, rough: 0, spin: 0, scrape: 0, inv: 0, wob: 0 };
  const G = { mode: 'title', stage: 0, cp: 0, front: -1e4, gap: 99, danger: 0, ts: 1, tsT: 1, time: 0, score: 0, combo: 0, comboT: 0, falls: 0, stats: {}, car, input, T: 0, shake: 0, trauma: 0, drops: 0, fade: 1, fadeT: 0, reason: '' };
  const hz = makeHazards({ scene, city, cityMat: W.cityMat, fx, traffic, emit: (k, o) => onHazard(k, o) });
  const view = makeCamera(W, G, car);
  const ev = { tram: -1, gecit: -1, su: -1, yarik: -1, kule: -1, kuleDown: -1, iskele: -1, tunel: -1, jumped: false }, hinted = new Set(), knocked = new Set(), flying = [];
  const trm = { s: 460, t: -1.94, yaw: Math.PI, roll: 0 };
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), F = new THREE.Vector3(), R = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ');
  let spray = 0, dustT = 0, stoneT = 0;

  const hint = (id, text, act, dir) => { if (hinted.has(id)) return; hinted.add(id); emit('hint', { text, act, dir }); };
  const bonus = (n, label) => { G.combo = G.comboT > 0 ? Math.min(G.combo + 1, 9) : 1; G.comboT = 3.2; const p = n * G.combo; G.score += p; emit('bonus', { n: p, label, combo: G.combo }); };
  const world = (s, t, h, o = P) => T.pos(s, t, h, o);

  function onHazard(k, o) {
    const d = clamp(1 - (o.s - car.s) / 260, 0.25, 1); G.shake = Math.max(G.shake, k === 'quake' ? 1.1 : k === 'building' ? 0.8 : 0.5); G.trauma = Math.max(G.trauma, 0.22); emit(k, { d, pan: clamp((o.t ?? (o.side || 0) * 9) / 12, -1, 1) });
  }

  // -------------------------------------------------------------- durum akışı
  function clearWorld(s) {
    hz.reset(s); traffic.reset(Math.max(s, 40)); fx.clear(); knocked.clear(); flying.length = 0; hinted.clear(); for (const k in ev) ev[k] = -1; ev.jumped = s > 1650; if (s > 440) ev.tram = 9; if (s > 870) ev.gecit = 9; if (s > 1340) ev.su = 99; if (s > 1700) ev.yarik = 99; if (s > 2140) ev.kule = 99; if (s > 2700) ev.iskele = 99;
    bridge.set(ev.gecit); tower.set(ev.kule > 0 ? 1.52 : 0, ev.kule > 0 ? 1 : 0); W.road.uniforms.uFlood.value.set(1186, 1344, ev.su > 0 ? 1 : 0, 0);
  }
  function place(s, v) { Object.assign(car, { s, t: 1.94, v, vt: 0, y: T.trackY(s), vy: 0, ground: true, air: 0, yaw: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0, heave: 0, heaveV: 0, steer: 0, brake: 0, nk: 0, nitroOn: false, flood: 0, rough: 0, scrape: 0, inv: 1.2, wob: 0, base: undefined, gp: undefined, sunk: false, hole: null, tumble: 0, shift: 0 }); G.told = G.done = false; G.trauma = 0; G.shake = 0; G.drops = 0; G.danger = 0; }
  function title() { G.mode = 'title'; clearWorld(0); place(66, 0); G.front = -1e4; G.ts = G.tsT = 1; view.set('title'); G.fade = 1; G.fadeT = 0; }
  function start(stage, intro = true) {
    G.stage = stage; busyPlan(stage); G.cp = 0; G.score = 0; G.combo = 0; G.falls = 0; G.time = 0; G.stats = { top: 0, near: 0, air: 0, hits: 0 }; car.nitro = 0.5;
    clearWorld(-200); place(-150, 46); G.front = -205; G.ts = G.tsT = 1; G.mode = intro ? 'intro' : 'play'; G.T = 0; if (!intro) { place(CP[0], 50); G.front = CP[0] - STAGES[stage].gap; } view.set(intro ? 'intro' : 'chase'); G.fade = 1; G.fadeT = 0; emit('start', { stage });
  }
  const busyPlan = (stage) => traffic.plan(stage, hz.plan(stage), STAGES[stage].dens);
  const safeLane = (s) => { let best = 1.94, bk = 1e9; for (const t of [1.94, 5.7, -1.94, -5.7]) { let k = Math.abs(t - 1.94) * 0.1; for (const h of hz.list) if (h.kind === 'hole' && h.s > s - 20 && h.s < s + 210 && Math.abs(t - h.t) < h.ht + 1) k += 230 - (h.s - s); if (k < bk) { bk = k; best = t; } } return best; };
  function respawn() { const s = CP[G.cp]; clearWorld(s); place(s, 46); car.t = safeLane(s); G.front = s - STAGES[G.stage].gap; car.nitro = Math.max(car.nitro, 0.45); G.mode = 'play'; G.ts = G.tsT = 1; G.combo = 0; view.set('chase'); G.fade = 1; G.fadeT = 0; emit('respawn', { cp: G.cp }); }
  function fail(reason) { if (G.mode !== 'play') return; G.mode = 'fail'; G.T = 0; G.reason = reason; G.falls++; G.tsT = 0.42; G.trauma = 1; view.set('fail'); emit('fall', { reason }); }

  // -------------------------------------------------------------- zemin
  const rampAt = (s, t) => { const r = U.uRamp.value, x = (s - r.x) / r.y; if (x <= 0 || x > 1.02) return 0; const w = sstep(r.w + 0.9, r.w - 0.3, Math.abs(t - r.z)); return U.uRampH.value * x * x * (1.6 - 0.6 * x) * w; };
  const limit = (s) => (s > T.SEA_START + 4 && s < T.FINISH - 32 ? T.ROAD + PROMENADE - 1.7 : s > T.FINISH - 6 || s < -18 ? 7.4 : T.WALL - 1.1);

  function hitSparks(n, t, h = 0.5) { world(car.s + 0.6, t, 0, P); T.forward(car.s, F); fx.sparks({ x: P.x, y: car.y + h, z: P.z }, n, F.x * car.v * 0.8, 1.5, F.z * car.v * 0.8, 9); }
  // iki daire kümesi arasında çarpışma (pist düzleminde)
  function bump(o, L, w, yaw, mass, onHit) {
    const n = Math.max(1, Math.ceil((L - 2 * w) / (w * 1.3))), half = Math.max(0, L / 2 - w), c = Math.cos(yaw), q = Math.sin(yaw); let best = 0, bs = 0, bt = 0;
    for (const a of [1.32, -1.32]) for (let i = 0; i <= n; i++) { const k = n ? lerp(-half, half, i / n) : 0, ds = car.s + a - (o.s + c * k), dt = car.t + a * car.yaw - (o.t + q * k), d = Math.hypot(ds, dt), r = 0.96 + w; if (d < r && r - d > best) { best = r - d; bs = ds / (d || 1); bt = dt / (d || 1); } }
    if (!best) return false; const rv = (car.v - (o.v || 0)) * bs + (car.vt - (o.vt || 0)) * bt; car.t += bt * best * 0.8; if (rv >= 0) return true; const j = (-rv * 1.22) / (1 / 1.35 + 1 / mass); onHit(-rv, j, bs, bt); return true;
  }
  function crash(c, big, src = '') { G.trauma = Math.min(1, G.trauma + clamp(c / 34, 0.15, 0.8)); if (c > 6) { G.stats.hits++; G.combo = 0; G.comboT = 0; } emit('crash', { c, big, label: src }); }

  // -------------------------------------------------------------- fizik adımı
  function step(dt) {
    const c = car, g = T.grade(c.s), k = T.curvature(c.s), play = G.mode === 'play';
    let want = play ? clamp(input.steer, -1, 1) : 0; if (G.mode === 'win' || G.mode === 'intro') want = clamp((1.94 - c.t) * 0.25, -0.5, 0.5); c.steer = damp(c.steer, want, 16, dt);
    c.nitroOn = play && input.nitro && c.nitro > 0.02 && (c.nitroOn || c.nitro > 0.08); if (c.nitroOn) c.nitro = Math.max(0, c.nitro - 0.25 * dt); else if (play) c.nitro = Math.min(1, c.nitro + 0.028 * dt); c.nk = damp(c.nk, c.nitroOn ? 1 : 0, c.nitroOn ? 7 : 3, dt);
    const braking = play && input.brake; c.brake = damp(c.brake, braking ? 1 : 0, 14, dt);
    const vmax = (c.nitroOn ? 82 : 61.5) * (1 - 0.13 * c.flood) * (1 - 0.18 * c.rough);
    if (c.ground) { let a = braking ? -27 : (c.nitroOn ? 31 : 17.5) * (1 - Math.pow(c.v / vmax, 2.3)); if (!braking && c.v > vmax) a = -5 - (c.v - vmax) * 0.7; c.v += (a - g * 4) * dt; } else c.v -= 0.5 * dt;
    if (G.mode === 'win') c.v = damp(c.v, 30, 0.9, dt); c.v = Math.max(braking ? 9 : 5, c.v);
    const grip = c.ground ? lerp(6.6, 2.7, Math.max(c.flood, c.rough * 0.4)) : 0.9, vl = c.steer * 15.8 * clamp(c.v / 30, 0.35, 1) * (c.ground ? 1 : 0.6);
    c.vt = damp(c.vt, vl - k * c.v * c.v * 0.045, grip, dt); c.vt += Math.sin(U.uTime.value * 23) * c.rough * 20 * dt;
    c.s += c.v * dt; c.t += c.vt * dt;
    // duvarlar
    const lim = limit(c.s), wall = T.nearCrossing(c.s, -1.5) && c.s < T.SEA_START - 20; c.scrape = Math.max(0, c.scrape - dt * 5);
    if (Math.abs(c.t) > lim) { const sd = Math.sign(c.t); if (wall) { c.t = damp(c.t, sd * lim, 10, dt); } else { c.t = sd * lim; const h = Math.abs(c.vt); if (c.vt * sd > 0) { if (h > 5) crash(h * 1.2, false, 'duvar'); c.vt *= -0.28; } c.v *= 1 - 0.55 * dt; c.v = Math.max(c.v - 5 * dt, 12); c.scrape = 1; if (Math.random() < dt * 60) hitSparks(2, sd * (lim + 0.95), 0.3 + Math.random() * 0.5); } }
    // dikey hareket: tepelerde ve rampada gerçek uçuş
    const hole = c.y < T.trackY(c.s) + 1.2 ? hz.inHole(c.s, c.t, 0.28, 0.42) : null, base = T.trackY(c.s) + rampAt(c.s, c.t), pb = c.base ?? base; let slope = (base - pb) / dt; if (Math.abs(slope) > 34) slope = 0; c.base = base;
    const yv = c.vy - GR * dt, ny = c.y + yv * dt, was = c.ground;
    if (hole || c.sunk) { c.vy = yv; c.y = ny; c.ground = false; if (!hole && c.sunk) { if (c.y > base - 0.62) { c.sunk = false; c.y = base; c.vy = 0; c.ground = true; c.v *= 0.84; crash(14, false, 'cukur kenarı'); hitSparks(18, c.t, 0.1); } else fail('cukur'); } else { c.sunk = true; c.hole = hole; if (c.y < base - 1.5) fail('cukur'); } }
    else if (ny <= base + 0.004) { const im = slope - yv; c.y = base; c.vy = slope; c.ground = true; if (!was && c.air > 0.1) land(im, c.air); c.air = 0; } else { c.y = ny; c.vy = yv; if (ny > base + 0.05 || !was) c.ground = false; }
    if (!c.ground) { c.air += dt; if (play && c.air > 0.25) { G.stats.air += dt; c.nitro = Math.min(1, c.nitro + 0.10 * dt); } }
    // süspansiyon ve gövde
    const on = c.ground ? 1 : 0, cb = Math.abs(c.t) > T.ROAD - 0.75 && !wall && c.s > -15 && c.s < T.FINISH ? 0.17 : 0; if (Math.abs(cb - c.curb) > 0.1 && on) { c.heaveV += (cb > c.curb ? 1 : -1) * 1.1; if (cb > c.curb) { G.trauma = Math.min(1, G.trauma + 0.12); emit('curb', {}); } } c.curb = cb;
    if (c.rough > 0.1 && on) { c.heaveV += (Math.random() - 0.5) * 34 * c.rough * dt * 6; c.rollV += (Math.random() - 0.5) * 30 * c.rough * dt * 4; if (Math.random() < dt * 8 * c.rough) hitSparks(4, c.t + Math.random() - 0.5, 0.08); }
    const lat = (vl - c.vt) * 0.012 + c.vt * 0.0022, lon = (c.nitroOn ? 0.030 : 0.008) - c.brake * 0.045; c.rollV += ((lat * on - c.roll) * 150 - c.rollV * 13) * dt; c.roll += c.rollV * dt; c.pitchV += ((lon * on - c.pitch) * 120 - c.pitchV * 11) * dt; c.pitch += c.pitchV * dt; c.heaveV += (-c.heave * 190 - c.heaveV * 13) * dt; c.heave = clamp(c.heave + c.heaveV * dt, -0.085, 0.14);
    c.yaw = damp(c.yaw, Math.atan2(c.vt, Math.max(c.v, 12)) * 1.25 + c.steer * 0.05, c.ground ? 11 : 3, dt); c.spin += c.v * dt;
    // yol durumu
    c.rough = damp(c.rough, on * hz.rough(c.s, c.t), 14, dt); const fl = W.road.uniforms.uFlood.value; c.flood = damp(c.flood, on * (c.s > fl.x + 6 && c.s < fl.y - 6 ? fl.z : c.s > 2520 && c.s < 2700 && ev.iskele > 0 ? 0.55 : 0), 6, dt);
    // vites ve devir
    let gi = c.gear; while (gi < 7 && c.v > GEARS[gi]) gi++; while (gi > 1 && c.v < GEARS[gi - 1] - 3.5) gi--; if (gi !== c.gear) { if (gi > c.gear && G.mode !== 'title') { c.shift = 0.16; emit('shift', { up: true }); } c.gear = gi; } c.shift = Math.max(0, c.shift - dt); const lo = GEARS[c.gear - 1], hi = c.gear === 7 ? 84 : GEARS[c.gear]; let rp = c.gear === 1 ? lerp(0.16, 1, c.v / hi) : lerp(0.60, 1, (c.v - lo) / (hi - lo)); if (!c.ground) rp = Math.min(1.04, rp + 0.12); if (c.shift > 0) rp *= 0.86; c.rpm = damp(c.rpm, rp + Math.random() * 0.008, c.shift > 0 ? 26 : 12, dt);
  }
  function land(im, air) {
    if (air > 0.22 && im > 2.5) { G.trauma = Math.min(1, G.trauma + clamp(im / 26, 0.12, 0.6)); car.heaveV -= clamp(im * 0.10, 0.4, 1.8); car.pitchV -= 0.5; hitSparks(clamp(im * 1.6, 5, 26), car.t, 0.08); emit('land', { im }); for (let i = 0; i < 10; i++) wheelSpray(1.7); }
    if (air > 0.55 && G.mode === 'play') bonus(Math.round(air * 200), 'Uçuş');
  }

  // -------------------------------------------------------------- çarpışmalar
  function collide(dt) {
    const c = car; c.inv = Math.max(0, c.inv - dt); if (c.sunk) return; const low = c.y - T.trackY(c.s) < 1.25;
    for (const o of traffic.cars) {
      const ds = o.s - c.s; if (ds > 12 || ds < -12) continue; if (o.state === 'fall') continue;
      if (o.near === 0 && ds < 0) { o.near = 1; const gap = Math.abs(o.t - c.t) - 0.98 - o.w; if (o.state !== 'wreck' && gap < 1.5 && gap > -0.2 && c.v - o.v > 18 && o.hit <= 0 && low && c.inv <= 0) { G.stats.near++; c.nitro = Math.min(1, c.nitro + 0.13); bonus(100, 'Kıl payı'); emit('whoosh', { pan: Math.sign(o.t - c.t), v: Math.abs(c.v - o.v) }); } }
      if (!low || o.hit > 0 || Math.abs(o.t - c.t) > 6) continue;
      const vs = o.v; o.vt = o.vt || 0;
      bump({ s: o.s, t: o.t, v: vs, vt: o.vt }, o.L, o.w, o.yaw, o.m, (cv, j, ns, nt) => {
        o.state0 = o.state; c.v = Math.max(15, c.v + (j / 1.35) * ns * 0.62); c.vt += (j / 1.35) * nt * 0.8; o.v = vs - (j / o.m) * ns; o.vt -= (j / o.m) * nt; o.hit = 0.5; const f = clamp(cv / 40); if (o.state !== 'wreck' || cv > 14) { o.vy = o.m > 5 ? f * 1.5 : f * 6.5; o.wy = (Math.random() < 0.5 ? -1 : 1) * f * (o.m > 5 ? 0.8 : 5.5) + nt * 2; o.wz = (Math.random() - 0.5) * f * (o.m > 5 ? 0.4 : 9); o.wx = (Math.random() - 0.3) * f * (o.m > 5 ? 0.2 : 3); } o.state = 'wreck'; o.blink = 1;
        crash(cv, o.m > 5, o.k + '/' + o.state0); const w = world((o.s + c.s) / 2, (o.t + c.t) / 2, 0.7); T.forward(c.s, F); fx.sparks(w, 14 + cv * 0.5, F.x * c.v * 0.8, 3, F.z * c.v * 0.8, 13); fx.puff(w, 5, 1.6, 1.5, 0.6, 3.2, 0.9, [0.5, 0.48, 0.45], 0.3); for (let i = 0; i < 5; i++) fx.chunk(w.x, w.y, w.z, F.x * c.v * 0.7 + (Math.random() - 0.5) * 12, 3 + Math.random() * 6, F.z * c.v * 0.7 + (Math.random() - 0.5) * 12, 0.07 + Math.random() * 0.14, o.tint, () => T.trackY(c.s), 2.5);
      });
    }
    // büyük sahne enkazı
    if (ev.tram >= 0 && Math.abs(trm.s - c.s) < 14 && low) bump(trm, 8.8, 1.25, trm.yaw, 14, (cv, j, ns, nt) => { c.v = Math.max(13, c.v + (j / 1.35) * ns * 0.5); c.vt += (j / 1.35) * nt * 0.8 + Math.sign(nt || 1) * 3; crash(cv, true, 'tramvay'); hitSparks(26, c.t, 0.8); });
    if (ev.gecit > 0.9 && Math.abs(858 - c.s) < 9 && low) { for (const [t, w] of [[-10, 1.6], [-4.7, 1.3], [-0.1, 3.4]]) if (bump({ s: 858, t }, w > 3 ? 6.6 : 2.6, w > 3 ? 1.55 : w, w > 3 ? Math.PI / 2 + 0.12 : 0, 18, (cv, j, ns, nt) => { c.v = Math.max(13, c.v + (j / 1.35) * ns * 0.5); c.vt += (nt >= 0 ? 7 : -7); crash(cv, true, 'köprü'); hitSparks(24, c.t, 0.8); })) break; }
    // sokak eşyaları
    const all = props.all; for (let i = props.lowerBound(c.s - 4); i < all.length && all[i].s < c.s + 5; i++) { const q = all[i]; if (knocked.has(q) || (!q.solid && q.k !== 'bin' && q.k !== 'bench')) continue; const r = Math.min(q.solid || 0.35, 1.5); if (!low || Math.abs(q.s - c.s) > 2.1 + r * 0.6 || Math.abs(q.t - c.t) > 0.92 + r) continue; knocked.add(q); knock(q); }
    // yoldaki moloz
    world(c.s, c.t, 0.5, P); P.y = c.y + 0.4; T.forward(c.s, F); for (const b of fx.bits) { if (b.size < 0.26 || b.hitT > U.uTime.value) continue; const dx = b.x - P.x, dz = b.z - P.z, dy = b.y - P.y; if (Math.abs(dy) > 1.5) continue; const a = dx * F.x + dz * F.z; if (Math.abs(a) > 2.5) continue; const l = -dx * F.z + dz * F.x; if (Math.abs(l) > 0.95 + b.size * 0.8) continue; b.hitT = U.uTime.value + 0.5; const k = clamp(b.size, 0.2, 1.1); b.vx = F.x * c.v * 1.05 - F.z * l * 5; b.vz = F.z * c.v * 1.05 + F.x * l * 5; b.vy = 4 + Math.random() * 5; b.wx = 9; c.v = Math.max(14, c.v * (1 - 0.035 * k)); c.vt -= Math.sign(l) * 1.4 * k; c.rollV += Math.sign(l) * 0.5 * k; c.heaveV += 0.35 * k; crash(5.5 * k, false, 'moloz'); hitSparks(8, c.t + clamp(l, -1, 1), 0.3); fx.puff({ x: b.x, y: b.y, z: b.z }, 3, 1, 1.5, 0.5, 2.6, 0.9, DUST, 0.35); }
    // nitro tüpleri
    for (const q of hz.picks) if (!q.got && Math.abs(q.s - c.s) < 2.6 && Math.abs(q.t - c.t) < 1.75 && c.y - T.trackY(c.s) < 1.7) { q.got = true; c.nitro = Math.min(1, c.nitro + 0.4); G.score += 50; emit('pick', {}); }
  }
  const HEAVY = { trunk: 0.72, palmTrunk: 0.74, kiosk: 0.72, busStop: 0.76, lamp: 0.85, signal: 0.85, signalR: 0.85 };
  function knock(q) {
    const c = car, f = HEAVY[q.k] ?? 0.96; c.v = Math.max(14, c.v * f); crash(q.solid > 0.25 ? 16 : 5, false, q.k); world(q.s, q.t, 0.6, P); T.forward(q.s, F); fx.sparks(P, 14, F.x * c.v * 0.7, 3, F.z * c.v * 0.7, 9); c.vt += Math.sign(c.t - q.t || 1) * 1.6;
    if (q.k === 'hydrant') hz.jets.push({ s: q.s, t: q.t, T: 0, k: 0.8 });
    for (const o of q.k === 'trunk' || q.k === 'palmTrunk' ? [q, ...props.all.filter((p) => p !== q && p.x === q.x && p.z === q.z)] : [q]) { knocked.add(o); flying.push({ k: o.k, e: o.e, T: o.T, A: o.A, S: o.S, x: o.x, y: o.y, z: o.z, vx: F.x * c.v * 0.55 + (Math.random() - 0.5) * 3, vy: 5 + Math.random() * 3, vz: F.z * c.v * 0.55 + (Math.random() - 0.5) * 3, a: 0, w: 2.6, ax: -F.z, az: F.x, s: q.s, m: new THREE.Matrix4(), life: 5 }); }
  }
  const M1 = new THREE.Matrix4(), AX = new THREE.Vector3();
  function fly(dt) { for (let i = flying.length - 1; i >= 0; i--) { const q = flying[i]; q.life -= dt; if (q.life < 0) { flying.splice(i, 1); continue; } q.vy -= 19 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a = Math.min(q.a + q.w * dt, 1.5 + (q.y > T.trackY(q.s) + 2 ? 9 : 0)); const gy = T.trackY(q.s); if (q.y < gy) { q.y = gy; q.vy *= -0.3; q.vx *= 0.6; q.vz *= 0.6; } q.m.fromArray(q.e); q.m.elements[12] = q.m.elements[13] = q.m.elements[14] = 0; q.m.premultiply(M1.makeRotationAxis(AX.set(-q.ax, 0, -q.az), q.a)); q.m.elements[12] = q.x; q.m.elements[13] = q.y; q.m.elements[14] = q.z; } }

  // -------------------------------------------------------------- büyük sahneler
  function events(dt) {
    const s = car.s, on = G.mode === 'play' || G.mode === 'fail';
    // 1) tramvay raydan çıkar
    tram.G.visible = s > 60 && s < 520; if (ev.tram < 0) { trm.s = 452 + Math.max(0, 268 - s) * 0.18; trm.t = -1.94; trm.yaw = Math.PI; trm.roll = 0; if (on && s > 268 && s < 420) { ev.tram = 0; hint('tram', 'TRAMVAY RAYDAN ÇIKTI', 'SOLDAN GEÇ', -1); emit('derail', {}); G.shake = 1; G.trauma = Math.max(G.trauma, 0.35); } }
    else if (ev.tram < 20) { ev.tram += dt; const p = clamp(ev.tram / 1.55), e = 1 - (1 - p) ** 2; trm.s = 452 - 19 * e; trm.t = lerp(-1.94, 1.15, sstep(0, 1, p)); trm.yaw = Math.PI + 1.12 * sstep(0.1, 1, p); trm.roll = 0.20 * Math.sin(Math.min(1, p * 1.1) * Math.PI) + 0.07 * p; trm.v = 0; if (p < 1 && Math.random() < dt * 90) { world(trm.s + (Math.random() - 0.5) * 7 * Math.cos(trm.yaw), trm.t + (Math.random() - 0.5) * 7 * Math.sin(trm.yaw), 0.15); T.forward(trm.s, F); fx.sparks(P, 5, -F.x * 14, 2, -F.z * 14, 9); } if (p < 1 && Math.random() < dt * 20) fx.puff(world(trm.s, trm.t, 0.2), 1, 5, 1.2, 1.2, 4.5, 1.8, DUST, 0.35); }
    if (tram.G.visible) { world(trm.s, trm.t, 0.02, tram.G.position); tram.G.rotation.set(0, 0, 0); tram.G.rotation.order = 'YXZ'; tram.G.rotation.y = -(T.heading(trm.s) + trm.yaw); tram.body.rotation.z = trm.roll; tram.body.position.y = Math.abs(trm.roll) * 0.9; }
    // 2) üst geçit çöker
    if (ev.gecit < 0) { if (on && s > 858 - 178) { ev.gecit = 0; hint('gecit', 'ÜST GEÇİT ÇÖKÜYOR', 'SAĞDAN GEÇ', 1); G.shake = 1.2; emit('groan', {}); } } else if (ev.gecit < 9) { const a = ev.gecit; ev.gecit += dt; bridge.set(ev.gecit); if (a < 1.36 && ev.gecit >= 1.36) { G.trauma = Math.max(G.trauma, 0.5); emit('impact', { d: 0.8 }); for (let i = 0; i < 16; i++) fx.puff(world(858 + (Math.random() - 0.5) * 5, -8 + Math.random() * 12, 0.3), 1, 3, 2.4, 1.6, 6.5, 2.1, DUST, 0.45); for (let i = 0; i < 12; i++) { world(858 + (Math.random() - 0.5) * 4, -6 + Math.random() * 10, 1); fx.chunk(P.x, P.y, P.z, (Math.random() - 0.5) * 13, 3 + Math.random() * 6, (Math.random() - 0.5) * 13, 0.12 + Math.random() * 0.3, [0.4, 0.38, 0.34], hz.groundFn(858, P.x, P.z), 9); } } }
    // 3) su borusu patlar
    const fl = W.road.uniforms.uFlood.value; if (ev.su < 0) { if (on && s > 1206 - 150) { ev.su = 0; hint('su', 'SU BORUSU PATLADI', '', 0); G.shake = 0.9; } } else if (ev.su < 60) { ev.su += dt; fl.z = Math.min(1, ev.su / 2.2); for (const j of JETS) if (!hz.jets.includes(j) && s > j.s - 135 && s < j.s) { j.T = 0; j.k = 1; hz.jets.push(j); hz.openHole({ s: j.s, t: j.t, hs: 1.35, ht: 1.35, small: true }); emit('burst', { pan: j.t / 8 }); } if (s > 1420) ev.su = 99; }
    for (let i = hz.jets.length - 1; i >= 0; i--) { const j = hz.jets[i]; j.T += dt; if (j.s < s - 50) { hz.jets.splice(i, 1); continue; } if (j.s > s + 210) continue; const n = (j.k * Math.min(1, j.T * 3)) * dt; world(j.s, j.t, 0.1, P); T.forward(j.s, F); if (Math.random() < n * 70) for (let q = 0; q < 2; q++) fx.smoke.add(P.x, P.y, P.z, (Math.random() - 0.5) * 3.4, 15 * j.k + Math.random() * 6, (Math.random() - 0.5) * 3.4, 1.7, 0.5, 2.6, ...WATER, 0.5, 1); if (Math.random() < n * 26) fx.smoke.add(P.x + (Math.random() - 0.5) * 3, P.y + 0.4, P.z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 6, 1.5, (Math.random() - 0.5) * 6, 1.3, 0.8, 4.5, ...WATER, 0.3);
      if (car.ground && Math.abs(j.s - s) < 2.4 && Math.abs(j.t - car.t) < 1.7 && !j.hit) { j.hit = true; car.vy = 6.2 * j.k; car.y += 0.08; car.ground = false; car.v *= 0.88; G.drops = 1; G.trauma = Math.min(1, G.trauma + 0.35); emit('splash', { big: true }); } }
    // 4) yarık ve rampa
    if (ev.yarik < 0) { if (on && s > 1668 - 268) { ev.yarik = 0; hint('yarik', 'YOL YARILDI', 'RAMPADAN ATLA', 0); hz.openHole({ s: 1668, t: 0, hs: 21, ht: 15 }); U.uRamp.value.set(1622, 24.4, 0, 5.6); car.nitro = Math.max(car.nitro, 0.6); G.shake = 1.6; G.trauma = Math.max(G.trauma, 0.4); emit('quake', { d: 1 }); } } else if (ev.yarik < 60) { ev.yarik += dt; U.uRampH.value = 2.4 * sstep(0.25, 1.3, ev.yarik); }
    if (G.mode === 'play' && !ev.jumped && s > 1646.5 && s < 1660) { ev.jumped = true; if (car.y > T.trackY(s) + 1.1) { view.set('jump'); G.tsT = 0.30; emit('jump', {}); } }
    // 5) saat kulesi devrilir (oyuncunun yaklaşmasıyla eş zamanlı)
    if (s > 1900 && s < 2400) { if (ev.kule < 0) { if (on && s > 2125 - 205) { ev.kule = 0; hint('kule', 'SAAT KULESİ DEVRİLİYOR', 'ALTINDAN GEÇ', 0); emit('groan', {}); G.shake = 1.2; } } else if (ev.kule < 60) { const a0 = tower.piv.rotation.z; ev.kule += dt; const d = 2125 - s, p = Math.max(clamp(1 - (d - 4) / 200), Math.min(0.93, ev.kule / 5)); let a = 1.0 * Math.pow(p, 2.4); if (ev.kuleDown < 0 && (d < -5 || G.front > 2100)) { ev.kuleDown = 0; } if (ev.kuleDown >= 0) { ev.kuleDown += dt; a = Math.min(1.53, 1.0 + 3.4 * ev.kuleDown * ev.kuleDown); if (a >= 1.53 && ev.kuleDown < 9) { ev.kuleDown = 9; G.trauma = 1; G.shake = 2; emit('impact', { d: 1 }); for (let i = 0; i < 26; i++) fx.puff(world(2125 + (Math.random() - 0.5) * 9, -11 + Math.random() * 24, 0.5), 1, 4, 3.2, 2.4, 9, 2.6, DUST, 0.5); } } tower.set(Math.max(a, -a0), ev.kuleDown > 0 ? 1 : clamp((p - 0.75) * 1.2)); if (p > 0.45 && d > 0 && Math.random() < dt * 11) { tower.piv.updateWorldMatrix(true, false); tower.tip(P, 14 + Math.random() * 14); const c = 0.7 + Math.random() * 0.4; fx.chunk(P.x, P.y, P.z, (Math.random() - 0.5) * 3, -2, (Math.random() - 0.5) * 3, 0.2 + Math.random() * 0.5, [0.5 * c, 0.42 * c, 0.31 * c], hz.groundFn(2125, P.x, P.z), 9); fx.smoke.add(P.x, P.y, P.z, 0, -3, 0, 2, 1, 4.5, ...DUST, 0.4); } } }
    // 6) iskele: dalgalar yolu döver
    if (ev.iskele < 0) { if (on && s > 2430) { ev.iskele = 0; hint('iskele', 'SAHİL ÇÖKÜYOR', 'SOLDA KAL', -1); G.shake = 1.2; emit('groan', {}); } } else if (ev.iskele < 60) { ev.iskele += dt; if (s < 2760 && Math.random() < dt * 2.6) { const S = s + 35 + Math.random() * 110; emit('wave', { d: 0.6 }); T.pos(S, 17.5, -2, P); const a = T.heading(S); for (let i = 0; i < 17; i++) { const b = (Math.random() - 0.5) * 9, w = 2 + Math.random() * 9; fx.smoke.add(P.x + Math.sin(a) * b, P.y, P.z - Math.cos(a) * b, -Math.cos(a) * w, 11 + Math.random() * 8, -Math.sin(a) * w, 1.7 + Math.random() * 0.5, 0.9, 4.4, ...WATER, 0.55, 1, Math.random() * 0.25); } } if (s > 2800) ev.iskele = 99; }
    // 7) tünel ağzı kapanıyor
    if (ev.tunel < 0) { if (on && s > 3120) { ev.tunel = 0; hint('tunel', 'TÜNEL KAPANIYOR', 'NİTROYA BAS', 0); emit('quake', { d: 1 }); G.shake = 1.3; } } else { ev.tunel += dt; if (s < T.FINISH + 40 && Math.random() < dt * (3 + ev.tunel * 1.2)) { world(T.FINISH - 1.5 - Math.random() * 6, (Math.random() - 0.5) * 32, 19 + Math.random() * 4, P); const c = 0.6 + Math.random() * 0.5; fx.chunk(P.x, P.y, P.z, (Math.random() - 0.5) * 3, -3, (Math.random() - 0.5) * 3, 0.25 + Math.random() * 0.75, [0.42 * c, 0.37 * c, 0.30 * c], hz.groundFn(T.FINISH - 4, P.x, P.z), 8); fx.smoke.add(P.x, P.y - 6, P.z, 0, -4, 0, 2.2, 1.4, 6, ...DUST, 0.4); } }
  }

  // -------------------------------------------------------------- çöküş cephesi
  function chaseFront(dt) {
    const st = STAGES[G.stage], c = car; let vf; G.gap = c.s - G.front;
    if (G.mode === 'intro') vf = 46.5; else if (G.mode === 'fail') vf = 40; else { vf = st.front + clamp((G.gap - st.gap * 0.5) * 0.4, -7, 36); if (G.gap > st.gap + 34) vf = Math.max(vf, c.v + 1); if (G.gap < 30) vf = Math.min(vf, c.v + 4); if (ev.jumped !== true && c.s > 1600 && c.s < 1700) vf = Math.min(vf, c.v); }
    G.front = Math.min(G.front + vf * dt, T.FINISH - 1); U.uFront.value.x = G.front; U.uFront.value.y = 47;
    G.danger = damp(G.danger, G.mode === 'play' ? 1 - clamp((G.gap - 14) / 46) : 0, 5, dt); if (G.mode === 'play' && G.gap < 2.2 && c.y < T.trackY(c.s) + 1.5) fail('cokus');
  }

  // -------------------------------------------------------------- efektler
  function wheelSpray(k) {
    const c = car; T.forward(c.s, F); const a = T.heading(c.s) + c.yaw, rx = Math.cos(a), rz = Math.sin(a), fx0 = Math.sin(a), fz0 = -Math.cos(a), sd = Math.random() < 0.5 ? -1 : 1, x = hero.root.position.x + rx * sd * 0.88 - fx0 * 1.45, z = hero.root.position.z + rz * sd * 0.88 - fz0 * 1.45, v = c.v * (0.66 + Math.random() * 0.16), w = sd * (0.5 + Math.random() * 1.6 * k);
    fx.smoke.add(x, c.y + 0.12, z, F.x * v + rx * w, 1.4 + Math.random() * 2.1 * k, F.z * v + rz * w, 0.42 + Math.random() * 0.22 * k, 0.10, 0.55 + 0.75 * k, 0.70, 0.73, 0.76, 0.17 + 0.09 * k, 1);
  }
  function vfx(dt) {
    const c = car, live = G.mode !== 'title'; if (c.ground && c.v > 14 && live) { const w = U.uWet.value, fl = c.flood; spray += dt * (26 + c.v * 0.55 + fl * 90 + Math.abs(c.vt) * 3) * w; let n = 0; while (spray > 1 && n++ < 8) { spray -= 1; wheelSpray(0.55 + fl * 1.5 + c.nk * 0.35 + Math.abs(c.vt) * 0.03); } if (fl > 0.4) G.drops = Math.max(G.drops, 0.35); }
    // cephenin tozu
    const vis = G.mode === 'intro' || G.mode === 'win' || G.mode === 'fail' || view.kind === 'jump'; if (live && (G.gap < 95 || vis)) { dustT += dt * (G.mode === 'fail' ? 20 : vis ? 34 : 14 + G.danger * 16); let n = 0; while (dustT > 1 && n++ < 6) { dustT -= 1; const s = Math.min(G.mode === 'fail' ? c.s + 10 + Math.random() * 45 : G.front + Math.random() * 12 - 5, T.FINISH - 2); world(s, (Math.random() - 0.5) * 24, Math.random() * 2, P); T.forward(s, F); fx.smoke.add(P.x, P.y, P.z, F.x * 16 + (Math.random() - 0.5) * 6, 2 + Math.random() * 6, F.z * 16 + (Math.random() - 0.5) * 6, 2 + Math.random(), 3, 10 + Math.random() * 5, ...DUST, 0.5); } }
    // kamerayı geçen toz ve taşlar
    if (G.danger > 0.25 && G.mode === 'play') { if (Math.random() < dt * 24 * G.danger) { const sd = Math.random() < 0.5 ? -1 : 1; world(c.s - 11, c.t + sd * (3.5 + Math.random() * 6), Math.random() * 3, P); T.forward(c.s, F); const v = c.v * 1.55 + 10; fx.smoke.add(P.x, P.y, P.z, F.x * v, 1.5, F.z * v, 1.1, 1.6, 5, ...DUST, 0.34 * G.danger); } stoneT += dt * 3.4 * G.danger; if (stoneT > 1) { stoneT = 0; world(c.s - 14, (Math.random() - 0.5) * 16, 4 + Math.random() * 3, P); T.forward(c.s, F); const v = c.v + 9 + Math.random() * 14, k = 0.7 + Math.random() * 0.4; fx.chunk(P.x, P.y, P.z, F.x * v, 5 + Math.random() * 4, F.z * v, 0.14 + Math.random() * 0.28, [0.4 * k, 0.36 * k, 0.3 * k], hz.groundFn(c.s - 14, P.x, P.z), 5); } }
  }

  // -------------------------------------------------------------- kare güncellemesi
  function pose(dt) {
    const c = car, a = T.heading(c.s) + c.yaw, gr = c.ground ? T.grade(c.s) + (rampAt(c.s + 0.9, c.t) - rampAt(c.s - 0.9, c.t)) / 1.8 : clamp(c.vy / Math.max(c.v, 12), -0.35, 0.3); c.gp = damp(c.gp ?? gr, gr, c.ground ? 16 : 3.2, dt); world(c.s, c.t, 0, P); hero.root.position.set(P.x, c.y + c.curb * 0.9, P.z);
    E.set(Math.atan(c.gp) + (c.tumble || 0), -a, 0); hero.root.quaternion.setFromEuler(E); hero.body.rotation.set(c.pitch, 0, c.roll); hero.body.position.y = c.heave; hero.spoiler.rotation.x = -c.brake * 0.55 - c.nk * 0.06;
    for (const w of hero.wheels) { if (w.front) w.steer.rotation.y = -c.steer * 0.30; w.spin.rotation.x = -((c.spin / w.R) % (Math.PI * 2)) * w.sign; w.steer.position.y = w.y0 + (c.ground ? 0 : -0.05) + (c.rough > 0.1 ? (Math.random() - 0.5) * 0.05 * c.rough : 0); const bl = c.v > 13; w.blur.visible = bl; w.sharp.visible = !bl; }
    U.uCarPos.value.copy(hero.root.position); U.uCarFwd.value.set(Math.sin(a), c.gp, -Math.cos(a)).normalize(); U.uCarRight.value.set(Math.cos(a), 0, Math.sin(a)); T.forward(c.s, hero.uniforms.uTrF.value); hero.uniforms.uTrR.value.set(Math.cos(T.heading(c.s)), 0, Math.sin(T.heading(c.s))); hero.uniforms.uCarSt.value.set(c.s, c.t);
    const L = U.uCarLight.value; L.x = c.brake; L.y = 1; L.z = c.nk; hero.uniforms.uHeat.value = clamp(c.nk + (c.shift > 0 ? 0.35 : 0)); hero.uniforms.uDirt.value = clamp(c.s / 3600);
    if (hero.flame) { hero.flame.visible = c.nk > 0.03 || c.shift > 0.09; hero.flame.material.uniforms.uK.value = Math.max(c.nk, c.shift > 0.09 ? 0.45 : 0); }
  }

  function update(dtReal) {
    dtReal = Math.min(dtReal, 0.066); G.ts = damp(G.ts, G.tsT, G.tsT < G.ts ? 14 : 5, dtReal); const dt = dtReal * G.ts; U.uTime.value += dt; G.T += dtReal; G.fade = damp(G.fade, G.fadeT, 5, dtReal);
    G.trauma = Math.max(0, G.trauma - dtReal * 1.15); G.shake = Math.max(0, G.shake - dtReal * 0.55); G.drops = Math.max(0, G.drops - dtReal * 0.42); G.comboT = Math.max(0, G.comboT - dt); U.uFront.value.z = G.shake + G.danger * 0.8 + (G.mode === 'title' ? 0 : 0.12);
    if (G.mode !== 'title') {
      if (G.mode === 'play') { G.time += dt; G.score += car.v * dt * 0.5; G.stats.top = Math.max(G.stats.top, car.v); while (G.cp < CP.length - 1 && car.s > CP[G.cp + 1]) { G.cp++; emit('checkpoint', { i: G.cp }); } }
      const n = Math.max(1, Math.ceil(dt / 0.0085)), h = dt / n; for (let i = 0; i < n; i++) { if (G.mode === 'fail') tumble(h); else { step(h); collide(h); } }
      chaseFront(dt); hz.update(dt, car); traffic.update(dt, car, G.front, hz.inHole, hz.blocked); fly(dt); events(dt);
      if (G.mode === 'intro' && car.s > -30) { G.mode = 'play'; view.set('chase'); G.front = Math.max(G.front, car.s - STAGES[G.stage].gap); emit('go', {}); }
      if (G.mode === 'play' && car.s > T.FINISH + 22) finish();
      if (G.mode === 'win') { if (car.s > 3700) { car.s -= 140; view.cut(); } if (G.T > 3 && !G.done) { G.done = true; emit('win', summary()); } }
      if (G.mode === 'fail' && G.T > 1.5 && !G.told) { G.told = true; emit('fail', { reason: G.reason, s: car.s }); }
      vfx(dt);
    }
    pose(dtReal); fx.update(dt); view.update(dt, dtReal);
  }
  function tumble(h) { const c = car; c.v *= Math.exp(-0.9 * h); c.s += c.v * h; c.t += c.vt * h * 0.4; c.vy -= GR * h; c.y += c.vy * h; if (G.reason === 'cokus') { c.vy = Math.max(c.vy, -20); c.tumble = Math.min(0.9, (c.tumble || 0) + h * 0.55); } else { c.tumble = Math.max(-1.2, (c.tumble || 0) - h * 0.75); const o = c.hole, e = o ? o.s + o.hs * 0.9 - 2.6 : 1e9; if (c.s > e) { c.s = e; if (c.v > 5) { G.trauma = 1; hitSparks(30, c.t, 0.5); emit('crash', { c: 32, big: true, label: 'cukur duvarı' }); } c.v = -2.5; } if (o) c.t = clamp(c.t, o.t - o.ht + 1.3, o.t + o.ht - 1.3); } }
  function finish() { G.mode = 'win'; G.T = 0; G.done = false; G.tsT = 0.55; view.set('win'); G.front = Math.max(G.front, T.FINISH - 26); G.trauma = 0.8; G.shake = 2; emit('finish', {}); for (let i = 0; i < 26; i++) { world(T.FINISH + 1 + Math.random() * 5, (Math.random() - 0.5) * 15, 7 + Math.random() * 6, P); const c = 0.6 + Math.random() * 0.5; fx.chunk(P.x, P.y, P.z, (Math.random() - 0.5) * 3, -2 - Math.random() * 3, (Math.random() - 0.5) * 3, 0.7 + Math.random() * 1.3, [0.42 * c, 0.37 * c, 0.30 * c], () => T.trackY(T.FINISH + 3) + Math.random() * 0.1, 30); } for (let i = 0; i < 34; i++) { world(T.FINISH + 2 + Math.random() * 8, (Math.random() - 0.5) * 15, Math.random() * 6, P); T.forward(T.FINISH, F); fx.smoke.add(P.x, P.y, P.z, F.x * (6 + Math.random() * 20), Math.random() * 3, F.z * (6 + Math.random() * 20), 3.4 + Math.random(), 2.4, 8, ...DUST, 0.5, 0, Math.random() * 0.5); } }
  function summary() { const st = G.stats, tb = Math.max(0, Math.round((92 - G.time) * 60)), total = Math.round(G.score + tb + (G.falls ? 0 : 2000)); G.score = total; const stars = 1 + (G.falls <= 1 ? 1 : 0) + (G.falls === 0 && G.time < 68 ? 1 : 0); return { stage: G.stage, time: G.time, score: total, top: st.top * 3.6, near: st.near, air: st.air, hits: st.hits, falls: G.falls, stars }; }

  const api = { G, car, input, view, hz, ev, knocked, flying, title, start, respawn, update, EVENTS, CP, fail, plan: busyPlan,
    retry: respawn, restart(stage = G.stage) { start(stage); } };
  return api;
}
