#!/usr/bin/env node
// Telefon testi: sayfayı iPhone ekranında (dikey, yatay) ve bilgisayar ekranında açar, sık görülen hataları bulur, ekran görüntüsü alır.
// Kullanım: node kontrol.cjs <klasör | sayfa.html | http://adres> [--cikti klasör] [--hazir "seçici"] [--tikla "seçici"]... [--bekle ms]
//   --hazir: bu öğe görününce başla (yükleme ekranı olan sayfalar)   --tikla: ölçmeden önce sırayla dokun (menü, pencere)   --bekle: yüklenince ve her dokunuştan sonra
// Çıkış kodu: 0 hata yok, 1 hata var, 2 test çalışamadı
'use strict';
const fs = require('node:fs'), http = require('node:http'), os = require('node:os'), path = require('node:path');

const SURE = 60000, DOKUNUS = 15000; // bir sayfanın bir görünümü en çok bu kadar sürer; her --tikla için DOKUNUS eklenir
const EN_COK_SAYFA = 10;
const GORUNUM = [ // pay: çentik ve alt çubuk (iPhone 15). Dikeyde üst pay Safari'de 0'dır; Claude uygulaması sayfayı üst çubuğun altına çizdiği için dolu sayılır
  { ad: 'dikey', cihaz: 'iPhone 15', telefon: true, pay: { top: 59, right: 0, bottom: 34, left: 0 }, olcek: 1 },
  { ad: 'yatay', cihaz: 'iPhone 15 landscape', telefon: true, pay: { top: 0, right: 59, bottom: 21, left: 59 }, olcek: 1 },
  { ad: 'bilgisayar', viewport: { width: 1280, height: 800 }, telefon: false, olcek: 0.5 },
];
// Artifact içinde açılan dış adresler; kaynağı artifact araçlarının guide > pages konusu. Listede olmayan her şeyi (görsel, veri) tarayıcı sessizce engeller
const KUTUPHANE = 'cdnjs\\.cloudflare\\.com/|unpkg\\.com/|cdn\\.jsdelivr\\.net/npm/';
const IZINLI = {
  script: new RegExp(`^(${KUTUPHANE}|cdn\\.jsdelivr\\.net/(pyodide|gh/python-visualization)/|cdn\\.tailwindcss\\.com/|code\\.jquery\\.com/|cdn\\.plot\\.ly/)`),
  stylesheet: new RegExp(`^(${KUTUPHANE}|fonts\\.googleapis\\.com/)`),
  font: new RegExp(`^(${KUTUPHANE}|fonts\\.gstatic\\.com/)`),
};
const TUR = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8' };

const CESIT = { image: 'görsel', media: 'ses/video', script: 'kod', stylesheet: 'stil', font: 'yazı tipi', document: 'sayfa' };

