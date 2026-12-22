// Gökyüzü kubbesi + yansımalar için ortam küpü
import * as THREE from '../vendor/three.module.min.js';
import { COMMON, material, U } from './glsl.js';

const SKY = /* glsl */ `
vec3 skyFull(vec3 d){
  vec3 c = skyBase(d);
  float mu = max(dot(d, uSunDir), 0.);
  if(d.y > 0.005){
    vec2 q = d.xz/(d.y + .12);
    vec2 w = vec2(uTime*.0016, uTime*.0007);
    vec2 sd = normalize(uSunDir.xz)*.05;
    float n1 = texture2D(uNoise, q*.055 + w).g, n2 = texture2D(uNoise, q*.19 - w*1.7).r;
    float den = n1*.72 + n2*.36;
    float m1 = texture2D(uNoise, (q + sd*3.)*.055 + w).g;
    float cov = smoothstep(uCloud.x, uCloud.x + uCloud.y, den);
    float rim = sat(.55 + (den - (m1*.72 + n2*.36))*4.5);
    vec3 lit = mix(uCloudDark, uCloudLit, rim) + uSkySun*pow(mu, 6.)*.5*(1. - cov*.6);
    float fade = smoothstep(.0, .16, d.y);
    c = mix(c, lit, cov*fade*uCloud.z);
    // ince sirrus
    float ci = smoothstep(.45, .9, texture2D(uNoise, q*vec2(.03, .11) + w).b);
    c += uCloudLit*ci*.10*fade*(1. - cov);
  }
  if(uNight > .3 && d.y > .02){ // yıldızlar
    vec3 g = floor(d*170.); float h = fract(sin(dot(g, vec3(12.98, 78.23, 37.71)))*43758.5);
    c += vec3(.8, .9, 1.)*smoothstep(.9975, 1., h)*(uNight - .3)*1.4*smoothstep(.02, .3, d.y);
  }
  c += uSunCol*uDisc*(smoothstep(.99982, .99994, mu)*22. + pow(mu, 1400.)*.9);
  return c;
}
`;

export function buildSky(renderer) {
  const uniforms = {
    uCloud: { value: new THREE.Vector3(0.5, 0.26, 0.9) }, uCloudLit: { value: new THREE.Vector3(1.05, 0.8, 0.56) },
    uCloudDark: { value: new THREE.Vector3(0.33, 0.31, 0.32) }, uDisc: { value: 1 }, uEnvPass: { value: 0 },
  };
  const mat = material({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vs: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*position, 1.); gl_Position = p.xyww; }`,
    fs: COMMON + `uniform vec3 uCloud, uCloudLit, uCloudDark; uniform float uDisc, uEnvPass; varying vec3 vD;` + SKY + /* glsl */ `
    void main(){
      vec3 d = normalize(vD); vec3 c;
      if(uEnvPass > .5){ // ortam küpü: ufkun altı ıslak yol + kaba şehir silueti
        c = d.y > 0. ? skyFull(d) : mix(skyBase(vec3(d.x, .02, d.z)), uGround*.8, sat(-d.y*7.));
        c = min(c, vec3(24.));
      } else c = skyFull(vec3(d.x, max(d.y, 0.), d.z));
      gl_FragColor = vec4(c, 0.);
    }`,
  });
  mat.depthFunc = THREE.LessEqualDepth;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), mat);
  mesh.frustumCulled = false; mesh.renderOrder = 900;

  const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const cubeCam = new THREE.CubeCamera(0.1, 10, rt), envScene = new THREE.Scene();
  U.uEnv.value = rt.texture;
  return {
    mesh, uniforms,
    bakeEnv(parentScene) { // aşama değişince çağrılır
      const d = uniforms.uDisc.value; uniforms.uEnvPass.value = 1; uniforms.uDisc.value = d * 0.5;
      envScene.add(mesh); cubeCam.update(renderer, envScene);
      uniforms.uEnvPass.value = 0; uniforms.uDisc.value = d; parentScene.add(mesh);
    },
  };
}
