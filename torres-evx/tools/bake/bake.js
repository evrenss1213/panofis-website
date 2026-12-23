// Işık hesabı yöneticisi
import { Worker } from 'node:worker_threads';
import { cpus } from 'node:os';
import { buildBVH } from './bvh.js';
export const shF = (n) => new Float32Array(new SharedArrayBuffer(n * 4)), shU = (n) => new Uint32Array(new SharedArrayBuffer(n * 4)), toF = (a) => { const b = shF(a.length); b.set(a); return b; }, toU = (a) => { const b = shU(a.length); b.set(a); return b; };
export const sphere = (n) => { const o = shF(n * 3), g = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; i++) { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * g + 0.37; o[i * 3] = Math.cos(a) * r; o[i * 3 + 1] = y; o[i * 3 + 2] = Math.sin(a) * r; } return o; };
export class Baker {
  // P,N: alıcılar; scenes: [{P, I, IG, trans}]
  constructor({ P, N, J, scenes, floor, ceil }) {
    this.P = P; this.N = N; this.S = scenes.map((s) => ({ bvh: buildBVH(s.P, s.I), idx: s.I, glass: s.IG && s.IG.length ? buildBVH(s.P, s.IG) : null, trans: s.trans })); this.n = Math.max(1, cpus().length);
    this.data = { P, N, J, scenes: this.S, floor, ceil };
  }
  async start() { this.w = await Promise.all(Array.from({ length: this.n }, () => new Promise((ok, no) => { const w = new Worker(new URL('./worker.js', import.meta.url), { workerData: this.data }); w.setMaxListeners(0); w.once('message', () => ok(w)); w.on('error', no); }))); }
  async run(jobs) { let i = 0; await Promise.all(this.w.map(async (w) => { while (i < jobs.length) { const j = jobs[i++]; await new Promise((ok) => { w.once('message', ok); w.postMessage(j); }); } })); }
  // list: alıcı sırası (uzamsal); nd: küredeki yön sayısı
  async sky(list, scene, state, nd, B = null) {
    const dirs = sphere(nd), out = shF(list.length * 8), near = shF(list.length), jobs = [], C = 4096; // her iş: köşe dilimi × tüm yönler (yazma çakışması olmaz)
    for (let a = 0; a < list.length; a += C) jobs.push({ type: 'dirs', list, a, b: Math.min(list.length, a + C), scene, dirs, d0: 0, d1: nd, out, B, state, near }); await this.run(jobs); return { out, near };
  }
  async emit(list, scene, em) { const out = shF(list.length * 3), jobs = [], C = 2048, e = toF(em); for (let a = 0; a < list.length; a += C) jobs.push({ type: 'emit', list, a, b: Math.min(list.length, a + C), scene, em: e, out }); await this.run(jobs); return out; }
  stop() { for (const w of this.w) w.terminate(); }
}
