# Automation Center kod haritası

Uygulamada **General → Automation Center** yolunu açın. Açılan kartın adını aşağıdaki tabloda bulun. Her satırdaki bağlantılar doğrudan ilgili dosyaya gider.

- [Kartlar ve rol eşleştirmesi](../../frontend/src/pages/automations/registry.js) hangi kullanıcının hangi aracı göreceğini belirler. [Merkez](../../frontend/src/pages/automations/AutomationCenter.jsx) aramayı, favorileri ve seçili ekranı yönetir. Favoriler bu tarayıcıda kullanıcı kimliğine göre tutulur.
- [API yolları](urls.py) isteklerin hangi Django fonksiyonuna gittiğini gösterir. Her özellikte `views.py` isteği karşılar ve erişimi sınırlar. `services.py` iş kuralını uygular. Ekranda bir kartı gizlemek tek başına yetki kontrolü sağlamaz.
- [Zamanlama](jobs.py) arka planda çalışacak görevleri ve sıklıklarını belirler. [Modeller](models.py) ve [migration dosyaları](migrations/) tek Django uygulamasında kalır.

## Ekrandan koda

API yollarının tamamı `/api/automations/` ile başlar. Önce ekrana, sonra API'ye, kurala ve teste bakın.

| Ekran | React | Django API | İş kuralı | Test |
| --- | --- | --- | --- | --- |
| Inbox | [Inbox.jsx](../../frontend/src/pages/automations/notifications/inbox/Inbox.jsx) | [`inbox/`](notifications/inbox/views.py) | [Kişisel mesajlar ve tekrarlı bildirim kontrolü](notifications/inbox/services.py) | [Test](tests/test_academic.py) |
| Weekly digest | [Digest.jsx](../../frontend/src/pages/automations/notifications/weekly_digest/Digest.jsx) | [`digest/`](notifications/weekly_digest/views.py) | [Hafta sonuna kadar kalan işler ve pazartesi bildirimi](notifications/weekly_digest/services.py) | [Test](notifications/weekly_digest/tests.py) |
| My progress / Student progress | [Progress.jsx](../../frontend/src/pages/automations/academic/early_warning/Progress.jsx) | [`progress/`](academic/early_warning/views.py) | [Yayımlanan ölçümlerden risk ve puan değişimi](academic/early_warning/services.py) | [Test](tests/test_academic.py) |
| Revision plan / Class revision | [Revision.jsx](../../frontend/src/pages/automations/academic/revision_planner/Revision.jsx) | [`revision/`](academic/revision_planner/views.py) | [Yaklaşan sınavlarda tekrar edilecek kazanımlar](academic/revision_planner/services.py) | [Test](academic/revision_planner/tests.py) |
| Exam calendar | [ExamCalendar.jsx](../../frontend/src/pages/automations/planning/exam_calendar/ExamCalendar.jsx) | [`calendar/`](planning/exam_calendar/views.py) | [Kişisel takvim ve çakışan sınavlar](planning/exam_calendar/services.py) | [Test](planning/exam_calendar/tests.py) |
| Registration status / Pending reviews | [Advising.jsx](../../frontend/src/pages/automations/planning/registration_tracker/Advising.jsx) | [`advising/`](planning/registration_tracker/views.py) | [Danışman onayı ve bekleyen kayıtlar](planning/registration_tracker/services.py) | [Test](planning/registration_tracker/tests.py) |
| Waitlist | [Waitlist.jsx](../../frontend/src/pages/automations/planning/waitlist/Waitlist.jsx) | [`waitlist/`](planning/waitlist/views.py) | [Sıradaki uygun öğrenciye süreli teklif](planning/waitlist/services.py) | [Test](planning/waitlist/tests.py) |
| Schedule an exam | [ExamSchedule.jsx](../../frontend/src/pages/automations/planning/exam_conflicts/ExamSchedule.jsx) | [`exams/<id>/`](planning/exam_conflicts/views.py) | [Kayıt öncesinde öğrenci ve hoca çakışma kontrolü](planning/exam_conflicts/services.py) | [Test](planning/exam_calendar/tests.py) |
| Import a syllabus | [Syllabus.jsx](../../frontend/src/pages/automations/teaching/syllabus_import/Syllabus.jsx) | [`sections/<id>/syllabus/preview/`](teaching/syllabus_import/views.py) | [PDF önizlemesi ve kullanıcı onayı](teaching/syllabus_import/services.py) | [Test](tests/test_academic.py) |
| Section reports / Weeks and exams | [Sections.jsx](../../frontend/src/pages/automations/quality/accreditation_reports/Sections.jsx) | [`sections/<id>/`](quality/accreditation_reports/views.py) | [Şube bazında rapor veya haftalık içerik](quality/accreditation_reports/services.py) | [Test](tests/test_academic.py) |
| Curriculum matrix | [Matrix.jsx](../../frontend/src/pages/automations/quality/curriculum_matrix/Matrix.jsx) | [`matrix/`](quality/curriculum_matrix/views.py) | [Ders ve program çıktısı bağlantılarının kapsamı](quality/curriculum_matrix/services.py) | [Test](quality/curriculum_matrix/tests.py) |
| Department checks | [Policies.jsx](../../frontend/src/pages/automations/quality/academic_checks/Policies.jsx) | [`policies/`](quality/academic_checks/views.py) | [Bölüm eşikleri, eksik eşlemeler ve ölçümler](quality/academic_checks/services.py) | [Test](tests/test_academic.py) |
| Run history | [History.jsx](../../frontend/src/pages/automations/operations/history/History.jsx) | [`runs/`](operations/history/views.py) | [ADMIN görev geçmişi ve elle çalıştırma](operations/history/services.py) | [Test](operations/history/tests.py) |

