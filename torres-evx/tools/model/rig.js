// Hareketli parçalar: menteşe noktası p, eksen a, en büyük açı (derece), üst parça. Sağ taraf aynadır.
import { BONE as K } from './geo.js';
import { SW } from './interior.js';
export const RIG0 = {
  hood: { p: [1.262, 1.060, 0], a: [0, 0, 1], max: -46 },
  dFL: { p: [1.452, 0, 0.872], a: [0, 1, 0], max: -64 }, dRL: { p: [2.550, 0, 0.872], a: [0, 1, 0], max: -66 },
  gate: { p: [4.165, 1.600, 0], a: [0, 0, 1], max: 80 },
  wFL: { p: [0.935, 0.364, 0.905], a: [0, 0, 1], up: 'kFL' }, wRL: { p: [3.615, 0.364, 0.905], a: [0, 0, 1] }, kFL: { p: [0.935, 0.364, 0.800], a: [0, 1, 0], max: 32 },
  steer: { p: SW.c, a: [Math.cos(SW.t), Math.sin(SW.t), 0], max: 460 },
  gFL: { t: [0.030, -0.400, 0.150], up: 'dFL' }, gRL: { t: [0.012, -0.385, 0.142], up: 'dRL' },
  mL: { p: [1.545, 1.045, 0.905], a: [0, 1, 0], max: 72, up: 'dFL' }, hFL: { p: [2.225, 0.995, 0.895], a: [0, 1, 0], max: -14, up: 'dFL' }, hRL: { p: [3.242, 1.030, 0.900], a: [0, 1, 0], max: -14, up: 'dRL' },
  flap: { p: [1.052, 0.935, 0.900], a: [0, 1, 0], max: -118 }, armL: { p: [2.606, 0.832, 0], a: [0, 0, 1], max: -58 },
  shelf: { p: [3.755, 1.178, 0], s: [0.02, 1, 1] }, seatR: { p: [3.392, 0.640, 0], a: [0, 0, 1], max: 82 },
  strL: { from: [4.545, 0.980, 0.690], to: [4.345, 1.395, 0.522], up: 'gate' }, sFL: { t: [0.09, 0, 0] },
};
const mir = { dFL: 'dFR', dRL: 'dRR', wFL: 'wFR', wRL: 'wRR', kFL: 'kFR', gFL: 'gFR', gRL: 'gRR', mL: 'mR', hFL: 'hFR', hRL: 'hRR', strL: 'strR', sFL: 'sFR' }, z = (v) => v && [v[0], v[1], -v[2]];
export function rig(X) { const o = {}; for (const k in RIG0) { const r = { ...RIG0[k] }; o[k] = r; if (mir[k]) { const m = { ...r }; for (const q of ['p', 't', 'from', 'to']) if (r[q]) m[q] = z(r[q]); if (r.max && r.a && r.a[1]) m.max = k === 'kFL' ? r.max : -r.max; if (r.up) m.up = mir[r.up] || r.up; o[mir[k]] = m; } } for (const k in X.wip || {}) o[k] = X.wip[k]; return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { id: K[k], ...v, ...(v.up ? { up: K[v.up] } : {}) }])); }
