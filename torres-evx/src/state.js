// Arabanın durumu. Her dokunuş burada harekete, sese ve ışığa dönüşür: kapılar, camlar, farlar, kontak, sürüş, şarj.
import { lin } from './materials.js';
import { AMBS } from './screens.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
export const EASE = { io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2), out: (t) => 1 - (1 - t) ** 3, in: (t) => t * t * (0.35 + 0.65 * t), lin: (t) => t, sine: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t), door: (t) => { const u = 1 - (1 - t) ** 2.6; return u + 0.035 * Math.sin(t * Math.PI) * Math.sin(t * 9); } };
const DOORS = ['dFL', 'dFR', 'dRL', 'dRR'], GL = { dFL: 'gFL', dFR: 'gFR', dRL: 'gRL', dRR: 'gRR' }, HN = { dFL: 'hFL', dFR: 'hFR', dRL: 'hRL', dRR: 'hRR' };
const G = 9.81, MASS = 2025, PMAX = 152200 * 0.9, R = 0.364, CAP = 130 / 3.6; // gösterim hız sınırı: 130 km/sa

export class Car {
  constructor(D, E, A) {
    this.D = D; this.E = E; this.A = A; this.T = {}; this.on = () => {}; this.time = 0; this.ev = [];
    this.p = Object.fromEntries(Object.keys(D.rig.def).map((k) => [k, 0])); // 0 kapalı … 1 açık
    Object.assign(this, { power: 0, boot: 0, gear: 'P', v: 0, gas: 0, brake: 0, acc: 0, pw: 0, steer: 0, steerT: 0, soc: 0.92, trip: 0, lights: 1, drl: 0, low: 0, high: 0, tail: 0, stop: 0, hazard: false, tl: false, tr: false, bt: 0, wiper: 0, wt: 0, wr: 0, dome: false, domeL: 0, autoDome: true, amb: 0, ambOn: true, ambL: 0, ambC: lin(AMBS[0][0]), locked: false, belt: false, charging: false, chg: 0, temp: [22, 21.5], fan: 2, ac: true, auto: true, heat: [0, 0], vol: 0.6, media: { st: 0, play: false }, mode: 1, regen: 2, tickOn: true, avas: true, scr: 0, shake: 0, pitch: 0, pitchV: 0, heave: 0, heaveV: 0, sweep: 1, hornOn: false, flow: 0, night: 0 });
    // her kemiğin bağlı olduğu ana parça (ışık açıklığı için)
    this.root = {}; for (const k in D.rig.def) { let r = k; while (D.rig.def[r].up !== undefined && D.rig.names[D.rig.def[r].up]) r = D.rig.names[D.rig.def[r].up]; this.root[k] = r; }
    this.wheelIds = new Set(['wFL', 'wFR', 'wRL', 'wRR', 'kFL', 'kFR'].map((k) => D.rig.def[k].id)); D.rig.skip = this.wheelIds;
  }
  // --- canlandırma
  to(k, v, d, e = 'io', done) { const c = k in this.p ? this.p : this; this.T[k] = { c, a: c[k], b: v, t: 0, d: Math.max(0.01, d), e: EASE[e], done }; }
  after(s, f) { this.ev.push({ t: this.time + s, f }); }
  anyOpen() { return DOORS.some((k) => this.p[k] > 0.02) || this.p.gate > 0.02; }
  // --- kapı, bagaj, kaput
  toggle(k, want) {
    const open = want ?? !(this.want?.[k]); (this.want ??= {}); if (this.want[k] === open && want !== undefined) return; if (open && this.v > 0.6 && k !== 'mir') { this.say('Araç durunca açılır.'); this.A.play('no'); return; } this.want[k] = open; const p = this.p, A = this.A, side = /R$/.test(k) && k !== 'gate' ? 1 : -1;
    if (DOORS.includes(k)) {
      if (open) { this.locked && this.lock(false, true); this.to(HN[k], 1, 0.12, 'out', () => this.to(HN[k], 0, 0.3)); A.play('doorOpen', { pan: side * 0.35 }); this.after(0.10, () => this.want[k] && this.to(k, 1, 1.05 * (1 - p[k] * 0.6), 'door')); if (this.power === 2) this.after(0.5, () => A.play('ajar')); }
      else { const d = 0.30 + 0.42 * p[k]; A.play('swing', { d, pan: side * 0.3 }); this.to(k, 0, d, 'in', () => { A.play('doorShut', { pan: side * 0.35 }); this.kick(side * 0.0022, 0.004); }); }
    } else if (k === 'gate') { if (open) { A.play('gateBeep'); this.after(0.25, () => A.play('gateMotor', { d: 2.9 })); this.after(0.35, () => this.want.gate && this.to('gate', 1, 2.7, 'sine')); this.after(0.2, () => A.play('latch')); } else { A.play('gateBeep'); const d = 0.6 + 2.2 * p.gate; A.play('gateMotor', { d: d + 0.5, up: false }); this.to('gate', 0, d, 'sine', () => { A.play('gateShut'); this.kick(0.0016, 0.004); }); } }
    else if (k === 'hood') { if (open) { A.play('hoodPop'); this.after(0.25, () => this.want.hood && this.to('hood', 1, 1.25, 'io')); } else { this.to('hood', 0, 0.35 + 0.55 * p.hood, 'in', () => { A.play('hoodShut'); this.kick(-0.0022, 0.005); }); } }
    else if (k === 'flap') { A.play(open ? 'flapOpen' : 'flapShut'); if (!open && this.charging) this.charge(false); this.to('flap', open ? 1 : 0, open ? 0.55 : 0.4, open ? 'out' : 'in'); }
    else if (k === 'mir') { A.play('mirror'); this.to('mL', open ? 1 : 0, 1.25, 'sine'); this.to('mR', open ? 1 : 0, 1.25, 'sine'); }
    else if (k === 'seatR') { A.play('seat'); if (open) this.to('shelf', 1, 0.6); this.to('seatR', open ? 1 : 0, 0.85, open ? 'in' : 'io', () => A.play(open ? 'seatDown' : 'seatLock')); if (!open) this.after(0.6, () => this.to('shelf', 0, 0.6)); }
    else if (k === 'shelf') { A.play('shelf'); this.to('shelf', open ? 1 : 0, 0.7); } else if (k === 'armL') { A.play(open ? 'latch' : 'lid'); this.to('armL', open ? 1 : 0, 0.45, open ? 'out' : 'in'); }
    this.on('kapak', k);
  }
  isOpen(k) { return !!this.want?.[k]; }
  allDoors(open) { DOORS.forEach((k, i) => this.after(i * 0.16, () => this.toggle(k, open))); }
  closeAll() { for (const k of [...DOORS, 'gate', 'hood', 'flap', 'armL']) if (this.isOpen(k)) this.toggle(k, false); }
  windows(open) { const o = open ?? !this.winWant; this.winWant = o; this.A.play('window', { d: 1.7 }); for (const k of DOORS) this.to(GL[k], o ? 1 : 0, 1.7, 'lin'); this.on('cam'); }
  window(k) { const g = GL[k]; const o = !(this.gWant?.[g] ?? this.p[g] > 0.5); (this.gWant ??= {})[g] = o; this.A.play('window', { d: 1.7 }); this.to(g, o ? 1 : 0, 1.7, 'lin'); this.on('cam'); }
  kick(roll, amp) { this.shake = 1; this.shakeR = roll; this.heaveV -= amp * 6; }
  // --- ışıklar
  setLights(i) { if (i === this.lights) return; const was = this.lights; this.lights = i; this.A.play('stalk'); if (i > 0 && !was) { this.sweep = 0; this.to('sweep', 1, 0.7, 'out'); } this.on('isik'); }
  indicator(s) { if (this.hazard) this.hazard = false; const cur = s === 'l' ? this.tl : this.tr; this.tl = s === 'l' ? !cur : false; this.tr = s === 'r' ? !cur : false; this.bt = 0; this.A.play('stalk'); this.on('isik'); }
  toggleHazard() { this.hazard = !this.hazard; this.tl = this.tr = false; this.bt = 0; this.A.play('button'); this.on('isik'); }
  setDome(v) { this.dome = v ?? !this.dome; this.A.play('button'); this.on('isik'); }
  ambient(i) { if (i < 0) this.ambOn = !this.ambOn; else { this.amb = i; this.ambOn = true; } this.A.play('tick'); this.on('ambiyans'); }
  lock(v, quiet) { this.locked = v; if (!quiet) this.A.play(v ? 'lock' : 'unlock'); this.flash = v ? 1 : 2; this.ft = 0; if (v) { this.closeAll(); this.winWant && this.windows(false); if (this.power) this.stopEngine(); } this.toggle('mir', v); if (!v) this.welcome(); this.on('kilit'); }
  welcome() { this.sweep = 0; this.wel = 4.5; this.to('sweep', 1, 1.3, 'io'); this.A.play('welcome'); this.ambL = 0; }
  // --- kontak
  startEngine() { if (this.power) return; this.power = 1; this.A.play('button'); this.after(0.12, () => this.A.play('start')); this.boot = 0; this.to('boot', 1, 2.9, 'lin', () => { this.power = 2; this.A.motor(true); this.A.play('ready'); this.on('kontak'); }); if (!this.lights) this.setLights(1); else { this.sweep = 0; this.to('sweep', 1, 1.0, 'io'); } this.on('kontak'); }
  stopEngine() { if (!this.power) return; if (this.v > 0.6) { this.say('Önce aracı durdurun.'); this.A.play('no'); return; } this.gear = 'P'; this.power = 0; this.gas = 0; this.tl = this.tr = false; this.A.motor(false); this.A.play('button'); this.after(0.1, () => this.A.play('stop')); this.to('boot', 0, 0.7, 'lin'); this.on('kontak'); }
  power_() { this.power ? this.stopEngine() : this.startEngine(); }
  setGear(g) { if (g === this.gear) return; if (this.power !== 2) { this.say('Önce aracı çalıştırın.'); this.A.play('no'); return; } if (g !== 'N' && this.v > 1 && g !== (this.dir < 0 ? 'R' : 'D')) { this.say('Vites için önce durun.'); this.A.play('no'); return; } if (g !== 'P' && this.anyOpen()) { this.closeAll(); this.say('Kapılar kapatılıyor.'); } if (this.charging) this.charge(false); this.gear = g; this.dir = g === 'R' ? -1 : 1; this.A.play('gear'); this.A.reverse(g === 'R'); this.on('vites'); }
  // sürüş bitince: yumuşakça dur, P'ye al
  halt() { this.gas = 0; this.steerT = 0; if (this.v > 0.05) this.halting = true; else if (this.gear !== 'P') { this.gear = 'P'; this.A.reverse(false); } this.on('vites'); }
  wiperNext() { this.wiper = (this.wiper + 1) % 3; if (this.wiper) this.wt = 0; this.A.play('stalk'); this.on('silecek'); }
  horn(v) { if (v === undefined) { this.A.play('horn'); return; } this.A.horn(v); }
  // --- şarj
  charge(v) { const o = v ?? !this.charging; if (o === this.charging) return; if (o && this.gear !== 'P') { this.say('Şarj için P vitesine alın.'); this.A.play('no'); return; } if (o) { if (!this.isOpen('flap')) this.toggle('flap', true); this.after(0.7, () => { this.charging = true; this.A.play('plug'); this.after(0.7, () => this.charging && this.A.play('charge')); this.on('sarj'); }); if (this.soc > 0.78) this.soc = 0.10; } else { this.charging = false; this.A.play('unplug'); this.on('sarj'); } }
  kwNow() { const s = this.soc * 100; return Math.round(s < 50 ? 118 : s < 80 ? lerp(112, 48, (s - 50) / 30) : lerp(40, 8, (s - 80) / 20)); }
  leftMin() { let m = 0; for (let s = this.soc * 100; s < 80; s += 1) m += 0.806 / Math.max(8, s < 50 ? 118 : lerp(112, 48, (s - 50) / 30)) * 60; return Math.max(0, Math.round(m)); }
  say(t) { this.on('mesaj', t); }
  // --- her kare: true dönerse görüntü değişti
  update(dt) {
    this.time += dt; let ch = false; if (this.ev.length) { const now = this.ev.filter((e) => e.t <= this.time); if (now.length) { this.ev = this.ev.filter((e) => e.t > this.time); for (const e of now) e.f(); ch = true; } }
    for (const k in this.T) { const a = this.T[k]; a.t += dt; const u = Math.min(1, a.t / a.d); a.c[k] = a.a + (a.b - a.a) * a.e(u); if (u >= 1) { a.c[k] = a.b; if (this.T[k] === a) delete this.T[k]; a.done?.(); } ch = true; }
    const p = this.p, E = this.E, night = this.night, near = (k, v, r) => { const d = v - this[k]; if (Math.abs(d) < 0.002) { if (this[k] !== v) { this[k] = v; ch = true; } } else { this[k] += d * Math.min(1, dt * r); ch = true; } };
    if (this.halting) { this.gas = 0; this.brake = 0.7; if (this.v < 0.05) { this.halting = false; this.brake = 0; this.v = 0; this.gear = 'P'; this.A.reverse(false); this.on('vites'); } }
    // sürüş
    const drv = this.power === 2 && (this.gear === 'D' || this.gear === 'R'), gas = drv ? this.gas : 0; let a = 0, F = 0;
    if (this.v > 0 || gas > 0) {
      const eco = [0.72, 0.88, 1][this.mode], lim = this.gear === 'R' ? 20 / 3.6 : CAP; F = gas * eco > 0.01 && this.v < lim ? Math.min(MASS * 4.32, PMAX / Math.max(1, this.v)) * gas ** 1.25 * (gas > 0.97 ? 1 : eco) : 0; const drag = 0.5 * 1.2 * 0.83 * this.v * this.v + (this.v > 0.05 ? 0.011 * MASS * G : 0); let reg = 0; if (gas < 0.02 && this.gear !== 'N') reg = [0, 0.5, 0.95, 1.6][this.regen] * MASS * clamp(this.v / 3); const br = this.brake * 7.8 * MASS; a = (F - drag - reg - br) / MASS; if (this.gear === 'P') a = -8;
      this.v = Math.max(0, this.v + a * dt); if (this.v < 0.06 && gas < 0.02) this.v = 0; this.pw = F > 0 ? F * this.v / 0.9 / 152200 : -Math.min(1, (reg + Math.min(br, 3 * MASS)) * this.v * 0.75 / 70000); const s = this.v * dt; this.trip += s / 1000; this.soc = clamp(this.soc - this.pw * (this.pw > 0 ? 152.2 : 70) * dt / 3600 / 80.6, 0.02, 1); const w = this.dir < 0 ? -s / R : s / R; for (const k of ['wFL', 'wFR', 'wRL', 'wRR']) p[k] = (p[k] + w) % (Math.PI * 2); this.flow += s * (this.dir < 0 ? -1 : 1); ch = true;
    } else if (this.pw) { this.pw = 0; ch = true; }
    this.acc += (a - this.acc) * Math.min(1, dt * 9); if (this.v === 0 && Math.abs(this.acc) < 0.02) this.acc = 0;
    if (this.steerT !== this.steer) { const d = this.steerT - this.steer; this.steer = Math.abs(d) < 0.0015 ? this.steerT : this.steer + d * Math.min(1, dt * 14); ch = true; } p.steer = this.steer; p.kFL = p.kFR = this.steer * lerp(1, 0.25, clamp(this.v / 22));
    // gövde salınımı (yaylar)
    { const tp = clamp(-this.acc * this.dirS() * 0.0022, -0.016, 0.014), pf = (tp - this.pitch) * 95 - this.pitchV * 11; this.pitchV += pf * dt; this.pitch += this.pitchV * dt; const hf = -this.heave * 130 - this.heaveV * 10; this.heaveV += hf * dt; this.heave += this.heaveV * dt; if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2.2); ch = true; } if (Math.abs(this.pitchV) + Math.abs(this.heaveV) > 2e-4 || Math.abs(this.pitch - tp) > 1e-4) ch = true; else if (tp === 0) { this.pitch = this.heave = this.pitchV = this.heaveV = 0; } }
    // silecek: iki hız, park konumu
    if (this.wiper || this.wt > 0) { const per = this.wiper === 2 ? 0.95 : 1.45, before = this.wt; this.wt += dt / per; if (before < 0.02 || Math.floor(this.wt * 2) !== Math.floor(before * 2)) this.A.play('wipe', { d: per * 0.42 }); if (this.wt >= 1) this.wt = this.wiper ? this.wt - 1 : 0; const k = 0.5 - 0.5 * Math.cos(this.wt * Math.PI * 2); p.wipA = p.wipB = k; ch = true; } if (this.wrT > 0) { this.wrT = Math.max(0, this.wrT - dt); p.wipR = 0.5 - 0.5 * Math.cos((this.wrT / 1.5 % 1) * Math.PI * 2); ch = true; }
    // sinyal ritmi
    let L = 0, Rr = 0; if (this.tl || this.tr || this.hazard) { const b0 = this.bt; this.bt += dt; const c = this.bt % 0.74; if (Math.floor(this.bt / 0.37) !== Math.floor(b0 / 0.37) || b0 === 0) this.A.play(c < 0.37 ? 'blinkOn' : 'blinkOff'); const s = c < 0.37 ? clamp(c / 0.2) : 0; if (this.tl || this.hazard) L = s; if (this.tr || this.hazard) Rr = s; ch = true; }
    if (this.flash) { this.ft += dt; const c = this.ft % 0.5; L = Rr = c < 0.25 ? 1 : 0; if (this.ft > this.flash * 0.5) this.flash = 0; ch = true; } this.blink = (this.bt % 0.74) < 0.37;
    if (this.wel > 0) { this.wel -= dt; if (this.wel <= 0) ch = true; } if (this.charging) { this.soc = Math.min(1, this.soc + this.kwNow() / 80.6 / 3600 * dt * 90); if (this.soc >= 1) this.charge(false); ch = true; }
    // ışık düzeyleri
    const lit = this.power > 0 || this.wel > 0; near('drl', this.lights >= 1 && (lit || this.lights >= 2 || this.showDrl) ? 1 : 0, 9); near('low', this.lights >= 2 ? 1 : 0, 12); near('high', this.lights >= 3 ? 1 : 0, 14); near('tail', this.lights >= 2 || (this.lights >= 1 && lit) ? 1 : 0, 9); near('stop', this.brake > 0.02 || (this.power && this.acc < -1.2 && this.v > 0.5) ? 1 : 0, 26); near('scr', this.boot > 0.1 ? 1 : 0, 6);
    const door = this.autoDome && (this.anyOpen()) ? 1 : 0; near('domeL', this.dome || door ? 1 : 0, 4.5); near('ambL', this.ambOn && (this.power || this.wel > 0 || door || this.showAmb) ? 1 : 0, 3); const tc = lin(AMBS[this.amb][0]); for (let i = 0; i < 3; i++) { const d = tc[i] - this.ambC[i]; if (Math.abs(d) > 0.004) { this.ambC[i] += d * Math.min(1, dt * 6); ch = true; } }
    if (ch || this.L_ !== L || this.R_ !== Rr) { this.L_ = L; this.R_ = Rr; this.apply(L, Rr); ch = true; } return ch;
  }
  dirS() { return this.dir < 0 ? -1 : 1; }
  // --- durumu görüntü motoruna yaz
  apply(L = 0, Rr = 0) {
    const { D, E, p } = this, rig = D.rig, U = E.U; Object.assign(rig.pose, p); const sh = this.shake > 0 ? Math.sin(this.shake * 26) * this.shake * this.shake : 0; rig.body = { pitch: this.pitch, y: this.heave, roll: sh * (this.shakeR || 0) }; rig.update(); for (const k in rig.def) rig.data[rig.def[k].id * 16 + 3] = clamp(p[this.root[k]] || 0);
    const o = [p.dFL, p.dFR, p.dRL, p.dRR, p.gate, p.hood, p.flap].map((v) => clamp(v)); U.op.value.set(o); U.eLit.value.z = Math.min(1, (o[0] + o[1] + o[2] + o[3]) / 4 * 0.8 + o[4] * 0.2); U.cOp.value.set(o[0], o[1], o[2], o[3]);
    const n = this.night, k = lerp(1, 0.55, n), e = (m, g, r, gg, b, a) => E.emit(m, g, r, gg, b, a), d = this.drl * k, sw = this.sweep < 1 ? this.sweep * 1.05 : 1, amb = [9.5 * k, 3.1 * k, 0.18 * k];
    e('drl', 0, 8.5 * d, 8.9 * d, 9.6 * d, sw); for (const [g, s] of [[2, L], [3, Rr]]) { const on = (g === 2 ? this.tl : this.tr) || this.hazard || this.flash; if (on) e('drl', g, amb[0] * s, amb[1] * s, amb[2] * s, s < 1 ? s : 1); else e('drl', g, 8.5 * d, 8.9 * d, 9.6 * d, sw); }
    const lo = this.low * k * 34, hi = this.high * k * 44; e('led', 0, lo * 0.94, lo * 0.97, lo); e('bulb', 0, hi * 0.95, hi * 0.98, hi);
    const t = this.tail * 1.5 * k, s = this.stop * 5.5 * k, tl = t + s; for (const g of [0, 1]) e('tail', g, tl, tl * 0.022, tl * 0.016); for (const g of [2, 3]) e('tail', g, tl, tl * 0.022, tl * 0.016); e('tail', 6, s * 1.3, s * 0.03, s * 0.02); for (const [g, v] of [[3, L], [2, Rr], [9, L], [10, Rr]]) e('turn', g, amb[0] * v * 0.8, amb[1] * v * 0.8, amb[2] * v * 0.8); e('bulb', 6, 2.2 * this.tail * k, 2.2 * this.tail * k, 2.1 * this.tail * k);
    const c = this.ambC, al = this.ambL * lerp(1.1, 0.8, n); for (const g of [0, 2, 3, 4, 5]) e('ambient', g, c[0] * al * 2.2 + 0.0, c[1] * al * 2.2, c[2] * al * 2.2); const cg = this.charging ? 0.55 + 0.45 * Math.sin(this.time * 3) : p.flap > 0.1 ? 0.5 : 0; e('ambient', 30, 0.1 * cg, 2.4 * cg, 0.9 * cg);
    e('bulb', 20, 7 * this.domeL * k, 6.2 * this.domeL * k, 5.1 * this.domeL * k); const ic = clamp(this.boot * 4) * lerp(0.5, 0.32, n); for (const g of [0, 2, 3, 4, 5, 17, 40, 41, 42]) e('text', g, ic, ic * 1.02, ic * 1.05); for (const g of [40, 41, 42]) e('chrome', g, 0, 0, 0);
    const da = 16 * this.ambL; U.lA.value.set(c[0] * da, c[1] * da, c[2] * da); const dd = 26 * this.domeL; U.lD.value.set(dd, dd * 0.88, dd * 0.72); const ds = 10 * clamp(this.boot * 1.5); U.lS.value.set(ds * 0.45, ds * 0.7, ds); U.cAmb.value.set(c[0], c[1], c[2]).multiplyScalar(0.020 * this.ambL); const sb = lerp(1.5, 0.75, n); U.uScr.value.x = sb * (this.boot > 0 ? 1 : 0); U.uScr.value.y = sb * (this.boot > 0 ? 1 : 0);
    E.UB.uHead.value.set(this.low * (1 + this.high * 0.8), this.drl, this.tail * 0.5 + this.stop * 1.4, 0); E.UB.uTurn.value.set(L, Rr, 0, 0); const run = this.v > 0.05 ? 1 : this.driveView ? 1 : 0; U.eSky.value.y = run; U.eSky.value.z = this.flow; E.dirty();
  }
  // ekranlara giden özet
  snap() { const d = new Date(), p = this.p; return { boot: this.boot, speed: this.v * 3.6, accel: clamp(this.pw, -1, 1), gear: this.gear, soc: this.soc, range: Math.round(this.soc * 503), tl: this.tl || this.hazard, tr: this.tr || this.hazard, blink: this.blink, power: this.power, lights: this.power ? this.lights : 0, belt: this.belt, clock: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), charging: this.charging, kw: this.kwNow(), left: this.leftMin(), dFL: p.dFL, dFR: p.dFR, dRL: p.dRL, dRR: p.dRR, gate: p.gate, hood: p.hood, flap: p.flap, win: p.gFL, mir: p.mL, wiper: this.wiper, dome: this.dome, hazard: this.hazard, amb: this.amb, ambOn: this.ambOn, temp: this.temp, fan: this.fan, ac: this.ac, auto: this.auto, heat: this.heat, vol: this.vol, media: this.media, mode: this.mode, regen: this.regen, tickOn: this.tickOn, avas: this.avas, autoDome: this.autoDome, steer: this.steer, time: this.time, trip: this.trip, level: this.A.level?.() || 0 }; }
}
