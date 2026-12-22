# Son Çıkış

iPhone'da tarayıcıda açılan, dokunarak oynanan üç boyutlu bir araba oyunu. Şehir arkandan çöküyor; 3,4 kilometre ötedeki Körfez Tüneli kapanmadan yetişmen gerekiyor.

![Oyundan dört kare](onizleme.jpg)

Hazır model, fotoğraf ya da ses kaydı yok. Araba, şehir, yol, gökyüzü, efektler, motor sesi ve müzik oyun açılırken kodla üretilir. Dışarıdan alınan yalnızca iki şey var: çizim kütüphanesi [three.js](https://threejs.org) ve Barlow Condensed yazı tipi. İkisi de bu klasörde, lisanslarıyla birlikte.

## Nasıl oynanır

| Ne | Telefon | Klavye |
| --- | --- | --- |
| Direksiyon | Parmağını ekranda sağa sola kaydır | ← → ya da A D |
| Nitro | Sarı alev düğmesini basılı tut | Boşluk, Shift ya da ↑ |
| Fren | Fren düğmesini basılı tut | ↓ ya da S |
| Mola | Sağ üstteki düğme | Esc ya da P |

- Gaz otomatik.
- Kaydırmak yerine ekranın soluna ve sağına basarak sürmek istersen ana ekrandaki **Direksiyon** ayarını "Dokun" yap.
- Mavi tüpler nitroyu doldurur. Arabaların yanından kıl payı geçmek ve uçmak puan kazandırır.
- Sol üstteki şerit yolun kuş bakışı görünüşü: kırmızılar çukur, sarı ok sensin, alttan gelen kırmızılık çöküş.
- Düşersen son kontrol noktasından devam edersin.
- Dört bölüm var: Altın saat, Alacakaranlık, Gece, Fırtına. Hepsi baştan açık, sonrakiler daha hızlı ve kalabalık.

iPhone sessizdeyken oyundan da ses gelmez. Sesi duymak için sessiz modu kapat.

## Çalıştırma

Derleme adımı yok, ama dosyaya çift tıklayarak açılmaz; bir web sunucusu ister:

```sh
cd araba-oyunu
python3 -m http.server 8000
```

Sonra `http://localhost:8000` adresini aç. Aynı Wi-Fi'daki iPhone'dan denemek için `localhost` yerine bilgisayarın yerel IP adresini yaz.

İnternette yayınlamak için bu klasörü olduğu gibi herhangi bir statik barındırmaya (örneğin GitHub Pages) koymak yeterli. Safari'de Paylaş > Ana Ekrana Ekle dersen adres çubuğu olmadan, uygulama gibi açılır.

WebGL 2 gerekir: iOS 15 ve üstü, güncel Safari, Chrome, Edge ya da Firefox.

## Kalite ve hız

**Kalite** ayarı "Otomatik"teyken oyun kare süresini ölçer ve telefon yetişemezse çözünürlüğü kademe kademe düşürür. Düşük Güç Modu'nun 30 kare sınırını tanır ve bu yüzden görüntüyü boşuna bozmaz. Telefonun hareketi azaltma ayarı açıksa sarsıntı, bulanıklık ve şimşek de azalır.

## Dosyalar

| Dosya | Görevi |
| --- | --- |
| `index.html`, `style.css` | Sayfa, göstergeler, menüler |
| `src/main.js` | Açılış, kare döngüsü, uyarlanabilir kalite |
| `src/ui.js` | Dokunma ve klavye girişi, göstergeler, küçük harita |
| `src/game.js` | Sürüş fiziği, çöküş, büyük sahneler, puan |
| `src/hazards.js`, `src/traffic.js` | Çukurlar ve toplanan tüpler, trafik |
| `src/stages.js` | Dört bölümün ışığı, havası ve zorluğu |
| `src/camera.js` | Takip, atlayış, düşüş ve bitiş kameraları |
| `src/track.js`, `src/road.js` | Güzergâh, ıslak ve kırılabilen yol |
| `src/city.js`, `src/buildings.js`, `src/cityshader.js`, `src/props.js`, `src/coast.js` | Binalar, sokak eşyaları, sahil, tüneller |
| `src/setpieces.js` | Tramvay, üst geçit, saat kulesi |
| `src/car.js`, `src/vehicles.js`, `src/inst.js` | Oyuncunun arabası ve diğer araçlar |
| `src/sky.js`, `src/shadow.js`, `src/reflect.js`, `src/post.js`, `src/glsl.js`, `src/textures.js` | Gökyüzü, gölge, yansıma, son işlemler, dokular |
| `src/fx.js`, `src/extras.js` | Duman, kıvılcım, moloz, su, nitro alevi, yağmur |
| `src/audio.js` | Motor, efekt ve müzik sentezi |

Zorluğu değiştirmek için `src/stages.js` içindeki `front` (çöküşün hızı, m/sn), `gap` (baştaki mesafe) ve `dens` (trafik yoğunluğu) değerlerine bak.
