// Page keys come from navigation.js. Only the Automation Center uses a query string.
//
// A step points at an element: `target` is a selector, usually a data-tour mark on the
// element itself (a Django test checks that every mark exists). Options:
//   tap      show the pointer pressing the element (the tour never presses anything itself)
//   tryIt    also move on when the user presses it; only for buttons that save nothing
//   form     the element is inside the form that the step before it opened
//   missing  text to show instead when the element is not on the page
//   roles    only for these roles
const step = (page, title, text, target, options = {}) =>
  ({ page, title, text, target, ...options, tap: !!(options.tap || options.tryIt) });
const tool = (id, title, text, target, options) => ({ ...step('automations', title, text, target, options), tool: id });
const mark = name => `[data-tour="${name}"]`;
const field = name => `label:has([name="${name}"])`;
const FORM_BUTTONS = '.form-actions';

export function introduction(role) {
  const student = role === 'STUDENT';
  const admin = role === 'ADMIN';
  const head = role === 'HEAD';
  const manager = admin || head;
  return [
    step('overview', 'QUALT’a hoş geldin',
      'Bu tur gerçek sayfalarda ilerler. Sağ ve sol oklarla gezebilir, Esc ile çıkabilirsin. Tur kendi başına hiçbir şeye basmaz.', '.daily-hero, .teaching-brief, .grid'),
    !head && step('announcements', 'Duyuruları ayırt et',
      'Okulun duyuruları Resmî sekmesinde, öğrencilerin paylaşımları Öğrenci topluluğu sekmesinde.', '.tabs'),
    student && step('registration', 'Dönemini planla',
      'Almak zorunda olduğun dersleri ve seçmeli sayısını burada görürsün. Seçimini aynı sayfadan danışmanına gönderirsin.', '.tour-plan', {
        missing: 'Dönem planın hazır olunca zorunlu derslerin burada görünür. Seçimini aynı sayfadan danışmanına gönderirsin.',
      }),
    student && step('schedule', 'Haftana göz at',
      'Danışmanının son onayladığı derslerden oluşur. PDF olarak indirebilir veya takvimine aktarabilirsin.', '.schedule-actions, .page-head'),
    !student && !admin && step('teaching', 'Şubelerini incele',
      'Verdiğin dersler burada. Satırdaki kişi ikonu kayıtlı öğrencilerin listesini açar.', '.list, .page-head'),
    !student && !admin && step('advisor', 'Kayıtları değerlendir',
      'Danışmanı olduğun öğrencilerin ders seçimlerini buradan onaylar veya bir notla geri gönderirsin.', '.card'),
    admin && step('users', 'Hesapları yönet',
      'Yeni hesapları tek tek veya Excel dosyasıyla toplu olarak buradan açarsın.', mark('create-account')),
    manager && step('management', 'Akademik yapıyı kur',
      'Ders, şube ve dönem planları bu sekmelerde. Dönem planı, her sınıfın alması gereken dersleri belirler.', '.tabs'),
    !admin && step('grades', student ? 'Notunu nasıl okuyabilirsin?' : 'Notları yayımla',
      student ? 'Ağırlık, bir sınavın ders notundaki payıdır. Beklemede yazan notlar henüz açıklanmamıştır.'
        : 'Notları yönet ile şubeyi açıp puanları girersin. Öğrenciler yalnızca yayımladığın notları görür.', student ? '.table-wrap, .page-head' : `${mark('manage-grades')}, .page-head`),
    admin && step('libraryAdmin', 'Rezervasyonları denetle',
      'Odalar, rezervasyonlar ve kısıtlamalar bu sekmelerde. Kısıtlanan öğrencinin gelecekteki rezervasyonları iptal edilir.', '.tabs'),
    step('automations', 'Otomasyonlarını bul',
      'Araçları arayabilir, sık kullandıklarını yıldızla en üste sabitleyebilirsin.', '.center-heading'),
    step('automations', 'Yardıma ihtiyacın olursa',
      'Adım adım diğer turları bu düğmeden açıp listeden seçebilirsin. Sayfadaki yıldızlı düğmeden asistana da sorabilirsin.', '.tour-launch', {
        missing: 'Menüyü açınca en alttaki Yardım ve kullanım turu düğmesinden diğer turları seçebilirsin. Sayfadaki yıldızlı düğmeden asistana da sorabilirsin.',
      }),
  ].filter(Boolean);
}

