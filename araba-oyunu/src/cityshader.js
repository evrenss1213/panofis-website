// Şehrin ortak gölgelendiricisi: cephe malzemeleri, derinlikli pencereler (iç mekân izdüşümü), tabelalar, ışıklar.
import { COMMON, material, U } from './glsl.js';
import { facadeArray, signAtlas } from './textures.js';

// Malzeme katmanları (aMat.x)
export const L = { PLASTER: 0, BRICK: 1, STONE: 2, CONC: 3, SIDING: 4, METAL: 5, ROOF: 6, RUSTIC: 7, GLASS: 10, SIGN: 11, CLOTH: 12, LIGHT: 13, CURTAIN: 14, FAR: 15 };
// Renk kaynağı (aMat.w): kendi rengi, binanın ana rengi, vurgu rengi
export const OWN = 0, MAIN = 100 / 255, ACC = 200 / 255;

export const INST_VS = /* glsl */ `
#ifdef INST
attribute vec4 i0, i1, i2, iT, iA, iS;
#define MODEL mat4(vec4(i0.x, i1.x, i2.x, 0.), vec4(i0.y, i1.y, i2.y, 0.), vec4(i0.z, i1.z, i2.z, 0.), vec4(i0.w, i1.w, i2.w, 1.))
#else
uniform vec4 iT, iA, iS;
#define MODEL modelMatrix
#endif
`;

