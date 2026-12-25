# QUALT — Cache sistemi

Bu sürümde React API istemcisine kullanıcı oturumuna özel, bellekte çalışan bir
JSON yanıt önbelleği eklendi. Ek servis, Redis kurulumu veya veritabanı değişikliği
gerekmez. Backend'deki mevcut Redis/Celery sistemi arka plan işlerini yürütmeye devam eder.

## Hangi veriler saklanıyor?

| Veri | Geçerlilik |
| --- | --- |
| Bölüm listeleri ve bölüm detayları | 60 saniye |
| Akademik dönemler | 60 saniye |
| Yönetim ekranındaki ders tanımları ve dönem planları | 60 saniye |
| Program çıktıları | 60 saniye |
| Yönetimdeki ders öğrenme çıktısı tanımları | 60 saniye |
| Resmî/öğrenci duyuruları ve kullanıcının kendi duyuruları | 15 saniye |

Notlar, öğrenci başarı hesaplamaları, ders kontenjanları/şubeleri, ders kayıtları,
danışman kararları, haftalık program, kütüphane uygunluğu ve rezervasyonları,
geri bildirimler, bildirimler, otomasyonlar, kullanıcı hesabı, sohbet ve dosya
indirmeleri önbelleğe alınmaz. Yeni veya tanınmayan API adresleri de varsayılan
olarak sunucudan okunur.

Süre dolduğunda bir sonraki istekte güncel veri alınır. Süre dolması açık ekranı
kendiliğinden yenilemez. Başka kullanıcıların değişiklikleri, sonraki okumada
en fazla yukarıdaki geçerlilik süresi boyunca eski görünebilir. Hemen güncellemek
için üstteki Yenile düğmesi kullanılabilir veya sol menüde açık olan sayfaya tekrar tıklanabilir; mevcut sayfa yenileme
işlemi önbelleği de temizler. Tarayıcı yenilemesi de belleği sıfırlar ve mevcut
uygulama davranışı gereği yeniden giriş gerektirir.

## Nasıl çalışır?

- Aynı oturumda önbelleğe alınan bir API adresi tekrar istenirse geçerli yanıt bellekten gelir.
- Aynı anda yapılan aynı okuma istekleri tek ağ isteğini paylaşır.
- URL sorgu parametreleri anahtara dahildir; sayfalar ve filtreler karışmaz.
- POST, PUT, PATCH ve DELETE işlemlerinden önce ve sonra tüm yanıt önbelleği temizlenir.
  Hatalı veya zaman aşımına uğrayan yazmalarda da temizlenir; sunucu değişikliği
  yanıt ulaşmadan tamamlamış olabilir.
- Giriş, çıkış ve oturum değişiklikleri önbelleği temizler. Geç biten eski oturum
  istekleri yeni oturumun önbelleğine veri ekleyemez.
- Veri değişikliği sürerken başlamış bir okuma eski yanıtla bitiyorsa bir defa
  yeniden okunur. Sürekli değişiklik varsa kullanıcıdan yenilemesi istenir.
- Hatalı yanıtlar saklanmaz. Döndürülen nesneler kopyalanır; bir bileşen başka
  bileşenin önbellekteki verisini değiştiremez.
- En fazla 100 yanıt tutulur. Tek bir yanıtın JSON metni 256 Ki karakterden büyükse
  saklanmaz. Dolu önbellekte en uzun süredir kullanılmayan yanıt çıkarılır.
- API yanıtları localStorage/sessionStorage veya diske yazılmaz. Mevcut tema,
  dil, e-posta hatırlama ve favori tercihlerinin saklama davranışı korunur.

## Dosyalar

- `frontend/src/api/cache.js`: süreler, eşzamanlı istek paylaşımı, temizleme ve bellek sınırı.
- `frontend/src/api/client.js`: mevcut `request()` çağrılarına otomatik entegrasyon.
- `frontend/src/api/session.js`: oturum değişikliğinde temizleme.
- `frontend/src/context/PageContext.jsx`: sayfa yeniden yüklenirken temizleme.
- `frontend/src/context/AppStateContext.jsx`: dönemlerin süresiz saklanması yerine API cache kullanımı.
- `frontend/tests/`: önbellek ve gerçek API istemcisi için otomatik testler.

## Çalıştırma ve doğrulama

Mevcut proje kurulumu için `docs/DEMO.md` adımlarını izleyin. Cache sistemi otomatik
devrededir. Node.js 20.6 veya üzeri ile `frontend` klasöründe:

```bash
npm ci
npm test
npm run build
```

Bu birleşik pakette 16 cache/API istemcisi testi ve 5 sayfa arama testi ile üretim derlemesi başarıyla
çalıştırılmıştır. Testler ağ yanıtlarını taklit eder; backend entegrasyon testleri
ve gerçek PostgreSQL/Ollama servisleri bu değişiklik sırasında çalıştırılmamıştır.
ZIP, güncel `frontend/dist` derlemesini içerir; `node_modules` içermez.

Tarayıcıda kontrol: Geliştirici araçlarında Network/Fetch-XHR bölümünü açın.
Ders kataloğuna girip başka bir sayfaya, ardından 60 saniye içinde kataloğa dönün.
Dönem isteğinin tekrar gitmediğini görebilirsiniz; kontenjan içeren şube isteği
her seferinde gitmeye devam eder. Bir bölüm veya duyuru değiştirdikten sonra
ilgili listelerin sunucudan yeniden alındığını kontrol edin.

Başka ekip üyelerinin değişikliklerini birleştirmek için uygulama dosyaları dışında
veritabanı aktarımı veya migration gerekmez. `frontend/dist` derleme çıktısıdır;
Git'e kaynak dosyalar ve testler eklenir, derleme kurulumda tekrar oluşturulur.
