// Parçacıklar (duman/toz, kıvılcım, su) ve fiziksel moloz parçaları
import * as THREE from '../vendor/three.module.min.js';
import { Geo, RNG, clamp } from './util.js';
import { COMMON, material, U } from './glsl.js';
import { L, cityMaterial } from './cityshader.js';
import { Inst } from './inst.js';

class Pool { // halka tampon: canlandırma tamamen köşe gölgelendiricide
  constructor(n, mat, scene, order) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.n = n; this.i = 0; this.a = ['p0', 'p1', 'p2', 'p3'].map((k) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; }); g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.layers.set(1); scene.add(this.mesh); this.lo = 1e9; this.hi = -1;
  }
  add(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, type = 0, delay = 0) {
    const i = this.i, o = i * 4, [A, B, C, D] = this.a.map((q) => q.array); this.i = (i + 1) % this.n;
    A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = U.uTime.value + delay; B[o] = vx; B[o + 1] = vy; B[o + 2] = vz; B[o + 3] = life; C[o] = s0; C[o + 1] = s1; C[o + 2] = Math.random(); C[o + 3] = type; D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = a;
    if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i;
  }
  flush() { if (this.hi < 0) return; for (const b of this.a) { b.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); b.needsUpdate = true; } this.lo = 1e9; this.hi = -1; }
  clear() { this.a[0].array.fill(-99); this.lo = 0; this.hi = this.n - 1; }
}
const VS = `attribute vec4 p0, p1, p2, p3; varying vec2 vQ; varying vec4 vC; varying float vU, vS, vSun, vT; varying vec3 vP;`;

