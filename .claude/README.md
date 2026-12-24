# Ekip

Claude'un bu depoda çalışırken kullandığı ekip. Kurulum gerekmez: oturum bu dosyaların bulunduğu daldan açılınca kendiliğinden yüklenir.

## Nasıl çağrılır

Normal konuşman yeter; Claude gerekeni kendisi çağırır. Hepsini birden istersen:

```
/ekip Panofis için tek sayfalık site yap
```

Tek kişi istersen adıyla söyle: "tasarım eleştirmeni şu sayfaya baksın", "bu metni Türkçe editöründen geçir", "telefonda test et".

## Kim ne yapar

| Ekip | Üye | İşi |
|---|---|---|
| Yapım | Kaptan · `ekip` | İşi netleştirir, boyuna göre ekip kurar, sırayı yürütür |
| Yapım | Test uzmanı · `test-uzmani` | Sayfayı gerçekten kullanır, bozmaya çalışır |
| Yapım | Telefon testi · `telefon-testi` | iPhone ekranında 30'dan fazla kusur türünü arar, ekran görüntüsü alır |
| Tasarım | Sanat yönetmeni · `tasarim` | Görünüşe karar verir, hazır kalıptan kaçar |
| Tasarım | Eleştirmen · `tasarim-elestirmeni` | Bitmiş işe ilk kez gören gözle bakar |
| Araştırma | Araştırmacı · `arastirmaci` | Kaynağını göstererek kısa cevap getirir |
| İçerik | Türkçe editörü · `turkce-metin` | Metni yazar, yapay zekâ kokusunu temizler |
| Ofis | Yayın sorumlusu · `yayin` | Aynı bağlantıyı koruyarak yayınlar, depoya kaydeder |

Ofisin geri kalanı hazır: kurallar `CLAUDE.md` dosyasında, hafıza Claude'un kendi notlarında. Word, PDF, sunum ve Excel için Claude'un hazır becerileri yetiyor.

Yapanla denetleyen ayrıdır. Test uzmanı, eleştirmen ve araştırmacı işi yapmadıkları için başka gözle bakar; hiçbiri proje dosyasını değiştirmez.

## Fikirler nereden

Dosyalar bu depo için baştan yazıldı, başka projeden kod alınmadı. Şu açık kaynak projelerin fikirlerinden yararlanıldı:

- [Superpowers](https://github.com/obra/superpowers): önce plan, sonra yapım, kanıtsız "bitti" yok
- [Karpathy Skills](https://github.com/forrestchang/andrej-karpathy-skills) ve [Ponytail](https://github.com/DietrichGebert/ponytail): en küçük çözüm, yalnız gereken satırlar
- [Matt Pocock Skills](https://github.com/mattpocock/skills): soruyu önerisiyle birlikte sormak
- [Impeccable](https://github.com/pbakaus/impeccable) ve [Taste](https://github.com/Leonxlnx/taste-skill): tasarım tabanı, eleştiri düzeni, hazır kalıp listesi
- [Humanizer](https://github.com/blader/humanizer): yapay zekâ kalıplarını temizleme; İngilizce olduğu için Türkçesi yeniden kuruldu
- [Marketing Skills](https://github.com/coreyhaines31/marketingskills): yerel arama ve satış metni

Bu projelerin kendisi kurulmadı. `/plugin` komutuyla kurulan eklenti bulut oturumu kapanınca gider; Superpowers, Impeccable ve Taste ayrıca arka planda kendi komutlarını çalıştırır. Birini gerçekten istersen [claude.ai/customize/plugins](https://claude.ai/customize/plugins) sayfasından hesabına ekle, sonra yeni oturum aç.
