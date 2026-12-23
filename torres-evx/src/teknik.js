// Teknik sayfası: şarj hesabı ve renk listesi.
import { PAINTS } from './materials.js';
const $ = (s) => document.querySelector(s), CAP = 80.6;
// DC güç eğrisi (kW), %10–80 toplamı 36 dakikaya denk gelecek şekilde ölçeklenir
const raw = (s) => (s < 50 ? 118 : s < 80 ? 112 - (s - 50) * 64 / 30 : 40 - (s - 80) * 1.6), mins = (a, b, f) => { let m = 0; for (let s = a; s < b; s++) m += CAP / 100 / f(s + 0.5) * 60; return m; }, K = mins(10, 80, raw) / 36, dc = (s) => Math.min(120, raw(s) * K);
const say = (m) => { const t = Math.round(m), h = Math.floor(t / 60), d = t % 60; return h ? `${h} saat${d ? ` ${d} dakika` : ''}` : `${d} dakika`; };
function calc() { const a = $('#cFrom'), b = $('#cTo'); let x = +a.value, y = +b.value; if (y <= x) { y = Math.min(100, x + 5); b.value = y; } $('#cFromO').textContent = `%${x}`; $('#cToO').textContent = `%${y}`; const e = CAP * (y - x) / 100, ac = e / 0.92 / 11 * 60; $('#cRes').innerHTML = `<span><b>${say(mins(x, y, dc))}</b> DC hızlı şarj, 120 kW</span><span><b>${say(ac)}</b> AC, 11 kW</span><span><b>${Math.round(503 * (y - x) / 100)} km</b> eklenen menzil (WLTP)</span>`; }
for (const id of ['#cFrom', '#cTo']) $(id).addEventListener('input', calc); $('#calc').addEventListener('submit', (e) => e.preventDefault()); calc();
$('#cols').innerHTML = PAINTS.map((p) => `<li><i style="background:${p.c}"></i>${p.ad}</li>`).join('');
