# Yeni tasarımı açma

Bu paketin son revizyonu için `docs/LACIVERT_SURUM_TR.md` adımlarını kullan.

Bu paket, daha önce hazırlanan cache ve tasarım birleşik sürümünün yeni görsel
revizyonudur. Arkadaşlarının `qualt-sis-main (6).zip` sürümündeki backend dosyaları
korunur. Cache, rol yetkileri, sayfa araması ve mevcut işlevler devam eder.

## En kolay yol — Windows

1. ZIP dosyasına sağ tıkla, Tümünü ayıkla ile tamamen çıkart.
2. Çıkan klasördeki `qualt-sis-main` klasörüne gir.
3. Docker Desktop'ı aç ve hazır olmasını bekle.
4. Bu yeni klasördeki `BASLAT.cmd` dosyasına çift tıkla.

Başlatıcı, kendi bulunduğu klasörü kullanır. Docker'daki web, worker ve scheduler
hizmetlerini bu yeni klasöre bağlar. Tarayıcıyı açmadan önce sunulan JavaScript
paketinin adıyla bu klasördeki derlemenin adını karşılaştırır. Eski klasörün
çalışması durumunda bunu yeni tasarım hazırmış gibi göstermemeye çalışır.

Site: http://127.0.0.1:5180/
Öğrenci: demo.student@obs.test
Şifre: DemoPass123!

Eski görünüm kalırsa Ctrl+F5 ile yenile. Aynı URL'yi kullanmak tek başına doğru
klasörün çalıştığını göstermez. Bu nedenle başlatıcıyı yeni ZIP'ten çıkardığın
klasörde çalıştırmak önemlidir. Pencerede çalıştırılan klasör de yazdırılır.

Bu başlatıcı, daha önce kurduğumuz yerel demo ortamının devamı içindir. Veritabanı
birimini silmez, demo kayıtlarını tekrar oluşturmaz. Tamamen yeni bilgisayardaki
ilk kurulum için `docs/DEMO.md` adımları gerekir. Gerekli Docker imajı yoksa
başlatıcı imajı hazırlamayı dener. Hata olursa pencereyi kapatmadan görüntüsünü paylaş.

## Terminalden açma

Yeni `qualt-sis-main` kökünde:

```powershell
docker compose -f backend/compose.demo.yml up -d --force-recreate web worker scheduler
```

Tarayıcıda http://127.0.0.1:5180/ adresini aç. Aynı klasördeki `frontend/dist`
çıktısı ZIP'e eklenmiştir, yeniden npm kurulumuna gerek yoktur.

## Belirgin görsel değişiklikler

- Açık mavi zemin, koyu lacivert yeşili yan menü ve sıcak mavi seçili sayfa.
- Yenilenmiş QUALT campus üst çubuğu ve kapsül biçiminde sayfa araması.
- İki sütunlu, yeni karşılama paneline sahip giriş ekranı.
- Büyük kişisel karşılama başlığı, mavi tarih kartı ve yeni işlem kartları.
- Masaüstünde ajanda/işlemler ile duyuruların ayrı sütunlara yerleşmesi.
- Kampüs araçları alanı, profil kısayolu, mobil kartlar ve koyu temanın yeni renkleri.

Ana sayfada görünen dersler, duyurular ve başarı değerleri mevcut API'lerden gelir.
Yeni tasarım örnek istatistik, uydurma sayaç veya çevrimiçi kullanıcı göstergesi eklemez.

## Kontrol sonucu

21 otomatik test ve üretim derlemesi başarılı. Chromium'da dört rol için giriş ve
şifre sıfırlama ekranına geçiş, iki dil, iki tema, sayfa araması, cache kullanımı,
Yenile ile güncel veri alma, çıkışta cache/son ziyaretlerin temizlenmesi kontrol edildi.
1440px masaüstü ile 768px, 390px ve 320px görünüm kontrolleri geçti. Yeni renklerin
uygulandığı tarayıcıdaki hesaplanmış stillerden doğrulandı. JavaScript çalışma hatası
görülmedi. Tarayıcı kontrollerinde örnek API yanıtları kullanıldı.

Windows başlatıcısı bu Linux çalışma ortamında çalıştırılamadı. Gerçek Docker,
PostgreSQL ve Ollama entegrasyonu burada yeniden test edilmedi. Başlatıcı mevcut
projenin aynı Docker Compose komutlarını kullanır ve hata durumunda pencereyi açık tutar.

Kaynak kodu düzenlersen `frontend` içinde:

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
```

ZIP'teki derleme günceldir. GitHub'a commit/push/branch merge bu dosyayı indirmenle
otomatik gerçekleşmez. Önce görünümü doğrula, sonra değişiklikleri kendi dalında kaydet.
