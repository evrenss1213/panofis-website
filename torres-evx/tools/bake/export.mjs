// Model → ışık hesabı → sıkıştırılmış veri dosyaları. Kullanım: node tools/bake/export.mjs [yön sayısı=1024]
import { writeFileSync, mkdirSync } from 'node:fs';
import { parts, WHEELS, MAT, BONE, GLASS0 } from '../model/index.js';
import { mirrorBone } from '../model/geo.js';
import { Rig, apply } from '../../src/rig.js';
import { pack } from '../../src/codec.js';
import { Baker, shF, shU, toF, toU } from './bake.js';
import { facing, eyes } from './facing.js';
const ND = +(process.argv[2] || 1024), t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a), M = MAT, K = BONE, mn = Object.keys(MAT);
const { G, sec } = parts(1); log('model', G.n);
// --- hangi köşeler saklanır (aynalı kopyalar düşer)
const nG = G.n, kind = new Uint8Array(nG), secOf = new Uint8Array(nG), keep = new Uint8Array(nG).fill(1); // kind: 0 tek, 1 aynalı, 2 teker
sec.forEach((s, k) => { for (let i = s.v[0]; i < s.v[1]; i++) { secOf[i] = k; if (s.kind) kind[i] = 2; } for (const [a, b, c] of s.R) for (let i = a; i < b; i++) { kind[i] = 1; keep[c + i - a] = 0; } });
const src = new Int32Array(nG); for (let i = 0; i < nG; i++) src[i] = i; for (const s of sec) for (const [a, b, c] of s.R) for (let i = a; i < b; i++) src[c + i - a] = i;
// --- tam sahne (tekerlekler yerinde): konum, üçgen ve kaynak köşe
function scene(wset, pose) {
  const P = [], src2 = [], bone = [], I = [], IG = [], mat = [], rig = new Rig(G.rig); Object.assign(rig.pose, pose); rig.update();
  const putV = (i, x, y, z, b) => { const m = rig.m[b], q = apply(m, [x, y, z]); P.push(q[0], q[1], q[2]); src2.push(src[i]); mat.push(G.M[i * 4]); return P.length / 3 - 1; };
  for (const s of sec) {
    if (s.set > 2 && s.set !== wset) continue;
    const place = s.kind ? WHEELS.filter((w) => w[5] & s.kind) : [null];
    for (const w of place) { const b0 = P.length / 3; for (let i = s.v[0]; i < s.v[1]; i++) { const x = G.P[i * 3], y = G.P[i * 3 + 1], z = G.P[i * 3 + 2]; if (w) putV(i, w[0] + x * w[3], w[1] + y, w[2] + z * w[3], w[4]); else putV(i, x, y, z, G.M[i * 4 + 1]); } for (let t = s.i[0]; t < s.i[1]; t++) I.push(G.I[t] - s.v[0] + b0); for (let t = s.g[0]; t < s.g[1]; t++) IG.push(G.IG[t] - s.v[0] + b0); }
  }
  const T = {}; T[M.gWind] = 0.80; T[M.gSide] = 0.72; T[M.gBack] = 0.40; T[M.gRoof] = 0.35; T[M.gLamp] = 0.9; T[M.gTail] = 0.5; T[M.gScreen] = 1;
  const trans = shF(IG.length / 3); for (let t = 0; t < trans.length; t++) trans[t] = T[mat[IG[t * 3]]] ?? 1; return { P: toF(P), I: toU(I), IG: toU(IG), trans, src: src2 };
}
const OPEN = { dFL: 1, dFR: 1, dRL: 1, dRR: 1, gate: 1, hood: 1, flap: 1 };
{ const e = eyes(); log('yön düzeltme', facing(G, sec, [{ S: scene(3, {}), eyes: [...e.ext, ...e.inn], rays: 9000 }, { S: scene(3, OPEN), eyes: e.op, rays: 24000 }])); }
const S = [scene(3, {}), scene(3, OPEN), scene(4, {})]; log('sahneler', S.map((s) => s.I.length / 3).join(' '));
// --- alıcılar: [saklanan köşe × durum] ; teker köşeleri 5 açıda
const st = []; for (let i = 0; i < nG; i++) if (keep[i]) st.push(i); const nS = st.length, idOf = new Int32Array(nG).fill(-1); st.forEach((i, k) => { idOf[i] = k; });
const adj = Array.from({ length: nS }, () => []); for (const L of [G.I, G.IG]) for (let t = 0; t < L.length; t += 3) { const a = idOf[L[t]], b = idOf[L[t + 1]], c = idOf[L[t + 2]]; if (a < 0 || b < 0 || c < 0) continue; adj[a].push(b, c); adj[b].push(a, c); adj[c].push(a, b); }
// ışın çıkışları köşenin çevresine dağıtılır (komşu kenarlara doğru): köşe değeri, etrafındaki alanın ortalaması olur
const offs = st.map((i, k) => { const u = [...new Set(adj[k])].filter((j) => { const a = i * 3, b = st[j] * 3; return G.N[a] * G.N[b] + G.N[a + 1] * G.N[b + 1] + G.N[a + 2] * G.N[b + 2] > 0.85; }), o = []; for (let q = 0; q < 4; q++) { if (!u.length) { o.push(0, 0, 0); continue; } const b = st[u[Math.floor(q * u.length / 4)]] * 3, a = i * 3, v = [G.P[b] - G.P[a], G.P[b + 1] - G.P[a + 1], G.P[b + 2] - G.P[a + 2]], l = Math.hypot(...v), g = 0.5 * Math.min(1, 0.05 / (l || 1)); o.push(v[0] * g, v[1] * g, v[2] * g); } return o; }), RJ = [];
const rigO = new Rig(G.rig); Object.assign(rigO.pose, OPEN); rigO.update();
const RP = [], RN = [], own = [[], [], []]; // own[durum] = [saklanan köşe]
for (let q = 0; q < 2; q++) for (let k = 0; k < nS; k++) { const i = st[k], p = [G.P[i * 3], G.P[i * 3 + 1], G.P[i * 3 + 2]], n = [G.N[i * 3], G.N[i * 3 + 1], G.N[i * 3 + 2]]; if (kind[i] === 2) { if (q) continue; const w = WHEELS[sec[secOf[i]].kind === 2 ? 2 : 0], e = sec[secOf[i]].set === 4 ? 2 : 0; for (let r = 0; r < 5; r++) { const a = r * Math.PI * 0.4, c = Math.cos(a), s = Math.sin(a); RP.push(w[0] + p[0] * c - p[1] * s, w[1] + p[0] * s + p[1] * c, w[2] + p[2]); RN.push(n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]); for (let j = 0; j < 4; j++) { const v = offs[k].slice(j * 3, j * 3 + 3); RJ.push(v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]); } own[e].push([RP.length / 3 - 1, k]); } } else { const m = q ? rigO.m[G.M[i * 4 + 1]] : null; if (m) { const v = apply(m, p), z = apply(m, [0, 0, 0]), w = apply(m, n); RP.push(...v); let N = [w[0] - z[0], w[1] - z[1], w[2] - z[2]]; const l = Math.hypot(...N) || 1; RN.push(N[0] / l, N[1] / l, N[2] / l); for (let j = 0; j < 4; j++) { const u = apply(m, offs[k].slice(j * 3, j * 3 + 3)); RJ.push(u[0] - z[0], u[1] - z[1], u[2] - z[2]); } } else { RP.push(...p); RN.push(...n); RJ.push(...offs[k]); } own[q].push([RP.length / 3 - 1, k]); } }
// zemin ızgarası
const FL = { x0: -1.8, z0: 0, dx: 0.05, dz: 0.05, nx: 172, nz: 60 }; FL.data = shF(FL.nx * FL.nz * 2).fill(1); const f0 = RP.length / 3; for (let j = 0; j < FL.nz; j++) for (let i = 0; i < FL.nx; i++) { RP.push(FL.x0 + i * FL.dx, 0.0004, FL.z0 + j * FL.dz); RN.push(0, 1, 0); RJ.push(0.02, 0, 0, -0.02, 0, 0, 0, 0, 0.02, 0, 0, -0.02); }
const ceil = { y: 3.6, x: 2.3, hx: 3.3, hz: 1.55 };
const B = new Baker({ P: toF(RP), N: toF(RN), J: toF(RJ), scenes: S, floor: FL, ceil }); await B.start(); log('ağaçlar');
const MO = (x) => { x = Math.min(1023, Math.max(0, x)) | 0; x = (x | (x << 16)) & 0x030000FF; x = (x | (x << 8)) & 0x0300F00F; x = (x | (x << 4)) & 0x030C30C3; return (x | (x << 2)) & 0x09249249; };
const sorted = (l) => { const key = new Map(); for (const [r] of l) key.set(r, MO(RP[r * 3] / 5.6 * 1023 + 60) * 4 + MO(RP[r * 3 + 1] / 2.6 * 1023) * 2 + MO((RP[r * 3 + 2] + 1.9) / 3.8 * 1023)); return l.sort((a, b) => key.get(a[0]) - key.get(b[0])); };
own.forEach(sorted); const lists = own.map((l) => toU(l.map((q) => q[0])));
const fl = toU(Array.from({ length: FL.nx * FL.nz }, (_, i) => f0 + i)), fE = []; for (const q of [0, 1]) { const { out } = await B.sky(fl, q, q, ND < 256 ? 384 : 2048); fE.push(out); } log('zemin');
const top = [0, 0]; { const o = fE[0]; for (let i = 0; i < fl.length; i++) for (let k = 0; k < 2; k++) top[k] = Math.max(top[k], o[i * 8 + k]); } for (const q of [0, 1]) for (let i = 0; i < fl.length; i++) FL.data[q * fl.length + i] = 0.6 * fE[q][i * 8] / top[0] + 0.4 * fE[q][i * 8 + 1] / top[1];
// --- seken ışık: iki kaba tur, sonra ince tur
const alb = new Float32Array(64).fill(0.06); for (const [k, v] of Object.entries({ paint: 0.45, roof: 0.4, gloss: 0.03, plastic: 0.05, chrome: 0.55, satin: 0.45, rubber: 0.03, rim: 0.5, rim2: 0.06, disc: 0.4, caliper: 0.35, felt: 0.22, liner: 0.02, leather: 0.09, leather2: 0.10, dash: 0.08, trim: 0.35, piano: 0.03, housing: 0.3, garnish: 0.2, metal: 0.4, gun: 0.2, alu: 0.5, orange: 0.4, carpet: 0.07, jamb: 0.42, seal: 0.02, white: 0.7, mirror: 0.6, red: 0.3, under: 0.05, tire2: 0.03 })) alb[M[k]] = v;
let E = null, near = null; const NB = [Math.min(192, ND), Math.min(256, ND), ND];
for (let p = 0; p < 3; p++) {
  const Bv = [null, null, null]; if (E) for (let q = 0; q < 3; q++) { const e = E[q === 1 ? 1 : 0], n = S[q].src.length, b = shF(n * 3); for (let i = 0; i < n; i++) { const s = S[q].src[i], k = idOf[s], a = alb[G.M[s * 4]]; for (let c = 0; c < 3; c++) b[i * 3 + c] = e[k * 8 + c] * a; } Bv[q] = b; }
  const e = [new Float32Array(nS * 8), new Float32Array(nS * 8)], nr = new Float32Array(nS * 2);
  for (let q = 0; q < 3; q++) { const r = await B.sky(lists[q], q, q === 1 ? 1 : 0, NB[p], Bv[q]), l = own[q]; for (let j = 0; j < l.length; j++) { const k = l[j][1], w = kind[st[k]] === 2 ? 0.2 : 1; for (let c = 0; c < 8; c++) e[q === 1 ? 1 : 0][k * 8 + c] += r.out[j * 8 + c] * w; nr[k * 2 + (q === 1 ? 1 : 0)] += r.near[j] / Math.max(1e-6, r.out[j * 8 + 6]) * w; } }
  for (let k = 0; k < nS; k++) if (kind[st[k]] === 2) for (let c = 0; c < 8; c++) e[1][k * 8 + c] = e[0][k * 8 + c]; E = e; near = nr; log('tur', p + 1, NB[p]);
}
for (let k = 0; k < nS; k++) { const i = st[k]; if (sec[secOf[i]].set !== 0) continue; const a = G.A[i * 2], b = G.A[i * 2 + 1]; for (let c = 0; c < 3; c++) { E[0][k * 8 + c] *= b; E[1][k * 8 + c] *= a; } } // panel kıvrımlarında aralık karartması
// --- iç ışık kaynakları
const em = [], cells = new Map(); { const P0 = S[0].P, I = S[0].I, s = S[0].src; for (let t = 0; t < I.length; t += 3) { const v = s[I[t]], m = G.M[v * 4], g = G.M[v * 4 + 2], ch = m === M.ambient && g !== 30 ? 0 : m === M.bulb && g === 20 ? 1 : m === M.cluster || m === M.screen ? 2 : -1; if (ch < 0) continue; const a = [0, 1, 2].map((k) => P0.slice(I[t + k] * 3, I[t + k] * 3 + 3)), u = [0, 1, 2].map((k) => a[1][k] - a[0][k]), w = [0, 1, 2].map((k) => a[2][k] - a[0][k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], A = Math.hypot(...n) / 2; if (A < 1e-12) continue; const c = [0, 1, 2].map((k) => (a[0][k] + a[1][k] + a[2][k]) / 3), key = ch + ':' + c.map((v) => Math.floor(v / (ch ? 0.05 : 0.055))).join(','); let e = cells.get(key); if (!e) cells.set(key, e = { c: [0, 0, 0], n: [0, 0, 0], A: 0, ch }); for (let k = 0; k < 3; k++) { e.c[k] += c[k] * A; e.n[k] += n[k] / 2; } e.A += A; } }
for (const e of cells.values()) { const l = Math.hypot(...e.n) || 1, n = e.n.map((v) => v / l); if (l < e.A * 0.2) continue; em.push(...e.c.map((v, k) => v / e.A + n[k] * 0.006), ...n, e.A / Math.PI, e.ch); } log('iç ışık örneği', em.length / 8);
const inside = own[0].filter(([r, k]) => { const s = sec[secOf[st[k]]]; const y = G.P[st[k] * 3 + 1], x = G.P[st[k] * 3]; const b = G.M[st[k] * 4 + 1], m = G.M[st[k] * 4]; return s.set === 1 || (s.set === 0 && !s.kind && y > 0.3 && x > 1.2 && x < 4.6 && b !== K.mL && b !== K.mR && m !== M.paint && m !== M.roof); }), eI = await B.emit(toU(inside.map((q) => q[0])), 0, em), EI = new Float32Array(nS * 3); inside.forEach(([, k], j) => { for (let c = 0; c < 3; c++) EI[k * 3 + c] = eI[j * 3 + c]; }); B.stop(); log('iç ışık');
// --- gömülü köşeleri komşularından doldur, hafif yumuşat
for (let q = 0; q < 2; q++) { const bad = new Uint8Array(nS); let nb = 0; for (let k = 0; k < nS; k++) if (near[k * 2 + q] > 0.62) { bad[k] = 1; nb++; } let left = nb; for (let it = 0; it < 30 && left; it++) { const fix = []; for (let k = 0; k < nS; k++) if (bad[k]) { let n = 0; const s = [0, 0, 0, 0, 0, 0]; for (const j of adj[k]) if (!bad[j]) { n++; for (let c = 0; c < 6; c++) s[c] += E[q][j * 8 + c]; } if (n) fix.push([k, s.map((v) => v / n)]); } if (!fix.length) break; for (const [k, s] of fix) { bad[k] = 0; left--; for (let c = 0; c < 6; c++) E[q][k * 8 + c] = s[c]; } } log('gömülü', q, nb, 'kalan', left); }
const nrm = (k) => { const i = st[k] * 3; return [G.N[i], G.N[i + 1], G.N[i + 2]]; };
for (let it = 0; it < 2; it++) for (const A of [E[0], E[1], EI]) { const w = A === EI ? 3 : 8, o = A.slice(); for (let k = 0; k < nS; k++) { const n = nrm(k); let W = 2; const s = Array.from({ length: Math.min(w, 6) }, (_, c) => A[k * w + c] * 2); for (const j of adj[k]) { const m = nrm(j), d = n[0] * m[0] + n[1] * m[1] + n[2] * m[2]; if (d < 0.94) continue; const p = st[k] * 3, r = st[j] * 3, L = Math.hypot(G.P[p] - G.P[r], G.P[p + 1] - G.P[r + 1], G.P[p + 2] - G.P[r + 2]); const g = 0.25 * Math.exp(-L * L / 0.0009); W += g; for (let c = 0; c < s.length; c++) s[c] += A[j * w + c] * g; } for (let c = 0; c < s.length; c++) o[k * w + c] = s[c] / W; } A.set(o); }
// --- bölge: hangi kapak açıldığında ışığı değişir
const door = new Set([K.dFL, K.dRL, K.gFL, K.gRL, K.hFL, K.hRL, K.mL, K.dFR, K.dRR, K.gate, K.wipR, K.hood, K.flap, K.strL]), zone = (i) => { const s = sec[secOf[i]], b = G.M[i * 4 + 1], x = G.P[i * 3], y = G.P[i * 3 + 1], z = Math.abs(G.P[i * 3 + 2]); if (s.kind) return 0; if (door.has(b)) return 2; if (s.name === 'bay') return 3; if (s.set === 1) return 1; const m = G.M[i * 4]; if (m === M.jamb || m === M.seal) return x < 1.36 ? 3 : 1; if (G.P[i * 3 + 2] > 0.80 && x > 1.03 && x < 1.36 && y > 0.83 && y < 1.05 && m !== M.paint) return 4; if (x < 1.30 && x > 0.15 && y > 0.75 && y < 1.2 && z < 0.8 && m !== M.paint && m !== M.drl && m !== M.lens) return 3; return x > 4.1 && y > 0.6 && z < 0.78 ? 1 : 0; };
// --- parçalar: küme × tür; üçgenler önbelleğe göre sıralanır, köşeler ilk kullanım sırasına girer
function tipsify(tri, nV, cache = 18) { // Sander'in hızlı sıralaması
  const nT = tri.length / 3, live = new Int32Array(nV), off = new Int32Array(nV + 1); for (const v of tri) live[v]++; for (let i = 0; i < nV; i++) off[i + 1] = off[i] + live[i]; const A = new Int32Array(tri.length), p = off.slice(); for (let t = 0; t < tri.length; t++) A[p[tri[t]]++] = (t / 3) | 0; const cT = new Int32Array(nV), done = new Uint8Array(nT), out = [], dead = []; let f = 0, s = cache + 1, cur = 0;
  while (f >= 0) { const N = []; for (let q = off[f]; q < off[f + 1]; q++) { const t = A[q]; if (done[t]) continue; done[t] = 1; for (let k = 0; k < 3; k++) { const v = tri[t * 3 + k]; out.push(v); dead.push(v); N.push(v); live[v]--; if (s - cT[v] > cache) cT[v] = s++; } } let best = -1, m = -1; for (const v of N) if (live[v] > 0) { let pr = 0; if (s - cT[v] + 2 * live[v] <= cache) pr = s - cT[v]; if (pr > m) { m = pr; best = v; } } if (best < 0) { while (dead.length) { const d = dead.pop(); if (live[d] > 0) { best = d; break; } } if (best < 0) { while (cur < nV && live[cur] <= 0) cur++; best = cur < nV ? cur : -1; } } f = best; }
  return out;
}
const chunks = [], defs = []; for (const set of [0, 1, 2]) for (const kd of [0, 1]) defs.push({ set, kd, ax: 0, f: (i) => !sec[secOf[i]].kind && sec[secOf[i]].set === set && kind[i] === kd }); sec.forEach((s, k) => { if (s.kind) defs.push({ set: s.set, kd: 2, ax: s.kind, f: (i) => secOf[i] === k, name: s.name }); });
const file = (d) => (d.set === 0 || d.set === 3 ? 0 : d.set === 4 ? 2 : 1), streams = [0, 1, 2].map(() => ({ V: [], I: [], chunks: [] }));
const q16 = (v) => Math.max(-32768, Math.min(32767, Math.round(v))), oct = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / s, b = y / s; if (z < 0) { const c = (1 - Math.abs(b)) * (a < 0 ? -1 : 1); b = (1 - Math.abs(a)) * (b < 0 ? -1 : 1); a = c; } return [a, b]; };
const hist = {}; const L8 = (v, m) => Math.max(0, Math.min(255, Math.round(255 * Math.sqrt(Math.max(0, v) / m))));
for (const d of defs) {
  const map = new Map(), loc = []; const T = [[], []]; [G.I, G.IG].forEach((L, g) => { for (let t = 0; t < L.length; t += 3) { if (!keep[L[t]] || !d.f(L[t])) continue; for (let k = 0; k < 3; k++) { const v = L[t + k]; let i = map.get(v); if (i === undefined) { i = loc.length; map.set(v, i); loc.push(v); } T[g].push(i); } } }); if (!loc.length) continue;
  const O = T.map((l) => tipsify(l, loc.length)), re = new Int32Array(loc.length).fill(-1), ord = []; for (const l of O) for (let t = 0; t < l.length; t++) { if (re[l[t]] < 0) { re[l[t]] = ord.length; ord.push(loc[l[t]]); } l[t] = re[l[t]]; }
  const F = streams[file(d)]; F.chunks.push({ set: d.set, kind: d.kd, axle: d.ax, nv: ord.length, ni: O[0].length, ng: O[1].length }); F.V.push(...ord); for (const l of O) { let hw = 0; for (const v of l) hw = Math.max(hw, 0); F.I.push(l); }
}
const NAMES = ['govde', 'kabin', 'jant18'], outDir = new URL('../../data/', import.meta.url); mkdirSync(outDir, { recursive: true }); let total = 0;
const EM = [1.2, 1.2, 1.0], IM = [0.05, 0.05, 0.05];
streams.forEach((F, f) => {
  const V = F.V, n = V.length, col = (fn) => { const a = new Int32Array(n); for (let i = 0; i < n; i++) a[i] = fn(V[i], idOf[V[i]]); return a; }, SV = {};
  const px = 8000, on = V.map((i) => oct(G.N[i * 3], G.N[i * 3 + 1], G.N[i * 3 + 2])), dir = V.map((i) => { const k = idOf[i], z = zone(i), q = z >= 2 && z !== 2 ? 1 : 0, o = [0, 1, 2].map((c) => E[0][k * 8 + 3 + c] * (q ? 0.02 : 1) + E[1][k * 8 + 3 + c] * (q ? 1 : 0.15)); const l = Math.hypot(...o); return l < 1e-6 ? on[0] && oct(G.N[i * 3], G.N[i * 3 + 1], G.N[i * 3 + 2]) : oct(o[0] / l, o[1] / l, o[2] / l); });
  const OX = (i) => (kind[i] === 2 ? 0 : 2.5), OY = (i) => (kind[i] === 2 ? 0 : 0.9);
  SV.x = col((i) => q16((G.P[i * 3] - OX(i)) * px)); SV.y = col((i) => q16((G.P[i * 3 + 1] - OY(i)) * px)); SV.z = col((i) => q16(G.P[i * 3 + 2] * px));
  SV.nu = new Int32Array(n); SV.nv = new Int32Array(n); on.forEach((o, i) => { SV.nu[i] = Math.round(o[0] * 2047); SV.nv[i] = Math.round(o[1] * 2047); }); SV.u = col((i) => q16(G.U[i * 2] * 4000)); SV.v = col((i) => q16(G.U[i * 2 + 1] * 4000));
  SV.mat = col((i) => G.M[i * 4]); SV.bone = col((i) => G.M[i * 4 + 1]); SV.grp = col((i) => G.M[i * 4 + 2]); SV.zone = col(zone);
  for (let c = 0; c < 3; c++) { SV['c' + c] = col((i, k) => L8(E[0][k * 8 + c], EM[c]) >> 0); SV['o' + c] = col((i, k) => L8(E[1][k * 8 + c], EM[c])); SV['e' + c] = col((i, k) => L8(EI[k * 3 + c], IM[c])); } SV.du = new Int32Array(n); SV.dv = new Int32Array(n); dir.forEach((o, i) => { SV.du[i] = Math.round(o[0] * 127); SV.dv[i] = Math.round(o[1] * 127); });
  // üçgenler: hw - v (yeni köşe 0)
  const ix = []; for (const l of F.I) { let hw = 0; if (F.I.indexOf(l) % 2) { const p = F.I[F.I.indexOf(l) - 1]; for (const v of p) if (v >= hw) hw = v + 1; } for (const v of l) { ix.push(hw - v); if (v >= hw) hw = v + 1; } }
  const lines = [], meta = { v: 1, n, idx: ix.length, chunks: F.chunks, s: [], px, floor: undefined }; const sz = {}; const add = (name, b) => { const s = Buffer.from(b).toString('base64'); meta.s.push([name, Math.ceil(s.length / 65536)]); for (let i = 0; i < s.length; i += 65536) lines.push(s.slice(i, i + 65536)); sz[name] = Math.round(b.length / 1024); };
  for (const k in SV) add(k, pack(SV[k])); // geniş indis: iki akış (alt 16 bit)
  add('lo', pack(Int32Array.from(ix, (v) => v & 65535), false)); if (ix.some((v) => v > 65535)) add('hi', pack(Int32Array.from(ix, (v) => v >>> 16), false));
  if (f === 0) { meta.rig = G.rig; meta.wheels = WHEELS; meta.mat = MAT; meta.bone = BONE; meta.glass0 = GLASS0; const fb = Buffer.alloc(FL.nx * FL.nz * 4), qc = (A, B) => (A / Math.hypot(1, A) * Math.atan(B / Math.hypot(1, A)) + B / Math.hypot(1, B) * Math.atan(A / Math.hypot(1, B))) / (2 * Math.PI);
    // zemin: ışığın engelsiz haline oranı saklanır (araba yoksa 1); tavan ışığının kendi dağılımı gölgelendiricide hesaplanır
    for (let i = 0; i < fl.length; i++) { const x = FL.x0 + (i % FL.nx) * FL.dx - ceil.x, z = Math.floor(i / FL.nx) * FL.dz, [a, b, h] = [ceil.hx, ceil.hz, ceil.y]; let F = 0; for (const p of [-1, 1]) for (const q of [-1, 1]) F += qc((a + p * x) / h, (b + q * z) / h); for (const o of [0, 1]) { fb[i * 4 + o * 2] = Math.round(255 * Math.min(1, fE[o][i * 8] / F)); fb[i * 4 + o * 2 + 1] = Math.round(255 * Math.min(1, fE[o][i * 8 + 1] / (1 - F))); } } meta.floor = { x0: FL.x0, z0: 0, dx: FL.dx, nx: FL.nx, nz: FL.nz, top }; add('floor', fb); }
  meta.EM = EM; meta.IM = IM; meta.px = px; const txt = '[\n' + [JSON.stringify(meta), ...lines.map((s) => '"' + s + '"')].join(',\n') + '\n]\n'; writeFileSync(new URL(NAMES[f] + '.json', outDir), txt); total += txt.length; log(NAMES[f], n, 'köşe', ix.length / 3, 'üçgen', (txt.length / 1048576).toFixed(2), 'MB', JSON.stringify(sz));
});
const dist = (a, w, c) => { const v = Array.from({ length: nS }, (_, k) => a[k * w + c]).sort((x, y) => x - y); return [0.5, 0.9, 0.99, 0.999, 1].map((q) => v[Math.min(nS - 1, Math.floor(q * nS))].toFixed(4)).join(' '); }; for (let c = 0; c < 3; c++) log('dağılım', c, dist(E[0], 8, c), '|', dist(E[1], 8, c), '|', dist(EI, 3, c));
log('toplam', (total / 1048576).toFixed(2), 'MB', 'tavan', top.map((v) => v.toFixed(3)).join(' '));