const dur = (mesaj) => { console.error('Test çalışamadı: ' + mesaj); process.exit(2); };
const sayi = (n, b = 1) => n.toLocaleString('tr-TR', { maximumFractionDigits: b });
const boyut = (b) => b > 1e6 ? sayi(b / 1e6) + ' MB' : sayi(b / 1e3, 0) + ' KB';
const kisa = (s, n = 160) => { s = String(s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

function secenekler(argv) {
  const s = { tikla: [], bekle: 800 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], deger = () => argv[++i] ?? dur(`${a} için değer yok`);
    if (a === '--cikti') s.cikti = deger(); else if (a === '--hazir') s.hazir = deger(); else if (a === '--tikla') s.tikla.push(deger()); else if (a === '--bekle') s.bekle = +deger();
    else if (a.startsWith('--')) dur(`bilinmeyen seçenek ${a}`); else if (s.hedef) dur('tek hedef ver'); else s.hedef = a;
  }
  if (!s.hedef) dur('hedef yok. Örnek: node kontrol.cjs site/ --cikti <geçici klasör>');
  if (!Number.isFinite(s.bekle)) dur('--bekle milisaniye olmalı');
  return s;
}

function sunucu(kok) {
  const s = http.createServer((q, y) => {
    let yol; try { yol = path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); } catch { y.writeHead(400).end(); return; }
    let dosya = path.join(kok, yol);
    if (dosya !== kok && !dosya.startsWith(kok + path.sep)) { y.writeHead(403).end(); return; }
    try { if (fs.statSync(dosya).isDirectory()) dosya = path.join(dosya, 'index.html'); fs.accessSync(dosya, fs.constants.R_OK); } catch { y.writeHead(404).end('yok'); return; }
    y.writeHead(200, { 'content-type': TUR[path.extname(dosya).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(dosya).pipe(y);
  });
  return new Promise((r) => s.listen(0, '127.0.0.1', () => r({ adres: `http://127.0.0.1:${s.address().port}`, kapat: () => { s.closeAllConnections(); s.close(); } })));
}

async function hedefler(s) {
  if (/^https?:\/\//.test(s.hedef)) return { sayfalar: [{ ad: s.hedef, adres: s.hedef }], kapat() {} };
  const tam = path.resolve(s.hedef); let bilgi; try { bilgi = fs.statSync(tam); } catch { dur(`${tam} bulunamadı`); }
  const kok = bilgi.isDirectory() ? tam : path.dirname(tam);
  let adlar = bilgi.isDirectory() ? fs.readdirSync(tam).filter((f) => f.endsWith('.html')).sort((a, b) => (b === 'index.html') - (a === 'index.html') || a.localeCompare(b)) : [path.basename(tam)];
  if (!adlar.length) dur(`${tam} içinde .html dosyası yok`);
  const atlanan = adlar.slice(EN_COK_SAYFA); adlar = adlar.slice(0, EN_COK_SAYFA);
  const { adres, kapat } = await sunucu(kok);
  return { sayfalar: adlar.map((ad) => ({ ad, adres: `${adres}/${encodeURIComponent(ad)}` })), atlanan, kapat };
}

// Yardımcı sayfada çalışır: ekran görüntüsünden her yazının gerçek zeminini bulup kontrastı hesaplar
async function kontrast({ png, yazilar, W, H }) {
  const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))])), c = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
  c.imageSmoothingQuality = 'high'; c.drawImage(bmp, 0, 0, W, H); // 1 px = 1 CSS pikseli
  const isik = (k) => { const [r, g, b] = k.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const oran = (a, b) => { const [x, y] = [isik(a), isik(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const uzak = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), sonuc = [];
  for (const y of yazilar) {
    const x0 = Math.max(0, Math.floor(y.x) - 2), y0 = Math.max(0, Math.floor(y.y) - 1), w = Math.min(W - x0, Math.ceil(y.w) + 4), h = Math.min(H - y0, Math.ceil(y.h) + 2);
    if (w < 4 || h < 4) continue;
    const d = c.getImageData(x0, y0, w, h).data, n = w * h, kova = new Map(), on = y.renk.slice(0, 3);
    for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3, v = kova.get(k) || [0, 0, 0, 0]; v[0]++; v[1] += d[i]; v[2] += d[i + 1]; v[3] += d[i + 2]; kova.set(k, v); }
    const renkler = [...kova.values()].map((v) => ({ pay: v[0] / n, k: [v[1] / v[0], v[2] / v[0], v[3] / v[0]] })).sort((a, b) => b.pay - a.pay);
    const zemin = renkler.find((r) => r.pay > 0.03 && uzak(r.k, on) >= 40);
    if (!zemin) { if (renkler[0].pay > 0.5) sonuc.push({ ...y, oran: oran(on, renkler[0].k), ayni: true }); continue; }
    let z = zemin.k; const duz = zemin.pay >= 0.25;
    if (!duz) { let t = [0, 0, 0], m = 0; for (const r of renkler) if (uzak(r.k, on) >= 40) { m += r.pay; t = t.map((v, i) => v + r.k[i] * r.pay); } z = t.map((v) => v / m); } // fotoğraf ya da geçişli zemin
    const f = on.map((v, i) => v * y.renk[3] + z[i] * (1 - y.renk[3])), D = uzak(f, z) ** 2; let iz = 0; // yazı orada gerçekten görünüyor mu
    for (let i = 0; i < d.length; i += 4) if (((d[i] - z[0]) * (f[0] - z[0]) + (d[i + 1] - z[1]) * (f[1] - z[1]) + (d[i + 2] - z[2]) * (f[2] - z[2])) / D > 0.4) iz++;
    if (iz / n > 0.005) sonuc.push({ ...y, oran: oran(f, z), duz });
  }
  return sonuc;
}

// Yardımcı sayfada çalışır: uzun sayfayı yan yana sütunlara böler, tek bakışta okunsun
async function sutunlar({ png, olcek, dilim, sutun }) {
  const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))])), ara = 16, w = Math.round(bmp.width * olcek), cikti = [];
  for (let k = 0; k * dilim * sutun < bmp.height; k++) {
    const kalan = Math.ceil((bmp.height - k * dilim * sutun) / dilim), adet = Math.min(sutun, kalan), t = document.createElement('canvas');
    t.width = adet * (w + ara) - ara; t.height = Math.round(Math.min(dilim, bmp.height) * olcek); const c = t.getContext('2d'); c.fillStyle = '#8a8f98'; c.fillRect(0, 0, t.width, t.height); c.imageSmoothingQuality = 'high';
    for (let s = 0; s < adet; s++) { const y = (k * sutun + s) * dilim, h = Math.min(dilim, bmp.height - y); c.drawImage(bmp, 0, y, bmp.width, h, s * (w + ara), 0, w, Math.round(h * olcek)); }
    cikti.push(t.toDataURL('image/png').split(',')[1]);
  }
  return cikti;
}

