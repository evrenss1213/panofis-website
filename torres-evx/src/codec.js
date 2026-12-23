// Sıkı sayı dizisi: fark → zikzak → 16'lık bloklar halinde bit paketleme; metin olarak base64.
export function pack(vals, delta = true) { // vals: tamsayılar (16 bit) → Uint8Array
  const n = vals.length, out = []; let acc = 0, nb = 0; const put = (v, b) => { acc += (v >>> 0) * 2 ** nb; nb += b; while (nb >= 8) { out.push(acc % 256); acc = Math.floor(acc / 256); nb -= 8; } };
  let p = 0; const z = new Uint32Array(16);
  for (let i = 0; i < n; i += 16) { let m = 0, c = Math.min(16, n - i); for (let k = 0; k < c; k++) { let d = vals[i + k]; if (delta) { const v = d & 65535; d = (v - p) & 65535; p = v; if (d > 32767) d -= 65536; d = d < 0 ? -d * 2 - 1 : d * 2; } z[k] = d; if (d > m) m = d; } let w = 0; while (2 ** w <= m) w++; if (w === 15) w = 16; put(w === 16 ? 15 : w, 4); if (w) for (let k = 0; k < c; k++) put(z[k], w); }
  if (nb) out.push(acc % 256); return Uint8Array.from(out);
}
export function unpack(b, n, delta = true, out = new Int32Array(n)) {
  let acc = 0, nb = 0, q = 0, p = 0;
  for (let i = 0; i < n; i += 16) {
    while (nb < 4) { acc |= b[q++] << nb; nb += 8; } let w = acc & 15; acc >>>= 4; nb -= 4; if (w === 15) w = 16; const c = Math.min(16, n - i);
    for (let k = 0; k < c; k++) { let v = 0; if (w) { while (nb < w) { acc |= b[q++] << nb; nb += 8; } v = acc & ((1 << w) - 1); acc >>>= w; nb -= w; } if (delta) { v = v & 1 ? -((v + 1) >> 1) : v >> 1; p = (p + v) & 65535; v = p; } out[i + k] = v; }
  }
  return out;
}
export const bytes = (s) => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; };
