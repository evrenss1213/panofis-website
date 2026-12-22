// Nitro alevi, yağmur ve şimşek
import * as THREE from '../vendor/three.module.min.js';
import { RNG } from './util.js';
import { COMMON, material, U } from './glsl.js';

export function makeFlame(hero) {
  const p = [], q = [], ix = []; const L = 1.05, W = 0.15;
  for (const x of [-0.088, 0.088]) for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI, cx = Math.cos(a) * W, cy = Math.sin(a) * W, i = p.length / 3, z = 1.62, y = 1.029; p.push(x - cx, y - cy, z, x + cx, y + cy, z, x + cx * 0.6, y + cy * 0.6 + 0.16, z + L, x - cx * 0.6, y - cy * 0.6 + 0.16, z + L); q.push(-1, 0, 1, 0, 1, 1, -1, 1); ix.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q), 2)); g.setIndex(ix);
  const m = material({ transparent: true, add: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uK: { value: 0 } }, vs: `varying vec2 vQ; uniform float uK; void main(){ vQ = uv; vec3 p = position; p.z = 1.62 + (p.z - 1.62)*(.35 + .65*uK); gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.); }`,
    fs: `varying vec2 vQ; uniform sampler2D uNoise; uniform float uTime, uK; void main(){ float n = texture2D(uNoise, vec2(vQ.x*.12 + uTime*.7, vQ.y*.35 - uTime*3.1)).r, v = vQ.y*(1. + (n - .5)*.9), w = mix(.62, .10, v)*smoothstep(-.02, .06, vQ.y); float a = smoothstep(w, 0., abs(vQ.x + (n - .5)*.35*v))*pow(max(1. - v, 0.), 1.3)*uK; float d = .5 + .5*sin(vQ.y*46.); vec3 c = mix(vec3(.55, .75, 1.6)*(1. + d*.8), vec3(1.8, .62, .14), smoothstep(.10, .55, v)); gl_FragColor = vec4(c*a*7., a); }` });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1003; mesh.frustumCulled = false; mesh.visible = false; hero.body.add(mesh); hero.flame = mesh; return mesh;
}

export function makeWeather(scene, emit, still = false) {
  const n = 900, r = RNG(3), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('p0', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 3 }, () => r())), 3)); g.instanceCount = n; const rel = { value: new THREE.Vector3(0, -26, 0) }, ctr = { value: new THREE.Vector3() };
  const m = material({ transparent: true, premul: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uRel: rel, uCtr: ctr }, vs: COMMON + `attribute vec3 p0; uniform vec3 uRel, uCtr; varying float vA, vX; void main(){ vec3 B = vec3(30., 17., 34.); vec3 q = p0*B + vec3(-4., -27., 3.)*uTime; q = mod(q - uCtr, B) - B*.5 + uCtr; vec3 e = q - uRel*.020*(.7 + p0.x*.6); vec4 a = viewMatrix*vec4(q, 1.), b = viewMatrix*vec4(e, 1.); vec4 v = mix(a, b, position.y); vec2 d = normalize(b.xy/max(-b.z, .3) - a.xy/max(-a.z, .3) + 1e-5); v.xy += vec2(-d.y, d.x)*position.x*(.0055 + .0011*-v.z); vX = position.x; vA = smoothstep(.6, 2.5, -a.z)*smoothstep(26., 10., -a.z)*step(.3, -a.z)*step(.3, -b.z); gl_Position = projectionMatrix*v; }`,
    fs: COMMON + `varying float vA, vX; void main(){ float a = vA*(1. - abs(vX))*.34; gl_FragColor = vec4((uSkyHor*2.2 + vec3(.05) + vec3(.5, .34, .2)*uNight*.25 + uFlash*2.)*a, a*.6); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1000; mesh.layers.set(1); mesh.visible = false; scene.add(mesh);
  const prev = new THREE.Vector3(), v = new THREE.Vector3(), f = new THREE.Vector3(); let wait = 3, seq = [];
  return { mesh, update(dt, real, cam, on, live) {
    mesh.visible = on; const F = U.uFlash.value; if (!on) { F.set(0, 0, 0); return; }
    v.subVectors(cam.position, prev).multiplyScalar(1 / Math.max(dt, 1e-3)); prev.copy(cam.position); if (v.length() > 200) v.set(0, 0, 0); rel.value.lerp(f.set(-4, -27, 3).sub(v), 1 - Math.exp(-12 * real)); cam.getWorldDirection(f); ctr.value.copy(cam.position).addScaledVector(f, 13);
    wait -= real; if (wait < 0) { wait = 4 + Math.random() * 7; seq = [[0, 1], [0.09, 0.15], [0.16, 0.8], [0.30, 0.3], [0.42, 0]].map(([t, k]) => [t, k * (0.6 + Math.random() * 0.6)]); seq.T = 0; if (live) setTimeout(() => emit('thunder', { d: 0.5 + Math.random() * 0.5 }), 350 + Math.random() * 1100); }
    let k = 0; if (seq.length) { seq.T += real; for (let i = 0; i < seq.length - 1; i++) if (seq.T >= seq[i][0] && seq.T < seq[i + 1][0]) k = seq[i][1] + (seq[i + 1][1] - seq[i][1]) * ((seq.T - seq[i][0]) / (seq[i + 1][0] - seq[i][0])); if (seq.T > 0.45) seq = []; } if (still) k *= 0.2; F.set(0.55 * k, 0.62 * k, 0.78 * k);
  } };
}