// Öğenin ortasına parmakla (bilgisayarda fareyle) basar; basılamıyorsa nedenini döndürür. Playwright'ın click'i yavaş çizilen 3B sayfada zaman aşımına uğruyor
async function dokun(sayfa, secici, telefon) {
  const el = await sayfa.locator(secici).first().elementHandle({ timeout: 10000 }).catch(() => null); if (!el) return 'sayfada yok';
  const n = await el.evaluate((e) => window.__tt.nokta(e)); if (n.engel) return n.engel;
  await (telefon ? sayfa.touchscreen.tap(n.x, n.y) : sayfa.mouse.click(n.x, n.y)); return '';
}

async function bak(tarayici, cihazlar, sayfaBilgi, g, s, klasor, onek) {
  const bulgu = [], resimler = [], ekle = (onem, kural, kim = '', olcu = '', gorunum = g.ad) => bulgu.push({ onem, kural, kim, olcu, gorunum });
  const ctx = await tarayici.newContext({ ...(g.cihaz ? cihazlar[g.cihaz] : { viewport: g.viewport }), locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
  const koken = new URL(sayfaBilgi.adres).origin, disari = new Map(), agir = []; let toplam = 0, adet = 0;
  const kaydet = (ad, veri) => { const d = path.join(klasor, `${onek}${ad}.png`); fs.writeFileSync(d, veri); resimler.push(d); };
  const goreli = (u) => { const a = new URL(u); return kisa(a.origin === koken ? decodeURIComponent(a.pathname).slice(1) : u, 80); };
  const isler = (async () => {
    await ctx.addInitScript({ path: path.join(__dirname, 'sayfa-ici.js') });
    const sayfa = await ctx.newPage();
    sayfa.on('pageerror', (e) => ekle('HATA', 'Kod hatası', kisa(e.message)));
    sayfa.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) ekle('HATA', 'Konsol hatası', kisa(m.text())); });
    sayfa.on('request', (r) => { const u = new URL(r.url()); if (!/^(https?|wss?):$/.test(u.protocol) || u.origin === koken) return; const d = disari.get(u.host) || disari.set(u.host, { engelli: new Set(), acilmadi: false }).get(u.host); if (!IZINLI[r.resourceType()]?.test(u.host + u.pathname)) d.engelli.add(CESIT[r.resourceType()] || 'veri'); });
    sayfa.on('dialog', (d) => { ekle('UYARI', 'alert, confirm ya da prompt penceresi (artifact içinde açılmaz)', kisa(d.message(), 60)); d.dismiss().catch(() => {}); });
    sayfa.on('requestfailed', (r) => { const u = new URL(r.url()), neden = r.failure()?.errorText || ''; if (u.origin !== koken) { if (disari.has(u.host)) disari.get(u.host).acilmadi = true; } else if (neden !== 'net::ERR_ABORTED') ekle('HATA', 'Dosya yüklenemedi', goreli(r.url()), neden); });
    sayfa.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(koken) && !/\/favicon\.ico$/.test(r.url())) ekle('HATA', 'Dosya bulunamadı', goreli(r.url()), String(r.status())); });
    sayfa.on('requestfinished', async (r) => { try { const b = (await r.sizes()).responseBodySize; toplam += b; adet++; if (r.resourceType() === 'image' && b > 5e5) agir.push([goreli(r.url()), b]); } catch { /* sayfa kapanmış */ } });

    let pay = null; // çentik payları yalnız sayfa ekranın tamamını isterse (viewport-fit=cover) söz konusu
    if (g.pay && /viewport-fit\s*=\s*cover/.test(await fetch(sayfaBilgi.adres).then((r) => r.text()).catch(() => ''))) {
      pay = g.pay; const cdp = await ctx.newCDPSession(sayfa);
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: pay }).catch(() => { pay = null; ekle('BİLGİ', 'Çentik payı bu tarayıcıda taklit edilemedi'); });
    }
    await sayfa.goto(sayfaBilgi.adres, { waitUntil: 'load', timeout: 30000 });
    await sayfa.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
    if (s.hazir) await sayfa.locator(s.hazir).first().waitFor({ timeout: 30000 }).catch(() => ekle('HATA', '30 saniyede görünmedi', s.hazir));
    await sayfa.waitForTimeout(s.bekle);
    for (const secici of s.tikla) {
      const engel = await dokun(sayfa, secici, g.telefon); if (engel) { ekle('HATA', 'Dokunulamadı', secici, engel); break; }
      await sayfa.waitForTimeout(s.bekle);
    }
    await sayfa.evaluate(() => window.__tt.gez());
    const ilk = await sayfa.screenshot(); kaydet(g.ad, ilk);

    const o = await sayfa.evaluate((a) => window.__tt.denetle(a), { telefon: g.telefon, pay });
    for (const b of o.bulgu) ekle(b.onem, b.kural, b.kim, b.olcu);
    const { width, height } = sayfa.viewportSize(), boy = o.kaydirir ? Math.min(o.boy, 15000) : height; // daha uzununu tarayıcı tek resme çizemiyor
    const png = (o.kaydirir ? await sayfa.screenshot({ fullPage: true, scale: 'css', clip: { x: 0, y: 0, width, height: boy } }) : ilk).toString('base64');
    const masa = await ctx.newPage();
    for (const k of await masa.evaluate(kontrast, { png, yazilar: o.yazilar, W: width, H: boy })) {
      const sinir = k.iri ? 3 : 4.5; if (k.oran >= sinir || ((k.golge || k.duz === false) && k.oran >= 3)) continue;
      if (!await sayfa.evaluate((a) => window.__tt.ustteMi(a), { i: k.i, ayni: !!k.ayni })) continue;
      const okunmaz = k.oran < sinir / 1.5 && !k.golge;
      ekle(okunmaz ? 'HATA' : 'UYARI', okunmaz ? 'Yazı zeminden ayırt edilmiyor' : 'Yazının kontrastı düşük', k.kim, `${sayi(k.oran)}:1, en az ${sayi(sinir)}:1${k.golge ? '; gölgesi hesaba katılmadı, gözle bak' : ''}`);
    }
    if (o.kaydirir) (await masa.evaluate(sutunlar, { png, olcek: g.olcek, dilim: g.telefon ? 1400 : 2400, sutun: g.telefon ? 5 : 3 })).forEach((r, i, h) => kaydet(`${g.ad}-tam${h.length > 1 ? '-' + (i + 1) : ''}`, Buffer.from(r, 'base64')));
    await masa.close();

    if (g.ad === 'dikey') for (const dar of [320, 360]) { // küçük telefonlar
      await sayfa.setViewportSize({ width: dar, height: 640 }); await sayfa.waitForTimeout(150);
      const t = await sayfa.evaluate(() => { window.__tt.birKare(); return window.__tt.tasma(); }); if (t.kayiyor || t.kim.length) for (const k of t.kim.length ? t.kim : [{ kim: 'kaynağı bulunamadı' }]) ekle('HATA', t.kayiyor ? 'Sayfa sağa kayıyor' : 'Ekranın sağından kesiliyor', k.kim, k.olcu, `${dar} px`);
    }
    if (g.ad === 'dikey') await Promise.all(o.baglar.slice(0, 40).map(async (b) => { const d = await fetch(b, { method: 'GET' }).then((r) => { r.body?.cancel(); return r.status; }, () => 0); if (d === 0 || d >= 400) ekle('HATA', 'Sayfa içi bağlantı kırık', goreli(b), d ? String(d) : 'yanıt yok'); }));
    for (const [h, d] of disari) { const not = d.acilmadi ? 'bu denemede açılmadı' : ''; if (d.engelli.size) ekle('UYARI', 'Başka siteden çekiliyor; artifact içinde engellenir', h, [[...d.engelli].join(', '), not].filter(Boolean).join('; ')); else ekle('BİLGİ', 'Başka siteden çekiliyor (artifact izin veriyor, internetsiz açılmaz)', h, not); }
    for (const [d, b] of agir) ekle('BİLGİ', 'Ağır görsel', d, boyut(b));
    if (g.ad === 'dikey') ekle(toplam > 8e6 ? 'UYARI' : 'BİLGİ', 'İndirilen toplam', '', `${boyut(toplam)}, ${adet} dosya`);
  })();
  let sayac; const sure = SURE + DOKUNUS * s.tikla.length, zaman = new Promise((_, r) => { sayac = setTimeout(() => r(new Error(`${sure / 1000} saniyede bitmedi`)), sure); });
  try { await Promise.race([isler, zaman]); } catch (e) { ekle('HATA', 'Test yarım kaldı', kisa(e.message.split('\n')[0])); isler.catch(() => {}); } finally { clearTimeout(sayac); await ctx.close().catch(() => {}); }
  return { bulgu, resimler };
}

