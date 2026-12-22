// Bütün sesler kodla üretilir: motor, rüzgâr, gümbürtü, çarpışmalar ve müzik (Web Audio)
import { clamp, lerp } from './util.js';

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function createAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, on = true, N = null, B = null, acc = 0, last = {}, timer = 0;
  const VOL = 0.34, TOP = () => Math.min(19000, ctx.sampleRate * 0.45); // VOL: kırpıcı girişi ±2 aralığını kapladığı için yarım
  const mus = { t: 0, i: 0, level: 0, run: false };

  function noise(sec, brown) {
    const b = ctx.createBuffer(1, (ctx.sampleRate * sec) | 0, ctx.sampleRate), d = b.getChannelData(0); let q = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { q = (q + 0.02 * w) / 1.02; d[i] = q * 3.5; } else d[i] = w; }
    if (brown) for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] = d[i] * k + d[d.length - 2000 + i] * (1 - k); } return b;
  }
  // Motor döngüsü: V8 ateşleme darbeleri, her silindirin sesi biraz farklı
  function engine(form, hiss) {
    const sr = ctx.sampleRate, per = Math.round(sr / 150), n = 192, len = per * n, b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0), L = Math.round(sr * 0.05), ir = new Float32Array(L), cyl = [1, 0.74, 0.93, 0.70, 1, 0.82, 0.88, 0.66];
    for (let i = 0; i < L; i++) { const t = i / sr; let v = 0; for (const [f, a, k] of form) v += a * Math.sin(6.283 * f * t + f) * Math.exp(-t / k); ir[i] = v + (Math.random() * 2 - 1) * hiss * Math.exp(-t / 0.004); }
    for (let p = 0; p < n; p++) { const a = cyl[p % 8] * (0.92 + Math.random() * 0.16), o = p * per + ((Math.random() - 0.5) * per * 0.03 | 0) + len; for (let i = 0; i < L; i++) d[(o + i) % len] += ir[i] * a; }
    let m = 0; for (let i = 0; i < len; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < len; i++) d[i] = Math.tanh((d[i] / m) * 2.2) * 0.8; return b;
  }
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filt = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
  const loop = (buf, to, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random() * buf.duration * 0.9); return s; };

  function build() {
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18; const clip = ctx.createWaveShaper(), cu = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); cu[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36)); } clip.curve = cu; clip.connect(ctx.destination); const master = gain(on ? VOL : 0, clip); comp.connect(master);
    const lp = filt('lowpass', TOP(), 0.4, comp), sfx = gain(1, lp), music = gain(0.34, lp), duck = gain(1, music), fx = gain(1, sfx);
    B = { w: noise(2), b: noise(4, true), lo: engine([[88, 1, 0.024], [176, 0.8, 0.017], [310, 0.45, 0.011], [560, 0.22, 0.007]], 0.18), hi: engine([[150, 0.5, 0.018], [420, 0.8, 0.010], [900, 0.65, 0.006], [1700, 0.42, 0.004], [2900, 0.2, 0.002]], 0.35) };
    const eg = gain(0, sfx), ef = filt('lowpass', 1200, 0.8, eg), gl = gain(1, ef), gh = gain(0, ef), el = loop(B.lo, gl), eh = loop(B.hi, gh);
    const wg = gain(0, sfx), wf = filt('bandpass', 600, 0.5, wg); loop(B.w, wf); const hg = gain(0, sfx), hf = filt('highpass', 2600, 0.4, hg); loop(B.w, hf, 0.9);
    const rg = gain(0, sfx), rf = filt('lowpass', 150, 0.7, rg); loop(B.b, rf); const kg = gain(0, sfx), kf = filt('bandpass', 1050, 7, kg); loop(B.w, kf, 1.1); const cg = gain(0, sfx), cf = filt('bandpass', 2700, 1.6, cg); loop(B.w, cf, 0.8);
    const ng = gain(0, sfx), nf = filt('bandpass', 900, 0.7, ng); loop(B.w, nf, 0.7); const ag = gain(0, sfx), af = filt('bandpass', 5200, 0.5, ag); loop(B.w, af, 1);
    const dl = ctx.createDelay(1), fb = gain(0.36, dl), df = filt('lowpass', 2600, 0.3, fb); dl.delayTime.value = 0.34; dl.connect(df); dl.connect(music);
    N = { comp, master, lp, sfx, music, duck, fx, eg, ef, gl, gh, el, eh, wg, wf, hg, hf, rg, rf, kg, kf, cg, ng, nf, ag, dl };
  }
  const set = (p, v, k = 0.05) => p.setTargetAtTime(v, ctx.currentTime, k);
  const panTo = (p, to) => { if (!p || !ctx.createStereoPanner) return to; const s = ctx.createStereoPanner(); s.pan.value = clamp(p, -1, 1); s.connect(to); return s; };

  // tek seferlik gürültü ve ton
  function nz({ buf = 'w', type = 'bandpass', f0 = 1000, f1 = f0, q = 0.8, dur = 0.3, at = 0.004, g = 0.5, pan = 0, d = 0, rate = 1, to = N.fx }) {
    const t = ctx.currentTime + d, s = ctx.createBufferSource(), a = gain(0, panTo(pan, to)), f = filt(type, f0, q, a); s.buffer = B[buf]; s.loop = true; s.playbackRate.value = rate; s.connect(f); f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + at); a.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  function tn({ w = 'sine', f0 = 200, f1 = f0, dur = 0.3, at = 0.004, g = 0.4, pan = 0, d = 0, to = N.fx, lp = 0, det = 0 }) {
    const t = ctx.currentTime + d, o = ctx.createOscillator(), a = gain(0, panTo(pan, to)); o.type = w; o.detune.value = det; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(15, f1), t + dur); if (lp) o.connect(filt('lowpass', lp, 1, a)); else o.connect(a);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + at); a.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.start(t); o.stop(t + dur + 0.02);
  }
  const R = (a, b) => a + Math.random() * (b - a), crackle = (n, span, g, pan) => { for (let i = 0; i < n; i++) nz({ f0: R(700, 3600), q: 2, dur: R(0.02, 0.09), g: g * R(0.3, 1), d: R(0, span), pan }); };
  const boom = (k, dur) => { tn({ f0: 78, f1: 26, dur, g: 0.95 * k }); nz({ buf: 'b', type: 'lowpass', f0: 900, f1: 70, dur: dur * 1.5, g: 1.1 * k }); };
  const S = {
    ui: () => tn({ w: 'triangle', f0: 620, f1: 840, dur: 0.07, g: 0.16 }),
    crash: ({ c = 10, big }) => { const k = clamp(c / 34, 0.12, 1); nz({ buf: 'b', type: 'lowpass', f0: 1100, f1: 120, dur: 0.35 + k * 0.3, g: 1.1 * k }); nz({ f0: 3000, f1: 900, q: 0.6, dur: 0.12 + 0.18 * k, g: 0.55 * k }); tn({ f0: 110, f1: 36, dur: 0.24, g: 0.9 * k }); if (c > 8) for (const f of [517, 883, 1307, 2113, 3167]) tn({ f0: f * R(0.96, 1.05), dur: R(0.1, big ? 0.8 : 0.4), g: 0.07 * k }); if (c > 14) crackle(5, 0.25, 0.3 * k); },
    whoosh: ({ pan = 0, v = 40 }) => { nz({ f0: 420, f1: 1500, q: 0.9, dur: 0.2, at: 0.09, g: 0.5, pan }); nz({ f0: 1400, f1: 320, q: 0.9, dur: 0.34, at: 0.03, d: 0.11, g: 0.36, pan }); if (v > 60) tn({ w: 'sawtooth', f0: 410, f1: 330, dur: 0.42, at: 0.06, g: 0.05, pan, lp: 1400 }); },
    pick: () => { [660, 880, 1320].forEach((f, i) => tn({ w: 'triangle', f0: f, dur: 0.2, g: 0.2, d: i * 0.055 })); nz({ type: 'highpass', f0: 3000, f1: 7000, dur: 0.4, at: 0.05, g: 0.12 }); },
    bonus: () => { tn({ w: 'square', f0: 990, dur: 0.07, g: 0.05 }); tn({ w: 'square', f0: 1320, dur: 0.12, g: 0.05, d: 0.06 }); },
    land: ({ im = 6 }) => { const k = clamp(im / 14, 0.25, 1); tn({ f0: 96, f1: 34, dur: 0.3, g: 0.95 * k }); nz({ buf: 'b', type: 'lowpass', f0: 700, f1: 90, dur: 0.4, g: 0.9 * k }); nz({ f0: 1150, f1: 760, q: 9, dur: 0.24, g: 0.5 * k }); },
    curb: () => { tn({ f0: 120, f1: 60, dur: 0.09, g: 0.5 }); tn({ f0: 110, f1: 55, dur: 0.1, g: 0.42, d: 0.07 }); },
    crack: ({ d = 0.5, pan = 0 }) => { nz({ f0: 2400, f1: 500, q: 0.7, dur: 0.2, g: 0.55 * d, pan }); crackle(8, 0.7, 0.4 * d, pan); nz({ buf: 'b', type: 'lowpass', f0: 420, f1: 60, dur: 1.5, at: 0.05, g: 0.9 * d, pan }); },
    quake: ({ d = 0.6 }) => { nz({ buf: 'b', type: 'lowpass', f0: 260, f1: 70, dur: 2.2, at: 0.2, g: 1.2 * d }); crackle(6, 1.2, 0.25 * d); },
    building: ({ d = 0.6, pan = 0 }) => { nz({ buf: 'b', type: 'lowpass', f0: 760, f1: 90, dur: 2.9, at: 0.25, g: 1.25 * d, pan: pan * 0.7 }); crackle(16, 1.9, 0.4 * d, pan * 0.7); for (let i = 0; i < 7; i++) tn({ f0: R(2600, 6200), dur: R(0.05, 0.2), g: 0.025 * d, d: R(0.1, 1.2), pan }); },
    derail: () => { for (const [f, p] of [[1650, -0.3], [2210, 0.3], [2930, 0]]) tn({ w: 'sawtooth', f0: f, f1: f * 0.72, dur: 1.5, at: 0.05, g: 0.05, pan: p, lp: 5200 }); nz({ f0: 3300, f1: 1900, q: 5, dur: 1.5, at: 0.05, g: 0.4 }); nz({ buf: 'b', type: 'lowpass', f0: 500, f1: 90, dur: 1.9, g: 0.9 }); tn({ w: 'triangle', f0: 1480, dur: 0.5, g: 0.1 }); tn({ w: 'triangle', f0: 1480, dur: 0.6, g: 0.1, d: 0.26 }); },
    groan: () => { for (const f of [58, 87.5, 131]) tn({ w: 'sawtooth', f0: f, f1: f * 0.76, dur: 2.2, at: 0.4, g: 0.16, lp: 620, det: R(-12, 12) }); nz({ buf: 'b', type: 'bandpass', f0: 240, f1: 120, q: 3, dur: 2.2, at: 0.3, g: 0.9 }); },
    impact: ({ d = 1 }) => { boom(d, 1.15); crackle(12, 1.1, 0.45 * d); },
    burst: ({ pan = 0 }) => { nz({ type: 'highpass', f0: 700, f1: 1500, dur: 1.4, at: 0.03, g: 0.42, pan }); tn({ f0: 150, f1: 50, dur: 0.25, g: 0.6, pan }); },
    splash: () => { nz({ type: 'lowpass', f0: 5200, f1: 500, dur: 0.75, g: 0.75 }); tn({ f0: 130, f1: 48, dur: 0.22, g: 0.6 }); },
    wave: ({ d = 0.5 }) => { nz({ f0: 420, f1: 1100, q: 0.5, dur: 1.9, at: 0.5, g: 0.55 * d, pan: 0.7 }); nz({ type: 'highpass', f0: 2500, dur: 1.4, at: 0.2, d: 0.5, g: 0.2 * d, pan: 0.6 }); },
    shift: () => { nz({ buf: 'b', type: 'lowpass', f0: 520, f1: 130, dur: 0.12, g: 0.8 }); nz({ f0: 1700, f1: 700, q: 1.2, dur: 0.06, g: 0.14 }); },
    jump: () => { tn({ f0: 62, f1: 30, dur: 1.4, at: 0.02, g: 0.7 }); nz({ f0: 300, f1: 900, q: 0.8, dur: 1.2, at: 0.5, g: 0.26 }); },
    fall: () => { boom(0.8, 1.4); tn({ w: 'sawtooth', f0: 210, f1: 38, dur: 1.5, g: 0.13, lp: 800 }); },
    finish: () => { boom(1, 1.6); crackle(20, 2, 0.5); [57, 64, 69, 73, 76].forEach((m, i) => tn({ w: 'sawtooth', f0: hz(m), dur: 3.4, at: 0.3 + i * 0.07, g: 0.07, lp: 2200, det: i * 4 - 8 })); },
    go: () => { [69, 76, 81].forEach((m, i) => tn({ w: 'sawtooth', f0: hz(m), dur: 0.4, g: 0.08, d: i * 0.07, lp: 3200 })); },
    checkpoint: () => { tn({ w: 'triangle', f0: hz(76), dur: 0.2, g: 0.13 }); tn({ w: 'triangle', f0: hz(81), dur: 0.34, g: 0.13, d: 0.1 }); },
    respawn: () => { nz({ f0: 300, f1: 2400, q: 0.7, dur: 0.5, at: 0.35, g: 0.3 }); },
    star: ({ i = 0 }) => { tn({ w: 'triangle', f0: hz([76, 81, 88][i]), dur: 0.5, g: 0.22 }); nz({ type: 'highpass', f0: 5000, dur: 0.2, g: 0.08 }); },
    thunder: ({ d = 1 }) => { nz({ buf: 'b', type: 'lowpass', f0: 500, f1: 60, dur: 3.6, at: 0.06, g: 1.2 * d }); crackle(8, 0.5, 0.3 * d); },
  };

  // ---- müzik: 130 vuruş, dört akor, gerilime göre katman
  const BPM = 130, ST = 60 / BPM / 4, ROOT = [33, 29, 36, 31], CH = [[57, 60, 64, 69], [53, 57, 60, 65], [55, 60, 64, 67], [55, 59, 62, 67]], BASS = [0, -1, 0, 12, -1, 0, 0, -1, 0, -1, 12, 0, -1, 0, 7, 12], ARP = [0, 2, 1, 3, 2, 1, 3, 2], LEAD = [76, 0, 0, 79, 0, 0, 76, 0, 74, 0, 72, 0, 74, 0, 0, 0, 72, 0, 0, 74, 0, 0, 76, 0, 69, 0, 0, 0, 0, 0, 0, 0];
  function voice(w, f, t, dur, g, cut, to, det = 0, at = 0.004) { const o = ctx.createOscillator(), a = gain(0, to), l = filt('lowpass', cut, 2, a); o.type = w; o.frequency.value = f; o.detune.value = det; o.connect(l); l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.35), t + dur); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + at); a.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.start(t); o.stop(t + dur + 0.02); }
  function hit(t, type, f, dur, g) { const s = ctx.createBufferSource(), a = gain(0, N.music), l = filt(type, f, 0.8, a); s.buffer = B.w; s.connect(l); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.start(t, Math.random()); s.stop(t + dur + 0.02); }
  function sched() {
    if (!ctx || !mus.run || ctx.state !== 'running') return; const now = ctx.currentTime; if (mus.t < now) mus.t = now + 0.05;
    while (mus.t < now + 0.24) {
      const t = mus.t, i = mus.i, s = i % 16, bar = Math.floor(i / 16), c = bar % 4, L = mus.level;
      if (s === 0) for (const m of CH[c].slice(0, 3)) for (const d of [-9, 9]) voice('sawtooth', hz(m), t, ST * 17, 0.05, L ? 900 : 1300, N.duck, d, 0.25);
      if (L > 0) {
        if (s % 4 === 0) { const o = ctx.createOscillator(), a = gain(0, N.music); o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11); a.gain.setValueAtTime(0.95, t); a.gain.exponentialRampToValueAtTime(0.001, t + 0.27); o.connect(a); o.start(t); o.stop(t + 0.3); N.duck.gain.setValueAtTime(0.45, t); N.duck.gain.linearRampToValueAtTime(1, t + 0.17); }
        if (s === 4 || s === 12) { hit(t, 'bandpass', 1900, 0.17, 0.75); hit(t, 'highpass', 5200, 0.09, 0.3); } if (s % 2 === 0 || L > 1) hit(t, 'highpass', 8200, s % 4 === 2 ? 0.09 : 0.03, s % 4 === 2 ? 0.24 : 0.13);
        const b = BASS[s]; if (b >= 0) { voice('sawtooth', hz(ROOT[c] + b), t, ST * 1.25, 0.42, L > 1 ? 1250 : 760, N.duck); voice('square', hz(ROOT[c] + b), t, ST * 1.1, 0.16, 420, N.duck); }
      }
      if (L > 0 || s % 2 === 0) { const m = CH[c][ARP[(i >> (L > 0 ? 0 : 1)) % 8]] + (s > 7 ? 12 : 0); voice('square', hz(m), t, ST * 1.4, L > 1 ? 0.10 : 0.07, L > 1 ? 3400 : 1700, N.dl); if (L) voice('square', hz(m), t, ST * 1.2, 0.055, L > 1 ? 3800 : 2000, N.duck); }
      if (L > 1 && bar % 8 > 3) { const m = LEAD[i % 32]; if (m) for (const d of [-7, 7]) voice('sawtooth', hz(m), t, ST * 3.2, 0.10, 4200, N.dl, d, 0.012); }
      mus.t += ST; mus.i++;
    }
  }

  return {
    get on() { return on; }, get ctx() { return ctx; }, sched,
    unlock() { if (!AC) return; try { if (!ctx) { ctx = new AC({ latencyHint: 'interactive' }); build(); mus.run = true; timer = setInterval(sched, 40); } if (ctx.state !== 'running') ctx.resume().catch(() => {}); } catch (e) { ctx = null; } },
    toggle(v = !on) { on = v; if (N) set(N.master.gain, on ? VOL : 0, 0.02); return on; },
    suspend() { if (ctx) ctx.suspend().catch(() => {}); }, resume() { if (ctx) ctx.resume().catch(() => {}); },
    play(k, o = {}) { if (!ctx || !on || ctx.state !== 'running' || !S[k]) return; const n = ctx.currentTime, gap = k === 'crash' ? 0.07 : k === 'curb' ? 0.18 : k === 'wave' ? 1.1 : 0.03; if (n - (last[k] ?? -9) < gap) return; last[k] = n; S[k](o); },
    update(G, dt, paused) {
      if (!ctx || !N) return; acc += dt; if (acc < 0.03 && !paused) return; acc = 0; const c = G.car, m = G.mode, drive = m === 'play' || m === 'intro' || m === 'win', r = clamp(c.rpm, 0.1, 1.1), sm = clamp(G.ts);
      const idle = m === 'title', vol = paused ? 0 : 1, sp = clamp(c.v / 60, 0, 1.4), rate = lerp(0.36, 1.62, r) * lerp(0.6, 1, sm) * (1 + 0.007 * Math.sin(G.T * 9.3) * r - 0.012 * Math.abs(c.steer || 0));
      set(N.el.playbackRate, rate, 0.025); set(N.eh.playbackRate, rate, 0.025); set(N.eg.gain, vol * (idle ? 0.13 : m === 'fail' ? 0.05 : 0.22 + 0.16 * c.nk), idle ? 0.3 : 0.06); set(N.ef.frequency, idle ? 420 : lerp(900, 5200, r * r) + c.nk * 2600, 0.05); set(N.gl.gain, 1 - r * 0.45, 0.05); set(N.gh.gain, r * r * 0.75, 0.05);
      set(N.wg.gain, vol * (drive ? sp * sp * 0.20 : 0)); set(N.wf.frequency, 380 + sp * 900); set(N.hg.gain, vol * (drive && c.ground ? sp * 0.055 + c.flood * 0.20 : 0)); set(N.rg.gain, vol * (idle ? 0.10 : 0.13 + G.danger * 0.95 + Math.min(1.4, G.shake) * 0.65 + c.rough * 0.5 + (m === 'fail' ? 0.9 : 0)), 0.12); set(N.rf.frequency, 110 + G.danger * 130);
      set(N.kg.gain, vol * (drive && c.ground ? clamp((Math.abs(c.vt) - 9) / 9) * 0.55 + (c.brake > 0.3 ? 0.36 : 0) : 0), 0.04); set(N.kf.frequency, 900 + sp * 320); set(N.cg.gain, vol * c.scrape * 0.55, 0.03); set(N.ng.gain, vol * c.nk * 0.34); set(N.nf.frequency, 650 + sp * 900); set(N.ag.gain, vol * (G.wet || 0) * 0.075, 0.3);
      set(N.lp.frequency, m === 'fail' ? 700 : sm < 0.85 ? lerp(500, 5000, sm) : TOP(), 0.07); set(N.music.gain, paused ? 0.14 : m === 'fail' ? 0.14 : idle ? 0.95 : 0.52, 0.2); mus.level = m === 'play' ? (G.danger > 0.4 || c.s > 1350 ? 2 : 1) : m === 'intro' ? 1 : 0;
    },
  };
}
