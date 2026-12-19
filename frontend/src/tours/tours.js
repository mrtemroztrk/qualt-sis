// Page keys come from navigation.js. Only the Automation Center uses a query string.
const step = (page, title, text, target) => ({ page, title, text, target });
const tool = (id, title, text, target) => ({ ...step('automations', title, text, target), tool: id });

export function introduction(role) {
  const student = role === 'STUDENT';
  const admin = role === 'ADMIN';
  const manager = admin || role === 'HEAD';
  return [
    step('overview', 'QUALT’a hoş geldin',
      'Bu tur gerçek sayfalarda ilerler. Sağ ve sol oklarla gezebilir, Esc ile çıkabilirsin. Tur kendi başına hiçbir formu göndermez.', '.daily-hero, .teaching-brief, .grid'),
    step('announcements', 'Duyuruları ayırt et',
      'Resmî duyuruları Resmî sekmesinde, öğrencilerin paylaşımlarını Öğrenci topluluğunda bulabilirsin.', '.tabs'),
    student && step('registration', 'Dönemini planla',
      'Dönemi seç, zorunlu dersleri ve seçmeli ders sayısını kontrol et. Ders seçimin bölümünde kredi toplamını ve danışman kararını görebilirsin.', '.tour-plan'),
    student && step('schedule', 'Haftana göz at',
      'Bu program danışmanının son onayladığı derslerden oluşur. PDF ile yazdırabilir, takvim dosyasını kendi takvimine aktarabilirsin.'),
    !student && !admin && step('teaching', 'Şubelerini incele',
      'Dönem seçerek verdiğin dersleri bul. Şube üzerinden o derse kayıtlı öğrencilerin listesine ulaşabilirsin.'),
    !student && !admin && step('advisor', 'Kayıtları değerlendir',
      'Kayıt formları bölümünde danışmanı olduğun öğrencilerin ders seçimlerini incele. Düzeltme gerekiyorsa öğrenciye bir not bırakabilirsin.'),
    admin && step('users', 'Hesapları yönet',
      'Kullanıcıyı okul e-postasıyla tanımla. Hesabın rolü, bölüm bilgisi ve öğrenci için atanan danışman hangi işlemlere erişebileceğini belirler.'),
    manager && step('management', 'Akademik yapıyı kur',
      'Dersleri ve şubeleri kontrol et. Dönem planı, öğrencinin sınıfına göre alması gereken dersleri belirler.', '.tabs'),
    !admin && step('grades', student ? 'Notunu nasıl okuyabilirsin?' : 'Notları yayımla',
      student ? 'Ağırlık, bir sınavın ders notundaki payıdır. Yayımlandı durumundaki notlar açıklanmıştır. Beklemede henüz yayımlanmamış bir değerlendirmedir.'
        : 'Notları yönet ile şubeyi aç. Sınav ve proje ağırlıklarının toplamını %100 yapıp puanları kontrol et. Öğrenci yalnızca yayımlanan sonuçları görür.', student ? '.table-wrap' : '.toolbar'),
    step('automations', 'Otomasyonlarını bul',
      'Araçları arama kutusundan bulabilir, sık kullandıklarını yıldızla en üste sabitleyebilirsin. Şimdi birkaçını birlikte açalım.', '.center-heading'),
    student && tool('study', 'Çalışma saati seç', 'Sınav öncesi uygun saatlere bak. Konuyu incele, başka bir saat seç veya oturumu planına ekle.', '.study-suggestion'),
    !admin && tool('digest', 'Haftanın kalanını gör',
      'Yaklaşan etkinlikler zaman sırasıyla listelenir. Bir satırdaki düğmeyle o işlemin ayrıntılarına gidebilirsin.', '.card h2'),
    tool('progress', 'Notlardan program çıktılarına',
      'Hesaplama ayrıntılarını aç. Sınav puanının önce dersin öğrenim çıktısına (LO), ardından program çıktısına (PO) hangi ağırlıklarla yansıdığını incele.', 'details summary'),
    !admin && tool('revision', student ? 'Önce neye çalışmalısın?' : 'Sınıfın tekrar ihtiyacını gör',
      student ? 'Her sınavın altında ölçülecek konular var. Önce tekrar et etiketi, yayımlanan puanlarına göre hedefin altında kalan konuları gösterir.'
        : 'Yaklaşan sınav için her kazanımda kaç kişinin hedefin altında kaldığına bak. Ölçüm yapılmamış öğrenciler bu sayıya girmez.', '.auto-line'),
    manager && tool('matrix', 'Müfredattaki bağlantıları gör',
      'Bir dersin program çıktısıyla kesiştiği hücreyi seç. Sayı, o çıktıya bağlı öğrenim çıktılarının adedidir. Ayrıntıda ağırlıkları görebilirsin.', '.matrix-table'),
    admin && tool('runs', 'Çalışan görevleri kontrol et',
      'Her görevin son durumunu ve çalışma sıklığını incele. Şimdi çalıştır ve ardından Çalıştırmayı onayla seçilirse görev tüm uygun hesaplar için çalışır.', '.card .spread'),
    student && step('library', 'Çalışma odası ayır',
      'Oda ve tarihi seçip Müsaitliği kontrol et ile boş saatlere bak. Bir blok bir saat sürer. Yaklaşan rezervasyonlarını Rezervasyonlarım bölümünde yönetebilirsin.', 'form.toolbar'),
    admin && step('libraryAdmin', 'Rezervasyonları denetle',
      'Oda ve rezervasyonları incele. Bir öğrencinin erişimini kısıtladığında gelecekteki rezervasyonları iptal edilir. Kısıtlamayı sonradan kaldırabilirsin.'),
    step('feedback', 'Geri bildirim ve gizlilik',
      student ? 'Yeni geri bildirim ile alıcıyı ve kimlik tercihini seç. Tartışmaya açılması için senden ayrıca izin istenir. Sistem yöneticileri denetim amacıyla yazışmaları görebilir.'
        : 'Geri bildirimleri burada incele. Tartışmaya açılacak bir ileti için önce öğrencinin paylaşım şartları kabul edilmelidir.'),
    step('discussions', 'Tartışmaları keşfet',
      'Paylaşıma açılan başlıkları incele. Yorumların ve anket sonuçlarının görünürlüğü başlığın ayarlarına bağlıdır. Başka bir tura menüdeki Yardım ve kullanım turu düğmesinden geçebilirsin.'),
  ].filter(Boolean);
}

