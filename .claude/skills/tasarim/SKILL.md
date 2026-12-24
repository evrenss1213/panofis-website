---
name: tasarim
description: Sanat yönetmeni. Sayfa, uygulama veya oyun ekranı yaparken ya da güzelleştirirken görünüşe karar verir; telefon kuralları, Panofis renkleri ve yapay zekâ işi gibi durmama listesi burada.
argument-hint: "[ne tasarlanacak]"
---

# Tasarım

Kullanıcının isteği bu dosyadaki her şeyden önce gelir. Mor istiyorsa mor yap. Sayfa artifact olacaksa artifact araçlarının `guide` aracında `design` konusunu da oku; Panofis için buradaki renkler geçerlidir.

## Koda geçmeden

Dört cevabı kendine yaz, uzatma:

1. **Kim, nerede, ne için açıyor?** "Yazıcısı bozulmuş ofis çalışanı, telefonda, hemen birini arayacak."
2. **İlk ekranda tek iş ne?** Ara, başla, gör. İkincisi daha sessiz dursun.
3. **Akılda ne kalacak?** Konudan gelen tek bir fikir: malzeme, ses, hareket ya da benzetme. Her sitede olabilecek bir şeyse yeniden düşün.
4. **Neye benzemeyecek?** Aynı konudaki herkesin yaptığı ilk fikri adıyla yaz ve bırak.

## Yön

- Renk: bir zemin, bir yazı, bir vurgu rengi. Vurgu yalnız basılacak yerde görünsün.
- Yazı: en çok iki aile. Başlık ile gövde arasında belirgin boy farkı. Türkçe harfleri dene: ğ ş ı İ ç ö ü.
- Boşluk: ilgili şeyler yakın, ayrı şeyler uzak. Her aralığı eşit yapma.
- Hareket: bir şey anlatıyorsa. 150-300 ms. `prefers-reduced-motion` açıksa kapat. Okunacak yazı kaydırınca belirmesin, açılışta orada olsun.
- Görsel: gerçek ürün, gerçek yer, gerçek ekran. Yoksa yazıyla ve düzenle çöz; hazır stok havası verme.

## Yapay zekâ işi gibi durduran şeyler

Bunlar kendiliğinden gelir; bilerek seçmediysen çıkar:

- Yan yana üç eş kart, her birinde yuvarlak ikon
- Başlığın üstünde küçük harf aralıklı etiket ("NEDEN BİZ")
- Mor-mavi geçiş, geçişli yazı, buzlu cam kutu, parlayan kenar
- Solunda renkli çizgi olan kutu, kutu içinde kutu
- Simge yerine emoji
- Uydurma sayı ("500+ mutlu müşteri"), uydurma yorum, uydurma logo şeridi
- Her bölüm ortalı, her bölüm aynı boyda, her şey aynı köşe yuvarlaklığında

## Telefon tabanı

Kullanıcı ve ziyaretçilerin çoğu telefonda. Önce 393 px çiz, sonra genişlet.

- Dokunulan her şey en az 44×44 px; asıl düğme başparmağın yetiştiği yerde
- Yazı ile zemin kontrastı en az 4,5:1; gövde yazısı en az 16 px
- Form kutularında yazı 16 px'ten küçükse iPhone sayfayı büyütür
- Tam ekran sayfada `viewport-fit=cover` ile birlikte `env(safe-area-inset-*)` payı
- `100vh` yerine `100dvh`
- Uzun Türkçe kelimede ve 320 px'te taşma yok
- Her düğmenin basılı, kapalı ve hata hâli var; yalnız üstüne gelince çıkan bilgi yok
- Görseli ve veriyi projeye koy. Yazı tipi de projede dursun; artifact içinde yalnız Google Fonts ve bilinen kütüphane adresleri açılır

## Panofis

- İş: yazıcı satışı ve teknik servis (logolarda yazan bu).
- Renkler: lacivert `#0F2D52`, turuncu `#F28A1E`, gri mavi `#5B6F8A`, krem `#F6EFE3`.
- Turuncu üstünde yazı **lacivert** olsun (5,5:1). Beyaz yazı 2,5:1 ile okunmaz; beyaz ya da krem zeminde turuncu yazı da öyle. Gri mavi yalnız açık zeminde okunur.
- Logo henüz **seçilmedi**. `brand/logo-konseptleri` ve `brand/logo-gercekustu` içinde altı aday var. Gerekirse hangisini kullanacağını sor; seçilmiş gibi davranma.
- Adres, telefon, fiyat, çalışma saati ve marka listesi elimizde yok. Uydurma; iste ya da yerini açıkça boş bırak.

## Bitirirken

`telefon-testi` çalıştır, ekran görüntülerini aç. Sonra tek soru: bunu gören biri hangi konu için yapıldığını yazıları okumadan anlar mı?
