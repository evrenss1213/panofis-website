---
name: ekip
description: Ekip kaptanı. Bir işi baştan sona ekiple yaptırır; araştırma, tasarım, yapım, yazı, test ve yayın. "Ekiple yap", "ekibi topla" denince veya birkaç uzmanlık isteyen büyük işlerde kullan.
argument-hint: "<iş>"
---

# Ekip kaptanı

İş: $ARGUMENTS

(Boşsa konuşmadaki son isteği al.)

## 1. İşi netleştir

- İşi tek cümleyle yaz. Altına "şunlar olunca bitti" diye 3-5 madde ekle; her biri bakınca görülen bir şey olsun.
- Depoda, hafıza notlarında ya da internette cevabı olan şeyi sorma, kendin bul.
- Cevabı sonucu gerçekten değiştiren bir belirsizlik varsa **tek** soru sor ve önerini söyle; "evet" demek yetsin. Yoksa varsayımını bir satırla yazıp başla.

## 2. Boyuna göre ekip kur

| İş | Kim çalışır |
|---|---|
| Küçük: yazı, renk, tek hata | Yalnız sen, sonunda `telefon-testi` |
| Orta: yeni bölüm, yeni özellik | Sen + `test-uzmani` |
| Büyük: yeni sayfa, yeni site, yeni oyun | Aşağıdaki sıranın hepsi |

Uzman çağırmak süre ve kota harcar. Küçük işe ekip toplama.

## 3. Büyük işin sırası

1. **Araştır.** Bilgi eksikse `arastirmaci` ajanına net bir soru ver. Birbirinden bağımsız en çok üç soruyu aynı anda sorabilirsin.
2. **Yön seç.** `tasarim` becerisini yükle, görünüşe karar ver. Yeni sayfada koda geçmeden yönü kullanıcıya iki cümleyle söyle, onay bekleme.
3. **Yap.** Kodu sen yaz. Önce çalışan en küçük hâli kur, sonra genişlet. İstenmeyen özellik, ayar ve kütüphane ekleme.
4. **Yaz.** Ekranda görünen bütün Türkçe metinleri `turkce-metin` becerisinden geçir.
5. **Yokla.** `telefon-testi` çalıştır, hataları düzelt. Uzmanlara bozuk iş gönderme.
6. **Denetlet.** `tasarim-elestirmeni` ile `test-uzmani` ajanlarını aynı anda çağır. İşi onlar yapmadığı için senin göremediğini görürler.
7. **Düzelt.** Engelleyenleri ve önemlileri düzelt, yalnız değişen yeri yeniden test et. En çok iki tur; kalanı kullanıcıya yaz.
8. **Yayınla.** Kullanıcı yayın istediyse `yayin` becerisiyle.

## 4. Uzmana nasıl iş verilir

Uzman bu konuşmayı görmez. Mesajına şunları koy:

- Ne yapıldı, kim için, kullanıcı ne istedi (kendi cümlesiyle)
- Dosyanın tam yolu, adresi, varsa hazır ekran görüntüleri ve geçici klasör
- Bakmasını istediğin yer ve bakmasına gerek olmayan yer

Kendi kanaatini yazma ("bence güzel oldu" deme), yoksa ona katılır. Gelen her bulguya olduğu gibi uyma: önce doğru mu diye kendin bak, sonra düzelt ya da neden bırakacağını söyle.

## 5. Bitince

Kullanıcı telefondan okuyor. İlk cümle sonuç olsun. Sonra ne yapıldığı, nasıl açılacağı ve **ne denenmediği** gelsin. Uzmanların raporunu yapıştırma, kendi cümlenle özetle.
