# Torres EVX 2027 dijital galeri

Tek arabalık, dokunmatik, üç boyutlu galeri. Araba 360° döner; kapıları, bagajı, kaputu ve şarj kapağı açılır; içine oturulur, çalıştırılır, ekranı ve düğmeleri kullanılır, sürülür. Teknik bölümünde ölçüler, menzil, şarj hesabı ve fiyat kaynaklarıyla durur.

Bağımsız bir çalışmadır, KGM'nin resmî sitesi değildir. Üç boyutlu model fotoğraflara ve yayımlanan ölçülere bakılarak kodla kuruldu; fabrika verisi değildir. Sesler kayıt değil, kodla üretilir.

## Çalıştırma

Derleme adımı yok. Klasörü bir web sunucusundan aç:

```
cd torres-evx
python3 -m http.server 8000
```

Sonra tarayıcıda `http://localhost:8000`. WebGL 2 gerekir. Dosyaya çift tıklayarak açmak çalışmaz, modüller sunucu ister.

## Klasörler

- `index.html`, `style.css`: sayfa ve teknik bilgiler
- `src/`: görüntü motoru (`engine.js`, `glsl.js`), araba durumu ve fizik (`state.js`), kamera (`view.js`), dokunma (`touch.js`), ekranlar (`screens.js`), sesler (`audio.js`), arayüz (`ui.js`, `main.js`, `teknik.js`)
- `data/`: ışığı önceden hesaplanmış model (`govde`, `kabin`, istenince inen `jant18`)
- `tools/model/`: arabanın kodla tarifi
- `tools/bake/`: ışık hesabı
- `vendor/`: three.js ve delaunator, lisanslarıyla

## Modeli yeniden üretme

`tools/model` değişince `data/` yeniden üretilmeli:

```
cd torres-evx
node tools/bake/export.mjs 96     # taslak, 2 dakika kadar
node tools/bake/export.mjs 1024   # son kalite, işlemciye göre 10-20 dakika
```

`img/yan.webp`, ölçü çizimindeki yan görünüştür.

## Veriler

Teknik bilgiler 22 Aralık 2026'da derlendi. Kaynakların listesi sayfanın Teknik bölümünün sonundadır. Fiyat ve donanım değişebilir; satın almadan önce bayiden doğrulanmalı.
