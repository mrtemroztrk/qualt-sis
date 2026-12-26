# QUALT — Cache ve tasarım birleşik sürüm

Bu paketin yeni görsel revizyonunu başlatmak için `BASLAT.cmd` veya
`docs/YENI_TASARIMI_AC_TR.md` adımlarını kullan.

Bu paket arkadaşlarının son gönderdiği `qualt-sis-main (6).zip` üzerine hazırlanmıştır.
Cache sistemi, yeni tasarım, sayfa araması, son ziyaret edilen sayfalar ve yüklenme
iskeletleri aynı projededir. Backend kaynakları ve veritabanı şeması değiştirilmemiştir.
Bu paket GitHub'da bir merge işleminin yapıldığını göstermez. GitHub'a yükleme ayrı adımdır.

## Çalışan projeyi güncelleme — Windows

1. ZIP'i ayrı bir klasöre çıkart. İçindeki `qualt-sis-main` klasörünü aç.
2. Buradaki `frontend` ve `docs` klasörlerini kopyala.
3. Bunları, daha önce Docker ile çalıştırdığın gerçek proje köküne yapıştır.
   O kökte `backend`, `frontend`, `docs` bulunmalıdır. Aynı dosyaları değiştir,
   diğer dosyaları veya klasörleri silme. `frontend` içine bir `frontend` daha koyma.
4. ZIP hazır `frontend/dist` derlemesini içerir. Docker aynı proje klasörünü
   kullanıyorsa tarayıcıda `http://127.0.0.1:5180` adresini Ctrl+F5 ile yenile.
   Mevcut uygulama davranışı gereği yeniden giriş gerekebilir.
5. Gerekirse gerçek proje kökünde aşağıdaki komutu çalıştır:

```powershell
docker compose -f backend/compose.demo.yml restart web
```

Migration veya demo verilerini yeniden oluşturma komutu gerekmez. Cache otomatik
çalışır. Ek Redis ya da başka bir cache servisi kurman gerekmez.

Tam ZIP'i başka bir klasörde çalıştırmayı seçersen yeni `qualt-sis-main` kökünde
şu komutla web/worker/scheduler bağlarını yeni klasöre taşıyabilirsin:

```powershell
docker compose -f backend/compose.demo.yml up -d --force-recreate web worker scheduler
```

Mevcut demo veritabanı birimi silinmez. Eski klasöründeki kişisel değişiklikler yeni
klasöre kendiliğinden taşınmaz. Sıfır kurulum için `docs/DEMO.md` adımlarını izle.

## Test ve kaynak koddan derleme

`frontend` klasöründe Node.js 20.6+ ile:

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
```

Yalnızca belirli testleri çalıştırmak için:

```powershell
npm.cmd run test:cache
npm.cmd run test:search
```

Kaynak kodu değiştirdikten sonra `npm.cmd run build` ile derlemeyi güncelle.
Site `frontend/dist` klasörünü sunar.

## Cache'i gözlemleme

Tarayıcı geliştirici araçlarının Network bölümünü aç. Ana sayfadan Duyurular'a
geçip 15 saniye içinde ana sayfaya dön. Ana sayfanın aynı duyuru isteği cache'den
karşılanır. Üstteki Yenile düğmesine basınca cache temizlenir, istek yeniden gider.
Notlar, kontenjanlar, rezervasyon uygunluğu ve bildirimler önbelleğe alınmaz.

## Git ve commit'ler

ZIP çıkartmak Git deposu oluşturmaz. Commit işlemleri `.git` klasörü bulunan,
GitHub'daki doğru projeye bağlı çalışma kopyanda yapılır. Mevcut çalışan klasörün
Git deposu değilse onu doğrudan commit etmeye çalışmak yerine doğru depo klonuna
bu değişiklikleri uygula. Önce `git status` ve `git diff` ile değişiklikleri kontrol et.
İlgisiz çalışmaları bu commit'lere ekleme.

Değişiklikleri örneğin şu anlamlı gruplarda kaydedebilirsin:

| Grup | Örnek commit mesajı |
| --- | --- |
| Cache, oturum temizleme, API bağlantısı | `feat(cache): integrate session-scoped response caching` |
| Sayfa araması ve klavye kullanımı | `feat(ui): add role-aware keyboard page search` |
| Üst çubuk, yan menü ve mobil düzen | `feat(ui): refresh responsive workspace navigation` |
| Ana sayfa ve son ziyaretler | `feat(ui): personalise dashboard and recent-page shortcuts` |
| Yüklenme iskeletleri | `feat(ui): add accessible loading placeholders` |
| Testler ve kullanım belgeleri | `test: cover cache lifecycle and page search` |

Ortak dosyalarda birden fazla gruba ait değişiklikler bulunur. Örneğin
`AppStateContext.jsx` hem cache hem son ziyaretleri içerir. Böyle durumlarda
`git add -p` ile ilgili satır bloklarını seçmek veya bu iki grubu tek commit'te
birleştirmek gerekir. Aynı dosyanın tamamını farklı commit'lere tekrar eklemek
ayrı katkılar oluşturmaz. `node_modules` ve `dist` klasörlerini commit etme.

Bu ZIP hazır veya başka kimlikle atılmış commit içermez. Commit'ler kendi Git
kimliğinle kaydedilir. Doğru dal/depo, yazar e-postası ve birleştirme biçimi GitHub
katkı görünümünü etkiler. Uygulamayı doğruladıktan sonra doğru repo ve branch
üzerinden yükleyip merge adımına geçebilirsin.

## Bu pakette doğrulananlar

- 16 cache/API, 5 sayfa arama ve 4 etkinlik özeti testi: toplam 25 test başarılı.
- Üretim derlemesi başarılı. ZIP derlenmiş `frontend/dist` çıktısını içerir.
- Chromium'da STUDENT, INSTRUCTOR, HEAD ve ADMIN rolleri örnek API yanıtlarıyla
  kontrol edildi. 1440px masaüstü ile 390px ve 320px mobil genişlikleri, iki dil,
  iki tema, sayfa araması, klavye, mobil menü, sayfa yenileme ve yatay taşma
  kontrolü geçti. JavaScript çalışma hatası görülmedi.
- Her rolde ana sayfaya geri dönüşte duyuru isteğinin cache'den karşılandığı,
  Yenile düğmesiyle sunucudan tekrar alındığı gözlemlendi.
- Son ziyaretler doğru sayfaya yönlenir. Çıkış ve farklı kullanıcıyla giriş
  sonrasında hem cache hem son ziyaretler temizlenir.
- Backend dosyaları yüklenen son ZIP ile aynı bırakıldı. Gerçek PostgreSQL/Ollama
  servisleriyle entegrasyon testi bu çalışma ortamında yapılmadı.
