# Panofis deposu

Türkçe konuş. Kullanıcıya "sen" de: "istersen, dene" yaz, "isterseniz, deneyin" yazma. Kullanıcı telefondan okuyor: önce sonuç, sonra gerekçe; kısa ve düz cümle.

## Nerede ne var

| İş | Yer | Durum |
|---|---|---|
| Panofis logoları | `brand/` | Altı aday var, seçim yapılmadı |
| Panofis sitesi | henüz yok | Başlanmadı |
| Son Çıkış, araba oyunu | `araba-oyunu/` | Artifact olarak yayında |
| Torres EVX, 3B galeri | `torres-evx/` | Artifact olarak yayında |

Klasör bu dalda yoksa başka daldadır. "Yok" demeden önce `git fetch origin` yap, `git ls-tree --name-only origin/<dal>` ile bak. Oyun ve galeri `claude/trusting-fermat-erga4y` dalında başladı.

## Çalışma kuralları

1. **Önce anla.** Varsayımını bir satırla yaz. Yalnız cevabı sonucu değiştiren şeyi sor; tek soru, önerinle birlikte.
2. **En küçük çözüm.** İstenmeyen özellik, ayar, kütüphane ekleme.
3. **Yalnız gereken satırlar.** Yanındaki kodu güzelleştirme. Başka bir sorun görürsen söyle, sormadan düzeltme.
4. **Çalıştırmadan "bitti" deme.** Ekranda bir şey değiştiyse `telefon-testi` çalıştır ve ekran görüntüsüne bak.
5. **Denemediğini yaz.** Buradaki test telefon taklididir; gerçek iPhone'da denenmiş gibi anlatma.

## Teknik alışkanlıklar

- Düz dosyalar: `index.html`, `style.css`, `src/*.js` (ES modülü). Derleme adımı ve paket yöneticisi yok. Açmak için `python3 -m http.server 8000`.
- Önce iPhone Safari. 3B işte WebGL 2 ve Three.js; kütüphane `vendor/` içinde, lisansıyla durur.
- Model, ses ve doku kodla üretilir. Dışarıdan alınan dosyanın lisansı yanında olur.
- Arayüz, README ve commit mesajı Türkçe.
- Marka adı geçen işte "bağımsız çalışma, resmî site değildir" notu kalır.
- **Depo herkese açık.** Anahtar, kişisel bilgi, müşteri bilgisi ve artifact adresi yazma. Adresler hafıza notlarındadır.

## Ekip

| Kim | Ne zaman |
|---|---|
| `ekip` becerisi | Birkaç uzmanlık isteyen iş: kaptan sırayı kurar |
| `tasarim` becerisi | Görünüş kararı; Panofis renkleri burada |
| `turkce-metin` becerisi | Ekranda görünen ya da paylaşılan Türkçe metin |
| `telefon-testi` becerisi | HTML, CSS, JS değiştiyse, bitti demeden |
| `yayin` becerisi | Kullanıcı yayın ya da güncelleme isteyince |
| `arastirmaci` ajanı | Güncel ve kaynaklı bilgi gerekince |
| `tasarim-elestirmeni` ajanı | Yeni sayfa ya da büyük görünüm değişikliği bitince |
| `test-uzmani` ajanı | Çalışan bir şey değiştiyse, yayından önce |

Küçük işte ajan çağırma. Kod incelemesi için gömülü `/code-review` yeter.
