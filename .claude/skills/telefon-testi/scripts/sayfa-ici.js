// Sayfanın içinde çalışan ölçümler. kontrol.cjs bunu her sayfaya, sayfanın kendi kodundan önce ekler.
// Buradaki işler yalnızca ölçer ve döndürür; sayfada hiçbir şeyi kalıcı değiştirmez.
(() => {
  'use strict';
  const RAHAT = 44; // px: Apple'ın önerdiği en küçük dokunma alanı
  const EN_AZ = 24; // px: bunun altına parmakla basılmıyor (WCAG 2.2)
  const ETKILESIM = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=tab],[role=switch],[role=checkbox],[onclick]';
  const YAZI_GIRISI = 'input:not([type=hidden],[type=checkbox],[type=radio],[type=range],[type=color],[type=file],[type=button],[type=submit],[type=reset],[type=image]),select,textarea';
  // Yarım kalmış metin ve kod kaçağı: "[TELEFON]", "05XX", "undefined" gibi
  const YARIM = /lorem ipsum|\bTODO\b|\bXXX+\b|\b0?5[xX]{2}\b|\[[A-ZÇĞİÖŞÜ][A-ZÇĞİÖŞÜ _.-]{2,}\]|\bundefined\b|\bNaN\b|\[object Object\]|\{\{.*?\}\}/;
  const TELEFON = /(?:\+?90|\b0)[\s-]?\(?[2-58]\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}(?!\d)|\b444[\s-]?\d[\s-]?\d{3}\b/;

  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
  const kirp = (s, n) => { s = (s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const coz = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
  const px = (r) => `${Math.round(r.width)}×${Math.round(r.height)} px`;

  const yol = (el) => {
    if (el.id) return '#' + el.id;
    const sinif = [...el.classList].slice(0, 2).map((c) => '.' + c).join('');
    if (sinif || !el.parentElement || el === document.body) return el.localName + sinif;
    return `${yol(el.parentElement)} > ${el.localName}`;
  };
  const ad = (el) => {
    const yazi = kirp(el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || el.getAttribute('alt') || el.getAttribute('name'), 28);
    return yazi ? `${yol(el)} “${yazi}”` : yol(el);
  };
  const gorunur = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && !el.closest('[inert]');
  };
  // Öğeyi bilerek kırpan ya da kendi içinde kaydıran üst kutu (şerit, tablo sarmalayıcı); sayfanın kendisi sayılmaz
  const kirpan = (el) => {
    for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return p;
    return null;
  };
  // Öğenin görünen sağ kenarı: kutusu dar olsa da içindeki yazı dışarı taşabilir
  const sagKenar = (el, r) => {
    let sag = r.right;
    for (const n of el.childNodes) if (n.nodeType === 3 && n.data.trim()) { const a = document.createRange(); a.selectNodeContents(n); sag = Math.max(sag, a.getBoundingClientRect().right); }
    return sag + scrollX;
  };
  const sabit = (el, tur = /fixed|sticky/) => { for (let p = el; p; p = p.parentElement) if (tur.test(getComputedStyle(p).position)) return true; return false; };
  // v, el'in üstünü kapatıyorsa ait olduğu katmanın tamamı (açılan sayfa, pencere, sabit çubuk)
  const katman = (v, el) => { while (v.parentElement && !v.parentElement.contains(el)) v = v.parentElement; return yol(v); };
  const cumleIci = (el) => {
    if (el.localName !== 'a' || getComputedStyle(el).display !== 'inline' || !el.parentElement) return false;
    let duz = 0; for (const n of el.parentElement.childNodes) if (n.nodeType === 3) duz += n.data.trim().length;
    return duz > 10;
  };

  const yazilar = () => {
    const liste = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode, el = n.parentElement;
      if (!n.data.trim() || !el || el.closest('script,style,noscript,template,option,svg') || !gorunur(el)) continue;
      const kutu = el.getBoundingClientRect(); if (kutu.width <= 2 || kutu.height <= 2) continue; // yalnız ekran okuyucuya yazılanlar
      const a = document.createRange(); a.selectNodeContents(n);
      const satir = [...a.getClientRects()].find((r) => r.width > 1 && r.height > 1);
      if (satir) liste.push({ n, el, satir });
    }
    return liste;
  };

  const tuval = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  const renk = (css, el) => {
    tuval.clearRect(0, 0, 1, 1); tuval.fillStyle = css; tuval.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = tuval.getImageData(0, 0, 1, 1).data; let saydam = a / 255;
    for (let p = el; p; p = p.parentElement) saydam *= +getComputedStyle(p).opacity;
    return [r, g, b, saydam];
  };

  // Sayfayı baştan sona gezer: tembel görseller ve kaydırınca beliren bölümler açılsın, süren kısa animasyonlar bitsin
  async function gez() {
    if (ucBoyut) dondur();
    const adim = Math.max(200, innerHeight * 0.8);
    for (let y = 0, i = 0; y < document.documentElement.scrollHeight && i < 40; y += adim, i++) { scrollTo({ top: y, behavior: 'instant' }); await bekle(60); }
    await bekle(150);
    for (const a of document.getAnimations()) try { if (a.effect.getComputedTiming().endTime !== Infinity) a.finish(); } catch { /* bitirilemeyen animasyon */ }
    scrollTo({ top: 0, behavior: 'instant' }); await bekle(120);
    dondur();
  }

  // 3B sahne burada ekran kartı olmadan çizilir ve her kare yarım saniye sürer; ölçerken çizim döngüsü durur, istenince tek kare ilerler
  const bekleyen = []; let ucBoyut = false;
  const asilCtx = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (tur, ...k) { if (/^webgl/.test(tur)) ucBoyut = true; return asilCtx.call(this, tur, ...k); };
  const dondur = () => { window.requestAnimationFrame = (f) => bekleyen.push(f); };
  const birKare = () => { for (const f of bekleyen.splice(0)) f(performance.now()); };

  // Sağa taşma: sayfa yana kayıyor mu, kaymıyorsa bile bir yazı ya da düğme kenardan kesiliyor mu?
  function tasma() {
    const de = document.documentElement, en = de.clientWidth, fazla = de.scrollWidth - en;
    const kapali = [de, document.body].some((e) => /hidden|clip/.test(getComputedStyle(e).overflowX));
    const adaylar = [];
    for (const el of document.body.querySelectorAll('*')) {
      const r = el.getBoundingClientRect(), sol = r.left + scrollX, sag = sagKenar(el, r);
      if (!r.width || !r.height || sag <= en + 1 || adaylar.length > 300) continue;
      if (getComputedStyle(el).position === 'fixed' || !gorunur(el) || kirpan(el) || getComputedStyle(el).overflowX !== 'visible' && r.right + scrollX <= en + 1) continue;
      if (sol >= en && sabit(el, /fixed/)) continue; // kenarda kapalı bekleyen menü
      if (kapali && (sol >= en || !(el.matches(ETKILESIM) || [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())))) continue; // bilerek taşan süs
      adaylar.push({ el, sag });
    }
    const dip = adaylar.filter((a) => !adaylar.some((b) => b !== a && a.el.contains(b.el))).sort((a, b) => b.sag - a.sag).slice(0, 5);
    return { kayiyor: fazla > 1 && !kapali, en, genis: de.scrollWidth, kim: dip.map((d) => ({ kim: ad(d.el), olcu: `sağ kenarı ${Math.round(d.sag)} px, ekran ${en} px` })) };
  }

  function denetle({ telefon, pay }) {
    const bulgu = [], ekle = (onem, kural, kim = '', olcu = '') => bulgu.push({ onem, kural, kim, olcu });
    const de = document.documentElement, W = de.clientWidth, H = innerHeight, kaydirir = de.scrollHeight > visualViewport.height + 4;

    // --- sayfanın kimliği
    if (!de.lang) ekle('HATA', '<html lang="tr"> yok (büyük harfte “servis” → “SERVIS” olur)');
    else if (!/^tr\b/i.test(de.lang)) ekle('UYARI', `Sayfa dili “${de.lang}”; Türkçe sayfada lang="tr" olmalı`);
    if (!document.title.trim()) ekle('HATA', 'Sayfa başlığı (<title>) boş');
    const vp = document.querySelector('meta[name=viewport]')?.content || '';
    if (!/width\s*=\s*device-width/.test(vp)) ekle('HATA', 'Telefon ayarı (meta viewport) yok; sayfa minicik açılır');
    if (/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0*)?\b/.test(vp)) ekle('BİLGİ', 'Parmakla büyütme kapalı; oyun dışında açık kalsın');
    const eksik = ['meta[name=description]', 'meta[property="og:title"]', 'meta[property="og:image"]'].filter((s) => !document.querySelector(s)).map((s) => s.match(/"?([\w:]+)"?\]$/)[1]);
    if (eksik.length) ekle('BİLGİ', 'Tanıtım etiketi eksik (WhatsApp önizlemesi ve Google)', eksik.join(', '));

    // --- taşma
    const t = tasma();
    if (t.kayiyor) for (const k of t.kim.length ? t.kim : [{ kim: 'kaynağı bulunamadı', olcu: `sayfa ${t.genis} px, ekran ${t.en} px` }]) ekle('HATA', 'Sayfa sağa kayıyor', k.kim, k.olcu);
    else for (const k of t.kim) ekle('HATA', 'Ekranın sağından kesiliyor', k.kim, k.olcu);

    // --- yazılar
    const hepsi = yazilar(), govde = [], centik = [], ustCubuk = [];
    for (const { n, el, satir } of hepsi) {
      const cs = getComputedStyle(el), boy = parseFloat(cs.fontSize), metin = n.data;
      if (telefon && boy < 12) ekle('UYARI', 'Yazı 12 px\'ten küçük', ad(el), `${+boy.toFixed(1)} px`);
      const y = metin.match(YARIM); if (y) ekle('HATA', 'Yarım kalmış metin', `${yol(el)} “${kirp(y[0], 40)}”`);
      if (telefon && TELEFON.test(metin) && !el.closest('a[href^="tel:"],a[href*="wa.me"],a[href*="whatsapp"]')) ekle('UYARI', 'Telefon numarası dokununca aramıyor (tel: bağlantısı yok)', kirp(metin.match(TELEFON)[0], 24));
      if (pay && (satir.left < pay.left - 4 || satir.right > W - pay.right + 4) && satir.right > 0 && satir.left < W) centik.push(ad(el));
      if (pay && satir.top < pay.top - 4 && satir.bottom > 0) ustCubuk.push(ad(el));
      if (govde.length < 500 && !el.closest(':disabled,[aria-disabled=true]')) {
        const [r, g, b, a] = renk(cs.webkitTextFillColor || cs.color, el);
        if (a > 0.05) govde.push({ i: govde.length, x: satir.left + scrollX, y: satir.top + scrollY, w: satir.width, h: satir.height, renk: [r, g, b, a], iri: boy >= 24 || (boy >= 18.66 && +cs.fontWeight >= 700), golge: cs.textShadow !== 'none', kim: ad(el), el });
      }
    }
    window.__tt.govde = govde.map((g) => g.el);

    // --- dokunulan her şey
    const hedefler = new Set();
    for (const el of document.querySelectorAll(ETKILESIM)) {
      if (gorunur(el)) hedefler.add(el);
      else for (const l of el.labels || []) if (gorunur(l)) hedefler.add(l); // gizlenmiş onay kutusunun görünen etiketi
    }
    const ortulu = new Map();
    for (const el of hedefler) {
      const yerinde = el.getBoundingClientRect(), dugme = el.matches('a,button,summary,[role=button],[role=link],[role=tab]');
      if (dugme && !(el.innerText || '').trim() && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !el.title && !el.querySelector('img[alt]:not([alt=""]),svg title')) ekle('UYARI', 'Düğmenin adı yok (ekran okuyucu okuyamaz)', yol(el));
      if (el.localName === 'a' && el.hasAttribute('href')) {
        const h = el.getAttribute('href').trim();
        if (h === '#' || h === '' || /^javascript:/i.test(h)) ekle('UYARI', 'Bağlantı bir yere gitmiyor', ad(el), `href="${h}"`);
        else if (/^#[^/!]/.test(h) && !/^#top$/i.test(h) && !document.getElementById(coz(h.slice(1)))) ekle('HATA', 'Bağlantının gittiği bölüm yok', ad(el), h);
        else if (/^tel:/i.test(h) && !/^tel:\+?\d{7,15}$/i.test(h.replace(/[\s()-]/g, ''))) ekle('HATA', 'Telefon bağlantısı bozuk', ad(el), h);
      }
      if (!telefon) continue;
      if (el.matches(YAZI_GIRISI)) {
        const boy = parseFloat(getComputedStyle(el).fontSize), ipucu = [el.name, el.id, el.placeholder, el.labels?.[0]?.innerText].join(' ');
        if (boy < 16) ekle('UYARI', 'Kutuya dokununca iPhone sayfayı büyütür (yazı 16 px\'ten küçük)', ad(el), `${+boy.toFixed(1)} px`);
        if (el.localName === 'input' && el.type === 'text' && !el.inputMode && /telefon|gsm|\bcep\b|phone/i.test(ipucu)) ekle('UYARI', 'Telefon alanı rakam klavyesi açmıyor (type="tel" yok)', ad(el));
        if (!el.labels?.length && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !el.title) ekle('UYARI', 'Form alanının etiketi yok', ad(el));
      }
      if (pay && yerinde.width < W * 0.5 && yerinde.right > 0 && yerinde.left < W && yerinde.bottom > 0 && yerinde.top < H && (sabit(el) || !kaydirir)) {
        const cx = (yerinde.left + yerinde.right) / 2, cy = (yerinde.top + yerinde.bottom) / 2;
        if (cy > H - pay.bottom) ekle('UYARI', 'iPhone\'un alt çubuğuna denk geliyor (safe-area payı yok)', ad(el));
        else if (cy < pay.top && !ustCubuk.includes(ad(el))) ustCubuk.push(ad(el));
        else if ((cx < pay.left || cx > W - pay.right) && !centik.includes(ad(el))) centik.push(ad(el));
      }
      // öğeyi ekranın ortasına getirip gerçekten dokunulabiliyor mu diye bak
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      let r = el.getBoundingClientRect();
      if (/^(checkbox|radio)$/.test(el.type)) for (const l of el.labels || []) { const q = l.getBoundingClientRect(), x = Math.min(r.left, q.left), y = Math.min(r.top, q.top); r = new DOMRect(x, y, Math.max(r.right, q.right) - x, Math.max(r.bottom, q.bottom) - y); }
      const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
      if (cx < 0 || cx > W || cy < 0 || cy > H) continue; // ekran dışında bekleyen menü gibi
      const benim = (x, y) => { const v = document.elementFromPoint(x, y); return !!v && (v === el || el.contains(v) || [...(el.labels || [])].some((l) => l.contains(v))); };
      const ust = document.elementFromPoint(cx, cy);
      if (ust && !benim(cx, cy) && !ust.contains(el)) { const k = katman(ust, el); ortulu.set(k, [...(ortulu.get(k) || []), ad(el)]); continue; }
      if ((r.width >= RAHAT && r.height >= RAHAT) || cumleIci(el)) continue;
      const genis = (yari) => benim(cx - yari, cy) && benim(cx + yari, cy) && benim(cx, cy - yari) && benim(cx, cy + yari); // görünmez payla büyütülmüş olabilir
      if (genis(RAHAT / 2 - 1)) continue;
      if ((r.width < EN_AZ || r.height < EN_AZ) && !genis(EN_AZ / 2 - 1)) ekle('HATA', 'Parmakla basılamayacak kadar küçük', ad(el), px(r));
      else ekle('UYARI', 'Dokunma alanı 44 px\'ten küçük', ad(el), px(r));
    }
    const ozet = (l) => l.length > 3 ? `${l.slice(0, 3).join(', ')} ve ${l.length - 3} öğe daha` : l.join(', ');
    for (const [k, kim] of ortulu) ekle('UYARI', `Üstünü ${k} kapatıyor, dokunulmuyor`, ozet(kim));
    if (ustCubuk.length) ekle('UYARI', 'Claude uygulamasının üst çubuğu altında kalıyor (safe-area payı yok)', ozet(ustCubuk));
    if (centik.length) ekle('UYARI', 'Yan çevrilince çentiğin altında kalıyor (safe-area payı yok)', ozet(centik));
    scrollTo({ top: 0, behavior: 'instant' });

    // --- görseller
    for (const g of document.images) {
      const kim = kirp(g.getAttribute('src') || yol(g), 60);
      if (g.complete && !g.naturalWidth && g.getAttribute('src') && !(/^https?:/.test(g.src) && !g.src.startsWith(location.origin))) ekle('HATA', 'Görsel açılmadı', kim); // dış adres ayrıca bildiriliyor
      if (!g.hasAttribute('alt')) ekle('UYARI', 'Görselin açıklaması (alt) yok', kim);
    }
    const baglar = [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.href.split('#')[0]).filter((h) => h.startsWith(location.origin + '/') && h !== location.href.split('#')[0]))];
    return { bulgu, baglar, kaydirir, boy: de.scrollHeight, yazilar: govde.map(({ el, ...g }) => g) };
  }

  // --tikla için dokunulacak nokta: öğe yerine oturana kadar bekler (kayarak açılan menü), dokunulamıyorsa nedenini söyler
  async function nokta(el) {
    let r = null;
    for (let i = 0; i < 25; i++) { const y = el.getBoundingClientRect(); if (r && gorunur(el) && Math.hypot(y.left - r.left, y.top - r.top) < 1) break; r = y; await bekle(120); }
    if (!gorunur(el)) return { engel: 'görünmüyor' };
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }); r = el.getBoundingClientRect();
    const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, v = document.elementFromPoint(x, y);
    if (!v) return { engel: 'ekranın dışında' };
    return { x, y, engel: v === el || el.contains(v) || v.contains(el) || [...(el.labels || [])].some((l) => l.contains(v)) ? '' : `üstünü ${katman(v, el)} kapatıyor` };
  }

  // Okunmuyor görünen yazı gerçekten en üstte mi, yoksa açılan bir katmanın altında mı? ayni: yazı ekranda hiç seçilmiyor
  function ustteMi({ i, ayni }) {
    const el = window.__tt.govde[i]; el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = el.getBoundingClientRect(), v = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
    scrollTo({ top: 0, behavior: 'instant' });
    return !!v && (v === el || el.contains(v) || (!ayni && getComputedStyle(el).pointerEvents === 'none')); // dokunuşa kapalı yazı burada bulunamaz
  }

  window.__tt = { gez, birKare, tasma, denetle, nokta, ustteMi, govde: [] };
})();
