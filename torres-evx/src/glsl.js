// Gölgelendirici parçaları: stüdyo (tavan ışığı, yan paneller, zemin), kabin yansıması, malzeme hesabı.
export const COMMON = `precision highp float; precision highp int; precision highp sampler2DArray;
#define PI 3.14159265
float sat(float x){ return clamp(x, 0., 1.); }
float h11(float p){ p = fract(p*.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
vec3 h33(vec3 p){ p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx)*p.zyx); }
vec3 octD(vec2 e){ vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); if(v.z < 0.) v.xy = (1. - abs(v.yx))*vec2(v.x < 0. ? -1. : 1., v.y < 0. ? -1. : 1.); return normalize(v); }
float box2(vec2 q, vec2 h, vec2 s){ vec2 a = smoothstep(h + s, h - s, abs(q)); return a.x*a.y; }
`;

// Ortam: ışın bir yüzey noktasından (o) d yönüne gider; r pürüzlülük (0 ayna … 1 mat)
export const ENV = `
uniform vec3 eW0, eW1, eW2;      // duvar: ufuk altı, ufuk, tepe
uniform vec3 eCeil, eBar, eBar2, eFloor; // tavan ışığı, yan ışık çizgileri, zemin rengi
uniform vec4 eSky;               // x: gökyüzü modu, y: akış (sürüş) hızı, z: akış yolu, w: çizgi sayısı
uniform sampler2D tFloor; uniform vec4 fBox; uniform vec4 fTop; uniform vec4 eLit; // zemin ışık haritası; eLit: tavan, duvar, açık oranı, -
uniform vec3 eSun, eSunC;
const vec3 CE = vec3(2.3, 3.6, 0.);
vec2 floorLit(vec2 p){ vec2 u = (vec2(p.x, abs(p.y)) - fBox.xy)/fBox.zw; vec4 t = texture(tFloor, clamp(u, .003, .997)); float k = smoothstep(0., .16, min(min(u.x, 1. - u.x), 1. - u.y)); vec2 c = mix(vec2(1.), mix(t.xy, t.zw, eLit.z), k); // araba yoksa 1
  vec2 q = (p - CE.xz)/vec2(7.5, 5.25); float f = 1./(1. + dot(q, q)); f *= f*f; return vec2(c.x*f, c.y*(1. - .308*f)); }
vec3 floorCol(vec2 p, float dist){ vec2 l = floorLit(p); return eFloor*(l.x*eLit.x + l.y*eLit.y); }
vec3 wall(vec3 d, float r){ float y = d.y; vec3 c = mix(eW1, eW2, smoothstep(0. - r*.5, .75 + r*.3, y)); return mix(eW0, c, smoothstep(-.10 - r*.6, .06 + r*.6, y)); }
vec3 env(vec3 o, vec3 d, float r){
  vec3 c = wall(d, r); float s = .022 + r*r*1.5;
  if(d.y > .015){ // tavan: üç bölmeli büyük yumuşak ışık + iki ince çizgi
    float t = (CE.y - o.y)/d.y; vec2 q = o.xz + d.xz*t - CE.xz; float w = s*t; q.x += eSky.z; if(eSky.y > .001){ float L = 5.2; q.x = mod(q.x + L*.5, L) - L*.5; }
    float hx = eSky.y > .001 ? 1.5 : 3.3; float k = box2(q, vec2(hx, 1.55), vec2(w)); float gap = eSky.y > .001 ? 0. : (1. - smoothstep(.02, .02 + w*1.2 + .012, abs(abs(q.x) - 1.1)))*exp(-w*9.)*.55; k *= 1. - gap;
    float bars = box2(vec2(q.x, abs(q.y) - 2.55), vec2(hx + .9, .055), vec2(w))*(.055/(.055 + w*.5));
    float fade = smoothstep(.015, .10, d.y); c = mix(c, eCeil, k*fade); c += eBar*bars*fade;
  }
  float az = abs(d.z); if(az > .02){ // yan duvarlardaki uzun yatay ışıklar (z = ±5.2)
    float t = max(5.2 - o.z*sign(d.z), .2)/az; vec3 q = o + d*t; float w = s*t; float k = smoothstep(.34 + w, .34 - w, abs(q.y - 2.05))*smoothstep(6.4 + w, 6.4 - w, abs(q.x - 2.3))*(.34/(.34 + w*.45)); float sd = d.z > 0. ? 1. : .82; c = mix(c, eBar2, k*sd*smoothstep(.02, .25, az)*(eSky.y > .001 ? .35 + .65*step(.38, fract((q.x + eSky.z)/2.6)) : 1.)); }
  if(d.y < 0.){ float t = o.y/max(-d.y, .004); vec2 q = o.xz + d.xz*t; vec3 f = floorCol(q, t); c = mix(c, f, smoothstep(0., .06 + r*.5, -d.y)*exp(-max(0., length(q - vec2(2.3, 0.)) - 6.)*.12)); }
  return c;
}`;