/** A closer look at the Automation Center tools of the role. */
export function automationTour(role) {
  const student = role === 'STUDENT';
  const admin = role === 'ADMIN';
  const manager = admin || role === 'HEAD';
  return [
    student && tool('study', 'Çalışma saati seç', 'Sınav öncesi uygun saatlere bak. Konuyu incele, başka bir saat seç veya oturumu planına ekle.', '.study-suggestion', {
        missing: 'Yaklaşan bir sınavın olunca önerilen çalışma saatleri burada çıkar.',
      }),
    !admin && tool('digest', 'Haftanın kalanını gör',
      'Yaklaşan etkinlikler zaman sırasıyla listelenir. Bir satırdaki düğmeyle o işlemin ayrıntılarına gidebilirsin.', '.card h2'),
    tool('progress', 'Notlardan program çıktılarına',
      'Hesaplama ayrıntılarını aç. Sınav puanının önce dersin öğrenim çıktısına (LO), ardından program çıktısına (PO) hangi ağırlıklarla yansıdığını incele.', 'details summary'),
    !admin && tool('revision', student ? 'Önce neye çalışmalısın?' : 'Sınıfın tekrar ihtiyacını gör',
      student ? 'Her sınavın altında ölçülecek konular var. Önce tekrar et etiketi, yayımlanan puanlarına göre hedefin altında kalan konuları gösterir.'
        : 'Yaklaşan sınav için her kazanımda kaç kişinin hedefin altında kaldığına bak. Ölçüm yapılmamış öğrenciler bu sayıya girmez.', '.auto-line', {
        missing: 'Yaklaşan sınav olunca tekrar edilecek konular burada listelenir.',
      }),
    manager && tool('matrix', 'Müfredattaki bağlantıları gör',
      'Bir dersin program çıktısıyla kesiştiği hücreyi seç. Sayı, o çıktıya bağlı öğrenim çıktılarının adedidir. Ayrıntıda ağırlıkları görebilirsin.', '.matrix-table'),
    admin && tool('runs', 'Çalışan görevleri kontrol et',
      'Her görevin son durumunu ve çalışma sıklığını incele. Şimdi çalıştır ve ardından Çalıştırmayı onayla seçilirse görev tüm uygun hesaplar için çalışır.', '.card .spread'),
  ].filter(Boolean);
}

