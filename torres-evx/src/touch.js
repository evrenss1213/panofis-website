// Dokunma: ekrandaki noktadan arabanın parçasına, parçadan harekete.
const DOORS = ['dFL', 'dFR', 'dRL', 'dRR'], CS = [1.955, 1.036, 0.362]; // direksiyon göbeği
// kabindeki düğmelerin yerleri (m): ad, x, y, z, yarıçap
const PTS = [['start', 1.784, 0.883, 0.198, 0.026], ['hazard', 1.785, 0.884, 0, 0.022], ['tempL', 1.830, 0.842, 0.069, 0.027], ['fan', 1.830, 0.842, 0, 0.027], ['tempR', 1.830, 0.842, -0.069, 0.027], ['heatL', 1.853, 0.812, 0.081, 0.013], ['vent', 1.853, 0.812, 0.057, 0.012], ['defF', 1.853, 0.812, 0.035, 0.012], ['defR', 1.853, 0.812, 0.011, 0.012], ['recirc', 1.853, 0.812, -0.011, 0.012], ['fanDn', 1.853, 0.812, -0.034, 0.012], ['fanUp', 1.853, 0.812, -0.058, 0.012], ['heatR', 1.853, 0.812, -0.081, 0.013],
  ['auto', 1.815, 0.835, 0.035, 0.013], ['ac', 1.815, 0.835, -0.035, 0.013], ['gear', 2.105, 0.811, 0.066, 0.05], ['park', 2.187, 0.823, 0.041, 0.016], ['hold', 2.187, 0.823, 0.073, 0.016], ['pad', 1.918, 0.791, 0.048, 0.05], ['pad', 1.918, 0.791, -0.048, 0.05], ['usb', 2.631, 0.678, 0, 0.04], ['sos', 2.075, 1.545, 0, 0.02], ['dome', 2.04, 1.55, 0.07, 0.04], ['dome', 2.04, 1.55, -0.07, 0.04], ['stalkL', 1.898, 1.038, 0.505, 0.06], ['stalkW', 1.898, 1.038, 0.219, 0.06]];
const SPT = [['call', 1.062, 0.458], ['voice', 1.062, 0.485], ['src', 1.036, 0.459], ['mute', 1.036, 0.496], ['volUp', 1.036, 0.450], ['mode', 0.986, 0.464], ['cruise', 1.062, 0.266], ['lane', 1.062, 0.238], ['cruise', 1.036, 0.265], ['cruise', 1.036, 0.228], ['cam', 0.986, 0.260]];
const DPT = [['w0', 1.804, 0.944, 0.758], ['w1', 1.804, 0.944, 0.732], ['w2', 1.846, 0.946, 0.758], ['w3', 1.846, 0.946, 0.732], ['lk', 1.758, 0.942, 0.758], ['ul', 1.758, 0.942, 0.732], ['mi', 1.724, 0.940, 0.745]];

