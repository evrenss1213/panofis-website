// Kodla üretilen dokular: gürültü, asfalt, cephe malzemeleri, tabelalar
import * as THREE from '../vendor/three.module.min.js';
import { RNG, makeNoise, clamp, sstep } from './util.js';

const tex = (data, w, h, o = {}) => {
  const t = new THREE.DataTexture(data, w, h, o.format || THREE.RGBAFormat, o.type || THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = o.aniso || 1; t.needsUpdate = true; return t;
};

// RGBA: dört bağımsız döşenebilir fbm
export function noiseTexture() {
  const S = 256, d = new Uint8Array(S * S * 4), A = makeNoise(11), B = makeNoise(23);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, u = x / S, v = y / S;
    d[i] = clamp((A.fbm(u * 8, v * 8, 5, 8) - 0.5) * 1.9 + 0.5) * 255;
    d[i + 1] = clamp((B.fbm(u * 4, v * 4, 6, 4) - 0.5) * 2.1 + 0.5) * 255;
    d[i + 2] = clamp((A.fbm(u * 16 + 3, v * 16 + 5, 3, 16) - 0.5) * 1.8 + 0.5) * 255;
    d[i + 3] = clamp((B.fbm(u * 32, v * 32, 2, 32) - 0.5) * 1.7 + 0.5) * 255;
  }
  return tex(d, S, S);
}

// Asfalt: R=agrega tonu, G=çatlak/ek yeri, B,A = normal xy
export function asphaltTexture() {
  const S = 512, h = new Float32Array(S * S), al = new Float32Array(S * S), cr = new Float32Array(S * S);
  const N = makeNoise(5), r = RNG(77);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, u = x / S, v = y / S;
    const f = N.n2(u * 128, v * 128, 128), g = N.n2(u * 64 + 9, v * 64 + 4, 64), b = N.fbm(u * 6, v * 6, 4, 6);
    h[i] = f * 0.55 + g * 0.45; al[i] = 0.42 + (f - 0.5) * 0.42 + (b - 0.5) * 0.35;
  }
  for (let k = 0; k < 5200; k++) { // açık renkli mıcır taneleri
    const x = r.int(0, S - 1), y = r.int(0, S - 1), i = y * S + x, q = r(); al[i] += q * 0.5; h[i] += 0.35; al[y * S + ((x + 1) % S)] += q * 0.25;
  }
  for (let k = 0; k < 9; k++) { // kılcal çatlaklar
    let x = r() * S, y = r() * S, a = r() * 6.28; const L = r.int(90, 330);
    for (let j = 0; j < L; j++) {
      a += (r() - 0.5) * 0.9; x += Math.cos(a); y += Math.sin(a);
      const xi = ((x | 0) + S * 4) % S, yi = ((y | 0) + S * 4) % S, w = 0.9 * (1 - j / L) + 0.1;
      cr[yi * S + xi] = Math.max(cr[yi * S + xi], w); cr[yi * S + ((xi + 1) % S)] = Math.max(cr[yi * S + ((xi + 1) % S)], w * 0.6); h[yi * S + xi] -= 0.7 * w;
    }
  }
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, X = (h[y * S + ((x + 1) % S)] - h[y * S + ((x + S - 1) % S)]), Y = (h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x]);
    d[i * 4] = clamp(al[i]) * 255; d[i * 4 + 1] = clamp(cr[i]) * 255; d[i * 4 + 2] = clamp(0.5 - X * 0.5) * 255; d[i * 4 + 3] = clamp(0.5 - Y * 0.5) * 255;
  }
  return tex(d, S, S, { aniso: 8 });
}

