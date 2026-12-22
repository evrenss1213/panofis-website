// Son Çıkış – açılış, kare döngüsü, uyarlanabilir kalite ve durum geçişleri
import * as THREE from '../vendor/three.module.min.js';
import { U } from './glsl.js';
import { buildSky } from './sky.js';
import { noiseTexture, asphaltTexture } from './textures.js';
import { buildRoad } from './road.js';
import { makeReflection } from './reflect.js';
import { makePost } from './post.js';
import { buildHero } from './car.js';
import { buildCity } from './city.js';
import { buildProps } from './props.js';
import { buildCoast } from './coast.js';
import { buildBridge, buildTower, buildTram } from './setpieces.js';
import { makeTraffic } from './traffic.js';
import { makeFx } from './fx.js';
import { makeFlame, makeWeather } from './extras.js';
import { reflectNear, reflectBegin, reflectEnd } from './inst.js';
import { cityMaterial } from './cityshader.js';
import { STAGES, applyStage } from './stages.js';
import { createGame } from './game.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';
import { clamp, sstep } from './util.js';
import { FINISH } from './track.js';

const KEY = 'son-cikis-1', DEV = new URLSearchParams(location.search).has('dev'); // ?dev: deneme betikleri için window.X
const save = { snd: true, ctl: 'slide', q: 'auto', stage: 0, best: [], seen: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* kayıt yoksa varsayılanlar */ }
if (!Array.isArray(save.best)) save.best = []; save.stage = clamp(save.stage | 0, 0, STAGES.length - 1);
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* özel gezinme */ } };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const breathe = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const $ = (id) => document.getElementById(id);