export const VS = COMMON + `
in vec4 aP, aQ, aL, aO, aE;
uniform mat4 B[40]; uniform mat4 uV, uP; uniform sampler2D tMat, tLit; uniform float op[7]; uniform vec3 lC, lW, lF, lA, lD, lS; uniform float uClipY;
out vec3 vW, vN, vO, vE; out vec4 vD; out vec2 vU; flat out vec4 m0, m1, m2, mE; flat out vec2 vId;
float wz(int z, vec3 p, float self){
  if(z == 1){ float f = smoothstep(2.2, 2.9, p.x), l = smoothstep(-.35, .35, p.z), g = smoothstep(3.3, 3.9, p.x); return mix(mix(mix(op[1], op[0], l), mix(op[3], op[2], l), f), op[4], g); }
  return z == 2 ? self : z == 3 ? op[5] : z == 4 ? op[6] : 0.; }
void main(){
  int mb = int(aP.w + .5), mat = mb & 63, bone = mb >> 6; vec3 p = aP.xyz/8000. + vec3(2.5, .9, 0.); mat4 b = B[bone]; float self = b[0].w; b[0].w = 0.;
  vec3 n = octD(aQ.xy/2047.); vW = (b*vec4(p, 1.)).xyz; vN = mat3(b)*n; vO = p; vU = aQ.zw/4000.;
  float gz = aL.w; int zone = int(gz/51. + .001), grp = int(gz) - zone*51; float w = wz(zone, p, self);
  vec3 c = aL.xyz/255., o = aO.xyz/255.; c *= c*vec3(1.2, 1.2, 1.); o *= o*vec3(1.2, 1.2, 1.); vec3 L = mix(c, o, w); vec3 e = aE.xyz/255.; e *= e*.05;
  vE = L.x*lC + L.y*lW + L.z*lF + e.x*lA + e.y*lD + e.z*lS; vD = vec4(mat3(b)*octD((vec2(aO.w, aE.w) - 128.)/127.), sat(L.x + L.y + L.z));
  m0 = texelFetch(tMat, ivec2(0, mat), 0); m1 = texelFetch(tMat, ivec2(1, mat), 0); m2 = texelFetch(tMat, ivec2(2, mat), 0); mE = texelFetch(tLit, ivec2(grp, mat), 0); vId = vec2(float(mat), float(grp));
  gl_Position = uP*uV*vec4(vW, 1.);
}`;

const LIGHT = `
in vec3 vW, vN, vO, vE; in vec4 vD; in vec2 vU; flat in vec4 m0, m1, m2, mE; flat in vec2 vId;
uniform vec3 cam; uniform float uFlip, uTime, uIn; uniform sampler2DArray tDet; uniform sampler2D tClu, tScr, tIco, tPla; uniform vec4 uScr; uniform vec3 uAmb;
layout(location = 0) out vec4 oC;
vec2 ab(float r, float nv){ vec4 q = r*vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a = min(q.x*q.x, exp2(-9.28*nv))*q.x + q.y; return vec2(-1.04, 1.04)*a + q.zw; }
// yerel konumdan üç eksenli dokulama: nesne normaline göre karışım
vec3 gGeo; vec4 tri3(float lay, float sc, out vec3 dn){ vec3 n = gGeo, w = pow(abs(n), vec3(6.)); w /= w.x + w.y + w.z; vec4 a = vec4(0.); dn = vec3(0.); vec3 q = vO*sc;
  if(w.x > .05){ vec4 t = texture(tDet, vec3(q.zy, lay)); a += t*w.x; vec2 g = t.xy*2. - 1.; dn += vec3(0., g.y, g.x)*w.x; }
  if(w.y > .05){ vec4 t = texture(tDet, vec3(q.xz, lay)); a += t*w.y; vec2 g = t.xy*2. - 1.; dn += vec3(g.x, 0., g.y)*w.y; }
  if(w.z > .05){ vec4 t = texture(tDet, vec3(q.xy, lay)); a += t*w.z; vec2 g = t.xy*2. - 1.; dn += vec3(g.x, g.y, 0.)*w.z; } return a; }
float specO(float nv, float ao, float r){ return sat(pow(nv + ao, exp2(-16.*r - 1.)) - 1. + ao); }
`;

