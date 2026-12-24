---
name: yayin
description: Yayın sorumlusu. Kullanıcı "yayınla", "güncelle", "linkini ver" dediğinde sayfayı artifact olarak yayınlar ya da günceller, sonra depoya kaydeder. Aynı adresi korur, ikinci kopya açmaz.
argument-hint: "[proje]"
---

# Yayın

## Yayından önce

- [ ] `telefon-testi` bu hâliyle çalıştı ve HATA yok. Varsa yayınlama, önce söyle.
- [ ] Başka siteden görsel ya da veri çekmiyor; artifact bunları sessizce engeller. Google Fonts ve bilinen kütüphane adresleri açılır.
- [ ] Artifact içinde çalışmayan bir şeye dayanmıyor: `alert`/`confirm`, dosya indirme, yazdırma, kamera, konum, form gönderme. `tel:` ve `mailto:` çoğu kişide açılmaz; numarayı ve adresi yazıyla da göster.
- [ ] Uydurma telefon, adres, fiyat, yorum ya da `[YER TUTUCU]` kalmadı.
- [ ] Bir markaya ait iş (Torres EVX gibi) "bağımsız çalışma, resmî site değildir" notunu taşıyor.
- [ ] Anahtar, parola ya da kişisel bilgi yok.

Kurallar değişebiliyor: oturumdaki ilk yayından önce artifact araçlarının `guide` aracında `pages` konusunu oku. Orada yazan bu dosyadan önce gelir.

## Var olan sayfayı güncelle

Kullanıcının elindeki bağlantı değişmesin: **aynı artifact'ın üstüne** yayınla.

1. Artifact adresi hafıza notlarındadır. Bulamazsan `list_artifacts` ile bak. Yine yoksa yenisini açmadan önce sor.
2. `get_artifact` ile şimdiki sürümü ve paylaşım durumunu al.
3. `list_files` ile sunulan dosyaların yollarını gör.
4. `publish_files` ile yalnız değişen dosyaları, aynı yollarla ve aldığın `base_version` ile gönder.
5. Çakışma derse araya başka bir değişiklik girmiş demektir. Yeniden oku, üstüne yazma.

## İlk kez yayınla

`publish_files` ile yeni aç. Yeni sayfa yalnız kullanıcıya görünür. Paylaşımı ancak kendisi açabilir; ona bunu söyle.

## Yayından sonra

1. `get_artifact` ile yeni sürümün canlı olduğunu doğrula.
2. Değişikliği depoya kaydet: Türkçe, ne değiştiğini anlatan tek cümlelik mesaj. Oturumun kendi dalına gönder; ana dala ve başka dala ancak kullanıcı isterse.
3. Yeni bir artifact açtıysan adresini hafızaya yaz. Depo herkese açık, adresi depoya yazma.
4. Kullanıcıya bağlantıyı ver, neyin değiştiğini ve telefonda neye bakması gerektiğini söyle.

Gerçek alan adına, mağazaya ya da sosyal hesaba yayın başka iştir: para, müşteri ya da herkese açık içerik söz konusudur. Neyi nereye koyacağını söyle, açık onay al.
