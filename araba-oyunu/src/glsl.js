// Tüm malzemelerin paylaştığı uniform'lar ve GLSL parçaları
import * as THREE from '../vendor/three.module.min.js';

const V3 = (x, y, z) => ({ value: new THREE.Vector3(x, y, z) });
export const U = {
  uTime: { value: 0 },
  uSunDir: V3(0, 0.3, -1), uSunCol: V3(2.35, 1.62, 0.95),
  uSkyTop: V3(0.17, 0.235, 0.34), uSkyHor: V3(0.78, 0.66, 0.47), uSkySun: V3(1.7, 1.05, 0.5), uGround: V3(0.085, 0.072, 0.06),
  uFog: V3(0.00115, 0.012, 0), // yoğunluk, yükseklik sönümü, taban yüksekliği
  uShadowH: { value: null }, uShadowXf: { value: new THREE.Vector4(1, 1, 0, 0) },
  uEnv: { value: null }, uNoise: { value: null }, uSkyline: { value: null }, uSkylineXf: { value: new THREE.Vector4() },
  uNight: { value: 0 }, uWet: { value: 1 }, uFlash: V3(0, 0, 0),
  uCarPos: V3(0, 0, 0), uCarFwd: V3(0, 0, -1), uCarRight: V3(1, 0, 0), uCarLight: { value: new THREE.Vector4(0, 1, 0, 0) }, // fren, stop, nitro, far
  // çöküş durumu (yol.js ile ortak)
  uFront: { value: new THREE.Vector4(-1e4, 50, 0, 0) }, // s, hız, sarsıntı şiddeti, -
  uZone: { value: Array.from({ length: 6 }, () => new THREE.Vector4(-1e5, 1, 0, 0)) }, // s0, yarı boy, güvenli t, şiddet
  uZoneT: { value: new Float32Array(6).fill(-1) },
  uHole: { value: Array.from({ length: 8 }, () => new THREE.Vector4(-1e5, 1, 0, 1)) }, // s0, t0, yarı s, yarı t
  uHoleT: { value: new Float32Array(8).fill(-1) },
  uRamp: { value: new THREE.Vector4(-1e5, 1, 0, 1) }, uRampH: { value: 0 }, // s başlangıç, boy, t0, yarı genişlik
};

export const COMMON = /* glsl */ `
uniform float uTime, uNight, uWet;
uniform vec3 uSunDir, uSunCol, uSkyTop, uSkyHor, uSkySun, uGround, uFog, uFlash;
uniform sampler2D uShadowH, uNoise; uniform vec4 uShadowXf;
uniform samplerCube uEnv;
#define sat(x) clamp(x,0.,1.)
// Güneş görünürlüğü: her zemin noktası için binaların gölge sınırı yüksekliği dokuda tutulur
float sunVis(vec3 P){
  float h = texture2D(uShadowH, P.xz*uShadowXf.xy + uShadowXf.zw).r;
  return smoothstep(-0.9, 0.9, P.y - h);
}
vec3 skyBase(vec3 d){
  float y = max(d.y, 0.), mu = max(dot(d, uSunDir), 0.);
  float hz = exp(-y*4.6);
  vec2 a = normalize(d.xz + 1e-5), b = normalize(uSunDir.xz);
  float az = dot(a, b)*.5 + .5;
  vec3 c = mix(uSkyTop, uSkyHor, hz) * mix(.62, 1., az);
  c += uSkySun*(pow(mu, 5.)*.22*(.35 + hz) + pow(mu, 40.)*.26);
  return c;
}
vec3 fogColor(vec3 d){
  d.y = max(d.y, 0.02); d = normalize(d);
  return skyBase(d)*.92;
}
vec3 applyFog(vec3 c, vec3 P){
  vec3 v = P - cameraPosition; float L = length(v);
  float f = 1. - exp(-L*uFog.x*exp(-max(P.y - uFog.z, 0.)*uFog.y));
  return clamp(mix(c, fogColor(v/L), f), 0., 90.);
}
// Gök + zemin sekmesi + güneş tarafı parlaması
vec3 ambient(vec3 N){
  vec3 up = mix(uSkyTop*1.25, uSkyHor, .35);
  vec3 c = mix(uGround, up, N.y*.5 + .5);
  float g = max(dot(N.xz, uSunDir.xz), 0.);
  return c + uSkyHor*.22*g;
}
// Sokak lambaları (gece): pist boyunca periyodik ışık havuzları
vec3 lampLight(vec2 st, float h){
  if(uNight < .01) return vec3(0.);
  float ds = mod(st.x, 31.) - 15.5, dt = abs(st.y) - 7.9;
  float d2 = ds*ds + dt*dt + (h - 5.2)*(h - 5.2)*.55;
  return vec3(1., .66, .34)*uNight*(9./(d2 + 5.));
}
// Tünel içi: s'ye bağlı karanlık ve periyodik tavan lambaları
float tunnel(float s){ return max(smoothstep(3399., 3416., s), smoothstep(-19., -36., s)); }
vec3 tunnelLight(float s){ float k = abs(fract(s/14.) - .5)*2.; return vec3(1., .70, .38)*(.16 + .95*k*k*k*k); }
float hash1(float n){ return fract(sin(n)*43758.5453); }
float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
`;