// Kabin içi yansıma: camlar parlak pencere, gerisi koyu döşeme
export const CABIN = `
uniform vec4 cOp; uniform vec4 cGl; uniform vec3 cAmb; // kapı açıklığı FL FR RL RR; cam geçirgenliği ön, yan, arka, tavan
vec3 cabin(vec3 o, vec3 d, float r, vec3 E){
  vec3 base = E*.22 + cAmb*(.35 + .65*smoothstep(.25, -.25, abs(o.y + d.y*.6 - .98))); float s = .010 + r*r*1.6, k = 0., g = 0.; float best = 9.;
  float az = max(abs(d.z), 1e-4), tz = (.745 - o.z*sign(d.z))/az; if(tz > 0. && tz < 3.){ vec3 q = o + d*tz; float w = s*tz + .004; float left = step(0., d.z);
      float F = box2(vec2(q.x - 2.03 - (q.y - 1.36)*.55, q.y - 1.365), vec2(.40, .165), vec2(w)), Rr = box2(vec2(q.x - 3.00, q.y - 1.375), vec2(.335, .160), vec2(w)), oF = left > .5 ? cOp.x : cOp.y, oR = left > .5 ? cOp.z : cOp.w;
      F = max(F, box2(vec2(q.x - 2.0, q.y - 1.0), vec2(.46, .56), vec2(w))*smoothstep(.1, .6, oF)); Rr = max(Rr, box2(vec2(q.x - 3.0, q.y - 1.0), vec2(.40, .56), vec2(w))*smoothstep(.1, .6, oR));
      k = max(F*mix(cGl.y, 1., oF), Rr*mix(cGl.y*.55, 1., oR)); }
  if(d.x < -.02){ float t = (1.62 - (o.y - 1.13)*.0 - o.x); vec3 pn = normalize(vec3(-.52, .854, 0.)); float dn = dot(d, pn); if(dn > .02){ float tt = dot(vec3(1.50, 1.345, 0.) - o, pn)/dn; vec3 q = o + d*tt; float w = s*tt + .004; float hw = mix(.68, .55, sat((q.y - 1.10)/.45)); k = max(k, smoothstep(1.10 - w, 1.10 + w, q.y)*smoothstep(1.555 + w, 1.555 - w, q.y)*smoothstep(hw + w, hw - w, abs(q.z))*cGl.x*step(0., tt)); } }
  if(d.y > .05){ float t = (1.600 - o.y)/d.y; vec3 q = o + d*t; float w = s*t + .004; float p = box2(vec2(q.x - 2.62, q.z), vec2(.60, .40), vec2(w)); k = max(k, p*cGl.w*step(0., t)); base += cAmb*.15; }
  if(d.x > .05){ float t = (4.32 - o.x)/d.x; vec3 q = o + d*t; k = max(k, box2(vec2(q.z, q.y - 1.38), vec2(.50, .13), vec2(s*t + .004))*cGl.z); }
  if(k <= .002) return base; vec3 w = env(o, d, max(r, .05)); w /= 1. + .55*max(w.r, max(w.g, w.b)); return mix(base, w, k);
}`;

