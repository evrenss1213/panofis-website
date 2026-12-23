// Görüntü motoru: zemin yansıması → sahne (HDR) → ışık taşması → renk. Kamera durunca kareler üst üste toplanır ve görüntü pürüzsüzleşir.
import * as THREE from '../vendor/three.module.min.js';
import { VS, FS_CAR, FS_GLASS, COMMON, ENV } from './glsl.js';
import { matTable, lin, PAINTS, TRIMS } from './materials.js';
import { detailArray, iconAtlas, plateTex } from './textures.js';

const GL3 = { glslVersion: THREE.GLSL3 }, V2 = (x = 0, y = 0) => new THREE.Vector2(x, y), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);
const HALT = Array.from({ length: 64 }, (_, i) => [2, 3].map((b) => { let f = 1, r = 0, k = i + 1; while (k > 0) { f /= b; r += f * (k % b); k = Math.floor(k / b); } return r - 0.5; }));
const QVS = 'in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*.5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';

// Işık ortamları: duvar tonları, tavan, yan çizgiler, zemin, pişmiş ışık çarpanları
export const SCENES = {
  studyo: { W0: [0.44, 0.446, 0.455], W1: [0.56, 0.568, 0.58], W2: [0.25, 0.258, 0.272], ceil: [5.4, 5.45, 5.5], bar: [2.6, 2.65, 2.7], bar2: [2.2, 2.25, 2.35], floor: [0.50, 0.503, 0.51], lit: [1.02, 0.40], C: [1.58, 1.58, 1.59], W: [0.50, 0.507, 0.52], F: [0.30, 0.30, 0.303], expo: 1.08, refl: 0.95, tab: '#c9cbce' },
  aksam: { W0: [0.075, 0.066, 0.070], W1: [0.30, 0.175, 0.115], W2: [0.035, 0.055, 0.105], ceil: [0.42, 0.50, 0.72], bar: [0.9, 0.75, 0.6], bar2: [1.15, 0.62, 0.34], floor: [0.30, 0.29, 0.30], lit: [0.42, 0.42], C: [0.26, 0.30, 0.42], W: [0.32, 0.22, 0.18], F: [0.10, 0.09, 0.10], expo: 1.25, refl: 0.85, tab: '#1d1a1e' },
  gece: { W0: [0.010, 0.011, 0.013], W1: [0.016, 0.018, 0.022], W2: [0.006, 0.007, 0.009], ceil: [0.55, 0.58, 0.64], bar: [1.5, 1.6, 1.8], bar2: [0.62, 0.68, 0.80], floor: [0.16, 0.165, 0.175], lit: [0.24, 0.06], C: [0.20, 0.21, 0.235], W: [0.035, 0.038, 0.045], F: [0.030, 0.031, 0.034], expo: 1.3, refl: 1, tab: '#0b0c0e' },
};

