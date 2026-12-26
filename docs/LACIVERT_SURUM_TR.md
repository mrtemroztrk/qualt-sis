# QUALT — Lacivert tasarım ve kullanım güncellemesi

Bu paket, daha önce açtığımız birleşik proje üzerindeki yeni revizyondur. Backend
ve cache uygulaması korunur. Arka planın ve arayüzün yeşil tonları lacivert/mavi
olarak düzenlenmiştir. Mevcut açık/koyu tema seçimi korunur.

## Yeni sürümü açma

1. ZIP'i yeni bir klasöre tamamen çıkart.
2. İçindeki `qualt-sis-main` klasörüne gir. Burada `backend`, `frontend`, `docs`
   ve `BASLAT.cmd` bulunmalıdır.
3. Docker Desktop açık ve hazır olsun.
4. Klasörün adres çubuğuna `powershell` yazıp Enter'a bas.
5. Aşağıdaki komutu çalıştır:

```powershell
.\BASLAT.cmd
```

Dış klasördeysen önce içindeki `qualt-sis-main` klasörüne geçmelisin:

```powershell
cd .\qualt-sis-main
.\BASLAT.cmd
```

Başlatıcı, kendi bulunduğu klasörü Docker'a bağlar. Site hazır olunca
http://127.0.0.1:5180/ adresini açar. Mevcut yerel demo veritabanını silmez veya
seed komutlarını tekrar çalıştırmaz. Üretim derlemesi ZIP'tedir.

Öğrenci demo hesabı: `demo.student@obs.test`
Şifre: `DemoPass123!`

Eski tasarım görünürse Ctrl+F5 ile yenile. Başlatıcıyı eski proje klasöründen
çalıştırırsan eski dosyaları açmış olursun. Başlatıcının terminalde gösterdiği
klasörün bu yeni pakete ait olduğunu kontrol et.

## Giriş ekranında değişenler

- Daha kompakt iki sütun ve gereksiz büyük boşlukların azaltılması.
- Uzun tanıtım sloganı yerine akademik işlemler, planlama ve iletişimin kısa açıklaması.
- E-posta/parola alanlarına doğru bağlanan etiketler ve alan içine yerleşen parola görünürlük düğmesi.
- Caps Lock uyarısı, giriş sırasında yüklenme geri bildirimi ve tekrarlı gönderim engeli.
- Hatalı giriş sonrasında parolanın yeniden yazılmak zorunda bırakılmaması.
  Parola yalnızca formun belleğindedir, kalıcı depolamaya yazılmaz.
- Alanlar düzenlenince eski hata mesajının temizlenmesi. E-posta hatırlama seçeneği devam eder.

## Girişten sonraki kullanım

İşlem kartları daha kompakt hâle getirildi. Öğrenci ana sayfasına dört canlı özet
kısayolu eklendi. Yeni ağ isteği gerekmez; mevcut cevaplardan hesaplanır:

| Kart | Veri ve yönlendirme |
| --- | --- |
| Dersler | Önümüzdeki 7 günlük ajandadaki ders etkinlikleri. Haftalık programa açılır. |
| Sınavlar | Aynı ajandadaki sınav etkinlikleri. Sınav takvimine açılır. |
| Çalışma oturumları | Kaydedilen çalışma blokları. Çalışma planına açılır. |
| İncelenecekler | Geçerli yayımlanmış puanı hedefin altında kalan program çıktıları. Başarı ekranına açılır. |

Puan bulunmadığında başarısızlık sayısı uydurulmaz, `—` ve açıklama gösterilir.
Bu kartlar öğrencinin mevcut API yetkilerini kullanır. Öğretim elemanı, bölüm
başkanı ve yöneticinin kendi rolüne ait kısayolları/ekranları korunur.

Cache süreleri, yazma sonrası temizleme, Yenile düğmesi ve çıkışta temizleme
kuralları değişmemiştir. Ayrıntılar `docs/CACHE_TR.md` dosyasındadır.

## Kontroller

- 25 otomatik test geçti: 16 cache/API, 5 sayfa arama, 4 etkinlik özeti testi.
- Üretim derlemesi başarılı.
- Dört rol, iki dil, iki tema, 1440px masaüstü ve 768/390/320px görünümler örnek
  API yanıtlarıyla Chromium'da kontrol edildi. Yatay taşma veya JavaScript hatası görülmedi.
- Hatalı giriş, parolanın korunması, hatanın temizlenmesi, Caps Lock, parola
  göster/gizle, bekleyen girişin devre dışı düğmesi ve şifre sıfırlama ekranına
  geçiş kontrol edildi.
- Lacivert renkler hesaplanmış CSS değerlerinden doğrulandı. Öğrencinin sınav
  özetine basınca sınav takviminin açıldığı kontrol edildi.
- Cache'in aynı isteği tekrar göndermediği, Yenile ile güncel veri aldığı ve
  farklı kullanıcıyla girişte cache/son ziyaretlerin temizlendiği doğrulandı.

Tarayıcı kontrolleri örnek API yanıtları kullanır. Gerçek PostgreSQL/Ollama ve
Windows başlatıcısı bu Linux çalışma ortamında yeniden çalıştırılmamıştır.
Başlatıcı önceki sürümdeki aynı Docker Compose komutlarını kullanır.

Kaynak koddan kontrol için `frontend` klasöründe:

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
```

Bu paket GitHub'da otomatik commit, push veya branch merge yapmaz. Git işlemlerine
geçmeden önce yeni görünümü çalıştırıp doğrula.