export const FS_CAR = COMMON + ENV + LIGHT + `
#ifdef CABIN
${CABIN}
#endif
#ifdef CABIN
const float uOut = 0.; uniform float uCab; // dışarıdan bakarken açık kapı ve bagajın içini aydınlat
#else
const float uOut = 1.; // dış parça: içeriden bakınca göz içeriye alıştığı için dışarısı kısılır
#endif
uniform vec4 uPaint; uniform float uBg; // x: metalik pul, y: pul boyu
vec2 cellUV(vec2 u){ return u; }
void main(){
  vec3 V = cam - vW; float dist = length(V); V /= dist; bool front = gl_FrontFacing == (uFlip > 0.); vec3 N = normalize(vN); if(!front) N = -N; if(dot(N, V) < 0.) N = normalize(N - V*(dot(N, V) - .02));
  vec3 Ng = N; vec3 base = m0.rgb;  float rough = m0.a, metal = m1.x, coat = m1.y, F0 = m1.z, sheen = m1.w; vec3 E = front ? vE : vE*mix(.45, .07, uIn*uOut); float ao = front ? vD.w : vD.w*.5;
#ifdef REFL
  if(!front){ E *= .12; ao *= .1; } // yansımada parçaların iç yüzü karanlık kalsın
#endif
  int sp = int(m2.w + .5); vec3 emi = mE.rgb; float alpha = 1.;
  vec3 fx = dFdx(vO), fy = dFdy(vO); gGeo = normalize(cross(fx, fy) + 1e-12); mat3 J; // nesne → dünya: türev çerçevesi
  float px = max(length(fx), length(fy));
  if(m2.x > -.5){ vec3 dn; vec4 t = tri3(m2.x, m2.y, dn); float k = m2.z*exp(-px*m2.y*1.2);
    // nesne uzayı eğimini dünyaya taşı (kemik dönmesi: türevlerden)
    vec3 wx = dFdx(vW), wy = dFdy(vW); float a = dot(fx, fx), b = dot(fx, fy), c = dot(fy, fy), det = max(a*c - b*b, 1e-18); float u = dot(dn, fx), v = dot(dn, fy); vec3 g = (wx*(c*u - b*v) + wy*(a*v - b*u))/det; g -= Ng*dot(g, Ng);
    N = normalize(Ng - g*k); base *= mix(1., .62 + .76*t.z, sat(m2.z*1.4)*exp(-px*m2.y*.35)); rough = sat(rough + (t.w - .5)*.22*k); }
#ifdef CABIN
  if(sp == 2 || sp == 3){ // ekranlar
    vec4 c = sp == 2 ? texture(tClu, vec2(vU.x, 1. - vU.y)) : texture(tScr, vec2(vU.x, 1. - vU.y)); emi = pow(c.rgb, vec3(2.2))*(sp == 2 ? uScr.x : uScr.y); base = vec3(.004); }
  if(sp == 4){ vec2 u = vU; float a = texture(tIco, vec2(u.x/8., 1. - u.y/8.)).r; if(a < .02) discard; alpha = a; base = vec3(.75)*a; emi = mE.rgb*a; }
  if(sp == 7){ // kapitone deri (kapı): eğik dikişli baklava
    vec2 q = vU*vec2(22., 22.); q = vec2(q.x + q.y*.58, q.x - q.y*.58)*.62; vec2 f = abs(fract(q) - .5); float d = .5 - max(f.x, f.y); vec2 gq = (fract(q) - .5); float k = exp(-px*60.); vec3 wx = dFdx(vW), wy = dFdy(vW); vec2 sl = -gq*pow(max(f.x, f.y)*2., 3.)*1.5*k; vec2 ux = dFdx(q), uy = dFdy(q); float dt = ux.x*uy.y - ux.y*uy.x; vec3 T = (wx*uy.y - wy*ux.y)/dt, Bt = (wy*ux.x - wx*uy.x)/dt; N = normalize(N + normalize(T)*sl.x + normalize(Bt)*sl.y); float st = smoothstep(.035, .018, d)*k; base = mix(base, vec3(.42, .20, .09), st*.75*step(.35, fract((f.x > f.y ? q.y : q.x)*7.))); E *= mix(1., .55 + .45*smoothstep(0., .12, d), k); }
#endif
  if(sp == 5){ base = pow(texture(tPla, vec2(vU.x/.52 + .5, .5 + vU.y/.11)).rgb, vec3(2.2)); }
  if(sp == 8){ // ızgara: yatay lamel + petek
    vec2 q = vO.zy*vec2(60., 60.); float k = smoothstep(.55, .75, abs(fract(q.y) - .5)*2.); E *= mix(.55, 1., k); }
  if(sp == 10){ float s = fract(dot(vO, vec3(1.))*160.); E *= .72 + .28*smoothstep(.15, .35, abs(s - .5)*2.*exp(-px*160.)); }
  float nv = max(dot(N, V), .001); vec3 R = reflect(-V, N); vec3 D = vD.xyz; float dl = max(0., 1. + 1.1*dot(N - Ng, D)); vec3 dif = E*dl; float so = specO(nv, ao, rough); vec3 col;
  if(sp == 1){ // boya: renk katmanı + metal pullar + vernik
    float fl = uPaint.x; vec3 Rb = reflect(-V, N); vec3 e1 = env(vW, Rb, .62)*so; float f = pow(1. - nv, 5.); vec3 bc = base*mix(dif, dif*.62 + e1*.62*(.55 + .9*pow(nv, 1.5)), fl);
    if(fl > .01){ vec3 cell = floor(vO*2600.); vec3 h = h33(cell); float g = pow(sat(dot(normalize(h - .5), normalize(V + D))), 24.); bc += base*g*9.*fl*uPaint.y*exp(-px*1500.)*(E + .2*e1); }
    vec3 e2 = env(vW, R, .035); float F = .04 + .96*f; float sc = specO(nv, ao, .04); col = bc*(1. - F) + e2*F*sc*coat; }
  else {
    vec3 f0 = mix(vec3(F0), base, metal); vec2 q = ab(rough, nv); vec3 er;
#ifdef CABIN
    vec3 soft = E*(.55 + 1.6*pow(max(dot(R, D), 0.), 3.)); er = rough > .5 ? soft : mix(cabin(vW, R, rough, E), soft, smoothstep(.28, .5, rough));
#else
    er = env(vW, R, rough)*so;
#endif
    col = base*(1. - metal)*dif*(1. - F0) + er*(f0*q.x + q.y) + sheen*base*pow(1. - nv, 3.)*E;
    if(coat > .01){ float F = .04 + .96*pow(1. - nv, 5.);
#ifdef CABIN
      vec3 e2 = cabin(vW, R, .03, E);
#else
      vec3 e2 = env(vW, R, .03)*specO(nv, ao, .04);
#endif
      col = col*(1. - F*coat) + e2*F*coat; }
  }
  if(mE.a < .999){ emi *= smoothstep(mE.a + .04, mE.a - .04, abs(vO.z)/.95); } // sıralı yanma: içten dışa
#ifdef CABIN
  col *= uCab;
#endif
  col *= mix(1., uBg, uOut); col += emi; oC = vec4(col*alpha, alpha);
#ifdef REFL
  oC = vec4(col, 1.); // zemin yansıması: alfa = örtme
#endif
}`;