export class Engine {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    this.canvas = canvas; this.scale = 1; this.n = 0; this.w = this.h = 0;
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.q = new THREE.Mesh(tri); this.q.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.q); this.qc = new THREE.Camera();
    this.cam = new THREE.PerspectiveCamera(35, 1, 0.05, 80); this.lit = new Float32Array(64 * 64 * 4); for (let i = 0; i < 4096; i++) this.lit[i * 4 + 3] = 1;
    const dt = (a, w, h, f = THREE.RGBAFormat, t = THREE.FloatType) => { const x = new THREE.DataTexture(a, w, h, f, t); x.minFilter = x.magFilter = THREE.NearestFilter; x.needsUpdate = true; return x; };
    this.tMatD = null; this.tLit = dt(this.lit, 64, 64); this.dt = dt;
    const U = this.U = {
      B: { value: null }, uV: { value: new THREE.Matrix4() }, uP: { value: new THREE.Matrix4() }, tMat: { value: null }, tLit: { value: this.tLit }, op: { value: new Float32Array(7) }, lC: { value: V3() }, lW: { value: V3() }, lF: { value: V3() }, lA: { value: V3() }, lD: { value: V3() }, lS: { value: V3() }, uClipY: { value: -1 },
      cam: { value: V3() }, uFlip: { value: 1 }, uTime: { value: 0 }, uIn: { value: 0 }, uBg: { value: 1 }, uCab: { value: 1 }, tDet: { value: null }, tClu: { value: null }, tScr: { value: null }, tIco: { value: null }, tPla: { value: null }, uScr: { value: V4(0, 0, 0, 0) }, uAmb: { value: V3() },
      eW0: { value: V3() }, eW1: { value: V3() }, eW2: { value: V3() }, eCeil: { value: V3() }, eBar: { value: V3() }, eBar2: { value: V3() }, eFloor: { value: V3() }, eSky: { value: V4() }, tFloor: { value: null }, fBox: { value: V4(0, 0, 1, 1) }, fTop: { value: V4() }, eLit: { value: V4() }, eSun: { value: V3() }, eSunC: { value: V3() },
      cOp: { value: V4() }, cGl: { value: V4(0.80, 0.70, 0.35, 0.30) }, cAmb: { value: V3() }, uPaint: { value: V4() }, gT: { value: [V4(0.55, 0.62, 0.60, 0.80), V4(0.45, 0.50, 0.50, 0.66), V4(0.10, 0.11, 0.12, 0.20), V4(0.9, 0.92, 0.95, 0.90), V4(0.35, 0.02, 0.02, 0.62), V4(0.08, 0.09, 0.10, 0.22), V4(0.02, 0.02, 0.02, 0.5)] },
    };
    r.setClearColor(0x000000, 0); U.tDet.value = detailArray(r); U.tIco.value = iconAtlas(); U.tPla.value = plateTex();
    const M = (fs, defs = {}, o = {}) => new THREE.RawShaderMaterial({ ...GL3, vertexShader: VS, fragmentShader: fs, uniforms: U, defines: defs, side: THREE.DoubleSide, ...o });
    const GB = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
    this.mk = (G0) => { this.mat = { car: M(FS_CAR), cab: M(FS_CAR, { CABIN: 1 }), glass: M(FS_GLASS, { G0 }, GB), carR: M(FS_CAR, { REFL: 1 }), glassR: M(FS_GLASS, { G0, REFL: 1 }, { ...GB }) }; };
    // arka plan ve zemin
    const B = this.UB = { ...['cam', 'eW0', 'eW1', 'eW2', 'eCeil', 'eBar', 'eBar2', 'eFloor', 'eSky', 'tFloor', 'fBox', 'fTop', 'eLit', 'eSun', 'eSunC', 'uTime', 'uBg'].reduce((o, k) => ((o[k] = U[k]), o), {}), uIVP: { value: new THREE.Matrix4() }, tRef: { value: null }, uRef: { value: V4(1, 1, 0.55, 0) }, uRw: { value: V4(0, 0, 1, 1) }, uHead: { value: V4() }, uSeed: { value: 0 }, uTurn: { value: V4() } };
    this.bg = new THREE.RawShaderMaterial({ ...GL3, vertexShader: QVS, depthTest: false, depthWrite: false, uniforms: B, fragmentShader: COMMON + ENV + `
      in vec2 vUv; layout(location = 0) out vec4 o; uniform mat4 uIVP; uniform vec3 cam; uniform sampler2D tRef; uniform vec4 uRef, uRw, uHead, uTurn; uniform float uSeed, uTime, uBg;
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + 1.), f.x), f.y); }
      vec3 beam(vec2 q){ vec3 c = vec3(0.); for(int s=0;s<2;s++){ float zs = s == 0 ? 1. : -1.; vec2 v = q - vec2(.20, .70*zs); float r = length(v), az = atan(v.y, -v.x), on = smoothstep(.40, -.60, v.x); // kısa far havuzu: lambanın önünde yumuşakça başlar
            float k = exp(-az*az*3.2)*smoothstep(.25, 1.7, r)*exp(-max(0., r - 1.6)*.42)*on; c += vec3(1., .97, .92)*k*uHead.x*1.5; c += vec3(.9, .95, 1.)*uHead.y*.20*exp(-r*r*1.4)*on;
          vec2 w = q - vec2(4.72, .74*zs); c += vec3(1., .03, .02)*uHead.z*.20*exp(-dot(w, w)*2.2)*smoothstep(4.25, 4.95, q.x); vec2 a = q - vec2(.12, .80*zs), b = q - vec2(4.6, .80*zs); float T = s == 0 ? uTurn.x : uTurn.y; c += vec3(1., .38, .03)*T*.22*(exp(-dot(a, a)*2.4) + exp(-dot(b, b)*2.4)); }
        return c; }
      void main(){ vec4 a = uIVP*vec4(vUv*2. - 1., 1., 1.); vec3 d = normalize(a.xyz/a.w - cam); vec3 c = wall(d, .0);
        if(d.y > 0.){ vec3 e = env(cam, d, .02); c = mix(c, e, smoothstep(.12, .45, d.y)*.85 + eSky.w*.0); }
        if(d.y < -1e-4){ float t = cam.y/-d.y; vec2 q = cam.xz + d.xz*t; float dist = length(q - vec2(2.3, 0.)); vec3 f = floorCol(q, t); vec2 qq = q; qq.x += eSky.z;
          float n = vn(qq*31.)*.5 + vn(qq*97.)*.5, fine = exp(-t*.18); f *= 1. + (n - .5)*.022*fine; if(eSky.y > .001){ float lw = .055 + t*.002, sd = step(abs(abs(q.y) - 2.55), lw)*step(.45, fract(qq.x/5.2)); f = mix(f, f*1.7 + .05*eW1, sd*fine); } // sürüşte şerit çizgileri akar
          f += eFloor*beam(q); float cv = -d.y, F = .055 + .80*pow(1. - cv, 5.); vec3 rd = vec3(d.x, -d.y, d.z); vec3 er = env(vec3(q.x, 0., q.y), rd, .34);
          // ışının arabaya ulaşma yolu: yansıma bulanıklığı buna göre büyür
          vec2 id = 1./(abs(rd.xz) + 1e-4)*sign(rd.xz + 1e-6), lo = (vec2(.05, -.92) - q)*id, hi = (vec2(4.66, .92) - q)*id; vec2 mn = min(lo, hi), mx = max(lo, hi); float ta = max(max(mn.x, mn.y), 0.), tb = min(mx.x, mx.y); float path = tb > ta ? ta : 1.2; float hgt = path*rd.y; float rad = (.0025 + .022*min(1.4, hgt + .15*path))*uRef.w;
          vec4 rf = vec4(0.); float ph = h21(gl_FragCoord.xy + uSeed*17.3)*6.2832; float wS = 0.; vec2 ru = vUv*uRw.zw + uRw.xy; for(int i=0;i<10;i++){ float k = (float(i) + .5)/10., an = ph + float(i)*2.39996, r = sqrt(k)*rad; vec2 ofs = vec2(cos(an), sin(an)*1.6)*r*vec2(uRef.y, 1.); float w = 1. - k*.6; rf += textureLod(tRef, ru + ofs, clamp(log2(rad*uRef.x*.55), 0., 5.))*w; wS += w; } rf /= wS;
          vec3 rc = rf.rgb + er*(1. - sat(rf.a)); f = f*(1. - F*.6) + rc*F*uRef.z*(1. - n*.10); c = mix(f, c, smoothstep(5.0, 13., dist)); }
        o = vec4(c*uBg, 1.); }` });
    // son işlem
    const P = (fs, u, o = {}) => new THREE.RawShaderMaterial({ ...GL3, vertexShader: QVS, fragmentShader: 'precision highp float; in vec2 vUv; out vec4 o;\n' + fs, uniforms: u, depthTest: false, depthWrite: false, ...o });
    this.uD = { t: { value: null }, px: { value: V2() }, first: { value: 0 }, sc: { value: V2(1, 1) } }; this.pD = P(`uniform sampler2D t; uniform vec2 px, sc; uniform float first; vec3 s(vec2 k){ vec3 c = max(texture(t, vUv + k*px).rgb, 0.); if(first > .5){ c = min(c, vec3(60.)); float l = max(c.r, max(c.g, c.b)); c *= max(l - 1.35, 0.)/max(l, 1e-4); c /= 1. + l*.045; } return c; }
      void main(){ vec3 c = s(vec2(0.))*.25 + (s(vec2(-1.)) + s(vec2(1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)))*.125 + (s(vec2(2., 0.)) + s(vec2(-2., 0.)) + s(vec2(0., 2.)) + s(vec2(0., -2.)))*.0625; o = vec4(c, 1.); }`, this.uD);
    this.uU = { t: { value: null }, t2: { value: null }, px: { value: V2() } }; this.pU = P(`uniform sampler2D t, t2; uniform vec2 px; void main(){ vec3 c = texture(t, vUv).rgb*.25; c += (texture(t, vUv + vec2(px.x, 0.)).rgb + texture(t, vUv - vec2(px.x, 0.)).rgb + texture(t, vUv + vec2(0., px.y)).rgb + texture(t, vUv - vec2(0., px.y)).rgb)*.125; c += (texture(t, vUv + px).rgb + texture(t, vUv - px).rgb + texture(t, vUv + vec2(px.x, -px.y)).rgb + texture(t, vUv + vec2(-px.x, px.y)).rgb)*.0625; o = vec4(c*.86 + texture(t2, vUv).rgb, 1.); }`, this.uU);
    this.uC = { t: { value: null }, b: { value: null }, bloom: { value: 0.10 }, expo: { value: 1 }, seed: { value: 0 }, w: { value: 1 }, vig: { value: 0.22 }, asp: { value: 1 }, fade: { value: 0 }, fadeC: { value: V3() }, sat_: { value: 1.06 }, bu: { value: V4(0, 0, 1, 1) } };
    this.pC = P(`uniform sampler2D t, b; uniform float bloom, expo, seed, w, vig, asp, fade, sat_; uniform vec3 fadeC; uniform vec4 bu; float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
      vec3 neutral(vec3 c){ float s = .72, p = max(c.r, max(c.g, c.b)); if(p < s) return c; float d = 1. - s, n = 1. - d*d/(p + d - s); c *= n/p; float g = 1. - 1./(.15*(p - n) + 1.); return mix(c, vec3(n), g); }
      void main(){ vec2 gv = vUv*bu.zw + bu.xy; vec3 c = max(texture(t, vUv).rgb, 0.) + texture(b, gv).rgb*bloom; c *= expo; vec2 q = (gv - .5)*vec2(min(asp, 1.2), 1.); c *= 1. - vig*smoothstep(.25, .95, length(q)*1.25); c = neutral(c); float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, sat_), 0.); c = mix(12.92*c, 1.055*pow(max(c, .0031308), vec3(1./2.4)) - .055, step(.0031308, c)); c += (h(gl_FragCoord.xy + seed*61.7) - .5)/200.; c = mix(c, fadeC, fade); o = vec4(c, w); }`, this.uC, { transparent: true, blending: THREE.NormalBlending });
    this.uB = { t: { value: null }, k: { value: 1 } }; this.pB = P('uniform sampler2D t; uniform float k; void main(){ o = vec4(texture(t, vUv).rgb, k); }', this.uB, { transparent: true, blending: THREE.NormalBlending });
    const half = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }; const T = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { ...half, ...o });
    this.rtM = T({ depthBuffer: true, samples: 4 }); this.rtS = T({ depthBuffer: true }); this.rtA = T(); this.rtR = T({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.L = 6; this.dn = []; this.up = []; for (let i = 0; i < this.L; i++) { this.dn.push(T()); if (i < this.L - 1) this.up.push(T()); }
    this.sc = new THREE.Scene(); this.sc.matrixWorldAutoUpdate = false; this.meshes = []; this.scene('studyo');
  }
  pass(m, rt) { this.q.material = m; this.r.setRenderTarget(rt); this.r.render(this.qs, this.qc); }
  // --- araba
  setCar(D) {
    this.car = D; const m = D.meta; this.MAT = m.mat; this.mk(m.glass0); this.tab = matTable(m.mat); this.tMatD = this.dt(this.tab, 4, 64); this.U.tMat.value = this.tMatD; this.U.B.value = D.rig.data; const f = m.floor; const t = new THREE.DataTexture(D.floor, f.nx, f.nz, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.U.tFloor.value = t; this.U.fBox.value.set(f.x0, 0, f.nx * f.dx, f.nz * f.dx); this.sync(); this.paint(0); this.trim(0);
  }
  sync() { for (const p of this.car.parts) { if (p.mesh) continue; const ms = new THREE.Mesh(p.geo, p.glass ? this.mat.glass : p.set === 1 ? this.mat.cab : this.mat.car); ms.frustumCulled = false; ms.matrixAutoUpdate = false; ms.renderOrder = p.glass ? 10 : p.set === 1 ? 1 : 0; p.mesh = ms; this.sc.add(ms); this.meshes.push(p); } }
  col(name, hex) { this.tab.set(lin(hex), this.MAT[name] * 16); this.tMatD.needsUpdate = true; this.dirty(); }
  paint(i, mix = null) { const p = PAINTS[i]; for (const n of ['paint', 'roof', 'jamb']) this.col(n, p.c); this.U.uPaint.value.set(p.fl, p.sp, 0, 0); this.paintI = i; }
  trim(i) { const t = TRIMS[i]; for (const n of ['leather', 'knit', 'leather2', 'felt', 'stitch', 'carpet']) this.col(n, t[n]); }
  // ışık yayan parça: (malzeme, grup) → renk; a<1: içten dışa yanma ilerlemesi
  emit(mat, grp, r, g, b, a = 1) { const o = (grp * 0 + this.MAT[mat] * 64 + grp) * 4, l = this.lit; if (l[o] !== r || l[o + 1] !== g || l[o + 2] !== b || l[o + 3] !== a) { l[o] = r; l[o + 1] = g; l[o + 2] = b; l[o + 3] = a; this.tLit.needsUpdate = true; this.dirty(); } }
  scene(k, k2 = k, t = 0) { const a = SCENES[k], b = SCENES[k2], U = this.U, mx = (n, o) => o.set(...a[n].map((v, i) => v + (b[n][i] - v) * t)); mx('W0', U.eW0.value); mx('W1', U.eW1.value); mx('W2', U.eW2.value); mx('ceil', U.eCeil.value); mx('bar', U.eBar.value); mx('bar2', U.eBar2.value); mx('floor', U.eFloor.value); mx('C', U.lC.value); mx('W', U.lW.value); mx('F', U.lF.value); const l = (n) => a[n] + (b[n] - a[n]) * t; U.eLit.value.x = a.lit[0] + (b.lit[0] - a.lit[0]) * t; U.eLit.value.y = a.lit[1] + (b.lit[1] - a.lit[1]) * t; this.expo = l('expo'); this.UB.uRef.value.z = l('refl'); this.dirty(); }
  dirty() { this.n = 0; }
  // --- boyutlar
  size(w, h, dpr, mov) { // css boyutu, cihaz oranı, hareket halindeki oran
    this.cw = w; this.ch = h; const W = Math.round(w * dpr), H = Math.round(h * dpr), a = Math.round(w * mov), b = Math.round(h * mov); if (W !== this.w || H !== this.h) { this.w = W; this.h = H; this.r.setSize(W, H, false); this.rtS.setSize(W, H); this.rtA.setSize(W, H); this.n = 0; } if (a !== this.mw || b !== this.mh) { this.mw = a; this.mh = b; this.rtM.setSize(a, b); const c = Math.max(2, a >> 1), d = Math.max(2, b >> 1); this.rtR.setSize(c, d); } this.cam.aspect = w / h; this.n = 0;
  }
  levels(w, h) { let a = w, b = h; for (let i = 0; i < this.L; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); if (this.dn[i].width !== a || this.dn[i].height !== b) { this.dn[i].setSize(a, b); if (i < this.L - 1) this.up[i].setSize(a, b); } } }
  vis(ref, inside) { for (const p of this.meshes) { const s = p.set, w = s === 3 ? this.wheel !== 18 : s === 4 ? this.wheel === 18 : true; p.mesh.visible = w && (ref ? s !== 1 && s !== 2 : s === 2 ? !inside && (this.U.op.value[5] > 0.01 || this.U.op.value[4] > 0.01 || true) : true); p.mesh.material = p.glass ? (ref ? this.mat.glassR : this.mat.glass) : ref ? this.mat.carR : s === 1 ? this.mat.cab : this.mat.car; } }
  draw(rt, jx = 0, jy = 0) {
    const { U, UB, cam, r } = this, W = rt.width, H = rt.height; cam.updateMatrixWorld(); cam.updateProjectionMatrix(); const P = cam.projectionMatrix.clone(); P.elements[8] += 2 * jx / W; P.elements[9] += 2 * jy / H; const V = cam.matrixWorldInverse; U.uP.value.copy(P); U.cam.value.copy(cam.position);
    const ref = this.UB.uRef.value.z > 0 && cam.position.y > 0.01 && !this.inside; UB.tRef.value = this.rtR.texture;
    if (ref && !this.keep) { U.uV.value.copy(V).multiply(new THREE.Matrix4().makeScale(1, -1, 1)); U.cam.value.y *= -1; U.uFlip.value = -1; this.vis(true, false); r.setRenderTarget(this.rtR); r.clear(true, true, false); r.render(this.sc, cam); U.cam.value.copy(cam.position); }
    U.uV.value.copy(V); U.uFlip.value = 1; UB.uIVP.value.copy(P).multiply(V).invert(); UB.uRef.value.x = this.rtR.width; UB.uRef.value.y = this.keep || H / W; UB.uRef.value.w = ref ? 1 : 0; this.vis(false, this.inside);
    r.setRenderTarget(rt); r.clear(true, true, false); this.q.material = this.bg; r.render(this.qs, this.qc); r.render(this.sc, cam);
  }
  bloom(src) { let s = src.texture, w = src.width, h = src.height; this.levels(w, h); for (let i = 0; i < this.L; i++) { this.uD.t.value = s; this.uD.px.value.set(1 / w, 1 / h); this.uD.first.value = i ? 0 : 1; this.pass(this.pD, this.dn[i]); s = this.dn[i].texture; w = this.dn[i].width; h = this.dn[i].height; } for (let i = this.L - 2; i >= 0; i--) { this.uU.t.value = s; this.uU.t2.value = this.dn[i].texture; this.uU.px.value.set(1 / w, 1 / h); this.pass(this.pU, this.up[i]); s = this.up[i].texture; w = this.up[i].width; h = this.up[i].height; } return s; }
  comp(src, rt, w) { const c = this.uC; c.b.value = this.bloom(src); c.t.value = src.texture; c.expo.value = this.expo * (this.expoK || 1); c.asp.value = this.w / this.h; c.w.value = w; this.pass(this.pC, rt); }
  // 4K fotoğraf: görüntü karolara bölünür, her karo N kez hafif kaydırılıp toplanır, sonra tek resimde birleşir
  async photo(W, H, pose, N, onp) {
    const { cam, r, uC: c } = this, T = 960, M = 48, S = T + 2 * M, out = document.createElement('canvas'); out.width = W; out.height = H; const x = out.getContext('2d'), k = 4; const half = { type: THREE.HalfFloatType, generateMipmaps: false }, a = new THREE.WebGLRenderTarget(S, S, { ...half, depthBuffer: true }), b = new THREE.WebGLRenderTarget(S, S, { ...half, depthBuffer: false }), o = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false }), l = new THREE.WebGLRenderTarget(W / k, H / k, { ...half, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), R = [this.rtR.width, this.rtR.height], wait = () => new Promise((q) => setTimeout(q));
    try {
      const hf = Math.tan(pose.f / 2) * this.cw / this.ch; cam.clearViewOffset(); cam.aspect = W / H; cam.fov = 2 * Math.atan(hf * H / W) * 180 / Math.PI; this.rtR.setSize(W / 2, H / 2); this.draw(l); const bl = this.bloom(l), tiles = []; this.keep = H / W; // yer yansıması bütün kare için bir kez çizilir, karo sınırları belli olmaz
      for (let y = 0; y < H; y += T) for (let q = 0; q < W; q += T) tiles.push([q, y]); const buf = new Uint8Array(T * T * 4); let d = 0; c.b.value = bl; c.expo.value = this.expo * (this.expoK || 1); c.asp.value = W / H;
      for (const [q, y] of tiles) {
        cam.setViewOffset(W, H, q - M, y - M, S, S); c.bu.value.set((q - M) / W, (H - y + M - S) / H, S / W, S / H); this.UB.uRw.value.copy(c.bu.value);
        for (let i = 0; i < N; i++) { const [jx, jy] = HALT[i]; this.UB.uSeed.value = i + 1; this.draw(a, jx, jy); c.t.value = a.texture; c.w.value = 1 / (i + 1); this.pass(this.pC, b); if (i % 3 === 2) { onp((d + (i + 1) / N) / tiles.length); await wait(); } }
        this.uB.t.value = b.texture; this.uB.k.value = 1; this.pass(this.pB, o); r.readRenderTargetPixels(o, M, M, T, T, buf); const im = x.createImageData(T, T); for (let j = 0; j < T; j++) im.data.set(buf.subarray((T - 1 - j) * T * 4, (T - j) * T * 4), j * T * 4); for (let j = 3; j < im.data.length; j += 4) im.data[j] = 255; x.putImageData(im, q, y); onp(++d / tiles.length); await wait();
      }
    } finally { this.keep = 0; c.bu.value.set(0, 0, 1, 1); this.UB.uRw.value.set(0, 0, 1, 1); this.rtR.setSize(...R); for (const t of [a, b, o, l]) t.dispose(); r.setRenderTarget(null); this.n = 0; }
    return out;
  }
  // hareketli kare: doğrudan ekrana
  live() { this.n = 0; this.r.info.reset(); this.UB.uSeed.value = 0; this.draw(this.rtM); this.comp(this.rtM, null, 1); }
  // duran kare: birikim; yeterince birikince ekrana geçer. true: hâlâ iş var
  still(max = 40) { if (this.n >= max) return false; const [x, y] = HALT[this.n % 64]; this.r.info.reset(); this.UB.uSeed.value = this.n + 1; this.draw(this.rtS, x, y); this.comp(this.rtS, this.rtA, 1 / (this.n + 1)); this.n++; if (this.n >= 6) { this.uB.t.value = this.rtA.texture; this.uB.k.value = Math.min(1, (this.n - 5) / 6); this.pass(this.pB, null); } return true; }
}