export function createTouch({ D, E, car, view, scr, A, C, go }) {
  const mats = Object.fromEntries(Object.entries(D.meta.mat).map(([k, v]) => [v, k])), name = (b) => D.rig.names[b] || '', say = (t) => car.say(t), cap = (v, a, b) => Math.min(b, Math.max(a, v));
  const pick = (x, y) => { const [o, d] = view.ray(x, y), ins = view.in_(); return D.pick(o, d, (r) => r.mesh?.visible && !(ins && r.set === 2), (m) => (mats[m] === 'gWind' && !ins && car.p.hood > 0.4)); };
  const ppm = (t) => view.h / (2 * Math.tan(view.fov * Math.PI / 360) * Math.max(0.05, t)); // bu uzaklıkta 1 metre kaç piksel
  const near = (L, p, k, r0) => { let b = null, bd = 1e9; for (const q of L) { const d = q.length > 4 ? Math.hypot(p[0] - q[1], p[1] - q[2], p[2] - q[3]) : q.length === 4 ? Math.hypot(p[0] - q[1], p[1] - q[2], Math.abs(p[2]) - q[3]) : Math.hypot(p[1] - q[1], p[2] - q[2]); if (d < Math.max(q[4] ?? r0, 15 / k) && d < bd) { bd = d; b = q[0]; } } return b; };
  const seatOf = (w) => (w[0] < 2.72 ? (w[2] > 0 ? 'surucu' : 'yolcu') : 'arka');
  const lights = () => car.setLights((car.lights + 1) % 4);

  function outside(h) {
    const n = name(h.bone), rt = car.root[n] || n, m = mats[h.mat], w = h.w;
    if (h.set >= 3 || /^[wk][FR][LR]$/.test(n)) { if (view.spot === 'jant') go.wheel(); else { view.go('jant', { y: w[2] > 0 ? 68 : -68 }); go.side(w[2] > 0 ? 1 : -1); go.tip('Janta dokun, değiştir.'); } return; }
    if (n === 'mL' || n === 'mR') return car.toggle('mir'); if (n[0] === 'w' && n[1] === 'i') { if (n === 'wipR') { car.wrT = 1.5; A.play('wipe', { d: 0.7 }); } else car.wiperNext(); return; }
    if (h.set === 1 && !DOORS.includes(rt)) { if (rt === 'gate') return car.toggle('gate'); if (w[0] > 3.45) return car.toggle(n === 'shelf' ? 'shelf' : 'seatR'); return go.seat(seatOf(w)); }
    if (DOORS.includes(rt)) { if (m === 'gSide' && /^g/.test(n)) return car.window(rt); return car.toggle(rt); }
    if (rt === 'gate') { if (['tail', 'turn', 'redin', 'gTail', 'reflector'].includes(m)) return brake(); return car.toggle('gate'); } if (rt === 'hood') return car.toggle('hood'); if (rt === 'flap') return car.toggle('flap');
    if (h.set === 2 || n === 'frunk') return car.toggle('hood'); if (['lens', 'led', 'bulb', 'drl', 'housing', 'gLamp'].includes(m) && w[0] < 1.1) return lights(); if (['tail', 'turn', 'redin', 'gTail', 'reflector'].includes(m)) return brake(); if (m === 'gWind') return go.seat('surucu'); if (m === 'gRoof') return go.seat('tavan'); if (m === 'gBack') return car.toggle('gate');
    if (w[0] > 0.98 && w[0] < 1.32 && w[1] > 0.78 && w[1] < 1.06 && w[2] > 0.8) return car.toggle('flap'); A.play('body');
  }
  const brake = () => { if (car.v > 0) return; car.brake = 1; A.play('pedal'); clearTimeout(brake.t); brake.t = setTimeout(() => { car.brake = 0; }, 900); };

  const ACT = { start: () => car.power_(), hazard: () => car.toggleHazard(), tempL: () => C.temp(0, 0.5), tempR: () => C.temp(1, 0.5), fan: () => C.fan(car.fan >= 8 ? -8 : 1), heatL: () => C.heat(0), heatR: () => C.heat(1), vent: () => { A.play('button'); say('Koltuk havalandırma'); }, defF: () => { car.fan = 6; car.auto = false; A.play('button'); A.fan(car.power ? 6 : 0); say('Ön cam buğu çözme'); car.on('kabin'); }, defR: () => { A.play('button'); say('Arka cam ısıtma'); }, recirc: () => { A.play('button'); say('İç hava dolaşımı'); }, fanDn: () => C.fan(-1), fanUp: () => C.fan(1), auto: () => C.auto(), ac: () => C.ac(),
    gear: () => { if (car.power !== 2) return car.setGear('D'); const L = ['P', 'R', 'N', 'D']; car.setGear(car.gear === 'P' ? 'D' : car.v > 0.6 ? car.gear : L[(L.indexOf(car.gear) + 1) % 4]); }, park: () => { A.play('button'); say('Elektronik park freni'); }, hold: () => { A.play('button'); say('Auto Hold'); }, pad: () => { A.play('charge'); say('Kablosuz telefon şarjı: iki telefon yan yana'); }, usb: () => { A.play('button'); say('Arka USB-C girişleri'); }, sos: () => { A.play('button'); say('Acil çağrı düğmesi'); }, dome: () => car.setDome(), stalkL: lights, stalkW: () => car.wiperNext(),
    call: () => say('Telefon'), voice: () => say('Sesli komut'), src: () => C.media('ileri'), mute: () => { C.volume(car.vol > 0 ? -1 : 0.6); }, volUp: () => C.volume(0.1), mode: () => { C.mode((car.mode + 1) % 3); say('Sürüş modu: ' + ['Eko', 'Konfor', 'Spor'][car.mode]); }, cruise: () => { A.play('button'); say('Hız sabitleyici'); }, lane: () => { A.play('button'); say('Şerit takip desteği'); }, cam: () => { scr.go('kamera'); go.seat('ekran'); } };

  function inside(h) {
    const n = name(h.bone), rt = car.root[n] || n, m = mats[h.mat], k = ppm(h.t), p = h.p;
    if (m === 'screen') { const wide = k * 0.292; if (wide < 330) return go.seat('ekran'); if (car.boot < 0.6) { say('Ekran için aracı çalıştır.'); A.play('no'); return; } if (scr.tap(h.uv[0], 1 - h.uv[1])) car.poke = true; return; } if (m === 'cluster') return view.seat === 'ekran' ? go.seat('surucu') : A.play('tick');
    if (n === 'steer') { const r = Math.hypot(p[0] - CS[0], p[1] - CS[1], p[2] - CS[2]); const q = near(SPT, p, k, 0.014); if (q && r > 0.06) return ACT[q](); if (r < 0.11) { car.horn(); } return; }
    if (DOORS.includes(rt)) { if (m === 'gSide') return car.window(rt); if (h.grp >= 23 && h.grp <= 26) return car.toggle(rt); const L = p[2] > 0; if (p[0] > 2.5) { if (Math.hypot(p[0] - 2.734, p[1] - 0.965) < Math.max(0.03, 15 / k)) return car.window(rt); } else { const q = near(DPT, p, k, 0.014); if (q) return { w0: () => car.window(L ? 'dFL' : 'dFR'), w1: () => car.window('dFR'), w2: () => car.window(L ? 'dRL' : 'dRR'), w3: () => car.window('dRR'), lk: () => { A.play('lock'); say('Kapılar kilitli'); }, ul: () => { A.play('unlock'); say('Kapılar açık'); }, mi: () => car.toggle('mir') }[q](); } if (car.isOpen(rt)) return car.toggle(rt, false); A.play('soft'); return; }
    const con = p[0] > 1.76 && p[0] < 2.26 && Math.abs(p[2]) < 0.125 && p[1] < 0.93, q = near(PTS, p, k); if (q === 'start' || q === 'hazard' || q === 'gear' || q === 'dome' || q === 'sos' || q === 'usb') return ACT[q](); if (con && k * 0.024 < 15 && view.seat !== 'konsol') return go.seat('konsol'); if (q) return ACT[q]();
    if (n === 'armL') return car.toggle('armL'); if (m === 'gRoof') return view.seat === 'tavan' ? go.seat('arka') : go.seat('tavan'); if (m === 'gWind') { C.wiper(); return; } if (m === 'mirror') return A.play('tick'); if (h.w[0] > 3.6 && n !== 'seatR') return; if (n === 'seatR') return view.seat === 'arka' || view.seat === 'tavan' ? A.play('soft') : go.seat('arka');
    if (['leather', 'leather2', 'knit', 'belt'].includes(m) && p[0] > 1.95 && p[1] < 1.35) { if (m === 'belt') { C.set('belt'); say(car.belt ? 'Kemer takıldı' : 'Kemer çözüldü'); return; } const s = seatOf(h.w); if (s !== view.seat) return go.seat(s); } A.play('soft');
  }
  return {
    pick, act: ACT,
    tap(x, y) { if (view.busy) return; const h = pick(x, y); if (!h) return; view.in_() ? inside(h) : outside(h); },
    // sürükleyerek çevrilenler: direksiyon, klima topuzları
    grab(x, y) {
      if (view.busy || !view.in_()) return null; const h = pick(x, y); if (!h) return null; const n = name(h.bone), k = ppm(h.t);
      if (n === 'steer') { const r = Math.hypot(h.p[0] - CS[0], h.p[1] - CS[1], h.p[2] - CS[2]); if (r < 0.115) return null; const c = view.project(CS); let a = Math.atan2(y - c.y, x - c.x), s = car.steerT; return { move(X, Y) { const b = Math.atan2(Y - c.y, X - c.x); let d = b - a; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; a = b; s = cap(s - d / (460 * Math.PI / 180), -1, 1); car.steerT = s; } }; }
      const q = near(PTS, h.p, k); if (['tempL', 'fan', 'tempR'].includes(q) && (view.seat === 'konsol' || k * 0.024 > 15)) { let acc = 0; return { tap: () => ACT[q](), move(X, Y, dx, dy) { acc += dx - dy; while (Math.abs(acc) > 16) { const s = Math.sign(acc); acc -= 16 * s; if (q === 'fan') C.fan(s); else C.temp(q === 'tempL' ? 0 : 1, 0.5 * s); } } }; } return null;
    },
  };
}
