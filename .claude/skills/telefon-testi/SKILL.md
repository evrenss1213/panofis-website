---
name: telefon-testi
description: Sayfayı iPhone ekranında açıp hata arar ve ekran görüntüsü alır. HTML, CSS veya JS değiştiyse "bitti" demeden önce çalıştır; "telefonda bozuk", "test et" denince de kullan.
argument-hint: "[klasör, sayfa veya adres]"
---

# Telefon testi

Sayfayı iPhone 15'te dikey ve yatay, 320 ve 360 px dar ekranda, bir de bilgisayar genişliğinde açar. Kod hatası, kayıp dosya, sağa taşma, küçük düğme, okunmayan yazı, çentik altında kalan öğe, kırık bağlantı ve yarım kalmış metin arar.

## Çalıştır

```bash
node ${CLAUDE_SKILL_DIR}/scripts/kontrol.cjs <klasör | sayfa.html | http://adres> --cikti <geçici klasör>
```

Klasör verince kendi sunucusunu açar ve oradaki bütün `.html` sayfalarına bakar. `--cikti` için oturumun geçici klasörünü kullan; ekran görüntüleri depoya girmesin.

| Seçenek | Ne zaman |
|---|---|
| `--hazir "#başla"` | Yükleme ekranı varsa: bu öğe görününce ölçmeye başlar |
| `--tikla "#menu"` | Menü, pencere, sekme gibi kapalı duran yerler için; tekrarlanabilir, sırayla dokunur. Dokunulamıyorsa üstünü neyin kapattığını yazar |
| `--bekle 3000` | Geç yerleşen içerik için; yüklenince ve her dokunuştan sonra beklenen milisaniye |

Araç yalnız açılan ekrana bakar. **Açılan her bölüme bir de gir ve çık:** `--tikla "#menu" --tikla "#kapat"`. Çıkılamayan pencere, açılış ekranına bakınca görünmez.

Bu depodaki 3B sayfalar 20 saniye, dokunuşla bir dakika kadar sürer:

- `araba-oyunu`: `--hazir "#stages button"`
- `torres-evx`: `--hazir "#bOpen" --tikla "#bOpen" --tikla "#tabs button:last-child" --tikla "#tabs button:first-child"`

## Sonucu oku

- **HATA**: ziyaretçi bunu yaşar. Düzelt, testi yeniden çalıştır.
- **UYARI**: çoğu düzeltilmeli. Bırakıyorsan nedenini söyle.
- **BİLGİ**: karar senin.
- **"Test çalışamadı"** (çıkış kodu 2): yerine kendi aracını yazma. Nedenini kullanıcıya söyle, sayfayı denenmiş sayma.

Rapor temiz olsa bile `dikey.png` ve `yatay.png` dosyalarını Read ile aç ve gözünle bak. Araç çirkinliği, yanlış hizayı, boş kalan bölümü ve kötü kırpılmış görseli göremez.

Sayfada akış varsa (form, oyun, sepet, menü) açılışa bakmak yetmez. Geçici klasörde kısa bir Playwright betiği yaz ve akışı baştan sona yürüt. `require('playwright')` her yerden çalışır, `playwright install` gerekmez.

## Söylemen gereken

Bu test Chromium'da telefon taklididir. Kullanıcıya "iPhone'da çalışıyor" değil, "iPhone boyutunda denedim" de. Şunları yalnız gerçek telefon gösterir: Safari farkları, ses, dokunma hissi, ısınma, 3B sahnenin akıcılığı.
