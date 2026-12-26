# QUALT — Birleştirilmiş tasarım

Bu paketin son revizyonu için `docs/LACIVERT_SURUM_TR.md` adımlarını kullan.

Bu son pakette arkadaşlarının `qualt-sis-main (6).zip` sürümü, cache sistemi ve
arayüz geliştirmeleri bir aradadır. Bu, hazırlanmış kaynak kodların birleştirilmesidir.
GitHub'da otomatik branch merge veya push yapılmamıştır.

## Tasarım ve kullanım ayrıntıları

- Açık mavi zemin, koyu lacivert yan menü, mavi vurgular, açık/koyu tema, belirgin seçili sayfa ve kullanıcı kartı.
- Menü içinde bağımsız kaydırma, mobil menü ve Esc ile kapatma.
- Üst çubukta sayfa araması. Ctrl+K / Cmd+K ile açılır, oklar ve Enter ile kullanılır.
  Türkçe karakterler olmadan da arama yapılabilir. Yalnızca izin verilen sayfalar listelenir.
- Karşılama alanı, İstanbul saatine göre güncellenen tarih ve role özel kısayollar.
- Son ziyaret edilen dört sayfaya hızlı dönüş. Yalnızca sayfa kimlikleri oturum
  belleğinde tutulur. Çıkışta temizlenir, başka kullanıcıya aktarılmaz.
- Veriler yüklenirken gerçek bilgilerin yerine geçmeyen görsel iskeletler.
- Kısa sayfa geçişleri, klavye odağı ve belirgin hover durumları. Hareket azaltma
  tercihi açıkken yeni animasyonlar devre dışı kalır.
- Üstteki Yenile düğmesi cache'i temizleyerek sayfayı güncel verilerle yükler.

Notlar, ders kontenjanları ve rezervasyon uygunluğu gibi canlı veriler API'den
alınmaya devam eder. Ayrıntılar `docs/CACHE_TR.md` dosyasındadır.

Bu görsel revizyonu açmak için `docs/YENI_TASARIMI_AC_TR.md` dosyasını kullan.
Cache ayrıntıları için `docs/BIRLESIK_SURUM_TR.md` de geçerlidir.