async function boot() {
  const canvas = $('c'), bar = document.querySelector('#bar i'), prog = async (k, t) => { bar.style.transform = `scaleX(${k})`; if (t) $('loadt').textContent = t; await breathe(); };
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch { $('bar').hidden = true; $('loadt').textContent = 'Bu tarayıcı 3B grafikleri (WebGL 2) açamadı. Safari ya da Chrome ile tekrar dene.'; return; }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; renderer.info.autoReset = false; renderer.setPixelRatio(1);
  await prog(0.06); await Promise.race([Promise.all(['700 20px', '600 20px', 'italic 800 20px'].map((f) => document.fonts.load(f + ' "Barlow Condensed"', 'ŞĞİabc'))).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
  await prog(0.12, 'Yol ıslatılıyor'); U.uNoise.value = noiseTexture(); const scene = new THREE.Scene(), sky = buildSky(renderer); scene.add(sky.mesh);
  const refl = makeReflection(), road = buildRoad(asphaltTexture(), refl.uniform); scene.add(road.group); road.group.traverse((o) => o.layers.set(1)); const post = makePost(renderer);
  await prog(0.34, 'Binalar yükseliyor'); const city = buildCity(scene); await prog(0.52, 'Lambalar yakılıyor'); const cityMat = cityMaterial(), props = buildProps(scene, cityMat); await prog(0.62, 'Körfez dolduruluyor'); buildCoast(scene, refl.uniform, refl.texMat);
  const bridge = buildBridge(scene, 858), tower = buildTower(scene, 2125), tram = buildTram(scene), traffic = makeTraffic(scene), fx = makeFx(scene); await prog(0.72, 'Motor ısınıyor'); const hero = buildHero(); scene.add(hero.root); makeFlame(hero);
  const cam = new THREE.PerspectiveCamera(60, 1, 0.3, 4000); cam.layers.enable(1);

  const audio = createAudio(); audio.toggle(save.snd); let ui = null;
  const W = { scene, cam, post, city, cityMat, props, road, hero, fx, traffic, tram, bridge, tower };
  const game = createGame(W, (k, o = {}) => { if (DEV && window.LOG) window.LOG.push([k, +U.uTime.value.toFixed(1), Math.round(game.car.s), o.text || o.label || o.reason || '']); audio.play(k, o); if (ui) ui.event(k, o); if (k === 'fail') { ui.failInfo(o); ui.setMode('failed'); } if (k === 'win') finish(o); }), { G, car } = game; game.cars = traffic.cars;
  if (still) { game.view.shakeK = 0.2; game.view.blur = 0.35; } const weather = makeWeather(scene, (k, o) => audio.play(k, o), still);

  // ---- çözünürlük: cihaz yetişemezse kademeli düşer
  const LV = [1, 0.86, 0.74, 0.63, 0.53, 0.44]; let lv = 0, beat = 16.7, bs = 0, bn = 0, sum = 0, cnt = 0, hold = 0, trace = [], calm = 0, vw = 0, vh = 0;
  const baseDpr = () => { const d = Math.min(devicePixelRatio || 1, 3); return save.q === 'high' ? Math.min(d, 2.6) : save.q === 'low' ? Math.min(d, 1.2) : Math.min(d, 2.1); };
  function resize(force) {
    const w = innerWidth, h = innerHeight; if (!force && w === vw && h === vh) return; vw = w; vh = h; if (!w || !h) return; const k = baseDpr() * LV[lv], a = Math.max(2, Math.round(w * k)), b = Math.max(2, Math.round(h * k)); renderer.setSize(a, b, false); cam.aspect = w / h; cam.updateProjectionMatrix(); post.setSize(a, b, save.q === 'low' ? 0 : lv < 2 ? 4 : lv < 4 ? 2 : 0); const r = lv < 2 && save.q !== 'low' ? 0.5 : 0.36; refl.setSize(a * r, b * r); ui.measure(); if (paused) draw();
  }
  const pulse = (ms) => { if (ms > 120) return; bs += ms; if (++bn >= 16) { beat = bs / bn; bs = bn = 0; } }; // çizim yokken ekranın kendi hızı (Düşük Güç Modu 30 kareye sabitler)
  function adapt(ms) { // ms: iki kare arası gerçek süre
    if (save.q === 'high' || document.hidden || ms > 250) return; if (hold > 0) { hold -= ms; sum = cnt = 0; return; } sum += ms; if (++cnt < 40) return; const avg = sum / cnt, lim = beat > 27 ? 41 : 20.5; sum = cnt = 0;
    if (calm) { if (avg > calm * 1.25) { calm = 0; trace = []; } return; } trace[lv] = avg; if (avg <= lim) return;
    if (lv < LV.length - 1) lv++; else { let best = 1e9; for (const v of trace) if (v) best = Math.min(best, v); calm = best * 1.08; lv = trace.findIndex((v) => v && v <= calm); } // çözünürlük düşürmek işe yaramıyorsa en iyi görüntüde kal
    hold = 450; resize(true);
  }

  // ---- çizim
  let last = 0, paused = false, stage = -1, wet = 0;
  function prep() {
    const s = car.s, u = post.u; reflectNear(s + 240); city.update(cam, s, G.front); props.update(s, G.front, game.knocked, game.flying); traffic.draw(); road.cull(s, 60, 520);
    u.danger.value = sstep(0.3, 1, G.danger) * 0.85; u.drops.value = Math.max(G.drops, G.mode !== 'title' ? wet * 0.42 : 0); u.fade.value = G.fade; u.time.value = U.uTime.value; u.ca.value = G.trauma * 0.9 + car.nk * 0.5;
  }
  function paint() {
    renderer.info.reset(); reflectBegin(); refl.render(renderer, scene, cam, car.s + 4); reflectEnd(); road.uniforms.uReflMat.value.copy(refl.texMat);
    renderer.setRenderTarget(post.main); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); post.render();
  }
  const draw = () => { prep(); paint(); };
  function tick(dt) { game.update(dt); const open = G.rain && car.s > -16 && car.s < FINISH + 2; wet += ((open ? G.rain : 0) - wet) * Math.min(1, dt * 5); G.wet = wet; weather.update(dt * G.ts, dt, cam, !!open, G.mode !== 'title'); }
  function warm() { // her şeyi bir kez çiz: gölgelendirici ve veri yüklemesi oyunun ortasına kalmasın
    const keep = []; prep(); scene.traverse((o) => { const g = o.geometry, i = g && g.isInstancedBufferGeometry; keep.push([o, o.visible, o.frustumCulled, i ? g.instanceCount : -1]); o.visible = true; o.frustumCulled = false; if (i && !(g.instanceCount > 0)) g.instanceCount = 1; });
    paint(); for (const [o, v, f, n] of keep) { o.visible = v; o.frustumCulled = f; if (n >= 0) o.geometry.instanceCount = n; }
  }
  function frame(t) {
    requestAnimationFrame(frame); const ms = last ? t - last : 16.7; last = t; if (DEV && window.HOLD) return; if (innerWidth !== vw || innerHeight !== vh) resize(); if (paused) { pulse(ms); audio.update(G, ms / 1000, true); return; }
    const dt = Math.min(ms, 100) / 1000; tick(dt); draw(); ui.update(dt); audio.update(G, dt, false); adapt(ms);
  }
  const setStage = (i) => { if (stage === i) return; stage = i; applyStage(i, { sky, post, boxes: city.boxes, scene }); G.rain = STAGES[i].rain; };

  // ---- geçişler
  const halt = (v) => { paused = v; if (!v) { last = 0; hold = Math.max(hold, 300); } };
  const go = {
    stage(i) { G.fade = 1; setStage(i); }, start(i) { setStage(i); ui.clearMsg(); halt(false); game.start(i); ui.setMode('play'); ui.measure(); }, pause() { if (ui.mode !== 'play' || G.mode === 'win') return; ui.pauseInfo(); ui.setMode('paused'); halt(true); audio.play('ui'); }, resume() { ui.setMode('play'); halt(false); },
    retry() { ui.clearMsg(); halt(false); game.retry(); ui.setMode('play'); }, home() { ui.clearMsg(); halt(false); game.title(); ui.refresh(); ui.setMode('title'); }, quality() { lv = 0; calm = 0; trace = []; hold = 800; resize(true); },
  };
  function finish(r) { const b = save.best[r.stage], better = !b || r.score > b.score; save.best[r.stage] = { score: Math.max(r.score, b ? b.score : 0), time: b ? Math.min(b.time, r.time) : r.time, stars: Math.max(r.stars, b ? b.stars : 0) }; store(); ui.result(r, better && !!b); ui.refresh(); ui.clearMsg(); ui.setMode('result'); }
  ui = createUI({ game, audio, save, store, on: go }); ui.refresh();

  await prog(0.8, 'Işık ayarlanıyor'); setStage(save.stage); resize(true); game.title();
  await prog(0.88, 'Boyalar kuruyor'); try { await Promise.race([renderer.compileAsync(scene, cam), new Promise((r) => setTimeout(r, 6000))]); } catch { /* derleme ilk karede yapılır */ }
  await prog(0.93, 'Son kontroller'); game.start(save.stage); tick(0.016); warm(); await breathe(); draw(); game.title(); tick(0.016); draw(); await prog(1, 'Hazır');
  await new Promise((r) => { let n = 0, p = 0; const f = (t) => { if (p && n > 3) pulse(t - p); p = t; if (++n < 21) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { go.pause(); audio.suspend(); } else { last = 0; hold = 600; audio.resume(); } }); addEventListener('pagehide', () => audio.suspend());
  addEventListener('orientationchange', () => setTimeout(() => resize(true), 250)); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); halt(true); ui.error('Ekran kartı bağlantısı koptu. Sayfayı yenile.'); }); canvas.addEventListener('webglcontextrestored', () => { try { location.reload(); } catch { /* elle yenilenir */ } });
  if (DEV) window.X = { THREE, U, W, game, draw, tick, ui, audio, save, STAGES, setStage, go, renderer, resize, post, refl, warm, adapt, pulse, get lv() { return lv; }, get beat() { return beat; } };
  ui.setMode('title'); requestAnimationFrame(frame);
  // sayfanın yeni sürümü yayınlanırsa oyun son kontrol noktasından sürer
  const hot = window.claude && window.claude.hot, back = (d) => { if (!d || !d.live) return; save.stage = clamp(d.stage | 0, 0, STAGES.length - 1); ui.refresh(); setStage(save.stage); game.start(save.stage, false); Object.assign(G, { cp: d.cp | 0, time: +d.time || 0, score: +d.score || 0, falls: d.falls | 0 }); if (d.stats) Object.assign(G.stats, d.stats); game.respawn(); ui.setMode('play'); tick(0.016); draw(); go.pause(); };
  if (hot) { if (hot.snapshot) hot.snapshot(() => ({ live: G.mode === 'play' || G.mode === 'fail' || G.mode === 'intro', stage: save.stage, cp: G.cp, time: G.time, score: G.score, falls: G.falls, stats: G.stats })); if (hot.ready) hot.ready(back); else back(hot.data); }
  document.documentElement.dataset.ready = '1';
}
boot().catch((e) => { console.error(e); $('bar').hidden = true; $('loadt').textContent = 'Oyun açılamadı. Sayfayı yenileyip tekrar dene. (' + (e && e.message) + ')'; });
