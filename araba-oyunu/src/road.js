// Kırılabilir yol: her yer gerçek plakalardan (Voronoi) oluşur; sarsıntı ve çöküş köşe gölgelendiricide hesaplanır.
import * as THREE from '../vendor/three.module.min.js';
import { RNG, clamp } from './util.js';
import { COMMON, QUAKE, material, U } from './glsl.js';
import { ROAD, WALK, WALL, S0, S1, FINISH, CROSSINGS, CROSS_HALF, SEA_START, pos, heading, trackX, trackY, trackZ, grade } from './track.js';

export const PROMENADE = 9;   // sahil yürüyüş yolu genişliği
const CHUNK = 80;

function clip(poly, nx, ny, d) { // nx*x+ny*y <= d tarafını tut
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = nx * a[0] + ny * a[1] - d, db = nx * b[0] + ny * b[1] - d;
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const k = da / (da - db); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
  }
  return out;
}
// Dikdörtgen bölgeyi Voronoi plakalarına ayır → callback(poly[[t,s]...])
function shatter(t0, t1, s0, s1, size, jitter, r, cb) {
  const nx = Math.max(1, Math.round((t1 - t0) / size)), ny = Math.max(1, Math.round((s1 - s0) / size)), dx = (t1 - t0) / nx, dy = (s1 - s0) / ny;
  const P = [];
  for (let j = -2; j < ny + 2; j++) for (let i = -2; i < nx + 2; i++) P.push([t0 + (i + 0.5 + (r() - 0.5) * jitter) * dx, s0 + (j + 0.5 + (r() - 0.5) * jitter) * dy]);
  const W = nx + 4;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = P[(j + 2) * W + i + 2];
    let poly = [[Math.max(t0, c[0] - dx * 2), Math.max(s0, c[1] - dy * 2)], [Math.min(t1, c[0] + dx * 2), Math.max(s0, c[1] - dy * 2)], [Math.min(t1, c[0] + dx * 2), Math.min(s1, c[1] + dy * 2)], [Math.max(t0, c[0] - dx * 2), Math.min(s1, c[1] + dy * 2)]];
    for (let b = -2; b <= 2 && poly.length > 2; b++) for (let a = -2; a <= 2; a++) {
      if ((!a && !b) || i + a < 0 || i + a >= nx || j + b < 0 || j + b >= ny) continue; const q = P[(j + 2 + b) * W + i + 2 + a], ax = q[0] - c[0], ay = q[1] - c[1];
      poly = clip(poly, ax, ay, (q[0] * q[0] + q[1] * q[1] - c[0] * c[0] - c[1] * c[1]) / 2);
      if (poly.length < 3) break;
    }
    if (poly.length > 2) cb(poly);
  }
}

class SlabBuf {
  constructor() { this.cap = 16384; this.n = 0; this.alloc(); this.idx = []; }
  alloc() {
    const c = this.cap, o = this; const g = (k, T, s) => { const a = new T(c * s); if (o[k]) a.set(o[k]); o[k] = a; };
    g('p', Float32Array, 3); g('c', Float32Array, 3); g('st', Float32Array, 4); g('nr', Int8Array, 4); g('rn', Uint8Array, 4); g('kd', Uint8Array, 4);
  }
  v(p, c, s, t, cs, ct, nx, ny, nz, rn, k0, k1, k2, k3) {
    if (this.n >= this.cap) { this.cap *= 2; this.alloc(); }
    const i = this.n++, a = i * 3, b = i * 4;
    this.p[a] = p.x; this.p[a + 1] = p.y; this.p[a + 2] = p.z; this.c[a] = c.x; this.c[a + 1] = c.y; this.c[a + 2] = c.z;
    this.st[b] = s; this.st[b + 1] = t; this.st[b + 2] = cs; this.st[b + 3] = ct;
    this.nr[b] = nx * 127; this.nr[b + 1] = ny * 127; this.nr[b + 2] = nz * 127;
    this.rn[b] = rn[0]; this.rn[b + 1] = rn[1]; this.rn[b + 2] = rn[2]; this.rn[b + 3] = rn[3];
    this.kd[b] = k0; this.kd[b + 1] = k1; this.kd[b + 2] = k2; this.kd[b + 3] = k3; return i;
  }
  build() {
    const g = new THREE.BufferGeometry(), n = this.n, B = (a, k, s, z) => g.setAttribute(k, new THREE.BufferAttribute(a.slice(0, n * s), s, z));
    B(this.p, 'position', 3); B(this.c, 'aC', 3); B(this.st, 'aSt', 4); B(this.nr, 'normal', 4, true); B(this.rn, 'aRnd', 4, true); B(this.kd, 'aKind', 4, false);
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    g.computeBoundingSphere(); g.boundingSphere.radius += 14; return g;
  }
}