// Cephe malzemeleri (doku dizisi): R = ton, GB = normal, A = kir/parlaklık maskesi
// 0 sıva · 1 tuğla · 2 kesme taş · 3 beton panel · 4 ahşap kaplama · 5 metal · 6 çatı · 7 rustik taş kaide
export function facadeArray() {
  const S = 256, LAY = 8, d = new Uint8Array(S * S * 4 * LAY), N = makeNoise(41), h = new Float32Array(S * S), al = new Float32Array(S * S), mk = new Float32Array(S * S);
  const H = (a, b) => { const t = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return t - Math.floor(t); };
  const cellEdge = (f, w) => sstep(0, w, Math.min(f, 1 - f));
  for (let k = 0; k < LAY; k++) {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, u = x / S, v = y / S, f = N.n2(u * 128, v * 128, 128), b = N.fbm(u * 5 + k, v * 5, 5, 5), c = N.fbm(u * 24, v * 24, 3, 24);
      let H0 = 0, A0 = 0.5, M = b;
      if (k === 0) { H0 = c * 0.35 + f * 0.25; A0 = 0.44 + (b - 0.5) * 0.24 + (f - 0.5) * 0.08; }
      else if (k === 1) { // 8×24 tuğla
        const r = Math.floor(v * 24), q = u * 8 + (r % 2) * 0.5, col = ((Math.floor(q) % 8) + 8) % 8, e = Math.min(cellEdge(q - Math.floor(q), 0.055), cellEdge(v * 24 - r, 0.15)), t = H(col + 1, r + 3);
        H0 = e * 0.9 + f * 0.25 * e; A0 = e * (0.30 + t * 0.30 + (f - 0.5) * 0.14 + (b - 0.5) * 0.14) + (1 - e) * (0.58 + (f - 0.5) * 0.12); M = 1 - e;
      } else if (k === 2) { // 3 m karo: 4 sıra, 2.5 blok
        const r = Math.floor(v * 5), q = u * 3 + (r % 2) * 0.5, col = ((Math.floor(q) % 3) + 3) % 3, e = Math.min(cellEdge(q - Math.floor(q), 0.02), cellEdge(v * 5 - r, 0.035)), t = H(col + 5, r + 9);
        H0 = e * 0.75 + c * 0.35; A0 = (0.42 + t * 0.10 + (b - 0.5) * 0.22 + (f - 0.5) * 0.09) * (0.62 + 0.38 * e); M = 1 - e;
      } else if (k === 3) { // beton panel + kalıp delikleri
        const q = u * 2, r = v * 2, fx = q - Math.floor(q), fy = r - Math.floor(r), e = Math.min(cellEdge(fx, 0.012), cellEdge(fy, 0.012)), dx = Math.abs(Math.abs(fx - 0.5) - 0.34), dy = Math.abs(Math.abs(fy - 0.5) - 0.34), hole = 1 - sstep(0.012, 0.022, Math.hypot(dx, dy));
        H0 = e * 0.8 - hole * 0.8 + c * 0.2; A0 = (0.45 + (b - 0.5) * 0.30 + (f - 0.5) * 0.07) * (0.6 + 0.4 * e) * (1 - hole * 0.6);
      } else if (k === 4) { // yatay ahşap bindirme
        const r = v * 14, fy = r - Math.floor(r), t = H(2, Math.floor(r)); H0 = (1 - fy) * 1.2 + f * 0.1; A0 = (0.44 + t * 0.07 + (N.n2(u * 16, v * 128, 16, 128) - 0.5) * 0.12) * (0.55 + 0.45 * sstep(0, 0.14, fy)); M = fy;
      } else if (k === 5) { H0 = f * 0.08; A0 = 0.46 + (b - 0.5) * 0.12; }
      else if (k === 6) { H0 = f * 0.7 + c * 0.3; A0 = 0.36 + (f - 0.5) * 0.35 + (b - 0.5) * 0.3; }
      else { // rustik taş: derin derzli bloklar
        const r = Math.floor(v * 4), q = u * 2 + (r % 2) * 0.5, col = ((Math.floor(q) % 2) + 2) % 2, e = Math.min(cellEdge(q - Math.floor(q), 0.035), cellEdge(v * 4 - r, 0.075)), t = H(col + 11, r + 2);
        H0 = e * 1.5 + c * 0.9 * e; A0 = (0.36 + t * 0.13 + (c - 0.5) * 0.30 + (b - 0.5) * 0.16) * (0.45 + 0.55 * e); M = 1 - e;
      }
      h[i] = H0; al[i] = A0; mk[i] = M;
    }
    const st = k === 6 || k === 0 ? 0.35 : 0.5, o = k * S * S * 4;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, X = h[y * S + ((x + 1) % S)] - h[y * S + ((x + S - 1) % S)], Y = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x];
      d[o + i * 4] = clamp(al[i]) * 255; d[o + i * 4 + 1] = clamp(0.5 - X * st) * 255; d[o + i * 4 + 2] = clamp(0.5 - Y * st) * 255; d[o + i * 4 + 3] = clamp(mk[i]) * 255;
    }
  }
  const t = new THREE.DataArrayTexture(d, S, S, LAY);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// Tabela atlası: 4 sütun × 16 satır. Dükkân adları + afişler