let shared = null;
export function cityMaterial(opt = {}) {
  if (!shared) shared = { tFac: { value: facadeArray() }, tSign: { value: signAtlas() } };
  const defines = { ...(opt.inst === false ? {} : { INST: 1 }), ...(opt.defines || {}) };
  return material({
    defines, side: opt.side, uniforms: { ...shared, ...(opt.uniforms || {}) },
    vs: INST_VS + /* glsl */ `
    attribute vec4 aCol, aMat; uniform float uTime; uniform vec4 uFront;
    varying vec3 vP, vN, vL; varying vec2 vUv; varying vec4 vC; flat varying vec4 vM, vT, vA, vS; flat varying vec3 vNl;
    float h1(float n){ return fract(sin(n)*43758.5453); }
    void main(){
      vec3 p = position; vL = p; vNl = normal; mat4 M = MODEL;
      #ifdef BLDG
      float dm = iS.w; // yıkılma: katlar parça parça ayrılır
      if(dm > 0.){ float fl = floor(p.y/3.5), cx = floor(p.x/3.4 + .5); float r = h1(fl*7.3 + cx*3.1 + iS.z*90.), r2 = h1(fl*3.7 + cx*9.1 + iS.z*50.);
        p.y -= dm*dm*(r*2.2 + max(p.y, 0.)*.10); p.x += dm*(r2 - .5)*1.6; p.z += dm*r*1.5; }
      #endif
      vec4 w = M*vec4(p, 1.);
      #ifdef BLDG
      w.xz += sin(uTime*vec2(27., 31.) + iS.z*40.)*uFront.z*.012*max(position.y, 0.)*.12;
      #endif
      vP = w.xyz; vN = mat3(M)*normal; vUv = uv; vC = aCol; vM = aMat; vT = iT; vA = iA; vS = iS;
      gl_Position = projectionMatrix*viewMatrix*w;
    }`,
    fs: COMMON + /* glsl */ `
    precision highp sampler2DArray;
    uniform sampler2DArray tFac; uniform sampler2D tSign, uSkyline; uniform vec4 uSkylineXf; uniform vec4 uCarLight; uniform vec3 uCarPos;
    varying vec3 vP, vN, vL; varying vec2 vUv; varying vec4 vC; flat varying vec4 vM, vT, vA, vS; flat varying vec3 vNl;
    // Camdaki yansıma: karşı sıranın silueti ya da gökyüzü
    vec3 streetRefl(vec3 P, vec3 N, vec3 R, float lod){
      vec3 sky = textureLod(uEnv, vec3(R.x, max(R.y, .03), R.z), lod).rgb;
      float dn = dot(R, N); if(vS.y == 0. || dn < .04) return sky*.8;
      vec3 T = vec3(N.z, 0., -N.x); float D = min(24.4/dn, 300.), hh = P.y - (vP.y - vL.y) + R.y*D, sh = vS.x - (vL.x + dot(R, T)*D)*vS.y;
      vec4 b = texture2D(uSkyline, vec2(sh*uSkylineXf.x + uSkylineXf.y, vS.y > 0. ? .25 : .75));
      vec3 bc = b.rgb*(mix(uSkyTop, uSkyHor, .5)*.75 + uSunCol*.10)*(.62 + .38*step(.3, abs(fract(sh/3.1) - .5) + .6*abs(fract(hh/3.5) - .5)));
      return mix(sky, mix(fogColor(R), bc, exp(-D*uFog.x*1.4)), smoothstep(1., -1., hh - b.a));
    }
    void main(){
      vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = normalize(vN);
      #ifdef TWO
      if(dot(N, V) < 0.) N = -N;
      #endif
      float id = floor(vM.x + .5), gloss = vM.y/255., emis = vM.z/255., ao = vC.a, src = vM.w;
      vec3 base = vC.rgb; vec3 c;
      float street = max(vL.y, 0.);
      if(id > 9.5 && id < 10.5){ // --- pencere camı + arkasındaki oda
        vec2 sz = vC.rg*16.; float typ = floor(vM.y/50. + .5), seed = hash2(vec2(vM.w*.37 + vS.z*91.7, floor(vL.y*1.7)*3.1 + floor(vL.x*1.3)*7.7 + floor(vL.z)*1.3));
        vec3 T = normalize(vec3(N.z, 0., -N.x)); vec3 rd = vec3(-dot(V, T), -V.y, dot(V, N)); vec3 ro = vec3(vUv*sz, 0.);
        float rx0 = -.35, rx1 = sz.x + .35, ry0 = -.7, ry1 = sz.y + .4, dz = typ > .5 ? 4.2 : 3.;
        vec3 inv = 1./(rd + vec3(rd.x < 0. ? -1e-4 : 1e-4, rd.y < 0. ? -1e-4 : 1e-4, 1e-4));
        float tx = (rd.x > 0. ? rx1 - ro.x : rx0 - ro.x)*inv.x, ty = (rd.y > 0. ? ry1 - ro.y : ry0 - ro.y)*inv.y, tz = dz*inv.z, tm = min(tx, min(ty, tz));
        vec3 h = ro + rd*tm; float depth = sat(h.z/dz);
        float lit = step(1. - (typ > .5 ? .72 + uNight*.25 : mix(.10, .52, uNight)*vS.w + (typ > 1.5 ? .1 : 0.) + mix(.08, .46, uNight)), seed);
        if(vS.w > 0.) lit = 0.;
        vec3 wall = mix(vec3(.62, .52, .40), vec3(.42, .46, .50), hash1(seed*37.)), rc = wall;
        if(tm == ty) rc = rd.y > 0. ? vec3(.75, .72, .66) : vec3(.24, .16, .10); else if(tm == tx) rc *= .72;
        if(typ > .5 && typ < 1.5 && tm == tz){ // vitrin: raflar ve ürünler
          float sh = h.y*2.5, row = floor(sh), wv = 4. + 5.*hash1(row*3.1 + seed*19.); float qx = h.x*wv; vec2 id2 = vec2(floor(qx), row + floor(seed*40.)); float hh = hash2(id2), fx = fract(qx), fy = fract(sh);
          vec3 g = mix(vec3(.62, .50, .36), .5 + .5*cos(6.283*(hh*vec3(1., .9, .8) + vec3(0., .25, .5) + seed)), .30)*(.5 + .5*hash1(hh*31.));
          float item = smoothstep(.06, .12, fx)*smoothstep(.96, .90, fx)*step(fy, .30 + .52*hash1(hh*17.))*step(.22, hh)*step(.4, h.y)*step(h.y, 2.3); vec3 sv2 = mix(wall*.42, g, item); sv2 *= mix(1., .5, step(.94, fy)); rc = mix(wall*.55, sv2, sat(1.6 - dist/38.)); }
        if(typ > .5 && typ < 1.5 && h.y > ry1 - .55 && tm != ty) rc = vec3(.8, .74, .62);
        vec3 lampC = mix(vec3(1., .74, .42), vec3(.92, .95, 1.), step(.82, hash1(seed*91.)));
        float lum = lit*(typ > .5 ? 1.05 : .8)*mix(.62, 1.35, uNight)*(1.15 - .55*depth)*(.7 + .5*sat(h.y/ry1));
        vec3 room = rc*(lampC*lum + ambient(N)*.16*(1. - depth*.6));
        // perde/stor
        float bl = typ < .5 ? step(.45, hash1(seed*53.))*(.15 + .75*hash1(seed*71.)) : 0.;
        if(typ < .5 && vUv.y > 1. - bl){ vec3 bc = mix(vec3(.66, .62, .54), vec3(.48, .44, .38), hash1(seed*17.))*(.82 + .18*step(.35, fract(vUv.y*sz.y*9.))); room = bc*(ambient(N)*.55 + lampC*lit*.42*mix(.6, 1., uNight)); }
        // cam yansıması; her cam hafif eğri
        vec3 Ng = normalize(N + (vec3(hash1(seed*7.), hash1(seed*11.), hash1(seed*13.)) - .5)*.035 + T*(texture2D(uNoise, vUv*.17 + seed).r - .5)*.02);
        vec3 R = reflect(-V, Ng); float F = .07 + .93*pow(sat(1. - dot(N, V)), 4.);
        vec3 rf = streetRefl(vP, N, R, 1.5); float sv = sunVis(vP + N*1.4);
        rf += uSunCol*pow(max(dot(R, uSunDir), 0.), 900.)*60.*sv;
        c = room*(1. - F)*mix(.55, 1., ao) + rf*F*(.45 + .55*ao);
        // doğrama
        vec2 px = fwidth(vUv)*sz + 1e-4; vec2 e = min(vUv, 1. - vUv)*sz; float fr = sat((.065 - min(e.x, e.y))/max(px.x, px.y) + .5);
        float mid = typ < .5 ? min(abs(vUv.y - .52)*sz.y, vM.y > 20. ? abs(vUv.x - .5)*sz.x : 9.) : min(abs(vUv.y - .80)*sz.y, abs(fract(vUv.x*max(1., floor(sz.x/1.5 + .5)) + .5) - .5)*sz.x/max(1., floor(sz.x/1.5 + .5)));
        fr = max(fr, sat((.032 - mid)/max(px.x, px.y) + .5)*.9);
        vec3 fc = vC.b > .5 ? vec3(.62, .60, .55) : vec3(.035, .037, .04); if(vC.b > .2 && vC.b < .5) fc = vA.rgb*.5;
        c = mix(c, fc*(ambient(N)*ao + uSunCol*sv*max(dot(N, uSunDir), 0.)), fr);
        gl_FragColor = vec4(applyFog(c, vP), gl_FragCoord.w); return;
      }
      float sun = sunVis(vP + N*1.4 + vec3(0., .1, 0.)), ndl = max(dot(N, uSunDir), 0.);
      if(id > 10.5 && id < 11.5){ // --- dükkân tabelası
        float k = vM.y > 1. ? vM.y : floor(hash1(vS.z*77. + vM.w*1.7)*59.99); vec2 cell = vec2(mod(k, 4.), 15. - floor(k/4.)); vec3 tx = texture2D(tSign, (cell + vec2(vUv.x, vUv.y)*.98 + .01)/vec2(4., 16.)).rgb; tx *= tx;
        c = tx*(ambient(N)*ao + uSunCol*sun*ndl) + tx*(vM.y > 1. ? 1. + uNight*.6 : .10 + uNight*1.1);
        gl_FragColor = vec4(applyFog(c, vP), gl_FragCoord.w); return;
      }
      if(id > 12.5 && id < 13.5){ // --- ışık kaynağı (lamba, neon, far)
        c = base*(mix(gloss, emis, uNight)*8. + ambient(N)*.6); gl_FragColor = vec4(applyFog(c, vP), gl_FragCoord.w); return;
      }
      if(src > 150.) base *= vA.rgb; else if(src > 50.) base *= vT.rgb;
      vec3 T = abs(N.y) > .9 ? vec3(1., 0., 0.) : normalize(vec3(N.z, 0., -N.x)), B = cross(N, T);
      vec2 tuv = abs(vNl.y) > .75 ? vL.xz : (abs(vNl.z) > .72 ? vL.xy : (abs(vNl.x) > .72 ? vL.zy : vec2((vL.x + vL.z)*.72, vL.y)));
      float rough = .85; vec3 Rf = vec3(0.); float F = 0.;
      if(id > 13.5){ // --- cam giydirme (14) ve uzak kule (15): ızgara gölgelendiricide
        vec2 cellS = id > 14.5 ? vec2(3.2, 3.6) : vec2(1.55, 3.7); vec2 q = vec2(tuv.x, vL.y)/cellS, f = fract(q), ci = floor(q); vec2 px = fwidth(q) + 1e-4; float h = hash2(ci + floor(vS.z*50.));
        vec2 lo = id > 14.5 ? vec2(.24, .22) : vec2(.035, .16), hi = id > 14.5 ? vec2(.80, .78) : vec2(.965, 1.); vec2 a = sat((f - lo)/px + .5)*sat((hi - f)/px + .5); float win = a.x*a.y;
        float am = sat(1.6 - max(px.x, px.y)*1.6); win = mix((hi.x - lo.x)*(hi.y - lo.y), win, am);
        vec3 Ng = normalize(N + (vec3(h, fract(h*7.), fract(h*13.)) - .5)*.03*am), R = reflect(-V, Ng); F = .10 + .90*pow(sat(1. - dot(N, V)), 3.5);
        float lit = step(1. - mix(.07, .40, uNight), hash1(h*41.)); vec3 gl = mix(base*.10, vec3(.03, .036, .042), .5)*ambient(N) + vec3(1., .72, .40)*lit*mix(.22, .95, uNight)*(.6 + .4*f.y);
        vec3 g = gl*(1. - F) + (streetRefl(vP, N, R, 1.) + uSunCol*pow(max(dot(R, uSunDir), 0.), 500.)*40.*sun)*F*.9; if(abs(N.y) > .5) win = 0.;
        vec3 wl = base*(id > 14.5 ? 1. : .55)*(ambient(N)*mix(.6, 1., sat(street/18.)) + uSunCol*sun*ndl);
        c = mix(wl, g, win); gl_FragColor = vec4(applyFog(c, vP), gl_FragCoord.w); return;
      }
      float sc = id < .5 ? .25 : id < 1.5 ? .5 : id < 2.5 ? .333 : id < 3.5 ? .25 : id < 4.5 ? .5 : id < 5.5 ? .25 : id < 6.5 ? .25 : .333;
      float lay = id > 11.5 ? 5. : id; vec4 tx = texture(tFac, vec3(tuv*sc, lay)); float nf = sat(1.4 - dist/110.);
      vec4 nz = texture2D(uNoise, tuv*vec2(.047, .021)); float streak = texture2D(uNoise, vec2(tuv.x*.31, tuv.y*.018)).r;
      base *= .5 + tx.r; vec2 nm = (tx.gb*2. - 1.)*nf*(id > 11.5 ? .2 : 1.); N = normalize(N + T*nm.x*.9 + B*nm.y*.9*sign(B.y + 1e-3));
      if(id < 4.5 || id > 6.5){ if(abs(vNl.y) < .5) base *= mix(1., .70, smoothstep(.52, .78, streak)*(.4 + .6*nz.g))*mix(.80, 1., smoothstep(0., 2.6, vL.y)); base *= .86 + .28*nz.r; }
      if(id > 11.5){ base *= .82 + .30*step(.5, fract(vUv.x*2.2)); } // tente şeridi
      float occ = mix(.62, 1., sat(street/16.)); vec3 amb = ambient(N)*ao*occ + uSunCol*.045*sat(.6 - N.y)*ao;
      amb += lampLight(vec2(vS.x + (vS.y == 0. ? 0. : 0.), 9.8), vL.y)*.75*ao;
      ndl = max(dot(N, uSunDir), 0.); c = base*(amb + uSunCol*sun*ndl*(.35 + .65*ao));
      if(id > 11.5) c += base*uSunCol*sun*max(-dot(N, uSunDir), 0.)*.35;
      if(gloss > .02){ vec3 R = reflect(-V, N); F = (.04 + .96*pow(sat(1. - dot(N, V)), 5.))*gloss; c = c*(1. - F) + textureLod(uEnv, vec3(R.x, max(R.y, .02), R.z), (1. - gloss)*5.).rgb*F*ao; vec3 H = normalize(V + uSunDir); c += uSunCol*sun*ndl*pow(max(dot(N, H), 0.), 40. + gloss*200.)*gloss; }
      c += base*emis*4. + uFlash*base*.5;
      gl_FragColor = vec4(applyFog(c, vP), gl_FragCoord.w);
    }`,
  });
}