function rapor(sonuclar, sayfaSayisi) {
  const grup = new Map(), tumu = new Set(GORUNUM.map((g) => g.ad)); // aynı bulgu her görünümde ve sayfada bir kez yazılır
  for (const { sayfa, bulgu } of sonuclar) for (const b of bulgu) {
    const k = grup.get(b.onem + b.kural) || grup.set(b.onem + b.kural, { ...b, kisiler: new Map() }).get(b.onem + b.kural);
    const v = k.kisiler.get(b.kim) || k.kisiler.set(b.kim, { olcu: b.olcu, gorunum: new Set(), sayfa: new Set() }).get(b.kim); v.gorunum.add(b.gorunum); v.sayfa.add(sayfa);
  }
  const say = { HATA: 0, UYARI: 0 };
  for (const onem of ['HATA', 'UYARI', 'BİLGİ']) {
    const satirlar = [...grup.values()].filter((k) => k.onem === onem); if (!satirlar.length) continue;
    console.log(`\n${onem}`);
    for (const k of satirlar) {
      if (onem in say) say[onem] += k.kisiler.size;
      const yaz = [...k.kisiler].map(([kim, v]) => { const nerede = [...(telefonIsi(v.gorunum, tumu) ? [] : v.gorunum), ...(sayfaSayisi > 1 && v.sayfa.size < sayfaSayisi ? v.sayfa : [])]; return [kim, v.olcu && (kim ? `(${v.olcu})` : v.olcu), nerede.length && `[${nerede.join(', ')}]`].filter(Boolean).join(' '); });
      if (yaz.length < 2) console.log(`- ${k.kural}${yaz[0] ? ': ' + yaz[0] : ''}`);
      else { console.log(`- ${k.kural} (${yaz.length}):`); for (const y of yaz.slice(0, 8)) console.log(`    · ${y}`); if (yaz.length > 8) console.log(`    · … ${yaz.length - 8} tane daha`); }
    }
  }
  return say;
}
const telefonIsi = (g, tumu) => [...tumu].every((t) => g.has(t)); // her görünümde varsa görünüm adı yazmaya gerek yok