// Cam: üstten yansıma, alttan renkli geçirgenlik
export const FS_GLASS = COMMON + ENV + LIGHT + CABIN + `
uniform vec4 gT[7]; // cam türü başına renk × geçirgenlik
void main(){
  vec3 V = cam - vW; float dist = length(V); V /= dist; bool front = gl_FrontFacing == (uFlip > 0.); vec3 N = normalize(vN); if(!front) N = -N; if(dot(N, V) < 0.) N = normalize(N - V*(dot(N, V) - .02));
  float nv = max(dot(N, V), .001), F = .04 + .96*pow(1. - nv, 5.); vec3 R = reflect(-V, N); int k = int(vId.x + .5) - G0; vec4 T = gT[k]; if(k == 1 && (vId.y < .5 || vId.y > 3.5)) T.a *= .42; vec3 e; float ins = uIn; vec3 col = vec3(0.);
  if(k == 6) e = cabin(vW, R, .06, vE); else if(front || k == 3 || k == 4) e = env(vW, R, .015)*specO(nv, max(vD.w, .5), .03); else e = cabin(vW, R, .03, vE*.4);
  float A = 1. - T.a*(1. - F)*mix(1., nv > 0. ? 1. : 0., 0.); col = e*F*(k == 6 ? .55 : 1.) + T.rgb*vE*(1. - T.a)*.05; oC = vec4(col, A);
}`;
