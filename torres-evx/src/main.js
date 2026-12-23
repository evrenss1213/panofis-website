// Galeri: yükleme, karşılama, kamera ve araba arasındaki akış, kare döngüsü, fotoğraf.
import { Engine, SCENES } from './engine.js';
import { CarData, fetchJSON } from './car.js';
import { Car } from './state.js';
import { View } from './view.js';
import { Screens } from './screens.js';
import { createAudio } from './audio.js';
import { createControls } from './controls.js';
import { createTouch } from './touch.js';
import { createUI, svg } from './ui.js';

const $ = (s) => document.querySelector(s), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), store = { get(k) { try { return JSON.parse(localStorage.getItem('evx.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('evx.' + k, JSON.stringify(v)); } catch { /* kayıt yoksa sorun değil */ } } };
const DATA = [['data/govde.json', 2.3e6], ['data/kabin.json', 2.9e6]], canvas = $('#c'), stage = $('#stage'), body = document.body, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fail = (t) => { body.classList.add('fail'); $('#introText').textContent = t; $('#load').hidden = true; $('#bOpen').hidden = true; $('#bTekOnly').hidden = false; };
$('#bTekOnly').addEventListener('click', () => { body.classList.add('in'); body.dataset.tab = 'teknik'; $('#tek').hidden = false; $('#intro').hidden = true; });

async function start() {
  let E; try { if (!document.createElement('canvas').getContext('webgl2')) throw new Error('webgl2'); E = new Engine(canvas); } catch (e) { fail('Bu tarayıcı üç boyutlu görüntüyü açamıyor. Teknik bilgileri yine de okuyabilirsin.'); return; }
  const got = DATA.map(() => 0), bar = $('#loadBar'), pct = $('#loadPct'), sum = DATA.reduce((s, d) => s + d[1], 0), show = () => { const k = got.reduce((a, b) => a + b, 0) / sum; bar.style.transform = `scaleX(${k.toFixed(3)})`; pct.textContent = `%${Math.round(k * 100)}`; };
  let J; try { J = await Promise.all(DATA.map(([u, n], i) => fetchJSON(u, n, (v) => { got[i] = v; show(); }))); } catch (e) { fail('Araba dosyaları indirilemedi. Bağlantını kontrol edip sayfayı yenile.'); return; }
  const D = new CarData(); await D.add(J[0]); await D.add(J[1], D.meta); J = null; E.setCar(D);
  const A = createAudio(), car = new Car(D, E, A), view = new View(E, canvas), scr = new Screens(), C = createControls(car, A, E, scr); E.U.tClu.value = scr.a.t; E.U.tScr.value = scr.b.t;
  const S = { scene: 'gece', from: 'gece', st: 1, sd: 1, expo: 1, side: 1, gas: 0, brk: 0, run: true, t0: 0, t100: 0, best: '', shot: false, mov: 1.5, cap: 2, rim18: 0 };

  // --- uygulama: sekme, bakış, renk, sahne
  const app = {
    trimI: 0, tab(t) {
      const was = ui.tab; if (t === was) { if (t === 'dis' && view.spot !== 'genel') app.outside('genel'); return; } if (was === 'surus') { car.halt(); app.flow(false); } $('#tek').hidden = t !== 'teknik'; hud.hidden = t !== 'surus'; ui.setTab(t);
      if (t === 'dis') { if (view.mode === 'ic' || view.spot !== 'genel') app.outside('genel'); } else if (t === 'ic') { if (view.mode !== 'ic') app.seat('surucu'); } else if (t === 'surus') { car.closeAll(); app.flow(true); if (view.mode !== 'ic') view.go('genel', { y: 58, p: 7 }); if (!car.power) ui.say('Çalıştır, D’ye al, gaza basılı tut.', 3600); } else if (view.mode === 'ic') app.outside('genel'); else if (wide()) view.go('genel', { y: 40, p: 9 }); app.layout();
    },
    outside(id, o = {}) { const ic = view.mode === 'ic'; if (ic) { const s = view.pose?.p[2] < -0.05 ? -1 : 1, rear = (view.pose?.p[0] ?? 2) > 2.75, k = rear ? (s > 0 ? 'dRL' : 'dRR') : s > 0 ? 'dFL' : 'dFR', had = car.isOpen(k); if (!had) car.toggle(k, true); car.after(had ? 0 : 0.55, () => { view.go(id, { ...o, d: 2.0 }); if (o.side) app.side(o.side); ui.refresh(); }); if (!had) car.after(2.3, () => car.toggle(k, false)); } else { view.go(id, o); if (o.side) app.side(o.side); } if (ui.tab === 'ic') { ui.setTab('dis'); $('#tek').hidden = true; } ui.refresh(); },
    side(s) { S.side = s; if (s < 0) { view.o.t[2] *= -1; view.c.t[2] *= -1; view.dirty = true; } },
    seat(id) { if (view.busy) return; if (ui.tab === 'dis' || ui.tab === 'teknik') { $('#tek').hidden = true; ui.setTab('ic'); } if (view.mode === 'ic') { view.sit(id); if (id === 'ekran') scr.b.key = ''; } else { const k = { yolcu: 'dFR', arka: 'dRL', tavan: 'dRL' }[id] || 'dFL', had = car.isOpen(k); if (!had) car.toggle(k, true); car.after(had ? 0.05 : 0.6, () => { view.sit(id, { d: 2.3 }); ui.refresh(); }); car.after(had ? 2.2 : 2.75, () => car.toggle(k, false)); } ui.refresh(); },
    driveView() { if (view.mode === 'ic') view.go('genel', { y: 58, p: 7, d: 1.2 }); else view.sit('surucu', { d: 1.4 }); ui.refresh(); app.layout(); },
    power() { car.power_(); ui.refresh(); }, paint(i) { E.paint(i); store.set('paint', i); $('#bPaint')?.remove(); }, trim(i) { app.trimI = i; E.trim(i); store.set('trim', i); },
    async wheel() { const to = E.wheel === 18 ? 20 : 18; if (to === 18 && !S.rim18) { S.rim18 = 1; ui.say('18 inç jant yükleniyor'); try { await D.add(await fetchJSON('data/jant18.json', 1.7e5, () => {}), D.meta); E.sync(); } catch { S.rim18 = 0; ui.say('18 inç jant indirilemedi.'); return; } } E.wheel = to; E.dirty(); car.poke = true; A.play('wheel'); ui.refresh(); },
    scene(k) { if (k === S.scene) return; S.from = S.scene; S.scene = k; S.st = 0; S.sd = reduce ? 0.01 : 1.1; const b = $('#bSahne'); b.innerHTML = svg(k); b.setAttribute('aria-label', 'Işık: ' + { studyo: 'stüdyo', aksam: 'akşam', gece: 'gece' }[k]); },
    pedal(k, v) { if (v && car.power !== 2) { ui.say(car.power ? 'Araç açılıyor.' : 'Önce arabayı çalıştır.'); return; } if (v && k === 'gas' && (car.gear === 'P' || car.gear === 'N')) { car.setGear('D'); ui.refresh(); } S[k === 'gas' ? 'gas' : 'brk'] = v; if (k === 'gas' && v && car.v < 0.1) { S.t0 = -1; } },
    flow(v) { S.fade = { t: 0, v }; }, layout() { S.lay = true; }, go: null,
  };
  const wide = () => innerWidth >= 900, hud = $('#hud'), ui = createUI({ car, view, E, A, C, D, app });
  const touch = createTouch({ D, E, car, view, scr, A, C, go: { wheel: () => app.wheel(), side: (s) => app.side(s), seat: (s) => app.seat(s), tip: (t) => ui.say(t) } }); view.onTap = (x, y) => { A.unlock(); touch.tap(x, y); ui.refresh(); }; view.onGrab = (x, y) => touch.grab(x, y);
  car.on = (t, v) => { if (t === 'mesaj') ui.say(v); if (t === 'sarj' && car.charging) ui.say('Şarj başladı. Süre 90 kat hızlı akıyor.', 3600); if (t === 'kontak') { if (car.power === 2) { A.fan(car.fan); if (ui.tab !== 'surus') ui.say(view.mode === 'ic' ? 'Araç çalışıyor. Ekranı ve düğmeleri dene.' : 'Araç çalışıyor.'); } else if (!car.power) { A.fan(0); if (car.media.play) { car.media.play = false; A.music(false); } } } ui.refresh(); };

  // --- yerleşim
  const pad = { t: 0, b: 0, l: 0, r: 0 }, want = { ...pad }; let W = 0, H = 0;
  function layout() { S.lay = false; const r = stage.getBoundingClientRect(), dock = $('#dock').getBoundingClientRect(), top = $('#bar').getBoundingClientRect(), col = dock.width < r.width * 0.6 && dock.height > r.height * 0.7; body.style.setProperty('--dock', (col ? 0 : Math.round(r.bottom - dock.top)) + 'px'); want.b = col ? 0 : r.bottom - dock.top; want.r = col ? dock.width : 0; want.t = view.mode === 'ic' ? 0 : top.height; if (ui.tab === 'surus' && view.mode === 'dis' && !col) want.t += Math.min(120, r.height * 0.14); if (ui.tab === 'teknik') { want.r = wide() ? $('#tek').getBoundingClientRect().width : 0; want.b = wide() ? 40 : r.height * 0.1; } if (!body.classList.contains('in')) { const yat = r.width > r.height && r.height < 800, al = r.height < 560; want.l = yat ? Math.min(al ? 380 : 560, r.width * 0.42) : 0; if (yat) want.b = want.r = 0; } else want.l = 0; // karşılama yazısı arabanın üstüne binmesin
    if (r.width !== W || r.height !== H) { W = Math.max(1, r.width); H = Math.max(1, r.height); Object.assign(pad, want); S.cap = Math.min(2, devicePixelRatio || 1); S.mov = Math.min(S.mov, S.cap); E.size(W, H, still(), S.mov); view.size(W, H, pad); } }
  const still = () => { const d = Math.min(3, devicePixelRatio || 1), m = 5.2e6; return Math.min(d, Math.sqrt(m / (W * H))); }; new ResizeObserver(() => { S.lay = true; }).observe(stage); new ResizeObserver(() => { S.lay = true; }).observe($('#dock'));

  // --- akıcılık: kare süresi uzarsa hareketli çözünürlük düşer
  let acc = 0, nf = 0, good = 0, up = 0, lim = 9, age = 0, slow = false; const res = (m) => { S.mov = m; E.size(W, H, still(), m); };
  // hareket halindeki çözünürlük: 60 kare tutmazsa düşer, tutarsa yavaşça artar. Artış fazla gelirse eskisine döner ve uzun süre zorlamaz.
  // En düşükte bile 30 karede kalıyorsa telefon düşük güç modundadır: netliği geri verip 30 kareyi kabul eder.
  const perf = (ms) => {
    if (ms > 120) return; acc += ms; if (++nf < 24) return; const a = acc / nf; acc = nf = 0; if (++age > 150) { age = 0; lim = 9; }
    if (a > (slow ? 40 : 21)) { good = 0; if (up) { lim = S.mov; age = 0; res(up); up = 0; } else if (S.mov > 0.85) res(Math.max(0.8, S.mov * (a > 32 ? 0.72 : 0.88))); else if (!slow && Math.abs(a - 33.3) < 3) { slow = true; res(Math.min(S.cap, 1.5)); } }
    else if (a < (slow ? 30 : 17.6)) { up = 0; if (slow && a < 20) slow = false; const n = Math.min(S.cap, S.mov * 1.1); if (n > S.mov + 0.01 && n < lim && ++good > 5) { good = 0; up = S.mov; res(n); } }
    else good = up = 0;
  };
  let last = 0, calm = 0, tick = 0;
  function frame(t) {
    requestAnimationFrame(frame); const ms = t - last; last = t; if (document.hidden || S.shot) return; if (ui.tab === 'teknik' && !wide() && !view.busy && calm > 3) return; const dt = clamp(ms / 1000, 0.001, 0.05); if (S.lay) layout();
    let pm = false; for (const k in pad) { const d = want[k] - pad[k]; if (Math.abs(d) > 0.5) { pad[k] += d * Math.min(1, dt * 7); pm = true; } else if (d) { pad[k] = want[k]; pm = true; } } if (pm) view.size(W, H, pad);
    let ch = false; const rep = S.warp || 1; if (S.st < 1) { S.st = Math.min(1, S.st + dt * rep / S.sd); const k = S.st * S.st * (3 - 2 * S.st), N = { studyo: 0, aksam: 0.6, gece: 1 }; E.scene(S.from, S.scene, k); car.night = N[S.from] + (N[S.scene] - N[S.from]) * k; car.apply(car.L_ || 0, car.R_ || 0); if (S.st > 0.45 && body.dataset.scene !== S.scene) { body.dataset.scene = S.scene; $('#themeC').content = SCENES[S.scene].tab; } ch = true; }
    if (S.fade) { const f = S.fade; f.t += dt * rep; const u = E.uC.fade, a = 0.22; u.value = f.t < a ? f.t / a : Math.max(0, 1 - (f.t - a) / 0.45); if (f.t >= a && !f.done) { f.done = 1; car.driveView = f.v; if (!f.v) car.flow = 0; car.apply(0, 0); } const c = SCENES[S.scene].W1; E.uC.fadeC.value.set(...c.map((v) => Math.pow(Math.min(1, v), 1 / 2.2))); if (f.t > a + 0.45) { u.value = 0; S.fade = null; } ch = true; }
    if (car.power === 2) { for (const [k, v] of [['gas', S.gas], ['brake', S.brk]]) if (!(k === 'brake' && car.halting)) { const d = v - car[k]; car[k] = Math.abs(d) < 0.02 ? v : car[k] + d * Math.min(1, dt * (k === 'gas' ? 9 : 14)); } } if (car.poke) { car.poke = false; ch = true; }
    let a = false, v = false; for (let i = 0; i < rep; i++) { a = car.update(dt) || a; v = view.update(dt) || v; } const ins = view.in_(), q = scr.update(car.snap()); if (ins !== E.inside) { E.inside = ins; E.U.uIn.value = ins ? 1 : 0; $('#bar').classList.toggle('hush', ins); ui.refresh(); S.lay = true; }
    const xt = ins ? (view.seat === 'tavan' && !view.busy ? { studyo: 0.95, aksam: 2.0, gece: 3.4 } : { studyo: 2.1, aksam: 3.0, gece: 3.4 })[S.scene] : 1; { const p = car.p, o = Math.max(p.gate, p.dFL, p.dFR, p.dRL, p.dRR); E.U.uCab.value = ins ? 1 : 1 + 1.25 * o; } E.U.uBg.value = 1 + ((ins ? { studyo: 0.46, aksam: 0.62, gece: 1 }[S.scene] : 1) - 1) * clamp((S.expo - 1) / 1.1, 0, 1); if (Math.abs(xt - S.expo) > 0.01) { S.expo += (xt - S.expo) * Math.min(1, dt * rep * 3.2); E.expoK = S.expo; ch = true; } else E.expoK = S.expo = xt;
    A.view(ins ? 1 : 0, Math.min(1, car.p.dFL + car.p.dFR + car.p.dRL + car.p.dRR + car.p.gate + car.p.gFL * 0.6 + car.p.gFR * 0.4)); A.drive(car.v, car.pw, car.avas && car.gear !== 'P', dt); if (car.v > 0.5 && !ins) view.shk = Math.max(view.shk, 0.0);
    if (ui.tab === 'surus') { if (S.t0 === -1 && car.v > 0.15) S.t0 = car.time; if (S.t0 > 0) { const s = car.time - S.t0; if (car.v >= 100 / 3.6) { S.best = s; S.t0 = 0; } else if (!S.gas) S.t0 = 0; } ui.drive(S.t0 > 0 ? `0–100: ${(car.time - S.t0).toFixed(1).replace('.', ',')} sn` : S.best ? `0–100: ${S.best.toFixed(1).replace('.', ',')} sn` : 'Gaza sonuna kadar bas, 0–100 süresini gör'); }
    const mv = a || v || q || ch; if (mv) { E.n = 0; E.live(); calm = 0; perf(ms); } else if (++calm > 1) E.still(reduce ? 24 : 40); if (mv || ++tick % 12 === 0) ui.spots(!view.busy && !view.down && !body.classList.contains('locked')); if (car.charging) ui.status(); if (body.dataset.live) S.fr = (S.fr || 0) + 1;
  }

  // --- 4K fotoğraf
  const fo = $('#foto'), fi = $('#fotoImg'), fp = $('#fotoP'); let url = null;
  async function photo() { if (S.shot) return; const por = H > W, w = por ? 2160 : 3840, h = por ? 3840 : 2160; S.shot = true; fi.hidden = true; fp.textContent = 'Fotoğraf hazırlanıyor'; fo.showModal(); A.play('photo'); await new Promise((r) => setTimeout(r, 60)); try { const cv = await E.photo(w, h, view.pose, 10, (k) => { fp.textContent = `Fotoğraf hazırlanıyor %${Math.round(k * 100)}`; }); const b = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.93)); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); fi.src = url; fi.hidden = false; cv.width = cv.height = 1; fp.textContent = `${w} × ${h} piksel. Kaydetmek için resme basılı tut (bilgisayarda sağ tıkla).`; } catch (e) { fp.textContent = 'Fotoğraf çekilemedi. Tekrar dene.'; } E.size(W, H, still(), S.mov); view.size(W, H, pad); S.shot = false; }
  $('#bFoto').addEventListener('click', () => { A.unlock(); photo(); }); $('#fotoX').addEventListener('click', () => fo.close()); fo.addEventListener('click', (e) => { if (e.target === fo) fo.close(); });
  $('#bSahne').addEventListener('click', () => { A.unlock(); const L = ['studyo', 'aksam', 'gece'], n = L[(L.indexOf(S.scene) + 1) % 3]; app.scene(n); if (n !== 'studyo' && car.lights < 2) car.setLights(2); if (n === 'studyo' && car.lights >= 2) car.setLights(1); A.play('button'); ui.refresh(); });
  const bs = $('#bSes'), sound = (v) => { bs.innerHTML = svg(v ? 'ses' : 'sessiz'); bs.setAttribute('aria-label', v ? 'Ses açık' : 'Ses kapalı'); bs.setAttribute('aria-pressed', v); }; if (store.get('sessiz')) A.toggle(false); sound(A.on); bs.addEventListener('click', () => { A.unlock(); sound(A.toggle()); store.set('sessiz', !A.on); if (A.on) A.play('button'); });
  document.addEventListener('visibilitychange', () => { A.hush(document.hidden); S.gas = S.brk = 0; last = performance.now(); }); addEventListener('pointerup', () => { if (!A.ready) A.unlock(); }, { passive: true });
  addEventListener('keydown', (e) => { if (e.key === 'Tab') body.classList.add('tus'); }); addEventListener('pointerdown', () => body.classList.remove('tus'), { passive: true });
  addEventListener('keydown', (e) => { if (e.target.closest?.('button,a,input,dialog') || !body.classList.contains('in')) return; const k = e.key.toLowerCase(); if (ui.tab === 'surus' && (k === 'w' || k === 's')) { if (!e.repeat) app.pedal(k === 'w' ? 'gas' : 'brake', 1); e.preventDefault(); } if (k === 'h') car.horn(true); }); addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); if (k === 'w') app.pedal('gas', 0); if (k === 's') app.pedal('brake', 0); if (k === 'h') car.horn(false); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); S.shot = true; ui.say('Görüntü durdu. Sayfayı yenile.', 60000); });

  // --- başlangıç: kilitli araba, gece
  E.scene('gece'); car.night = 1; car.locked = true; car.lights = 1; car.p.mL = car.p.mR = 1; car.want = { mir: true }; const p0 = store.get('paint'), q0 = store.get('trim'); E.paint(p0 >= 0 && p0 < 6 && p0 !== null ? p0 : 0); if (q0 > 0 && q0 < 3) { app.trimI = q0; E.trim(q0); } $('#bSahne').innerHTML = svg('gece'); $('#bFoto').innerHTML = svg('foto'); body.classList.add('locked'); ui.setTab('dis');
  layout(); view.o.y = view.c.y = 0.62; view.o.p = view.c.p = 0.05; view.auto = reduce ? 0 : 0.5; car.apply(); view.update(0.01); E.live(); $('#load').hidden = true; $('#bOpen').hidden = false; $('#introText').textContent = 'Araba kilitli. Aç ve gezmeye başla.'; body.classList.add('loaded'); requestAnimationFrame((t) => { last = t; frame(t); }); (async () => { let n = 0; for (const _ of D.clusters()) if (++n % 8 === 0) await new Promise((r) => setTimeout(r)); })();
  $('#bOpen').addEventListener('click', () => { A.unlock(); body.classList.add('in'); body.classList.remove('locked'); S.lay = true; setTimeout(() => { $('#intro').hidden = true; }, 700); car.showDrl = true; setTimeout(() => { car.lock(false); }, A.ready ? 0 : 60); S.sd = 2.4; app.scene('studyo'); S.sd = reduce ? 0.01 : 2.4; view.go('genel', { d: reduce ? 0.01 : 2.6, auto: 0 }); ui.refresh(); setTimeout(() => ui.say('Arabayı çevir. Kapıya, fara, janta dokun.', 4200), 2600); canvas.focus({ preventScroll: true }); });
  window.evx = { E, D, A, car, view, scr, ui, app, S, touch, C };
}
start();