// These four identifiers and roles are also validated by the Django assistant tests.
export const tours = {
  course_registration: {
    title: 'Ders kaydı',
    roles: ['STUDENT'],
    steps: [
      step('registration', 'Dönem planını kontrol et', 'Akademik dönem ile dönemi seç. Zorunlu dersleri, seçmeli sayısını ve varsa tekrar etmen gereken dersleri incele.', '.tour-plan'),
      step('registration', 'Şubeleri karşılaştır', 'Açık şubeler altında ders saatlerini ve kontenjanı karşılaştır. Kayıt açıksa Ders ekle seçimi formuna ekler.', '.tour-sections'),
      step('registration', 'Danışmanına gönder', 'Ders seçimin altında kredi ve AKTS toplamlarını kontrol et. Taslak hazırsa Danışmana gönder ile gönder. Onaylı formu yeniden göndermen gerekmez.', '.tour-selection'),
      tool('advising', 'Kararı takip et', 'Kaydının durumunu ve danışman notunu buradan kontrol edebilirsin. İade edilen formu düzenleyip tekrar gönder.'),
    ],
  },
  library_booking: {
    title: 'Oda rezervasyonu',
    roles: ['STUDENT'],
    steps: [
      step('library', 'Kalan hakkına bak', 'Haftada en fazla 5, günde en fazla 2 saat ayırabilirsin. Rezervasyon haftası pazartesi 07.00’de başlar.', '.card h2'),
      step('library', 'Oda ve tarih seç', 'Çalışma odası listesinden odayı ve Tarih alanından günü seç. Müsaitliği kontrol et ile saatleri güncelle.', 'form.toolbar'),
      step('library', 'Bir saat ayır', 'Müsait yazan bir saati seç. Odadan ve saatten eminsen Onayla ile onayla. Bu işlem gerçek bir rezervasyon oluşturur.', '.slots button:not(:disabled)'),
      step('library', 'Rezervasyonunu yönet', 'Yaklaşan ile gelecek rezervasyonlarını gör. Vazgeçtiğinde Rezervasyonu iptal et ile odayı boşaltabilirsin.', '.tabs'),
    ],
  },
  create_learning_outcome: {
    title: 'Derse öğrenim çıktısı ekleme',
    roles: ['HEAD', 'ADMIN'],
    steps: [
      step('learningOutcomes', 'Dersi aç', 'Ders çıktıları sekmesinde dersi seç ve Dersi aç ile aç.', '.toolbar'),
      step('learningOutcomes', 'Ölçülebilir bir çıktı yaz', 'Öğrenim çıktısı ekle ile örneğin LO1 kodunu gir. Öğrencinin ders sonunda yapabileceği bir işi başlık ve açıklamayla belirt.', '.card .card h2'),
      step('learningOutcomes', 'Programla ilişkilendir', 'Kaydettiğin çıktıda Program çıktısı bağlantıları seçeneğini aç. İlgili program çıktılarına ağırlık gir ve Bağlantıları kaydet ile kaydet.', '.card .card .card h2'),
      tool('matrix', 'Bağlantıyı doğrula', 'İlgili dersin ve program çıktısının kesiştiği hücreyi seçerek tanımladığın bağlantıyı kontrol et.', '.matrix-table'),
    ],
  },
  link_exams_to_outcomes: {
    title: 'Sınav ve kazanım eşleştirme',
    roles: ['INSTRUCTOR', 'HEAD', 'ADMIN'],
    steps: [
      step('learningOutcomes', 'Şubeyi bul', 'Ders verdiğin şube için Ders şubesi matrisi bölümünü kullan. Yönetim yetkin varsa önce Şube matrisleri sekmesini aç.', '.tabs, .toolbar'),
      step('learningOutcomes', 'Dönemi ve şubeyi seç', 'Dönemi seç. Şubedeki Çıktı matrisini aç veya Yönetim matrisini aç düğmesiyle değerlendirme bileşenlerine ulaş.', '.toolbar'),
      step('learningOutcomes', 'Sınavın ölçtüğü çıktıları seç', 'İlgili sınav için Bileşen bağlantılarını düzenle ile her kazanımın göreli ağırlığını gir. Örneğin 60 ve 40 girersen ilk kazanım daha fazla ağırlık taşır.', '.card .card h2'),
    ],
  },
};