// Yolun kırılma/çökme hareketi: plaka merkezi + rastgele tohum → kayma + dönme
export const QUAKE = /* glsl */ `
uniform vec4 uFront, uZone[6], uHole[8], uRamp; uniform float uZoneT[6], uHoleT[8], uRampH;
mat3 rotAx(vec3 a, float t){ float c=cos(t), s=sin(t), k=1.-c;
  return mat3(c+a.x*a.x*k, a.x*a.y*k+a.z*s, a.x*a.z*k-a.y*s, a.x*a.y*k-a.z*s, c+a.y*a.y*k, a.y*a.z*k+a.x*s, a.x*a.z*k+a.y*s, a.y*a.z*k-a.x*s, c+a.z*a.z*k); }
void quake(vec2 c, vec4 r, out vec3 off, out mat3 rot, out float gone){
  off = vec3(0.); gone = 0.; float ang = 0.;
  vec3 ax = normalize(vec3(r.x - .5, .0001, r.y - .5));
  for(int i=0;i<6;i++){
    float T = uZoneT[i]; if(T < 0.) continue; vec4 z = uZone[i];
    float d = abs(c.x - z.x); if(d > z.y) continue;
    float tau = T - d/85. - r.z*.12; if(tau <= 0.) continue;
    float k = 1. - exp(-5.*tau)*cos(13.*tau);
    float w = smoothstep(z.y, z.y*.55, d);
    float side = smoothstep(1.7, 5., abs(c.y - z.z));
    off.y += z.w*w*k*(.05*(r.w - .5) + side*(r.w - .30)*.95);
    ang += z.w*w*k*(.035 + .30*side)*(r.z - .5)*2.;
  }
  for(int i=0;i<8;i++){
    float T = uHoleT[i]; if(T < 0.) continue; vec4 h = uHole[i];
    vec2 q = abs(c - h.xy)/h.zw; float e = max(q.x, q.y);
    if(e < 1.){ float tau = T - r.z*.35 - e*.12; if(tau > 0.){ off.y -= 8.5*tau*tau; ang += tau*(.7 + 1.6*r.w); gone = max(gone, sat(tau*2.)); } }
    else if(e < 1.35){ float tau = max(T - .1, 0.); float w = (1.35 - e)/.35; off.y -= w*.28*r.w*sat(tau*3.); ang += w*.16*(r.z - .3)*sat(tau*3.); }
  }
  float tf = (uFront.x - c.x)/uFront.y + (r.z - .5)*.5;
  if(tf > 0.){ off.y -= 7.5*tf*tf + 1.2*tf; ang += tf*(.6 + 1.8*r.w); gone = max(gone, sat(tf)); }
  else if(tf > -1.1){ float q = 1. + tf/1.1; off.y += q*q*.16*sin(uTime*38. + r.z*40.) + q*q*.25*(r.w - .4); ang += q*q*.10*(r.z - .5)*2.; }
  off.y += uFront.z*.02*sin(uTime*31. + r.z*50.);
  rot = rotAx(ax, ang);
}
// Rampa: yarığın hemen önünde yükselen düzgün eğim (tek tek köşelere uygulanır)
float rampH(vec2 st){
  float x = (st.x - uRamp.x)/uRamp.y; if(x <= 0. || x > 1.02) return 0.;
  float w = smoothstep(uRamp.w + .9, uRamp.w - .3, abs(st.y - uRamp.z));
  return uRampH*x*x*(1.6 - .6*x)*w;
}
`;

// ShaderMaterial kısayolu: ortak uniform'ları paylaştırır
export function material(o) {
  const m = new THREE.ShaderMaterial({
    vertexShader: o.vs, fragmentShader: o.fs, defines: o.defines || {},
    transparent: !!o.transparent, side: o.side ?? THREE.FrontSide,
    depthWrite: o.depthWrite ?? true, depthTest: o.depthTest ?? true, fog: false, lights: false,
  });
  m.uniforms = { ...U, ...(o.uniforms || {}) };
  if (o.blending !== undefined) m.blending = o.blending;
  if (o.a2c) m.alphaToCoverage = true;
  if (o.transparent) { // alfa kanalı derinlik taşıdığı için saydamlar ona dokunmaz
    m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation;
    m.blendSrc = o.premul ? THREE.OneFactor : THREE.SrcAlphaFactor; m.blendDst = o.add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
    m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  }
  return m;
}
