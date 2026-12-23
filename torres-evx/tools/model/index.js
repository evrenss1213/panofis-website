import { Geo, MAT, GLASS0, BONE } from './geo.js';
import { S, CH, L } from './surface.js';
import { body } from './body.js';
import { wheel20, wheel18, tyre, brake } from './wheel.js';
import { front } from './front.js';
import { side } from './side.js';
import { rear } from './rear.js';
import { interior } from './interior.js';
import { bay } from './bay.js';
import { rig } from './rig.js';
import { orient } from '../bake/orient.js';
export { ICONS, COLS } from './soft.js';
export { MAT, GLASS0, BONE };
function raw(G) { // ham yüzey: haritalardan ızgara
  const s = G.mark(), g = (ch, u0, u1, v0, v1, nu, nv, mat = MAT.paint) => G.grid(nu, nv, (a, b) => { const p = S.lift(ch, u0 + (u1 - u0) * a, v0 + (v1 - v0) * b); return [p, a, b, S.normal(...p)]; }, { mat, bone: 0 });
  g('P', 0.9, 3.9, -0.42, 1.30, 200, 130); g('FW', 0, CH.FW.s1 + 0.47, 0.25, 0.99, 130, 100); g('RW', 0, CH.RW.s1 + 0.5, 0.25, 1.21, 130, 100); g('T', 0.12, 1.3, 0, 0.80, 90, 70); g('W', 0, 0.7, 0, 0.75, 50, 60, MAT.gloss); g('B', 0, 0.6, 0, 0.36, 40, 30, MAT.gloss); g('T', 1.9, 4.38, 0, 0.6, 90, 50);
  G.mirror(s);
}
// dört tekerlek: tek modelden yerleştirilir
function wheels(G) {
  for (const [x, l, r] of [[0.935, BONE.wFL, BONE.wFR], [3.615, BONE.wRL, BONE.wRR]]) for (const s of [1, -1]) {
    const a = G.n; wheel20(G); tyre(G); brake(G, x > 2); for (let i = a; i < G.n; i++) { const [px, py, pz] = [G.P[i * 3], G.P[i * 3 + 1], G.P[i * 3 + 2]], k = s < 0 ? -1 : 1; G.P[i * 3] = x + px * k; G.P[i * 3 + 1] = 0.364 + py; G.P[i * 3 + 2] = (0.905 + pz) * s; G.N[i * 3] *= k; G.N[i * 3 + 2] *= s; G.M[i * 4 + 1] = s > 0 ? l : r; }
  }
}
export function build(part = 'all', q = 1) { const G = new Geo(); if (part === 'raw') raw(G); else if (part === 'w20') { wheel20(G); tyre(G); brake(G); } else if (part === 'w18') { wheel18(G); tyre(G, 0.262 * 0.90); brake(G); } else if (part === 'int') { const g = new Geo(), X = body(g, q); side(g, X, q); interior(G, X, q); } else { const X = body(G, q); if (part !== 'body') { front(G, X, q); side(G, X, q); rear(G, X, q); if (part !== 'ext') { interior(G, X, q); bay(G, X); wheels(G); } G.rig = rig(X); } } return G; }

// Dışa aktarma için bölümler: her bölümün köşe/üçgen aralığı ve aynalı kısımları; tekerlek tek kopya (yerel eksende)
export function parts(q = 1) {
  const G = new Geo(), sec = []; let X;
  const add = (name, set, kind, f) => { const m = G.mark(), r = G.R.length; f(); sec.push({ name, set, kind, v: [m.v, G.n], i: [m.i, G.I.length], g: [m.g, G.IG.length], R: G.R.slice(r) }); };
  add('body', 0, 0, () => { X = body(G, q); }); add('front', 0, 0, () => front(G, X, q)); add('side', 0, 0, () => side(G, X, q)); add('rear', 0, 0, () => rear(G, X, q));
  add('cabin', 1, 0, () => interior(G, X, q)); add('bay', 2, 0, () => bay(G, X));
  add('brakeF', 0, 1, () => brake(G, false)); add('brakeR', 0, 2, () => brake(G, true)); add('w20', 3, 3, () => { wheel20(G); tyre(G); }); add('w18', 4, 3, () => { wheel18(G); tyre(G, 0.262 * 0.90); });
  // aynalı yarılar tam ortada buluşsun: çizgiye 1,8 mm'den yakın köşeler ortaya çekilir
  for (const q of sec) for (const [a, b, c] of q.R) { const e = q.set === 1 ? 0.0008 : 0.0018; for (let i = a; i < b; i++) if (G.P[i * 3 + 2] !== 0 && Math.abs(G.P[i * 3 + 2]) < e) G.P[i * 3 + 2] = G.P[(c + i - a) * 3 + 2] = 0; }
  G.rig = rig(X); orient(G, sec); return { G, X, sec };
}
export const WHEELS = [[0.935, 0.364, 0.905, 1, BONE.wFL, 1], [0.935, 0.364, -0.905, -1, BONE.wFR, 1], [3.615, 0.364, 0.905, 1, BONE.wRL, 2], [3.615, 0.364, -0.905, -1, BONE.wRR, 2]]; // merkez, yön, kemik, dingil
