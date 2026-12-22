// Islak yol için düzlemsel yansıma: sahne yolun altından, düşük çözünürlükte bir kez daha çizilir.
import * as THREE from '../vendor/three.module.min.js';
import { pos, normal } from './track.js';

export function makeReflection() {
  const rt = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, samples: 0 });
  const cam = new THREE.PerspectiveCamera(), n = new THREE.Vector3(), p0 = new THREE.Vector3(), v = new THREE.Vector3(), look = new THREE.Vector3(), cp = new THREE.Vector3(), tgt = new THREE.Vector3(), rotM = new THREE.Matrix4(), pl = new THREE.Plane(), clipP = new THREE.Vector4(), q = new THREE.Vector4();
  const texMat = new THREE.Matrix4();
  return {
    rt, cam, texMat, uniform: { value: rt.texture },
    setSize(w, h) { rt.setSize(Math.max(64, w | 0), Math.max(64, h | 0)); },
    render(renderer, scene, main, s) {
      normal(s, n); pos(s, 0, 0, p0);
      cp.setFromMatrixPosition(main.matrixWorld); rotM.extractRotation(main.matrixWorld);
      v.subVectors(p0, cp).reflect(n).negate().add(p0);
      look.set(0, 0, -1).applyMatrix4(rotM).add(cp);
      tgt.subVectors(p0, look).reflect(n).negate().add(p0);
      cam.position.copy(v); cam.up.set(0, 1, 0).applyMatrix4(rotM).reflect(n); cam.lookAt(tgt);
      cam.near = main.near; cam.far = main.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(main.projectionMatrix);
      texMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      // yol altını kes (eğik yakın düzlem)
      pl.setFromNormalAndCoplanarPoint(n, p0); pl.applyMatrix4(cam.matrixWorldInverse); clipP.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
      const e = cam.projectionMatrix.elements;
      q.set((Math.sign(clipP.x) + e[8]) / e[0], (Math.sign(clipP.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      clipP.multiplyScalar(2 / clipP.dot(q)); e[2] = clipP.x; e[6] = clipP.y; e[10] = clipP.z + 1 - 0.003; e[14] = clipP.w;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
    },
  };
}