[Şube seçimi](../../frontend/src/pages/automations/quality/accreditation_reports/Sections.jsx) sınav planlama, PDF aktarımı ve ders raporları için ortaktır. Seçilen araca göre ilgili bileşen açılır. Raporun [ekranı](../../frontend/src/pages/automations/quality/accreditation_reports/Report.jsx) ile [PDF ve Excel çıktıları](quality/accreditation_reports/exports.py) aynı veriyi kullanır. [Takvim dışa aktarımı](planning/exam_calendar/export.py) kişisel ajandadan bir .ics dosyası üretir.

## Sunumda üç kısa örnek

1. **Bölüm başkanı → Curriculum matrix.** Dolu bir hücreyi açın. Örneğin iki öğrenim hedefi aynı program çıktısına bağlıysa hücrede 2 görünür. Ağırlıkları altta ayrı ayrı gösterin. Sayı, bağ sayısını belirtir. Başarı yüzdesi için Section reports ekranını kullanın. Matris aktif bölüm derslerini ve o bölümün çıktılarına bağlı ortak seçmelileri kapsar.
2. **Akademisyen → Schedule an exam.** Onaylı öğrencisi bulunan kendi şubenizde bu hafta içinde bir sınav tanımlayın. **Öğrenci → Weekly digest** ekranından sınavı gösterin. Hoca kendi sınavlarını ve danışmanlığındaki bekleyen başvuru sayısını görür. Özet açıldığında güncel veriler okunur. Pazartesi İstanbul saatiyle 08.00’de işi olan kullanıcılara birer uygulama içi bildirim gönderilir.
3. **ADMIN → Run history → Weekly digest.** Yalnızca demo ortamında Run now ve Confirm run düğmelerini kullanın. Görev tüm uygun hesapları işler. Ayrıntıları açıp çalışma kimliğini, süreyi ve yeni bildirim sayısını gösterin. Aynı hafta ikinci kez çalıştırıldığında önceden bildirim alan kişiye tekrar gönderim yapılmaz. Bu nedenle başarılı bir görevde yeni bildirim sayısı sıfır olabilir.

## Yeni bir modül eklerken

1. Django tarafında ilgili kategori altında özellik klasörünü, `services.py`, `views.py` ve testleri hazırlayın. Endpoint'i [urls.py](urls.py) içine ekleyin.
2. React tarafında aynı kategori ve klasör adıyla ekranı oluşturun. [Ortak API yardımcılarını](../../frontend/src/pages/automations/components/shared.jsx) kullanın. Kartı [registry.js](../../frontend/src/pages/automations/registry.js) içine ekleyin.
3. Periyodik görev gerekiyorsa [jobs.py](jobs.py) içindeki listeye ekleyin. Görev işlediği kayıt sayısını döndürür. Kurulum ve test komutları [README](README.md) içindedir.