export function makeFx(scene) {
  const smokeMat = material({ transparent: true, premul: true, depthWrite: false, vs: COMMON + VS + `void main(){ float t = uTime - p0.w, u = t/max(p1.w, .001); vQ = position.xy; vU = u; vS = p2.z; vT = p2.w; vC = p3; if(u < 0. || u >= 1. || p0.w < -50.){ gl_Position = vec4(2., 2., 2., 1.); return; }
      float k = p2.w > .5 ? .25 : 1.7; vec3 c = p0.xyz + p1.xyz*(1. - exp(-k*t))/k; if(p2.w > .5) c.y -= 7.5*t*t; else c.y += t*.35; vP = c; vSun = sunVis(c + vec3(0., 1., 0.));
      float s = mix(p2.x, p2.y, 1. - (1. - u)*(1. - u)), a = p2.z*6.28 + (p2.z - .5)*t*1.4; mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a)); vec4 v = viewMatrix*vec4(c, 1.); float near = smoothstep(.6 + s*.35, 3.2 + s*1.5, -v.z); vC.a *= near; v.xy += R*position.xy*s; gl_Position = projectionMatrix*v; vec4 pz = projectionMatrix*vec4(v.xy, min(v.z + min(s*2.2, 6.), -.4), 1.); gl_Position.z = pz.z/pz.w*gl_Position.w; }`,
    fs: COMMON + `varying vec2 vQ; varying vec4 vC; varying float vU, vS, vSun, vT; varying vec3 vP; void main(){ float r = length(vQ); if(r > 1.) discard; vec4 n = texture2D(uNoise, vQ*.23 + vS*vec2(7.1, 3.7) + vU*.06), n2 = texture2D(uNoise, vQ*.61 + vS*5.); float body = smoothstep(1., .15, r + (n.g - .5)*.75 + (n2.r - .5)*.35)*smoothstep(1., .62, r);
      float a = body*smoothstep(0., vT > .5 ? .02 : .10, vU)*pow(1. - vU, vT > .5 ? .8 : 1.35)*vC.a; if(vT > .5) a *= smoothstep(.35, .7, n2.b + .25*(1. - r)); vec3 up = ambient(vec3(0., .6, 0.)); float lit = .55 + .45*(vQ.y*.5 + .5) + (n.r - .5)*.5;
      vec3 V = normalize(cameraPosition - vP); float fw = pow(max(dot(-V, uSunDir), 0.), 3.); vec3 c = vC.rgb*(up*lit*1.1 + uSunCol*vSun*(.30*lit + fw*.8*(1. - body*.5))) + vC.rgb*uFlash; c += vC.rgb*vec3(1., .6, .3)*uNight*.22; c = applyFog(c, vP); gl_FragColor = vec4(c*a, a); }` });
  const sparkMat = material({ transparent: true, add: true, depthWrite: false, vs: `uniform float uTime;` + VS + `void main(){ float t = uTime - p0.w, u = t/max(p1.w, .001); vQ = position.xy; vU = u; vC = p3; vS = p2.z; vT = 0.; vSun = 0.; if(u < 0. || u >= 1. || p0.w < -50.){ gl_Position = vec4(2., 2., 2., 1.); return; } vec3 c = p0.xyz + p1.xyz*t; c.y -= 5.5*t*t; vec3 vel = p1.xyz - vec3(0., 11.*t, 0.); vP = c; vec4 v = viewMatrix*vec4(c, 1.); vec3 d = mat3(viewMatrix)*vel; vec2 ax = normalize(d.xy + 1e-4); float L = p2.y*clamp(length(vel)*.09, 1., 6.); v.xy += ax*position.y*L + vec2(-ax.y, ax.x)*position.x*p2.x; gl_Position = projectionMatrix*v; }`,
    fs: `varying vec2 vQ; varying vec4 vC; varying float vU, vS, vSun, vT; varying vec3 vP; void main(){ float a = (1. - abs(vQ.x))*(1. - abs(vQ.y))*(1. - vU); gl_FragColor = vec4(vC.rgb*vC.a*6., a); }` });
  const smoke = new Pool(620, smokeMat, scene, 1001), spark = new Pool(420, sparkMat, scene, 1002);

  // moloz: kırık beton parçaları (köşeleri koparılmış yirmi yüzlü) ve donatılı döşeme parçası
  const q = RNG(17), F5 = (1 + Math.sqrt(5)) / 2, IV = [[-1, F5, 0], [1, F5, 0], [-1, -F5, 0], [1, -F5, 0], [0, -1, F5], [0, 1, F5], [0, -1, -F5], [0, 1, -F5], [F5, 0, -1], [F5, 0, 1], [-F5, 0, -1], [-F5, 0, 1]], IF = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const rock = (seed, sx, sy, sz) => { const g = new Geo(200), r = RNG(seed), P = IV.map((v) => { const k = r.range(0.34, 0.60); return [clamp(v[0] * k, -0.72, 0.72) * sx, clamp(v[1] * k, -0.6, 0.6) * sy, clamp(v[2] * k, -0.72, 0.72) * sz]; }); for (const f of IF) { const c = r.range(0.72, 1.08); g.setColor(c, c, c).setMat(L.ROOF, 0, 0, 100 / 255); const [a, b, d] = f.map((i) => P[i]); g.quad(a, b, d, d, null, [0.9, 0.9, 0.75, 0.75]); } return g; };
  const slab = (seed) => { const g = rock(seed, 1.25, 0.42, 0.95), r = RNG(seed + 1); g.setColor(0.24, 0.12, 0.07).setMat(L.METAL, 0, 0, 0); for (let i = 0; i < 5; i++) { const z = -0.6 + i * 0.3; g.rod([0.4, r.range(-0.05, 0.05), z], [1.15 + r.range(0, 0.35), r.range(-0.12, 0.3), z + r.range(-0.12, 0.12)], 0.022, 4); } return g; };
  const cm = cityMaterial(), rocks = [new Inst(rock(3, 1, 1, 1).build(), cm, 70, scene), new Inst(slab(8).build(), cm, 70, scene)], bits = [];
  const m = new THREE.Matrix4(), e = new THREE.Euler(), qt = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const api = {
    smoke, spark, bits,
    chunk(x, y, z, vx, vy, vz, size, col, ground, life = 6) { if (bits.length > 100) bits.shift(); bits.push({ x, y, z, vx, vy, vz, size, col, ground, life, rx: q() * 6, ry: q() * 6, rz: q() * 6, wx: q.range(-7, 7), wz: q.range(-7, 7), k: q() < 0.5 ? 0 : 1, sd: q() }); },
    puff(p, n, spread, up, s0, s1, life, col, a) { for (let i = 0; i < n; i++) smoke.add(p.x + (Math.random() - 0.5) * spread, p.y + Math.random() * spread * 0.4, p.z + (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread * 1.6, up * (0.4 + Math.random()), (Math.random() - 0.5) * spread * 1.6, life * (0.7 + Math.random() * 0.6), s0, s1 * (0.7 + Math.random() * 0.6), col[0], col[1], col[2], a); },
    sparks(p, n, vx, vy, vz, sp, col = [1, 0.55, 0.16]) { for (let i = 0; i < n; i++) spark.add(p.x, p.y, p.z, vx + (Math.random() - 0.5) * sp, vy + Math.random() * sp * 0.6, vz + (Math.random() - 0.5) * sp, 0.3 + Math.random() * 0.5, 0.014, 0.05, col[0], col[1], col[2], 1); },
    update(dt) {
      for (const r of rocks) r.begin();
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; if (b.life < 0 || b.y < -40) { bits.splice(i, 1); continue; } b.vy -= 18 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const g = b.ground(b) + b.size * 0.5; if (b.y < g && b.vy < 0) { b.y = g; const h = Math.abs(b.vy); b.vy = h > 1.6 ? h * 0.32 : 0; b.vx *= 0.62; b.vz *= 0.62; b.wx *= 0.5; b.wz *= 0.5; } b.rx += b.wx * dt; b.rz += b.wz * dt;
        const s = b.size * Math.min(1, b.life * 2); m.compose(P.set(b.x, b.y, b.z), qt.setFromEuler(e.set(b.rx, b.ry, b.rz)), S.set(s, s, s)); rocks[b.k].add(m.elements, [b.col[0], b.col[1], b.col[2], 0], [0.3, 0.3, 0.3, 0], [0, 0, b.sd, 0]); }
      for (const r of rocks) r.end(); smoke.flush(); spark.flush();
    },
    clear() { bits.length = 0; smoke.clear(); spark.clear(); },
  };
  return api;
}
