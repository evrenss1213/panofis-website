// Arayüz: göstergeler, yol şeridi haritası, mesajlar, menüler ve dokunmatik/klavye girişi
import { clamp } from './util.js';
import * as T from './track.js';
import { STAGES } from './stages.js';
import { EVENTS } from './game.js';

const $ = (id) => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const NAMES = ['Altın saat', 'Alacakaranlık', 'Gece', 'Fırtına'];
const SKY = ['linear-gradient(#4f6f98,#d9b27c 62%,#4a3b2c 62.500%)', 'linear-gradient(#2b2f5e,#d8683f 62%,#2b1c22 62.500%)', 'linear-gradient(#070b1a,#27304d 62%,#0a0b10 62.500%)', 'linear-gradient(#2c363f,#707f88 62%,#1b2023 62.500%)'];
const num = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;
const icon = (id, flip) => { const s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use'); u.setAttribute('href', '#' + id); s.append(u); if (flip) s.style.transform = 'scaleX(-1)'; return s; };

export function createUI({ game, audio, save, store, on }) {
  const { G, car, input } = game, body = document.body, cache = {}; let mode = 'load';
  const text = (id, v) => { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } };
  const cls = (id, c, v) => { const k = id + c; if (cache[k] !== v) { cache[k] = v; $(id).classList.toggle(c, v); } };
  const setMode = (m) => { mode = m; body.dataset.mode = m; if (m !== 'play') release(); };

  // ---- olay çizgisi
  const frac = (s) => clamp((s + 60) / (T.FINISH + 60)), ticks = $('ticks'), marks = EVENTS.map((e) => { const i = document.createElement('i'), t = document.createElement('span'); i.style.left = t.style.left = frac(e.s) * 100 + '%'; t.textContent = e.name; ticks.append(i, t); return { e, i, t }; });
  let lineW = 300; const measure = () => { lineW = $('line').clientWidth || 300; $('line').classList.toggle('all', lineW >= 460); };

  // ---- yol şeridi haritası
  const cv = $('map'), x = cv.getContext('2d'); let mapT = 0;
  function drawMap() {
    const W = 112, H = 300, s0 = car.s - 42, k = H / 250, Y = (s) => H - (s - s0) * k, X = (t) => W / 2 + t * 4.1; x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(11,11,12,.6)'; x.fillRect(X(-12.6), 0, X(12.6) - X(-12.6), H);
    x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(X(-7.6), 0, X(7.6) - X(-7.6), H); for (const c of T.CROSSINGS) if (Math.abs(c.s - car.s) < 260) x.fillRect(0, Y(c.s + 8), W, 16 * k);
    x.fillStyle = 'rgba(255,210,26,.8)'; for (let s = Math.ceil(s0 / 14) * 14; s < s0 + 250; s += 14) x.fillRect(W / 2 - 1.5, Y(s + 7), 3, 7 * k);
    for (const h of game.hz.list) { if (h.s < s0 - 20 || h.s > s0 + 270) continue; if (h.kind === 'hole') { x.fillStyle = h.on ? '#ff4127' : 'rgba(255,65,39,.38)'; const a = X(Math.max(-12.2, h.t - h.ht)), b = X(Math.min(12.6, h.t + h.ht)), c = Y(h.s + h.hs), d = Y(h.s - h.hs), j = 4; x.beginPath(); x.moveTo(a + j, c); x.lineTo((a + b) / 2, c + 3); x.lineTo(b - j, c); x.lineTo(b, (c + d) / 2); x.lineTo(b - j, d); x.lineTo((a + b) / 2, d - 3); x.lineTo(a + j, d); x.lineTo(a, (c + d) / 2); x.fill(); } else if (h.kind === 'zone' && h.on) { x.fillStyle = 'rgba(255,150,60,.4)'; x.fillRect(X(-7.6), Y(h.s + h.half), X(h.safe - 1.9) - X(-7.6), h.half * 2 * k); x.fillRect(X(h.safe + 1.9), Y(h.s + h.half), X(7.6) - X(h.safe + 1.9), h.half * 2 * k); } }
    const e = game.ev, bar = (s, a, b, l) => { x.fillStyle = '#ff4127'; x.fillRect(X(a), Y(s + l), X(b) - X(a), l * 2 * k); }; if (e.tram >= 0) bar(436, -4.4, 5.2, 3); if (e.gecit >= 0) bar(858, -12, 3.6, 2.5); if (e.yarik >= 0) { bar(1668, -12, 12, 20); x.fillStyle = '#ffd21a'; x.fillRect(X(-5), Y(1646), X(5) - X(-5), 24 * k); }
    x.fillStyle = '#7fd4ff'; for (const p of game.hz.picks) if (!p.got && p.s > s0 && p.s < s0 + 250) { x.beginPath(); x.arc(X(p.t), Y(p.s), 5, 0, 7); x.fill(); }
    x.fillStyle = '#fff'; for (const c of game.cars) if (c.state !== 'fall' && c.s > s0 && c.s < s0 + 250) x.fillRect(X(c.t) - 4, Y(c.s) - c.L * k / 2 - 1, 8, c.L * k + 2);
    const f = Y(G.front); if (f < H) { x.fillStyle = '#ff4127'; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 8; i++) x.lineTo((i / 8) * W, f + ((i * 7) % 3) * 4); x.lineTo(W, H); x.fill(); }
    x.fillStyle = '#ffd21a'; x.strokeStyle = '#0b0b0c'; x.lineWidth = 3; x.beginPath(); const cx = X(car.t), cy = Y(car.s); x.moveTo(cx, cy - 13); x.lineTo(cx + 9, cy + 9); x.lineTo(cx, cy + 4); x.lineTo(cx - 9, cy + 9); x.closePath(); x.stroke(); x.fill();
  }

  // ---- mesajlar
  let msgT = 0; const later = []; // süreler oyun saatine bağlı: mola verince mesaj da bekler
  function msg(t, act = '', dir = 0, sec = 2.3) { $('msgt').textContent = t; const b = $('msga'); b.textContent = ''; if (act) { if (dir < 0 || dir === 2) b.append(icon('i-left')); b.append(act); if (dir > 0) b.append(icon('i-left', true)); } $('msg').classList.add('on'); msgT = sec; }
  function toast(o) { const q = $('toast'); q.textContent = ''; const e = document.createElement('em'); e.textContent = '+' + o.n; q.append(o.label + ' ', e, o.combo > 1 ? ` ×${o.combo}` : ''); q.classList.remove('on'); void q.offsetWidth; q.classList.add('on'); }
  const clearMsg = () => { $('msg').classList.remove('on'); $('toast').classList.remove('on'); later.length = 0; msgT = 0; };

  // ---- giriş: serbest noktadan kaydırma, istenirse sol/sağ dokunma
  let pid = null, ax = 0, ay = 0; const taps = new Map(), keys = new Set(), stick = $('stick'), knob = stick.firstElementChild;
  function release() { pid = null; taps.clear(); keys.clear(); input.steer = 0; input.brake = input.nitro = false; stick.classList.remove('on'); $('nitro').classList.remove('on'); $('brake').classList.remove('on'); cache.nitroon = cache.brakeon = false; }
  const range = () => clamp(Math.min(innerWidth, innerHeight) * 0.17, 50, 84);
  function steerTo(px) { const r = range(); let d = px - ax; if (Math.abs(d) > r) { ax = px - Math.sign(d) * r; d = Math.sign(d) * r; } const u = d / r; input.steer = Math.sign(u) * Math.pow(Math.abs(u), 1.2); stick.style.transform = `translate(${ax}px,${ay}px)`; knob.style.transform = `translateX(${(d / r) * 52}px)`; }
  const axis = () => { if (taps.size) { let v = 0; for (const q of taps.values()) v = q; input.steer = v; } else if (pid === null) input.steer = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); };
  addEventListener('pointerdown', (e) => { audio.unlock(); if (mode !== 'play' || e.target.closest('button')) return; if (save.ctl === 'tap') { taps.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1); axis(); } else if (pid === null) { pid = e.pointerId; ax = e.clientX; ay = e.clientY; stick.classList.add('on'); steerTo(ax); } }, { passive: true });
  addEventListener('pointermove', (e) => { if (e.pointerId === pid) steerTo(e.clientX); }, { passive: true });
  const up = (e) => { if (e.pointerId === pid) { pid = null; input.steer = 0; stick.classList.remove('on'); } if (taps.delete(e.pointerId)) axis(); }; addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('touchend', () => audio.unlock(), { passive: true });
  for (const [id, k] of [['nitro', 'nitro'], ['brake', 'brake']]) { const b = $(id); let p = null; b.addEventListener('pointerdown', (e) => { e.preventDefault(); p = e.pointerId; try { b.setPointerCapture(p); } catch { /* yoksay */ } input[k] = true; cls(id, 'on', true); }); const off = (e) => { if (e.pointerId === p) { p = null; input[k] = false; cls(id, 'on', false); } }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off); }
  for (const t of ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, (e) => { if (!(e.target.closest && e.target.closest('button,#loadt')) && e.cancelable) e.preventDefault(); }, { passive: false });
  const KEY = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r' };
  addEventListener('keydown', (e) => { if (e.repeat) return; audio.unlock(); if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (mode === 'play') on.pause(); else if (mode === 'paused') on.resume(); return; } if (mode !== 'play') return; if (KEY[e.key]) { keys.add(KEY[e.key]); axis(); e.preventDefault(); } if (e.key === ' ' || e.key === 'Shift' || e.key === 'ArrowUp' || e.key === 'w') { input.nitro = true; e.preventDefault(); } if (e.key === 'ArrowDown' || e.key === 's') { input.brake = true; e.preventDefault(); } });
  addEventListener('keyup', (e) => { if (KEY[e.key]) { keys.delete(KEY[e.key]); axis(); } if (e.key === ' ' || e.key === 'Shift' || e.key === 'ArrowUp' || e.key === 'w') input.nitro = false; if (e.key === 'ArrowDown' || e.key === 's') input.brake = false; });

  // ---- menüler
  const click = (id, f) => $(id).addEventListener('click', () => { audio.unlock(); audio.play('ui'); f(); });
  const stages = $('stages'), chips = STAGES.map((s, i) => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.style.setProperty('--g', SKY[i]); const n = document.createElement('span'), st = document.createElement('div'); n.textContent = NAMES[i].replace('Alacak', 'Alaca\u00ADk'); st.className = 'st'; for (let k = 0; k < 3; k++) st.append(icon('i-star')); b.append(n, st); b.addEventListener('click', () => { audio.unlock(); audio.play('ui'); if (save.stage !== i) { save.stage = i; store(); refresh(); on.stage(i); } }); stages.append(b); return { b, st }; });
  function refresh() {
    chips.forEach(({ b, st }, i) => { b.setAttribute('aria-checked', String(i === save.stage)); const r = save.best[i]; [...st.children].forEach((q, k) => q.classList.toggle('y', !!r && k < r.stars)); b.setAttribute('aria-label', NAMES[i] + (r ? `, ${r.stars} yıldız, en iyi ${clock(r.time)}` : '')); });
    $('o-snd').lastElementChild.textContent = save.snd ? 'Açık' : 'Kapalı'; $('o-snd').setAttribute('aria-pressed', String(save.snd)); $('p-snd').textContent = save.snd ? 'Ses açık' : 'Ses kapalı'; $('o-ctl').lastElementChild.textContent = save.ctl === 'tap' ? 'Dokun' : 'Kaydır'; $('o-q').lastElementChild.textContent = { auto: 'Otomatik', high: 'Yüksek', low: 'Düşük' }[save.q];
    const r = save.best[save.stage]; $('note').textContent = r ? `En iyi: ${clock(r.time)}, ${num(r.score)} puan` : save.ctl === 'tap' ? 'Gaz otomatik. Ekranın soluna ya da sağına basarak sür.' : 'Gaz otomatik. Parmağını sağa sola kaydırarak sür.';
  }
  const sound = () => { save.snd = audio.toggle(!save.snd); store(); refresh(); };
  click('go', () => on.start(save.stage)); click('pause', () => on.pause()); click('p-go', () => on.resume()); click('p-cp', () => on.retry()); click('p-re', () => on.start(save.stage)); click('p-home', () => on.home()); click('f-go', () => on.retry()); click('f-re', () => on.start(save.stage)); click('f-home', () => on.home()); click('r-re', () => on.start(save.stage)); click('r-home', () => on.home());
  click('r-next', () => { save.stage = (save.stage + 1) % STAGES.length; store(); refresh(); on.stage(save.stage); on.start(save.stage); }); click('o-snd', sound); click('p-snd', sound); click('o-ctl', () => { save.ctl = save.ctl === 'tap' ? 'slide' : 'tap'; store(); refresh(); }); click('o-q', () => { save.q = { auto: 'high', high: 'low', low: 'auto' }[save.q]; store(); refresh(); on.quality(save.q); });

  return {
    get mode() { return mode; }, setMode, refresh, measure, msg, release, clearMsg, NAMES,
    progress(k, t) { document.querySelector('#bar i').style.transform = `scaleX(${k})`; if (t) $('loadt').textContent = t; },
    error(t) { setMode('load'); $('bar').hidden = true; $('loadt').textContent = t; },
    event(k, o) {
      if (k === 'hint') msg(o.text, o.act, o.dir); else if (k === 'bonus') toast(o); else if (k === 'checkpoint') { if (!save.seen) { save.seen = 1; store(); } msg('KONTROL NOKTASI', '', 0, 1.1); }
      else if (k === 'go') { if (!save.seen) { msg(save.ctl === 'tap' ? 'Sola ya da sağa bas' : 'Parmağını kaydır', 'DİREKSİYON', 2, 2.6); later.push({ t: 3.2, f: () => msg('Hızlanmak için basılı tut', 'NİTRO', 0, 2.2) }); } else msg('ŞEHİR ÇÖKÜYOR', 'KAÇ', 0, 1.3); }
    },
    pauseInfo() { $('p-info').textContent = `${NAMES[save.stage]}. Tünele ${num(Math.max(0, T.FINISH - car.s))} m kaldı.`; },
    failInfo(o) { $('f-why').textContent = o.reason === 'cokus' ? 'Çöküşe yakalandın' : 'Boşluğa düştün'; $('f-info').textContent = `Tünele ${num(Math.max(0, T.FINISH - o.s))} m kalmıştı.`; },
    result(r, best) {
      $('r-stage').textContent = NAMES[r.stage] + (best ? '. Yeni rekor!' : ''); $('r-time').textContent = clock(r.time); $('r-score').textContent = num(r.score); const rows = [['En yüksek hız', Math.round(r.top) + ' km/sa'], ['Kıl payı', String(r.near)], ['Düşüş', String(r.falls)]], dl = $('r-rows'); dl.textContent = ''; for (const [a, b] of rows) { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; d.append(t, v); dl.append(d); }
      const st = [...$('r-stars').children]; st.forEach((q) => q.classList.remove('y')); void $('r-stars').offsetWidth; st.forEach((q, i) => { if (i < r.stars) { q.classList.add('y'); setTimeout(() => audio.play('star', { i }), 250 + i * 220); } }); $('r-next').textContent = r.stage < STAGES.length - 1 ? `Sıradaki: ${NAMES[r.stage + 1]}` : 'Başa dön: Altın saat';
    },
    update(dt) {
      if (mode !== 'play') return; if (msgT > 0 && (msgT -= dt) <= 0) $('msg').classList.remove('on'); for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) later.splice(i, 1)[0].f(); const s = car.s; text('dist', num(Math.max(0, T.FINISH - s)) + ' m'); text('kmh', String(Math.round(Math.max(0, car.v) * 3.6))); text('gear', String(car.gear)); text('score', num(G.score)); const g = Math.max(0, Math.round(G.gap)); text('gapn', g > 999 ? '' : g + ' m'); cls('gap', 'hot', g < 38);
      const rp = Math.round(clamp(car.rpm) * 19) / 19; if (cache.rp !== rp) { cache.rp = rp; $('rpmf').style.clipPath = `inset(0 ${(1 - rp) * 100}% 0 0)`; } const nk = Math.round(car.nitro * 100); if (cache.nk !== nk) { cache.nk = nk; $('nk').style.strokeDasharray = `${nk} 100`; } cls('nitro', 'rdy', car.nitro > 0.25); 
      $('me').style.transform = `translateX(${(frac(s) * lineW).toFixed(1)}px)`; $('red').style.transform = `scaleX(${frac(G.front).toFixed(4)})`; let nx = null; for (const m of marks) { const p = s > m.e.s + 12; if (!p && !nx) nx = m; if (m.p !== p) { m.p = p; m.i.classList.toggle('past', p); m.t.classList.toggle('past', p); } } if (cache.nx !== nx) { cache.nx = nx; for (const m of marks) m.t.classList.toggle('next', m === nx); }
      mapT -= dt; if (mapT < 0) { mapT = 0.066; drawMap(); }
    },
  };
}
