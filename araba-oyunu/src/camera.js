// Kamera: takip, açılış, yavaş çekim atlayış, düşüş ve bitiş planları + hız bulanıklığı için hareket vektörü
import * as THREE from '../vendor/three.module.min.js';
import { clamp, lerp, damp, sstep } from './util.js';
import * as T from './track.js';
import { U } from './glsl.js';

export function makeCamera(W, G, car) {
  const { cam, post, hero } = W, V = { kind: 'title', T: 0, blur: 1, shakeK: 1 };
  const cs = { t: 1.94, y: 0, g: 0, fov: 70, roll: 0, look: 0 }, l = new THREE.Vector3(), prev = new THREE.Vector3(), d = new THREE.Vector3(), rt = new THREE.Vector3(), up = new THREE.Vector3(), fw = new THREE.Vector3(), h0 = new THREE.Vector3(), lk = new THREE.Vector3();
  let cut = true, tt = 0;
  const snap = () => { cs.t = car.t; cs.y = car.y; cs.g = T.grade(car.s); cs.roll = 0; cs.look = car.t; };
  const WIN = [[9.6, -1.6, 1.15], [-8.2, 4.6, 0.8], [7.4, 5.2, 2.3]]; V.shot = 0; V.cut = () => { V.shot++; cut = true; };
  V.set = (k) => { V.kind = k; V.T = 0; cut = true; V.f = 0; V.shot = 0; if (k === 'chase') { snap(); V.push = 1; } if (k === 'fail') { cut = false; h0.copy(cam.position); lk.copy(hero.root.position); } if (k === 'jump') V.side = car.t > 0 ? -1 : 1; };

  function chase(dt) {
    const po = cam.aspect < 1, sp = sstep(25, 62, car.v), back = (po ? 8.0 : 6.6) + car.nk * 0.5 + sp * 0.4 + V.push * 5, hi = (po ? 3.3 : 2.25) + V.push * 0.8;
    V.push = damp(V.push, 0, 2.6, dt); cs.t = damp(cs.t, car.t, 8.5, dt); cs.g = damp(cs.g, T.grade(car.s + 3), 5, dt); cs.y = damp(cs.y, car.y, car.ground ? 24 : 9, dt); cs.look = damp(cs.look, car.t * 0.86 + car.vt * 0.30, 7, dt);
    T.pos(car.s - back, cs.t * 0.96, 0, cam.position); cam.position.y = Math.max(cs.y - cs.g * back + hi, T.trackY(car.s - back) + 1.3);
    T.pos(car.s + 17, cs.look, 0, l); l.y = lerp(cs.y + cs.g * 17, T.trackY(car.s + 17), 0.45) + (po ? 1.35 : 0.95);
    cs.fov = damp(cs.fov, (po ? 69 : 49) + 7 * sp + 7.5 * car.nk, 5, dt); cam.fov = cs.fov; cs.roll = damp(cs.roll, -car.vt * 0.0042, 6, dt);
  }
  function update(dt, real) {
    V.T += real; tt += real; const po = cam.aspect < 1, c = hero.root.position; let roll = 0; cam.up.set(0, 1, 0);
    if (V.kind === 'chase') { chase(dt); roll = cs.roll; }
    else if (V.kind === 'title') { const a = 2.72 + Math.sin(tt * 0.16) * 0.62, D = po ? 9.4 : 6.6, b = -T.heading(car.s) + a; cam.position.set(c.x + Math.sin(b) * D, c.y + 1.25 + Math.sin(tt * 0.11) * 0.35, c.z + Math.cos(b) * D); l.set(c.x, c.y + (po ? 0.55 : 0.95), c.z); if (!po) { const h = T.heading(car.s); l.x += -Math.cos(b) * 1.5; l.z += Math.sin(b) * 1.5; } cam.fov = po ? 52 : 38; }
    else if (V.kind === 'intro') { if (car.s < -66) { T.pos(-58, -3.6, 0.75, cam.position); l.set(c.x, c.y + 0.8, c.z); cam.fov = po ? 50 : 34; roll = 0.06; } else { if (!V.b) { V.b = 1; snap(); V.push = 1.2; cut = true; } chase(dt); } }
    else if (V.kind === 'jump') { const p = clamp(V.T / 1.35), a = T.heading(car.s), rx = Math.cos(a), rz = Math.sin(a), fx = Math.sin(a), fz = -Math.cos(a), o = V.side * (po ? 8.3 : 6), f = lerp(9, -2.5, p); cam.position.set(c.x + rx * o + fx * f, c.y + lerp(0.35, 1.3, p), c.z + rz * o + fz * f); l.set(c.x + fx * 0.2, c.y + (po ? 0.7 : 0.45), c.z + fz * 0.2); cam.fov = po ? 66 : 46; roll = V.side * 0.09; if (V.T > 1.35 || (car.ground && V.T > 0.3)) { V.set('chase'); V.push = 0.6; G.tsT = 1; chase(dt); } }
    else if (V.kind === 'fail') { const k = 1 - Math.exp(-V.T * 1.1); T.forward(car.s, fw); d.set(c.x - fw.x * 6.5, Math.max(T.trackY(car.s - 6) + 6.4, c.y + 4), c.z - fw.z * 6.5); cam.position.lerpVectors(h0, d, k); lk.lerp(c, 1 - Math.exp(-7 * dt)); l.copy(lk); cam.fov = damp(cam.fov, po ? 66 : 50, 3, real); }
    else if (V.kind === 'win' && V.T > 2) { // tünelde arabayla ilerleyen planlar; araba sonuç panelinin açık bıraktığı alanda kalır
      if (!V.f) { V.f = 1; cut = true; } const w = WIN[V.shot % WIN.length], q = V.T * 0.24; T.pos(car.s + w[0] + Math.sin(q) * 0.7, w[1] + Math.cos(q * 0.8) * 0.4, w[2], cam.position); d.set(c.x - cam.position.x, 0, c.z - cam.position.z); const D = d.length(); d.multiplyScalar(1 / D); cam.fov = po ? 54 : 36;
      const k = Math.tan((cam.fov * Math.PI) / 360) * D, sx = po ? 0 : 0.47 * k * cam.aspect, sy = (po ? 0.46 : 0.04) * k; l.set(c.x + d.z * sx, c.y + 0.5 - sy, c.z - d.x * sx);
    } else if (V.kind === 'win') { const k = Math.min(1, V.T / 7); T.pos(T.FINISH + 47 + k * 5, -3.3 + k * 1.2, 1.15 + k * 0.7, cam.position); T.pos(T.FINISH + 2, 0.6, 3 + k * 0.4, l); cam.fov = (po ? 62 : 40) - k * 5; }
    if (V.kind !== 'intro') V.b = 0;
    cam.lookAt(l); cam.updateMatrixWorld(); const e = cam.matrixWorld.elements; rt.set(e[0], e[1], e[2]); up.set(e[4], e[5], e[6]);
    // sarsıntı
    const q = V.shakeK * (G.trauma * G.trauma * 0.34 + (G.shake + G.danger * 0.7) * 0.022 + sstep(30, 80, car.v) * 0.006 * (V.kind === 'chase' ? 1 : 0) + car.rough * 0.03), n = (f, p) => Math.sin(tt * f + p) * Math.sin(tt * f * 0.61 + p * 1.7 + 1);
    if (V.kind !== 'title' && q > 1e-4) { cam.position.addScaledVector(rt, n(47, 0.3) * q).addScaledVector(up, n(53, 2.1) * q); roll += n(39, 4.2) * q * 0.09; }
    if (roll) cam.rotateZ(roll); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // derinlik bulanıklığı: kameranın kendi eksenlerindeki hızından genişleme odağı
    const u = post.u, w = cam.matrixWorld.elements, P = cam.projectionMatrix.elements; d.subVectors(cam.position, prev).multiplyScalar(1 / Math.max(dt, 1e-3)); prev.copy(cam.position);
    if (cut || d.length() > 400) { u.spd.value = 0; cut = false; } else { const vx = d.x * w[0] + d.y * w[1] + d.z * w[2], vy = d.x * w[4] + d.y * w[5] + d.z * w[6]; let vz = -(d.x * w[8] + d.y * w[9] + d.z * w[10]); if (Math.abs(vz) < 3) vz = vz < 0 ? -3 : 3; u.foe.value.set(0.5 + (0.5 * vx * P[0]) / vz, 0.5 + (0.5 * vy * P[5]) / vz); u.spd.value = vz * 0.0098 * V.blur; }
  }
  V.update = update; return V;
}
