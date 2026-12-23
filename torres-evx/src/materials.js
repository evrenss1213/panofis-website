// Malzeme tablosu: [renk (sRGB), pürüz, metal, vernik, F0, kadife, doku katmanı, doku ölçeği, kabartma, özel]
// doku katmanları: 0 deri, 1 plastik, 2 kumaş, 3 halı, 4 delikli deri, 5 fırçalı metal, 6 ince pürüz
const T = {
  paint: ['#ffffff', 0.42, 0, 1, 0.04, 0, -1, 1, 0, 1], roof: ['#ffffff', 0.42, 0, 1, 0.04, 0, -1, 1, 0, 1],
  gloss: ['#08090a', 0.35, 0, 1, 0.03, 0, -1, 1, 0, 0], plastic: ['#3b3b3c', 0.60, 0, 0, 0.04, 0, 1, 14, 0.55, 0],
  chrome: ['#d9dcdf', 0.09, 1, 0, 0.04, 0, -1, 1, 0, 0], satin: ['#b9bcbf', 0.32, 1, 0, 0.04, 0, 5, 6, 0.10, 0],
  rubber: ['#1b1c1d', 0.78, 0, 0, 0.035, 0, 6, 16, 0.30, 0], tire2: ['#1d1e1f', 0.85, 0, 0, 0.03, 0, 6, 12, 0.45, 0],
  rim: ['#c9ccd0', 0.24, 1, 0.6, 0.04, 0, -1, 1, 0, 0], rim2: ['#1a1b1d', 0.38, 0.3, 0.5, 0.04, 0, -1, 1, 0, 0],
  disc: ['#9a9da0', 0.34, 1, 0, 0.04, 0, 5, 9, 0.35, 0], caliper: ['#7d8083', 0.45, 0.8, 0, 0.04, 0, 6, 10, 0.4, 0],
  felt: ['#8f8c87', 0.95, 0, 0, 0.03, 0.5, 2, 11, 0.55, 0], liner: ['#101112', 0.92, 0, 0, 0.02, 0, 6, 8, 0.3, 0],
  leather: ['#242526', 0.54, 0, 0, 0.04, 0.35, 0, 7, 0.62, 0], leather2: ['#a9a8a4', 0.55, 0, 0, 0.04, 0.3, 0, 7, 0.55, 0],
  dash: ['#222324', 0.62, 0, 0, 0.04, 0.1, 1, 13, 0.55, 0], trim: ['#a3a5a7', 0.36, 0.9, 0, 0.04, 0, 5, 7, 0.45, 0],
  piano: ['#060707', 0.30, 0, 1, 0.03, 0, -1, 1, 0, 0], screen: ['#020203', 0.25, 0, 0.75, 0.03, 0, -1, 1, 0, 3], cluster: ['#020203', 0.25, 0, 0.75, 0.03, 0, -1, 1, 0, 2],
  ambient: ['#d8d5d0', 0.5, 0, 0, 0.04, 0, -1, 1, 0, 0], drl: ['#dfe3e6', 0.35, 0, 0.8, 0.04, 0, -1, 1, 0, 0], lens: ['#c8ccd0', 0.15, 0, 1, 0.05, 0, -1, 1, 0, 0],
  housing: ['#54585c', 0.35, 0.7, 0.3, 0.04, 0, -1, 1, 0, 0], reflector: ['#c81a12', 0.3, 0, 0.8, 0.05, 0, -1, 1, 0, 0],
  tail: ['#a80d0c', 0.30, 0, 1, 0.05, 0, -1, 1, 0, 0], turn: ['#d9772a', 0.30, 0, 1, 0.05, 0, -1, 1, 0, 0], redin: ['#4d0a0a', 0.4, 0, 0.7, 0.04, 0, -1, 1, 0, 0],
  plate: ['#0b0c0d', 0.45, 0, 0.3, 0.04, 0, -1, 1, 0, 5], garnish: ['#7c7f82', 0.42, 0.7, 0, 0.04, 0, 6, 10, 0.25, 0], grille: ['#111213', 0.55, 0, 0, 0.04, 0, -1, 1, 0, 8],
  belt: ['#1d1e1f', 0.75, 0, 0, 0.03, 0.4, 2, 24, 0.7, 0], metal: ['#8d9093', 0.36, 1, 0, 0.04, 0, 6, 12, 0.2, 0], gun: ['#55585b', 0.34, 0.9, 0, 0.04, 0, 5, 8, 0.2, 0], alu: ['#c2c5c8', 0.30, 1, 0, 0.04, 0, 5, 8, 0.35, 0],
  orange: ['#e2661a', 0.5, 0, 0, 0.04, 0, -1, 1, 0, 0], carpet: ['#1e1f20', 0.96, 0, 0, 0.02, 0.5, 3, 9, 0.9, 0], jamb: ['#ffffff', 0.45, 0, 0.6, 0.04, 0, -1, 1, 0, 0],
  seal: ['#101112', 0.7, 0, 0, 0.03, 0, -1, 1, 0, 0], white: ['#e9e9e7', 0.5, 0, 0, 0.04, 0, -1, 1, 0, 0], stitch: ['#b06a48', 0.8, 0, 0, 0.03, 0.4, -1, 1, 0, 10],
  mirror: ['#eef0f2', 0.02, 1, 0, 0.04, 0, -1, 1, 0, 0], wood: ['#5b4636', 0.5, 0, 0.3, 0.04, 0, -1, 1, 0, 0], knit: ['#262728', 0.6, 0, 0, 0.04, 0.35, 0, 8, 0.45, 7],
  led: ['#dfe4e8', 0.2, 0, 1, 0.05, 0, -1, 1, 0, 0], bulb: ['#e3e6e8', 0.2, 0, 1, 0.05, 0, -1, 1, 0, 0], red: ['#c21a14', 0.4, 0, 0.5, 0.04, 0, -1, 1, 0, 0], under: ['#141516', 0.85, 0, 0, 0.03, 0, 6, 8, 0.4, 0],
  text: ['#dcdcdc', 0.6, 0, 0, 0.04, 0, -1, 1, 0, 4],
};
export const lin = (h) => { const v = parseInt(h.slice(1), 16); return [16, 8, 0].map((s) => { const c = ((v >> s) & 255) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); };
export function matTable(MAT) { const a = new Float32Array(64 * 4 * 4); for (const n in T) { const [c, r, m, cc, f0, sh, l, sc, b, sp] = T[n], o = MAT[n] * 16; a.set([...lin(c), r, m, cc, f0, sh, l, sc, b, sp, 0, 0, 0, 0], o); } return a; }

// Dış renkler (pul: metalik oranı, pul parlaklığı)
export const PAINTS = [
  { id: 'beyaz', ad: 'Beyaz', kore: 'Grand White', c: '#eceeed', fl: 0.10, sp: 0.15 },
  { id: 'yesil', ad: 'Amazon Yeşili', kore: 'Forest Green', c: '#3f4d42', fl: 0.85, sp: 0.8 },
  { id: 'bej', ad: 'Latte Bej', kore: 'Latte Greige', c: '#a99d8d', fl: 0.75, sp: 0.7 },
  { id: 'gri', ad: 'Demir Gri', kore: '', c: '#5d6165', fl: 0.95, sp: 0.9 },
  { id: 'mavi', ad: 'Mavi', kore: 'Dandy Blue', c: '#20344f', fl: 0.9, sp: 0.9 },
  { id: 'siyah', ad: 'Siyah', kore: 'Space Black', c: '#0b0c0e', fl: 0.5, sp: 0.6 },
];
// İç döşeme renkleri
export const TRIMS = [
  { id: 'siyah', ad: 'Siyah', leather: '#242526', knit: '#262728', leather2: '#5b5d60', felt: '#8f8c87', stitch: '#b06a48', carpet: '#1e1f20' },
  { id: 'gri', ad: 'Gri çift ton', leather: '#a19e99', knit: '#8d8a86', leather2: '#b3b1ac', felt: '#a5a29d', stitch: '#e3e0da', carpet: '#2a2a2b' },
  { id: 'kahve', ad: 'Kahverengi', leather: '#5e3b29', knit: '#54352a', leather2: '#625c56', felt: '#8f8c87', stitch: '#d29a6d', carpet: '#1f1d1c' },
];