(async () => {
  const s = secenekler(process.argv.slice(2)), t0 = Date.now();
  let pw; try { pw = require('playwright'); } catch { dur('Playwright bulunamadı (bulut oturumunda hazır gelir).'); }
  const klasor = s.cikti ? path.resolve(s.cikti) : fs.mkdtempSync(path.join(os.tmpdir(), 'telefon-testi-')); fs.mkdirSync(klasor, { recursive: true });
  const { sayfalar, atlanan = [], kapat } = await hedefler(s);
  const tarayici = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }).catch((e) => dur(kisa(e.message)));
  console.log(`Telefon testi: ${s.hedef}${sayfalar.length > 1 ? ` (${sayfalar.map((p) => p.ad).join(', ')})` : ''}\niPhone 15 dikey ve yatay, 320 ve 360 px dar ekran, 1280 px bilgisayar. Chromium taklidi; gerçek iPhone Safari değil.`);
  const sonuclar = [];
  for (const p of sayfalar) { const onek = sayfalar.length > 1 ? path.basename(p.ad, '.html') + '-' : ''; sonuclar.push(...(await Promise.all(GORUNUM.map((g) => bak(tarayici, pw.devices, p, g, s, klasor, onek)))).map((r) => ({ sayfa: p.ad, ...r }))); }
  await tarayici.close(); kapat();
  const say = rapor(sonuclar, sayfalar.length);
  if (atlanan.length) console.log(`\nBakılmayan sayfalar: ${atlanan.join(', ')}`);
  console.log(`\nEkran görüntüleri:\n${sonuclar.flatMap((r) => r.resimler).map((r) => '  ' + r).join('\n')}`);
  console.log(`\nSonuç: ${say.HATA} hata, ${say.UYARI} uyarı (${sayi((Date.now() - t0) / 1000, 0)} sn)`);
  process.exit(say.HATA ? 1 : 0);
})().catch((e) => dur(kisa(e.stack || e, 400)));