const A = new THREE.Vector3(), C = new THREE.Vector3(), Q = new THREE.Vector3();
function crossIdx(s) { let b = 0, d = 1e9; CROSSINGS.forEach((c, i) => { const e = Math.abs(c.s - s); if (e < d) { d = e; b = i; } }); return b; }

function addSlab(B, poly, kind, h, r, rigid) {
  let cs = 0, ct = 0; for (const q of poly) { ct += q[0]; cs += q[1]; } cs /= poly.length; ct /= poly.length;
  const rn = rigid ? [128, 128, 128, 128] : [r() * 255, r() * 255, r() * 255, r() * 255], ci = crossIdx(cs), shade = r() * 255;
  pos(cs, ct, h, C); const g = grade(cs), hd = heading(cs), sn = Math.sin(hd), co = Math.cos(hd), l = 1 / Math.hypot(1, g);
  const n = poly.length, b0 = B.n;
  for (const q of poly) { pos(q[1], q[0], h, A); B.v(A, C, q[1], q[0], cs, ct, -sn * g * l, l, co * g * l, rn, kind, ci, 0, shade); }
  for (let i = 1; i < n - 1; i++) B.idx.push(b0, b0 + i, b0 + i + 1);
  const th = 0.7 + r() * 1.3, sh = 0.72 + r() * 0.12;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 0.03) continue;
    const nt = dy / L, ns = -dx / L, wx = co * nt + sn * ns, wz = sn * nt - co * ns, i0 = B.n;
    const low = (q) => pos(cs + (q[1] - cs) * sh, ct + (q[0] - ct) * sh, h - th, Q);
    low(a); B.v(Q, C, a[1], a[0], cs, ct, wx, -0.25, wz, rn, 2, ci, 255, kind * 60);
    low(b); B.v(Q, C, b[1], b[0], cs, ct, wx, -0.25, wz, rn, 2, ci, 255, kind * 60);
    pos(b[1], b[0], h, A); B.v(A, C, b[1], b[0], cs, ct, wx, 0, wz, rn, 2, ci, 0, kind * 60);
    pos(a[1], a[0], h, A); B.v(A, C, a[1], a[0], cs, ct, wx, 0, wz, rn, 2, ci, 0, kind * 60);
    B.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }
}
function addPit(B, a, b, sea) { // plakaların altındaki uçurum (kavşaklarda yan sokağın altına da uzanır)
  const D = 34, step = 20, rn = [128, 128, 128, 128], far = WALL + 62;
  const quad = (P, nx, ny, nz, d0, d1, kd = 3) => { const i = B.n; P.forEach((o, k) => { pos(o[0], o[1], o[2], A); C.copy(A); B.v(A, C, o[0], o[1], -9e4, 0, nx, ny, nz, rn, kd, 0, k < 2 ? d0 : d1, 0); }); B.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const cuts = [a]; for (const c of CROSSINGS) for (const e of [c.s - CROSS_HALF, c.s + CROSS_HALF]) if (e > a && e < b) cuts.push(e); cuts.push(b);
  for (let k = 0; k < cuts.length - 1; k++) {
    const p = cuts[k], q = cuts[k + 1], mid = (p + q) / 2, X = CROSSINGS.find((c) => Math.abs(c.s - mid) < CROSS_HALF);
    const tl = X ? -far : -WALL - 0.3, tr = sea ? ROAD + PROMENADE : X && mid < SEA_START - 20 ? far : WALL + 0.3, hl = X ? -0.5 : 0.22, hr = sea ? -0.5 : X ? -0.5 : 0.22;
    for (let s = p; s < q - 0.1; s += step) {
      const e = Math.min(q, s + step), hd = heading((s + e) / 2), co = Math.cos(hd), sn = Math.sin(hd);
      quad([[s, tl, -D], [e, tl, -D], [e, tl, hl], [s, tl, hl]], co, 0, sn, 255, 0);
      quad([[e, tr, -D], [s, tr, -D], [s, tr, hr], [e, tr, hr]], -co, 0, -sn, 255, 0);
      quad([[s, tl, -D], [s, tr, -D], [e, tr, -D], [e, tl, -D]], 0, 1, 0, 255, 255);
      if (!X) { quad([[s, -far, -0.6], [s, tl, 0.2], [e, tl, 0.2], [e, -far, -0.6]], 0, 1, 0, 0, 0, 4); if (!sea) quad([[s, tr, 0.2], [s, far, -0.6], [e, far, -0.6], [e, tr, 0.2]], 0, 1, 0, 0, 0, 4); }
    }
    if (X) for (const [e, dir] of [[X.s - CROSS_HALF, 1], [X.s + CROSS_HALF, -1]]) { if (e < a - 0.1 || e > b + 0.1) continue; const hd = heading(e), fx = Math.sin(hd) * dir, fz = -Math.cos(hd) * dir;
      for (const [lo, hi] of [[-far, -WALL - 0.3], [WALL + 0.3, far]]) { if (lo > 0 && (sea || mid > SEA_START - 20)) continue; const [u, w] = dir > 0 ? [hi, lo] : [lo, hi]; quad([[e, u, -D], [e, w, -D], [e, w, 0.2], [e, u, 0.2]], fx, 0, fz, 255, 0); } }
  }
}

export const seaSide = (s) => s > SEA_START && s < FINISH - 30;

export function buildRoad(tAsph, tRefl) {
  const r = RNG(2024), group = new THREE.Group(), chunks = [];
  for (let a = S0; a < S1; a += CHUNK) {
    const b = Math.min(S1, a + CHUNK), B = new SlabBuf(), tun = a >= FINISH || b <= -10;
    if (tun) { // tünel içi: kırılmayan zemin
      for (let s = a; s < b; s += 10) addSlab(B, [[-ROAD - 1.4, s], [ROAD + 1.4, s], [ROAD + 1.4, Math.min(b, s + 10)], [-ROAD - 1.4, Math.min(b, s + 10)]], 0, 0, r, true);
    } else {
      shatter(-ROAD, ROAD, a, b, 2.65, 0.85, r, (p) => addSlab(B, p, 0, 0, r));
      // kaldırımlar: kavşaklarda yol olur
      const cuts = [a]; for (const c of CROSSINGS) for (const e of [c.s - CROSS_HALF, c.s + CROSS_HALF]) if (e > a && e < b) cuts.push(e); cuts.push(b);
      for (let k = 0; k < cuts.length - 1; k++) {
        const p = cuts[k], q = cuts[k + 1], mid = (p + q) / 2, cr = CROSSINGS.some((c) => Math.abs(c.s - mid) < CROSS_HALF);
        for (const sd of [-1, 1]) {
          const sea = sd > 0 && mid > SEA_START, wd = sea ? PROMENADE : WALK;
          const t0 = sd < 0 ? -ROAD - wd : ROAD, t1 = sd < 0 ? -ROAD : ROAD + wd;
          if (cr && !(sd > 0 && mid > SEA_START - 20)) {
            shatter(t0, t1, p, q, 2.6, 0.85, r, (o) => addSlab(B, o, 0, 0, r));
            const f0 = sd < 0 ? -WALL - 62 : WALL, f1 = sd < 0 ? -WALL : WALL + 62;
            shatter(f0, f1, p, q, 5.2, 0.7, r, (o) => addSlab(B, o, 0, 0, r));
          } else shatter(t0, t1, p, q, 2.1, 0.16, r, (o) => addSlab(B, o, 1, 0.17, r));
        }
      }
      addPit(B, a, b, seaSide(a));
    }
    const m = new THREE.Mesh(B.build(), null); m.userData.s0 = a; m.userData.s1 = b; m.matrixAutoUpdate = false; chunks.push(m); group.add(m);
  }

  const uniforms = { tAsph: { value: tAsph }, tRefl, uReflMat: { value: new THREE.Matrix4() }, uCross: { value: new Float32Array(CROSSINGS.map((c) => c.s)) }, uReflOn: { value: 1 }, uFlood: { value: new THREE.Vector4(-1e5, -1e5, 0, 0) } };
  const mat = material({
    uniforms,
    vs: COMMON + QUAKE + /* glsl */ `
    attribute vec3 aC; attribute vec4 aSt, aRnd, aKind;
    uniform float uCross[${CROSSINGS.length}];
    varying vec3 vP, vN; varying vec4 vSt; varying vec4 vK; varying float vGone;
    void main(){
      vec3 off; mat3 R; float gone; quake(aSt.zw, aRnd, off, R, gone);
      vec3 p = position; float kind = aKind.x;
      if(kind < 2.5){ p.y += rampH(aSt.xy); vec3 c = aC; c.y += rampH(aSt.zw); p = c + R*(p - c) + off; } else { gone = 0.; R = mat3(1.); }
      vN = R*normal; vP = p; vSt = vec4(aSt.xy, uCross[int(aKind.y + .5)], aRnd.z); vK = vec4(kind, aKind.z/255., aKind.w/255., 0.); vGone = gone;
      if(kind < .5 && uRampH > .05){ float e = .25, h0 = rampH(aSt.xy - vec2(e, 0.)), h1 = rampH(aSt.xy + vec2(e, 0.)); vN = normalize(vN - uCarFwd*(h1 - h0)/(2.*e)*.9); }
      gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
    }`.replace('void main(){', 'uniform vec3 uCarFwd;\n    void main(){'),
    fs: COMMON + /* glsl */ `
    uniform sampler2D tAsph, tRefl; uniform mat4 uReflMat; uniform vec3 uCarPos, uCarFwd, uCarRight; uniform vec4 uCarLight, uFlood; uniform float uReflOn;
    varying vec3 vP, vN; varying vec4 vSt; varying vec4 vK; varying float vGone;
    float bar(float x, float w, float aa){ return sat((w - abs(x))/aa + .5)*min(1., 2.*w/aa); }
    void main(){
      vec3 V = cameraPosition - vP; float dist = length(V); V /= dist;
      vec3 N = normalize(vN); vec2 st = vSt.xy; float kind = floor(vK.x + .5);
      vec2 fw = fwidth(st) + 1e-4; float sun = sunVis(vP + vec3(0., .15, 0.));
      vec3 col; 
      if(kind > 3.5){ // yapı adası zemini (binalar yıkılınca görünür)
        vec4 n = texture2D(uNoise, st*.037), n2 = texture2D(uNoise, st*.21); vec3 a = mix(vec3(.15, .135, .118), vec3(.10, .085, .070), smoothstep(.4, .6, n.g))*(.45 + n2.r*1.1);
        col = a*(ambient(vec3(0., 1., 0.)) + uSunCol*sun*uSunDir.y); gl_FragColor = vec4(applyFog(col, vP), gl_FragCoord.w); return;
      }
      if(kind > 2.5){ // uçurum: toprak katmanları, dibe doğru toz ve karanlık
        float d = vK.y; vec2 q = abs(N.y) > .5 ? st*vec2(.031, .047) : vec2((st.x + st.y)*.043, vP.y*.055); vec4 n = texture2D(uNoise, q), n2 = texture2D(uNoise, q*4.7 + n.rg*.12);
        float ly = fract(vP.y*.27 + n.r*1.5 + n2.g*.15); vec3 a = mix(vec3(.17, .112, .070), vec3(.085, .060, .044), smoothstep(.35, .65, n.g)); a = mix(a, vec3(.21, .175, .13), smoothstep(.40, .47, ly)*smoothstep(.66, .60, ly)*.65); a *= .30 + n2.r*1.25;
        float dk = exp(-d*4.2); col = a*dk*(ambient(N)*.85 + uSunCol*sun*max(dot(N, uSunDir), 0.)*.8);
        col += mix(uGround, uSkyHor, .10)*(1. - dk)*(.24 + n.b*.22); col += vec3(1., .34, .10)*pow(d, 4.)*smoothstep(.60, .95, n.g + (n2.r - .5)*.3)*.045*(1. - uNight*.85);
        gl_FragColor = vec4(col, gl_FragCoord.w); return;
      }
      if(kind > 1.5){ // plaka kesiti: asfalt, mıcır, toprak
        float d = vK.y*1.6; vec4 n = texture2D(uNoise, vec2((st.x + st.y)*.22, d*.7));
        vec3 a = mix(vec3(.045), vec3(.16, .145, .125), smoothstep(.10, .16, d)); a = mix(a, vec3(.13, .088, .058), smoothstep(.42, .6, d + n.r*.2)); a *= .55 + n.b*.9;
        if(vK.z > .1 && d < .11) a = vec3(.30, .29, .27);
        col = a*(ambient(N)*.55*(1. - vK.y*.7) + uSunCol*sun*max(dot(N, uSunDir), 0.)*(1. - vK.y));
        gl_FragColor = vec4(applyFog(col, vP), gl_FragCoord.w); return;
      }
      vec4 nz = texture2D(uNoise, st*vec2(.021, .043)), nz2 = texture2D(uNoise, st*.11);
      vec4 as = texture2D(tAsph, st*.27); float far = sat(dist/90.);
      float dc = st.x - vSt.z, ac = abs(dc), at = abs(st.y), inX = step(ac, ${CROSS_HALF.toFixed(1)});
      vec3 alb; float wetRough, pud; vec2 mn = (as.ba*2. - 1.)*(1. - far*.75);
      float paint = 0.; vec3 pc = vec3(.62, .60, .56); float metal = 0.;
      if(kind < .5){
        alb = vec3(.098, .095, .095)*(.55 + as.r*.95)*(.72 + nz.r*.55);
        float patchy = smoothstep(.60, .63, nz2.g); alb *= mix(1., .62, patchy);
        alb *= 1. - .75*as.g*(1. - far);
        float lane = abs(fract(at/3.8) - .5); alb *= 1. + .16*smoothstep(.36, .12, abs(lane - .24)*4.);
        bool side = at > ${(ROAD + 0.05).toFixed(2)};
        float wear = .55 + .45*smoothstep(.30, .62, nz2.b + as.r*.25);
        if(!side){
          float road = 1. - inX;
          paint = max(bar(at - .17, .055, fw.y)*road, 0.);
          if(paint > .01) pc = vec3(.72, .44, .05);
          float dash = step(fract(st.x/9.), .36)*step(13.5, ac);
          float wl = max(bar(at - 3.8, .06, fw.y)*dash, bar(at - 7.12, .06, fw.y)*road);
          float cw = step(abs(ac - 10.4), 1.55)*sat((.27 - abs(fract(st.y*.95) - .5))/fw.y*1.05 + .5)*step(at, 7.3);
          float sl = bar(ac - 13.1, .20, fw.x)*step(at, 7.3)*step(dc*st.y, 0.);
          wl = max(wl, max(cw, sl));
          // düz ok
          float ax = -sign(dc)*0. + (ac - 22.), ay = at - 5.7; 
          float aw = max(step(abs(ax), 1.6)*bar(ay, .09, fw.y), step(abs(ax*sign(-dc*st.y) - 1.2)*1.0, .7)*bar(ay, .34*sat((1.9 - ax*sign(-dc*st.y))/1.4), fw.y));
          wl = max(wl, aw*step(dc*st.y, 0.));
          if(wl > paint){ paint = wl; pc = vec3(.60, .59, .56); }
          // tramvay rayları
          float rt = min(abs(at - 1.22), abs(at - 2.66));
          float gr = bar(rt - .052, .018, fw.y); metal = bar(rt, .024, fw.y);
          alb *= 1. - gr*.5;
        } else {
          float cs = step(${(WALL - 2.6).toFixed(1)} - .6, at)*step(at, ${WALL.toFixed(1)}); 
          float q = cs*sat((.27 - abs(fract(st.x*.95) - .5))/fw.x*1.05 + .5);
          float cl = bar(dc, .06, fw.x)*step(fract(at/6.), .5)*step(${WALL.toFixed(1)} + 1., at);
          paint = max(q, cl);
          float yk = step(13.4, at)*smoothstep(5.55, 5.6, ac); alb = mix(alb, vec3(.24, .225, .205)*(.65 + as.r*.5), yk); alb *= 1. - .6*yk*smoothstep(.12, .0, ac - 5.6);
        }
        vec2 mc = floor(st/vec2(37., 3.8)), mf = (fract(st/vec2(37., 3.8)) - vec2(.2 + .6*hash2(mc), .5))*vec2(37., 3.8); float mr = length(mf);
        if(!side && hash2(mc + 5.) > .55 && mr < .42){ float ring = smoothstep(.36, .38, mr); alb = mix(vec3(.05)*(.6 + .6*step(.5, fract((mf.x + mf.y)*9.))*step(.5, fract((mf.x - mf.y)*9.))), vec3(.02), ring); paint = 0.; metal = max(metal, (1. - ring)*.25); }
        paint *= wear*(1. - as.g*.8);
        alb = mix(alb, pc*(.75 + as.r*.35), paint*.86);
        // su birikintileri
        float gut = smoothstep(5.6, 7.5, at)*.10, rut = .05*smoothstep(.42, .0, abs(lane - .24)*4.);
        pud = smoothstep(.50, .60, nz.g*.72 + nz2.r*.30 + gut + rut - paint*.05 - .02);
        wetRough = .55;
      } else {
        vec2 q = st/vec2(1.15, 1.15); vec2 f = abs(fract(q) - .5); float j = max(smoothstep(.475, .492, f.x), smoothstep(.475, .492, f.y))*(1. - far);
        float tone = hash2(floor(q));
        alb = vec3(.27, .255, .235)*(.62 + as.r*.32 + tone*.16)*(.75 + nz.r*.4)*(1. - j*.5);
        if(at < 8.02 && at > 7.4) alb = vec3(.36, .35, .33)*(.7 + as.r*.4);
        pud = smoothstep(.60, .70, nz.g*.7 + nz2.r*.32)*.8; wetRough = .8;
      }
      pud *= uWet; pud = max(pud, uFlood.z*smoothstep(uFlood.x, uFlood.x + 14., st.x + nz2.r*9.)*smoothstep(uFlood.y, uFlood.y - 14., st.x - nz2.r*9.)*smoothstep(.12, .5, uFlood.z*1.2 + nz.g - .45));
      N = normalize(N + (uCarRight*mn.x + uCarFwd*mn.y)*mix(.16, .012, pud) + (uCarRight*(texture2D(uNoise, st*.35 + uTime*.21).r - .5) + uCarFwd*(texture2D(uNoise, st*.31 - uTime*.17).g - .5))*.10*uFlood.z*step(uFlood.x, st.x)*step(st.x, uFlood.y));
      float ndv = max(dot(N, V), .001);
      float F = mix(.085, .055, pud) + mix(.80, .96, pud)*pow(sat(1. - ndv), 3.8);
      F = mix(F, .34, metal*.8);
      // araç temas gölgesi + güneş gölgesi (elipsoit)
      vec3 L = vP - uCarPos; vec2 lc = vec2(dot(L, uCarRight), dot(L, uCarFwd)); float hgt = max(uCarPos.y - vP.y, 0.);
      vec2 bx = max(abs(lc) - vec2(.62, 1.72), 0.); float ao = 1. - .93*exp(-dot(bx, bx)*7.)*exp(-hgt*1.6);
      vec3 o = vec3(lc.x, vP.y - uCarPos.y - .55, lc.y)/vec3(1.02, .52, 2.25), sd = vec3(dot(uSunDir, uCarRight), uSunDir.y, dot(uSunDir, uCarFwd))/vec3(1.02, .52, 2.25);
      float tb = -dot(o, sd)/dot(sd, sd); vec3 cp = o + sd*max(tb, 0.); sun *= smoothstep(.72, 1.25, length(cp));
      float tn = tunnel(st.x); sun *= 1. - tn; vec3 dif = alb*(mix(1., .62, uWet))*((ambient(N)*1.05*(1. - tn*.93) + lampLight(st, 0.) + tunnelLight(st.x)*tn)*ao + uSunCol*sun*max(dot(N, uSunDir), 0.));
      // stop lambası kızıllığı
      vec3 tl = uCarPos - uCarFwd*2.35 + vec3(0., .62, 0.); vec3 tv = tl - vP; float ex = clamp(dot(-tv, uCarRight), -.8, .8); tv += uCarRight*ex; float td = dot(tv, tv);
      float beh = smoothstep(.4, -.9, dot(vP - tl, uCarFwd)); vec3 red = vec3(1., .035, .02)*uCarLight.y*beh;
      dif += (alb + .006)*red*(.62 + 1.9*uCarLight.x)/(td*1.9 + .5)*max(tv.y/sqrt(td + .01), .0)*(.55 + .9*nz2.r);
      // farlar (gece)
      if(uCarLight.w > .01){ vec3 hv = vP - (uCarPos + uCarFwd*2.2 + vec3(0., .65, 0.)); float hl = length(hv); float cs = dot(hv/hl, uCarFwd); dif += alb*vec3(1., .93, .8)*uCarLight.w*smoothstep(.90, .985, cs)*(26./(hl*hl*.05 + 6.)); }
      vec3 spec = vec3(0.);
      if(uReflOn > .5){
        vec4 q = uReflMat*vec4(vP, 1.); vec2 ruv = q.xy/q.w;
        float ds = 1./(1. + dist*.05);
        ruv += vec2(dot(N, uCarRight), dot(N, uCarFwd))*vec2(.55, .35)*mix(.55, .22, pud)*ds + vec2(vN.x, 0.)*0.;
        float rough = wetRough*(1. - pud)*(.75 + nz2.b*.5); float lod = .4 + rough*4.2; float spr = rough*.055;
        vec3 r = textureLod(tRefl, ruv, lod).rgb*.28;
        r += textureLod(tRefl, ruv + vec2(0., spr*.55), lod).rgb*.24; r += textureLod(tRefl, ruv + vec2(0., -spr*.55), lod).rgb*.20;
        r += textureLod(tRefl, ruv + vec2(0., spr*1.35), lod + .5).rgb*.16; r += textureLod(tRefl, ruv + vec2(0., spr*2.4), lod + 1.).rgb*.12;
        spec = r*mix(1., .55 + .45*ao, .8)*mix(.80, 1., pud);
      } else spec = textureLod(uEnv, reflect(-V, N), 3.).rgb;
      F *= mix(.45, 1., uWet);
      col = dif*(1. - F) + spec*F;
      col += uFlash*alb*.4;
      gl_FragColor = vec4(applyFog(col, vP), gl_FragCoord.w);
    }`,
  });
  for (const c of chunks) c.material = mat;
  return { group, chunks, mat, uniforms,
    cull(s, back, ahead) { for (const c of chunks) c.visible = c.userData.s1 > s - back && c.userData.s0 < s + ahead; } };
}