// These identifiers and roles are also validated by the Django assistant tests.
export const tours = {
  course_registration: {
    title: 'Ders kaydı',
    roles: ['STUDENT'],
    steps: [
      step('registration', 'Dönem planını kontrol et', 'Zorunlu derslerin ve kaç seçmeli alacağın burada yazar. Ön koşulu eksik olan ders eklenemez.', '.tour-plan', {
        missing: 'Bu dönem için henüz bir dönem planın yok. Bölümün planı ekleyince burada görünür.',
      }),
      step('registration', 'Şubeleri karşılaştır', 'Alabileceğin şubeler burada. Gününe, saatine ve boş kontenjana bak.', '.tour-sections', {
        missing: 'Dönem planın olmadığı için gösterilecek şube yok.',
      }),
      step('registration', 'Dersi formuna ekle', 'Ders ekle, şubeyi formuna koyar ve sana bir yer ayırır.', mark('add-section') + ':not(:disabled)', {
        tap: true,
        missing: 'Şu an eklenebilecek ders yok. Kayıt kapalı, kontenjan dolu ya da dersler zaten formunda olabilir.',
      }),
      step('registration', 'Kredini kontrol et', 'Kredi ve AKTS toplamın başlığın altında. Yanlış eklediğin dersi satırındaki çöp kutusuyla çıkarabilirsin.', '.tour-selection', {
        missing: 'Henüz ders eklemedin. İlk dersi ekleyince seçimin burada görünür.',
      }),
      step('registration', 'Danışmanına gönder', 'Seçimin tamamsa Danışmana gönder ile onaya yolla. Senden bir kez daha onay istenir.', mark('submit-registration'), {
        tap: true,
        missing: 'Bu düğme yalnızca formun taslaksa veya geri gönderildiyse ve kayıt açıksa görünür. Onaylı formu yeniden göndermen gerekmez.',
      }),
      tool('advising', 'Kararı takip et', 'Formunun durumunu ve danışmanının notunu burada görürsün. Geri gönderilirse düzeltip yeniden yollarsın.', 'h1'),
    ],
  },
  library_booking: {
    title: 'Oda rezervasyonu',
    roles: ['STUDENT'],
    steps: [
      step('library', 'Kalan hakkına bak', 'Haftada en fazla 5, günde en fazla 2 saat ayırabilirsin. Hafta pazartesi 07.00’de başlar.', mark('library-allowance')),
      step('library', 'Oda ve tarih seç', 'Önce odayı, sonra günü seç.', 'form.toolbar', {
        missing: 'Şu an açık bir çalışma odası yok. Oda eklenince burada seçebilirsin.',
      }),
      step('library', 'Boş saatleri getir', 'Müsaitliği kontrol et, seçtiğin günün saatlerini listeler.', mark('check-availability'), {
        tryIt: true, missing: 'Oda olmadığı için kontrol edilecek saat yok.',
      }),
      step('library', 'Bir saat ayır', 'Boş bir saate basınca onay istenir. Onayladığında oda gerçekten senin adına ayrılır.', '.slots button:not(:disabled)', {
        tap: true, missing: 'Bu günde boş saat yok. Başka bir gün veya oda dene.',
      }),
      step('library', 'Rezervasyonunu yönet', 'Yaklaşan rezervasyonların burada. Gelemeyeceksen iptal et ki oda başkasına kalsın.', mark('my-reservations')),
    ],
  },
  enter_grades: {
    title: 'Not girme ve yayımlama',
    roles: ['INSTRUCTOR', 'HEAD'],
    steps: [
      step('grades', 'Şubeni aç', 'Not gireceğin şubede Notları yönet düğmesine bas.', mark('manage-grades'), {
        tryIt: true, missing: 'Şube zaten açıksa İleri ile devam et. Açık değilse bu dönem verdiğin bir şube yok demektir.',
      }),
      step('grades', 'Sınavını ekle', 'Her sınav veya proje bir bileşendir. Bileşen ekle ile formu aç.', mark('add-component'), {
        tryIt: true, missing: 'Önce Notları yönet ile bir şube açman gerekiyor.',
      }),
      step('grades', 'Türünü ve adını yaz', 'Türü seç, sonra öğrencinin göreceği adı yaz. Örneğin Vize.', field('name'), { form: true }),
      step('grades', 'Ağırlığını belirle', 'Ders notundaki payıdır. Vize için 40 yazarsan notun %40’ını oluşturur.', field('weight'), { form: true }),
      step('grades', 'Bileşeni kaydet', 'Kaydet ile eklersin. Sadece deniyorsan Vazgeç’e bas.', FORM_BUTTONS, { form: true }),
      step('grades', 'Puanları gir', 'Not gir, öğrenci listesini açar. Bir kutuyu boş bırakıp kaydedersen o öğrencinin notu silinir.', mark('enter-grades'), {
        tap: true, missing: 'Bir bileşen ekleyince Not gir düğmesi satırında görünür.',
      }),
      step('grades', 'Ya da Excel ile yükle', 'İndirme ikonuyla şablonu al, Excel’de doldur, CSV içe aktar ile geri yükle.', mark('import-grades'), {
        tap: true, missing: 'Bir bileşen ekleyince CSV içe aktar düğmesi satırında görünür.',
      }),
      step('grades', 'Ağırlıkları tamamla', 'Yayımlayabilmek için toplam ağırlık tam %100 olmalı.', mark('weight-total'), {
        missing: 'Şube açıkken toplam ağırlık sağ üstte görünür. Yayımlamak için %100 olmalı.',
      }),
      step('grades', 'Öğrencilere duyur', 'Yayımla’ya bastığında öğrenciler bu bileşenin notlarını hemen görür.', mark('publish-grades'), {
        tap: true, missing: 'Yayımla düğmesi, henüz yayımlanmamış bir bileşenin satırında görünür.',
      }),
    ],
  },
  create_learning_outcome: {
    title: 'Derse öğrenim çıktısı ekleme',
    roles: ['HEAD', 'ADMIN'],
    steps: [
      step('learningOutcomes', 'Ders çıktıları sekmesini aç', 'Bir dersin öğrenim çıktıları bu sekmede durur.', mark('tab-outcomes'), { tryIt: true }),
      step('learningOutcomes', 'Dersi seç', 'Listeden dersi seç.', field('course'), {
        missing: 'Önce Ders çıktıları sekmesini aç. Listede ders yoksa filtreleri temizle.',
      }),
      step('learningOutcomes', 'Dersi aç', 'Dersi aç, seçtiğin dersin çıktılarını getirir.', mark('open-course'), {
        tryIt: true, missing: 'Açılacak ders yok. Önce listeden bir ders seçilebilmeli.',
      }),
      step('learningOutcomes', 'Yeni çıktı başlat', 'Öğrenim çıktısı ekle ile formu aç.', mark('add-outcome'), {
        tryIt: true, missing: 'Bu düğme bir ders açıkken görünür.',
      }),
      step('learningOutcomes', 'Kısa bir kod ver', 'Her çıktının bir kodu olur. İlki için LO1 yaz.', field('code'), { form: true }),
      step('learningOutcomes', 'Başlığı yaz', 'Öğrencinin ders sonunda yapabileceği işi yaz. Örneğin: Basit programlar yazar.', field('title'), { form: true }),
      step('learningOutcomes', 'Biraz açıkla', 'Çıktının neyi kapsadığını bir iki cümleyle anlat.', field('description'), { form: true }),
      step('learningOutcomes', 'Çıktıyı kaydet', 'Kaydet ile eklersin. Sadece deniyorsan Vazgeç’e bas.', FORM_BUTTONS, { form: true }),
      step('learningOutcomes', 'Programla ilişkilendir', 'Zincir ikonu, bu çıktının hangi program çıktısına katkı verdiğini ve ağırlığını sorar.', mark('program-links'), {
        tap: true, missing: 'Bu derste henüz çıktı yok. Bir çıktı ekleyince satırında zincir ikonu görünür.',
      }),
      tool('matrix', 'Bağlantıyı doğrula', 'Dersin ve program çıktısının kesiştiği hücrede bağlantını görürsün. Hücreye basınca ağırlıklar açılır.', '.matrix-table', {
        missing: 'Henüz gösterilecek bağlantı yok. Bir çıktıyı programa bağlayınca burada görünür.',
      }),
    ],
  },
  link_exams_to_outcomes: {
    title: 'Sınav ve kazanım eşleştirme',
    roles: ['INSTRUCTOR', 'HEAD', 'ADMIN'],
    steps: [
      step('learningOutcomes', 'Şube matrisleri sekmesini aç', 'Sınavlar ile öğrenim çıktıları şube bazında eşleştirilir.', mark('tab-matrices'), {
        tryIt: true, roles: ['HEAD', 'ADMIN'],
      }),
      step('learningOutcomes', 'Dönemi seç', 'Şubenin bulunduğu dönemi seç.', field('term'), {
        missing: 'Dönem listesi görünmüyorsa Şube matrisleri sekmesinin açık olduğundan emin ol.',
      }),
      step('learningOutcomes', 'Şubenin matrisini aç', 'Bağlamak istediğin sınavın şubesini aç.', mark('open-matrix'), {
        tryIt: true, missing: 'Matris zaten açıksa İleri ile devam et. Değilse bu dönemde açabileceğin şube yok.',
      }),
      step('learningOutcomes', 'Sınavı seç', 'Sınavın satırındaki zincir ikonuna bas.', mark('component-links'), {
        tryIt: true, missing: 'Bu şubede henüz sınav yok. Önce öğretim elemanı Notlar sayfasından bir bileşen eklemeli.',
      }),
      step('learningOutcomes', 'Ağırlıkları gir', 'Sınavın ölçtüğü çıktılara ağırlık ver, ölçmediklerini boş bırak. 60 ve 40 girersen ilki daha çok etkiler.', '.form-grid', { form: true }),
      step('learningOutcomes', 'Eşleştirmeyi kaydet', 'Kaydet ile uygularsın. Sadece deniyorsan Vazgeç’e bas.', FORM_BUTTONS, { form: true }),
      step('learningOutcomes', 'Sonucu gör', 'Kaydettiğin bağlantılar sınavın altında yazar. Notlar yayımlandıkça çıktı puanları buna göre hesaplanır.', `.list:has(${mark('component-links')})`, {
        missing: 'Sınav eklenip bağlanınca bağlantılar burada görünür.',
      }),
    ],
  },
  create_accounts: {
    title: 'Hesap açma',
    roles: ['ADMIN'],
    steps: [
      step('users', 'Tek hesap başlat', 'Bir kişi ekleyeceksen Hesap oluştur ile formu aç.', mark('create-account'), { tryIt: true }),
      step('users', 'Okul e-postasını yaz', 'Kişi bu adresle giriş yapar. Geçici şifresi de buraya gider.', field('email'), { form: true }),
      step('users', 'Rolünü seç', 'Rol, kişinin hangi sayfaları göreceğini belirler. Öğrenci alanları yalnızca Öğrenci seçiliyken çıkar.', field('role'), { form: true }),
      step('users', 'Hesabı kaydet', 'Hesap oluştur ile kaydedersin. Sadece deniyorsan Vazgeç’e bas.', FORM_BUTTONS, { form: true }),
      step('users', 'Çok kişi için şablonu indir', 'Toplu eklemede önce bu Excel şablonunu indir ve her satıra bir kişi yaz. En fazla 500 satır olabilir.', mark('import-template'), { tap: true }),
      step('users', 'Dosyanı yükle', 'Dosyayı seçince satırlar kontrol edilir. Sen son düğmeye basana kadar hiçbir hesap açılmaz.', mark('import-file'), { tap: true }),
      step('users', 'Sonradan değiştir', 'Bölüm, danışman veya sınıf değişirse hesabı kayıt numarasıyla buradan bul.', mark('find-account')),
    ],
  },
};