export const SHOP_SIGNS = ['KAHVE', 'FIRIN', 'KİTABEVİ', 'ECZANE', 'LOKANTA', 'ÇİÇEKÇİ', 'BERBER', 'MÜZİK EVİ', 'BAKKAL', 'TERZİ', 'PASTANE', 'GÖZLÜKÇÜ', 'PLAKÇI', 'SAATÇİ', 'ANTİKACI', 'KUMAŞÇI', 'ÇAY EVİ', 'MANAV', 'BALIKÇI', 'KIRTASİYE', 'MEYHANE', 'DONDURMA', 'HIRDAVAT', 'FOTOĞRAF', 'KURUYEMİŞ', 'ŞAPKACI', 'OYUNCAK', 'BİSİKLET'];
export function signAtlas() {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), r = RNG(8);
  const cw = W / 4, ch = H / 16, F = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';
  const pal = [['#13261f', '#f3e3b4'], ['#5d1414', '#f6e9cf'], ['#f0e6cf', '#22201c'], ['#14233d', '#f2d27a'], ['#1c1c1e', '#ffffff'], ['#e4b323', '#1a1712'], ['#23483e', '#ffffff'], ['#efe9dd', '#8e1f1b'], ['#2c1b12', '#e9c98f'], ['#0f3e5a', '#ffffff']];
  for (let i = 0; i < 64; i++) {
    const X = (i % 4) * cw, Y = Math.floor(i / 4) * ch, p = pal[(i * 7 + (i >> 2)) % pal.length], name = SHOP_SIGNS[i % SHOP_SIGNS.length];
    x.fillStyle = p[0]; x.fillRect(X, Y, cw, ch); x.strokeStyle = p[1]; x.globalAlpha = 0.55; x.lineWidth = 2; x.strokeRect(X + 5, Y + 5, cw - 10, ch - 10); x.globalAlpha = 1;
    x.fillStyle = p[1]; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${ch * 0.74}px ${F}`;
    if ('letterSpacing' in x) x.letterSpacing = `${r.int(4, 14)}px`; x.fillText(name, X + cw / 2, Y + ch * 0.54, cw - 40);
  }
  ['BU GECE  ·  SON ÇIKIŞ', 'GALA 21.30  ·  SON ÇIKIŞ', 'YAKINDA', 'ÇIKIŞ'].forEach((q, k) => { const i = 60 + k, X = (i % 4) * cw, Y = Math.floor(i / 4) * ch; x.fillStyle = '#f7f0df'; x.fillRect(X, Y, cw, ch); x.fillStyle = k ? '#1b1a19' : '#a81712'; x.font = `800 ${ch * 0.8}px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '5px'; x.fillText(q, X + cw / 2, Y + ch * 0.55, cw - 24); });
  if ('letterSpacing' in x) x.letterSpacing = '0px';
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
