// Son işlem: HDR sahne → ışık taşması (bloom) → derinliğe bağlı hız bulanıklığı → renk → ekran
import * as THREE from '../vendor/three.module.min.js';

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
export function makePost(renderer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; const scn = new THREE.Scene(); scn.add(mesh);
  const pass = (mat, rt) => { mesh.material = mat; renderer.setRenderTarget(rt); renderer.render(scn, cam); };
  const M = (fs, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...o });
  const half = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
  const L = 5, down = [], up = []; let main = null, samples = 4;
  for (let i = 0; i < L; i++) { down.push(new THREE.WebGLRenderTarget(4, 4, half)); if (i < L - 1) up.push(new THREE.WebGLRenderTarget(4, 4, half)); }

  const uDown = { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 }, th: { value: 1.15 } };
  const mDown = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first, th;
    vec3 s(vec2 o){ vec3 c = max(texture2D(t, vUv + o*px).rgb, 0.); if(first > .5){ c = min(c, vec3(40.)); float l = max(c.r, max(c.g, c.b)); c *= max(l - th, 0.)/max(l, 1e-4); c /= 1. + l*.06; } return c; }
    void main(){ vec3 c = s(vec2(0.))*.25; c += (s(vec2(-1.)) + s(vec2(1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)))*.125; c += (s(vec2(2., 0.)) + s(vec2(-2., 0.)) + s(vec2(0., 2.)) + s(vec2(0., -2.)))*.0625; gl_FragColor = vec4(c, 1.); }`, uDown);
  const uUp = { t: { value: null }, t2: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } };
  const mUp = M(`varying vec2 vUv; uniform sampler2D t, t2; uniform vec2 px; uniform float k;
    void main(){ vec3 c = texture2D(t, vUv).rgb*.25; vec2 o = px;
      c += (texture2D(t, vUv + vec2(o.x, 0.)).rgb + texture2D(t, vUv - vec2(o.x, 0.)).rgb + texture2D(t, vUv + vec2(0., o.y)).rgb + texture2D(t, vUv - vec2(0., o.y)).rgb)*.125;
      c += (texture2D(t, vUv + o).rgb + texture2D(t, vUv - o).rgb + texture2D(t, vUv + vec2(o.x, -o.y)).rgb + texture2D(t, vUv + vec2(-o.x, o.y)).rgb)*.0625;
      gl_FragColor = vec4(c*k + texture2D(t2, vUv).rgb, 1.); }`, uUp);

  const uC = {
    t: { value: null }, b: { value: null }, res: { value: new THREE.Vector2() }, foe: { value: new THREE.Vector2(0.5, 0.5) },
    spd: { value: 0 }, yaw: { value: 0 }, bloom: { value: 0.32 }, expo: { value: 1 }, time: { value: 0 }, vig: { value: 1 }, ca: { value: 0 },
    tint: { value: new THREE.Vector3(1, 1, 1) }, shadowTint: { value: new THREE.Vector3(0, 0, 0) }, sat_: { value: 1.12 }, con: { value: 1.07 }, fade: { value: 0 }, fadeCol: { value: new THREE.Vector3(0, 0, 0) },
    drops: { value: 0 }, danger: { value: 0 }, asp: { value: 1 },
  };
  const mComp = M(`varying vec2 vUv; uniform sampler2D t, b; uniform vec2 res, foe; uniform float spd, yaw, bloom, expo, time, vig, ca, sat_, con, fade, drops, danger, asp; uniform vec3 tint, shadowTint, fadeCol;
    float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056, .00583715)))); }
    vec3 aces(vec3 x){ return clamp((x*(2.51*x + .03))/(x*(2.43*x + .59) + .14), 0., 1.); }
    float h21(vec2 p){ p = fract(p*vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x*p.y); }
    vec4 lens(vec2 uv){ // mercekteki su damlaları: xy kırılma, z örtü, w ışık
      vec4 r = vec4(0.);
      for(int k=0;k<2;k++){ float sc = k == 0 ? 7. : 13.; vec2 q = uv*vec2(asp, 1.)*sc; q.y += time*(k == 0 ? .22 : .10); vec2 id = floor(q), f = fract(q) - .5; float n = h21(id + float(k)*17.);
        vec2 c = (vec2(h21(id + 3.1), h21(id + 7.7)) - .5)*.5; float rad = (.10 + .18*fract(n*7.3))*(.55 + .45*drops); vec2 d = (f - c)*vec2(1., f.y > c.y ? .72 : 1.12)/rad; float l = length(d), m = smoothstep(1., .86, l)*step(1. - drops*.42, n);
        r.xy = mix(r.xy, -d*(.35 + .65*l*l)*rad/sc*2.6/vec2(asp, 1.), m); r.z = max(r.z, m); r.w += m*(smoothstep(.34, .0, length(d - vec2(-.36, .42))) *.8 - smoothstep(.55, 1., l)*.38); }
      return r; }
    void main(){
      vec2 uv = vUv; vec4 ln = vec4(0.); if(drops > .01){ ln = lens(uv); uv += ln.xy; }
      vec4 c0 = texture2D(t, uv); vec3 col = c0.rgb;
      vec2 dir = uv - foe; float iz = max(c0.a, 0.);
      if(abs(spd) > .001){
        // kameraya göre ekran hızı ∝ 1/derinlik; araba (alfa<0) keskin kalır
        float js = ign(gl_FragCoord.xy + 5.588238*mod(time*60., 64.)); vec2 v = (dir*spd*iz + vec2(yaw*(iz > 0. ? 1. : .0), 0.)); float vl = length(v); v *= min(1., .13/max(vl, 1e-5));
        if(c0.a > -.01 && vl > .0012 && ln.z < .5){ vec3 a = col, w = vec3(1.); for(int i=1;i<9;i++){ float k = (float(i) + js - .5)/8.5 - .5; vec4 s = texture2D(t, uv + v*k); vec3 g = step(-.02, s.a)*vec3(1. + k*ca, 1., 1. - k*ca); a += s.rgb*g; w += g; } col = a/w; }
      }
      col += texture2D(b, uv).rgb*bloom;
      col = col*(1. + min(ln.w, 0.)) + max(ln.w, 0.)*.5; col *= expo*tint;
      vec2 q = (vUv - .5)*vec2(min(asp, 1.)*.9 + .1, 1.); float vg = 1. - vig*smoothstep(.25, .95, length(q)*1.15)*.75; col *= vg;
      { vec2 e = abs(vUv - .5)*2.; e *= e; float ed = max(e.x*e.x, e.y*e.y*e.y*.8); col = mix(col, vec3(.62, .035, .012), danger*(.75 + .25*sin(time*9.))*smoothstep(.35, 1.15, ed)*.62); }
      col = aces(col);
      float l = dot(col, vec3(.2126, .7152, .0722));
      col = max(mix(vec3(l), col, sat_), 0.) + shadowTint*(1. - l)*(1. - l);
      col = pow(max(col, 0.), vec3(1./2.2)); col = max((col - .46)*con + .46, 0.);
      col += (h21(vUv*res + fract(time)*61.) - .5)*.022;
      col = mix(col, fadeCol, fade);
      gl_FragColor = vec4(col, 1.);
    }`, uC);

  return {
    u: uC, get main() { return main; },
    setSize(w, h, smp) {
      if (main) main.dispose(); samples = smp;
      main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: smp, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      uC.res.value.set(w, h); uC.asp.value = w / h;
      let a = w, b = h; for (let i = 0; i < L; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); down[i].setSize(a, b); if (i < L - 1) up[i].setSize(a, b); }
    },
    render() {
      let src = main.texture, w = main.width, h = main.height;
      for (let i = 0; i < L; i++) { uDown.t.value = src; uDown.px.value.set(1 / w, 1 / h); uDown.first.value = i ? 0 : 1; pass(mDown, down[i]); src = down[i].texture; w = down[i].width; h = down[i].height; }
      for (let i = L - 2; i >= 0; i--) { uUp.t.value = src; uUp.t2.value = down[i].texture; uUp.px.value.set(1 / w, 1 / h); uUp.k.value = 0.85; pass(mUp, up[i]); src = up[i].texture; w = up[i].width; h = up[i].height; }
      uC.t.value = main.texture; uC.b.value = src; pass(mComp, null);
    },
  };
}
