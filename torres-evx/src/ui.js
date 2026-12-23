// Arayüz: sekmeler, düğme sırası, renkler, dokunma noktaları, pedallar, bildirim. Arabanın kendisi asıl kumandadır; bunlar kısa yoldur.
import { PAINTS, TRIMS } from './materials.js';
import { AMBS } from './screens.js';

const $ = (s) => document.querySelector(s), DOORS = ['dFL', 'dFR', 'dRL', 'dRR'];
const el = (t, a = {}, ...c) => { const e = document.createElement(t); for (const k in a) { if (k === 'on') for (const n in a.on) e.addEventListener(n, a.on[n]); else if (k === 'html') e.innerHTML = a.html; else if (a[k] !== undefined && a[k] !== null) e.setAttribute(k, a[k]); } e.append(...c.filter((x) => x !== null && x !== undefined)); return e; };
export const ICON = {
  ses: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"/>', sessiz: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="m16 9.5 5 5m0-5-5 5"/>',
  foto: '<path d="M4 8h3.2L9 5.5h6L16.8 8H20v10.5H4z"/><circle cx="12" cy="13" r="3.4"/>', studyo: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M18 6l-1.4 1.4M7.4 16.6 6 18"/>', aksam: '<path d="M4 17.5h16M6.5 14a5.5 5.5 0 0 1 11 0M12 4.5v2M4.9 7.9l1.4 1.4M19.1 7.9l-1.4 1.4M8 20.5h8"/>', gece: '<path d="M19 14.6A7.6 7.6 0 0 1 9.4 5a7.6 7.6 0 1 0 9.6 9.6z"/>',
  guc: '<path d="M12 4v7M7.3 6.9a7 7 0 1 0 9.4 0"/>', geri: '<path d="M14.5 5.5 8 12l6.5 6.5"/>', kapat: '<path d="m6 6 12 12M18 6 6 18"/>', kilit: '<rect x="5.5" y="11" width="13" height="8.5" rx="2"/><path d="M8.5 11V8.2a3.5 3.5 0 0 1 6.7-1.4"/>',
};
export const svg = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON[n]}</svg>`;

export function createUI({ car, view, E, A, C, D, app }) {
  const rowA = $('#rowA'), rowB = $('#rowB'), dock = $('#dock'), toast = $('#toast'), spotsBox = $('#spots'), bStart = $('#bStart'), bBack = $('#bBack'), hud = $('#hud'); let tab = 'dis', tt = 0, chips = [];
  const say = (t, s = 2600) => { toast.textContent = t; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), s); };
  const open = (k) => car.isOpen(k), anyDoor = () => DOORS.some(open), L = ['kapalı', 'gündüz', 'kısa', 'uzun'];
  const goTo = (s, o) => { app.outside(s, o); };
  // --- sekmelerin düğmeleri: [ad, açık mı, yap]
  const chip = (o) => { const b = el('button', { type: 'button', class: 'chip' + (o.cls ? ' ' + o.cls : ''), 'aria-pressed': o.on ? 'false' : null, on: { click: () => { A.unlock(); o.do(); refresh(); } } }, el('span', {}, o.ad())); chips.push({ b, o }); return b; };
  const T = {
    dis: () => [[
      { ad: () => 'Kapılar', on: anyDoor, do: () => { const o = !anyDoor(); if (o) goTo('genel', { y: view.o.y * 57.3 % 360 < 180 && Math.sin(view.o.y) < 0 ? -62 : 62, p: 12 }); car.allDoors(o); } },
      { ad: () => 'Bagaj', on: () => open('gate'), do: () => { if (!open('gate')) goTo('bagaj'); car.toggle('gate'); } },
      { ad: () => 'Kaput', on: () => open('hood'), do: () => { if (!open('hood')) goTo('kaput'); car.toggle('hood'); } },
      { ad: () => `Far: ${L[car.lights]}`, on: () => car.lights > 0, do: () => { car.setLights((car.lights + 1) % 4); if (Math.cos(view.o.y) < 0.1) goTo('on', { y: 28 }); } },
      { ad: () => (car.charging ? 'Şarjı durdur' : 'Şarj et'), on: () => car.charging, do: () => { if (car.charging) { car.charge(false); car.after(0.6, () => { if (!car.charging && open('flap')) car.toggle('flap', false); }); } else { goTo('sarj'); car.charge(true); } } },
      { ad: () => 'Camlar', on: () => !!car.winWant, do: () => car.windows() }, { ad: () => 'Dörtlü', on: () => car.hazard, do: () => car.toggleHazard() }, { ad: () => 'Silecek', on: () => car.wiper > 0, do: () => car.wiperNext() }, { ad: () => 'Aynalar', on: () => open('mir'), do: () => car.toggle('mir') },
      { ad: () => (car.locked ? 'Kilidi aç' : 'Kilitle'), on: () => car.locked, do: () => car.lock(!car.locked) }, { ad: () => 'Korna', do: () => car.horn() }, { ad: () => `Jant: ${E.wheel === 18 ? 18 : 20} inç`, do: () => app.wheel() },
    ], colors],
    ic: () => [[
      { ad: () => 'Sürücü', cls: 'seg', on: () => view.seat === 'surucu', do: () => app.seat('surucu') }, { ad: () => 'Yolcu', cls: 'seg', on: () => view.seat === 'yolcu', do: () => app.seat('yolcu') }, { ad: () => 'Arka', cls: 'seg', on: () => view.seat === 'arka', do: () => app.seat('arka') }, { ad: () => 'Ekran', cls: 'seg', on: () => view.seat === 'ekran', do: () => app.seat('ekran') }, { ad: () => 'Konsol', cls: 'seg', on: () => view.seat === 'konsol', do: () => app.seat('konsol') }, { ad: () => 'Cam tavan', cls: 'seg last', on: () => view.seat === 'tavan', do: () => app.seat('tavan') },
      { ad: () => 'Müzik', on: () => car.media.play, do: () => C.media('cal') }, { ad: () => 'Tavan ışığı', on: () => car.dome, do: () => car.setDome() }, { ad: () => 'Camlar', on: () => !!car.winWant, do: () => car.windows() }, { ad: () => 'Kol dayama', on: () => open('armL'), do: () => { if (view.seat === 'surucu' || view.seat === 'yolcu') app.seat('konsol'); car.toggle('armL'); } }, { ad: () => 'Arka koltuğu yatır', on: () => open('seatR'), do: () => car.toggle('seatR') }, { ad: () => 'Silecek', on: () => car.wiper > 0, do: () => car.wiperNext() }, { ad: () => 'Korna', do: () => car.horn() },
    ], trims],
    surus: () => [[...['P', 'R', 'N', 'D'].map((g, i) => ({ ad: () => g, cls: 'seg gear' + (i === 3 ? ' last' : ''), on: () => car.gear === g, do: () => { if (car.power === 0) return app.power(); car.setGear(g); } })), { ad: () => (view.mode === 'ic' ? 'Dışarıdan bak' : 'İçeriden bak'), do: () => app.driveView() }, ...['Eko', 'Konfor', 'Spor'].map((m, i) => ({ ad: () => m, cls: 'seg' + (i === 2 ? ' last' : ''), on: () => car.mode === i, do: () => C.mode(i) }))], pedals],
  };
  const swatch = (c, ad, on, fn) => { const b = el('button', { type: 'button', class: 'sw', style: `--c:${c}`, 'aria-label': ad, title: ad, 'aria-pressed': 'false', on: { click: () => { A.unlock(); fn(); A.play('tick'); refresh(); } } }); chips.push({ b, o: { on, ad: null } }); return b; };
  function colors() { const n = el('span', { class: 'name', id: 'paintName' }); return [el('div', { class: 'sws', role: 'group', 'aria-label': 'Dış renk' }, ...PAINTS.map((p, i) => swatch(p.c, p.ad, () => E.paintI === i, () => app.paint(i)))), n]; }
  function trims() { return [el('div', { class: 'sws', role: 'group', 'aria-label': 'Döşeme rengi' }, el('span', { class: 'lab' }, 'Döşeme'), ...TRIMS.map((p, i) => swatch(p.leather, p.ad, () => app.trimI === i, () => app.trim(i)))), el('div', { class: 'sws', role: 'group', 'aria-label': 'Ambiyans ışığı' }, el('span', { class: 'lab' }, 'Ambiyans'), ...AMBS.map(([c, ad], i) => swatch(c, ad, () => car.ambOn && car.amb === i, () => { if (car.ambOn && car.amb === i) car.ambient(-1); else car.ambient(i); })))]; }
  function pedals() {
    const mk = (id, ad, k) => { const b = el('button', { type: 'button', class: 'pedal ' + id, id }, el('span', {}, ad)); const dn = (e) => { e.preventDefault(); A.unlock(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* yoksay */ } app.pedal(k, 1); b.classList.add('on'); }, up = () => { app.pedal(k, 0); b.classList.remove('on'); }; b.addEventListener('pointerdown', dn); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, up); b.addEventListener('contextmenu', (e) => e.preventDefault()); b.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) dn2(); } }); b.addEventListener('keyup', up); const dn2 = () => { A.unlock(); app.pedal(k, 1); b.classList.add('on'); }; return b; };
    const st = el('button', { type: 'button', class: 'bigstart', id: 'bStart2', on: { click: () => { A.unlock(); app.power(); } } }, el('span', { html: svg('guc') }), el('span', {}, 'Arabayı çalıştır')); return [el('div', { class: 'pedals' }, st, mk('fren', 'Fren', 'brake'), mk('gaz', 'Gaz', 'gas'))];
  }
  function build() { const [a, b] = T[tab] ? T[tab]() : [[], null]; chips = []; rowA.replaceChildren(...a.map(chip)); rowB.replaceChildren(...(b ? b() : [])); rowA.scrollLeft = 0; dock.dataset.tab = tab; refresh(); app.layout(); }
  function setTab(t) { tab = t; for (const b of document.querySelectorAll('#tabs button')) { const on = b.dataset.t === t; b.setAttribute('aria-current', on ? 'page' : 'false'); } document.body.dataset.tab = t; if (t !== 'teknik') build(); }
  function refresh() {
    for (const { b, o } of chips) { if (o.ad) { const s = b.firstChild, v = o.ad(); if (s.textContent !== v) s.textContent = v; } if (o.on) b.setAttribute('aria-pressed', o.on() ? 'true' : 'false'); }
    const n = $('#paintName'); if (n) n.textContent = PAINTS[E.paintI].ad; const on = car.power > 0; for (const b of [bStart, $('#bStart2')]) if (b) { b.classList.toggle('run', on); } bStart.lastElementChild.textContent = on ? 'Kapat' : 'Çalıştır'; bStart.setAttribute('aria-label', on ? 'Arabayı kapat' : 'Arabayı çalıştır'); document.body.classList.toggle('power', on); document.body.classList.toggle('ready', car.power === 2);
    bBack.hidden = !(tab === 'dis' && view.mode === 'dis' && view.spot !== 'genel'); status();
  }
  // başlığın altı: renk ve jant; şarjda yüzde, güç ve kalan süre
  let st0 = ''; function status() { const pc = Math.floor(car.soc * 100), t = car.charging ? `%${pc} · ${car.kwNow()} kW${pc < 80 ? ` · %80’e ${car.leftMin()} dk` : ''}` : `2027 · ${PAINTS[E.paintI].ad} · ${E.wheel === 18 ? 18 : 20} inç jant`; if (t !== st0) { st0 = t; $('#sub').textContent = t; } }
  // --- arabanın üstündeki dokunma noktaları
  const H = { dFL: D.rig.def.hFL.p, dRL: D.rig.def.hRL.p }, SP = [
    { id: 'on', m: 'dis', p: [H.dFL[0], H.dFL[1], 0.94], n: [0, 0, 1], mir: 1, ad: () => 'Ön kapı', do: (s) => car.toggle(s > 0 ? 'dFL' : 'dFR'), k: (s) => (s > 0 ? 'dFL' : 'dFR') }, { id: 'arka', m: 'dis', p: [H.dRL[0], H.dRL[1], 0.94], n: [0, 0, 1], mir: 1, ad: () => 'Arka kapı', do: (s) => car.toggle(s > 0 ? 'dRL' : 'dRR'), k: (s) => (s > 0 ? 'dRL' : 'dRR') },
    { id: 'gate', m: 'dis', p: [4.70, 0.98, 0], n: [1, 0.05, 0], ad: () => 'Bagaj', do: () => car.toggle('gate'), k: () => 'gate' }, { id: 'hood', m: 'dis', p: [0.66, 1.05, 0], n: [-0.45, 0.9, 0], ad: () => 'Kaput', do: () => car.toggle('hood'), k: () => 'hood' }, { id: 'flap', m: 'dis', p: [1.165, 0.94, 0.93], n: [0, 0, 1], ad: () => 'Şarj kapağı', do: () => car.toggle('flap'), k: () => 'flap', hide: () => view.spot === 'sarj' },
    { id: 'far', m: 'dis', p: [0.215, 0.54, 0.722], n: [-0.8, 0, 0.6], mir: 1, ad: () => 'Far', do: () => car.setLights((car.lights + 1) % 4) }, { id: 'jant', m: 'dis', p: [0.935, 0.364, 0.96], n: [0, 0, 1], mir: 1, ad: () => 'Jant', do: (s) => { goTo('jant', { y: 68 * s }); app.side(s); say('Janta dokun, değiştir.'); }, hide: () => view.spot === 'jant' },
    { id: 'start', m: 'ic', p: [1.784, 0.883, 0.198], ad: () => 'Çalıştırma düğmesi', do: () => app.power(), hide: () => car.power > 0 }, { id: 'ekr', m: 'ic', p: [1.735, 1.043, -0.014], ad: () => 'Dokunmatik ekran', do: () => app.seat('ekran'), hide: () => view.seat === 'ekran' || view.seat === 'konsol' || car.boot < 0.9 },
  ];
  for (const s of SP) { const run = () => { s.at = performance.now(); A.unlock(); s.do(s.sd || 1); refresh(); }; s.b = el('button', { type: 'button', class: 'spot', 'aria-label': s.ad(), on: { pointerdown: (e) => view.press(e, run), click: (e) => { e.stopPropagation(); if (performance.now() - (s.at || -1e4) > 600) run(); } } }, el('i')); spotsBox.append(s.b); s.vis = null; }
  function spots(show) {
    const cam = E.cam.position; for (const s of SP) {
      let v = show && (s.m === 'dis' ? view.mode === 'dis' && tab === 'dis' : view.mode === 'ic' && tab === 'ic') && !(s.hide?.()); if (v && s.k && car.p[s.k(s.sd || 1)] > 0.02 && s.k(s.sd || 1) !== 'flap') v = false; if (v) { let p = s.p, n = s.n; if (s.mir) { s.sd = cam.z < 0 ? -1 : 1; if (s.sd < 0) { p = [p[0], p[1], -p[2]]; n = [n[0], n[1], -n[2]]; } } if (n) { const d = [cam.x - p[0], cam.y - p[1], cam.z - p[2]], l = Math.hypot(...d); v = (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / l > 0.34; } if (v) { const q = view.project(p); v = q.z < 1 && q.x > 18 && q.x < view.w - 18 && q.y > view.pad.t + 10 && q.y < view.h - view.pad.b - 14; if (v) s.b.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; } }
      if (v !== s.vis) { s.vis = v; s.b.classList.toggle('on', v); s.b.tabIndex = v ? 0 : -1; s.b.setAttribute('aria-hidden', v ? 'false' : 'true'); }
    }
  }
  // --- sürüş göstergesi
  let hs = -1, hp = -9, ht = ''; const hNum = $('#hNum'), hBar = $('#hBar'), hKw = $('#hKw'), hT = $('#hT');
  function drive(t0) { const s = Math.round(car.v * 3.6), p = Math.round(car.pw * 100) / 100; if (s !== hs) { hs = s; hNum.textContent = s; } if (p !== hp) { hp = p; hBar.style.transform = `scaleX(${Math.abs(p).toFixed(2)})`; hBar.parentNode.classList.toggle('neg', p < 0); hKw.textContent = `${Math.round(Math.abs(p < 0 ? p * 70 : p * 152))} kW${p < -0.01 ? ' geri kazanım' : ''}`; } if (t0 !== ht) { ht = t0; hT.textContent = t0; } }
  for (const b of document.querySelectorAll('#tabs button')) b.addEventListener('click', () => { A.unlock(); app.tab(b.dataset.t); });
  bStart.addEventListener('click', () => { A.unlock(); app.power(); }); bBack.addEventListener('click', () => { goTo('genel'); refresh(); });
  return { say, setTab, refresh, spots, drive, build, status, get tab() { return tab; } };
}
