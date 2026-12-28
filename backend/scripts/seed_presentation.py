"""Fill the site with made-up people, courses and grades for a presentation.

On the server, in /opt/qualt (take a backup first, see docs/SUNUCU_KURULUM_TR.md):

    docker compose -f compose.prod.yml exec -T web python manage.py shell < seed_presentation.py

It only adds records; accounts and other data already there stay as they are. Everyone it
creates has an address ending in @qualt.test (a domain that cannot exist, so no email
reaches anybody) and one shared random password, printed at the end. Running it again
adds nothing: it only sets and prints a new password.
"""

import random
import secrets
from datetime import date, datetime, time, timedelta
from decimal import Decimal

from django.contrib.auth.hashers import make_password
from django.core.management import call_command
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import APIException

from accounts.models import User
from announcements.models import Announcement
from automations.models import Exam, Week
from course_registration.models import CompletedCourse, Registration, RegistrationItem
from courses.models import Course, MeetingTime, Section, Term, TermPlan
from departments.models import Department
from grades.models import Grade, GradingComponent
from learning_outcomes.models import ComponentOutcome, LearningOutcome, OutcomeLink
from library_reservations.models import StudyRoom
from library_reservations.services import book_room
from program_outcomes.models import ProgramOutcome
from student_feedback.consent_services import publish_sharing, request_sharing, respond_to_sharing
from student_feedback.discussion_services import add_comment, cast_vote
from student_feedback.services import reply_privately, submit_feedback

DOMAIN = "@qualt.test"
STUDENTS_PER_YEAR = 10
rng = random.Random(2026)  # the same people and grades on every fresh database

# Department: code, name, language, program outcomes, courses by class year (code, name, three topics)
DEPARTMENTS = [
    ("CSE", "Bilgisayar Mühendisliği", "İngilizce", [
        "Mühendislik problemlerini çözümleme", "Yazılım ve sistem tasarlama", "Deney yapma ve veriyi yorumlama",
        "Takım içinde çalışma", "Etik ve mesleki sorumluluk", "Yaşam boyu öğrenme",
    ], {
        1: [("CSE 101", "Programlamaya Giriş", ["Koşullar ve döngüler", "Fonksiyonlar", "Diziler"]),
            ("CSE 103", "Ayrık Matematik", ["Mantık ve kümeler", "Kombinatorik", "Çizge kuramı"]),
            ("CSE 105", "Bilgisayar Mühendisliğine Giriş", ["Sayı sistemleri", "Bilgisayarın yapısı", "Meslek etiği"])],
        2: [("CSE 201", "Veri Yapıları", ["Bağlı listeler", "Ağaçlar", "Karma tablolar"]),
            ("CSE 203", "Nesne Yönelimli Programlama", ["Sınıflar", "Kalıtım", "Tasarım kalıpları"]),
            ("CSE 205", "Sayısal Tasarım", ["Boole cebri", "Kombinasyonel devreler", "Ardışıl devreler"])],
        3: [("CSE 301", "Bilgisayar Mimarisi", ["Komut kümesi", "Boru hattı", "Önbellek"]),
            ("CSE 303", "İşletim Sistemleri", ["Süreç zamanlama", "Bellek yönetimi", "Kilitlenme"]),
            ("CSE 305", "Veritabanı Sistemleri", ["İlişkisel model", "SQL sorguları", "Normalizasyon"])],
        4: [("CSE 401", "Yazılım Mühendisliği", ["Gereksinim analizi", "Yazılım testi", "Proje yönetimi"]),
            ("CSE 403", "Yapay Zeka", ["Arama algoritmaları", "Makine öğrenmesi", "Sinir ağları"]),
            ("CSE 405", "Bilgisayar Ağları", ["Ağ katmanları", "Yönlendirme", "Ağ güvenliği"])],
    }),
    ("BME", "Biyomedikal Mühendisliği", "İngilizce", [
        "Matematik ve temel bilimleri uygulama", "Tıbbi cihaz tasarlama", "Biyolojik veriyi analiz etme",
        "Disiplinler arası çalışma", "Hasta güvenliği ve etik", "Sözlü ve yazılı iletişim",
    ], {
        1: [("BME 101", "Biyomedikal Mühendisliğine Giriş", ["Tıbbi cihazlar", "Birim ve ölçme", "Meslek etiği"]),
            ("BME 103", "Mühendisler için Biyoloji", ["Hücre yapısı", "Genetik temeller", "Dokular"]),
            ("BME 105", "Genel Kimya", ["Atom yapısı", "Çözeltiler", "Tepkime hızı"])],
        2: [("BME 201", "Devre Analizi", ["Ohm ve Kirchhoff yasaları", "Alternatif akım", "Filtreler"]),
            ("BME 203", "İnsan Fizyolojisi", ["Dolaşım sistemi", "Sinir sistemi", "Kas sistemi"]),
            ("BME 205", "Biyomalzemeler", ["Polimerler", "Metal implantlar", "Biyouyumluluk"])],
        3: [("BME 301", "Biyomedikal Sinyal İşleme", ["Örnekleme", "EKG analizi", "Frekans analizi"]),
            ("BME 303", "Biyomekanik", ["Eklem kuvvetleri", "Yürüyüş analizi", "Doku mekaniği"]),
            ("BME 305", "Biyosensörler", ["Algılayıcı türleri", "Kalibrasyon", "Glikoz ölçümü"])],
        4: [("BME 401", "Tıbbi Görüntüleme", ["Röntgen ve BT", "Manyetik rezonans", "Ultrason"]),
            ("BME 403", "Tıbbi Cihaz Tasarımı", ["Kullanıcı ihtiyaçları", "Prototip geliştirme", "Risk analizi"]),
            ("BME 405", "Doku Mühendisliği", ["Hücre kültürü", "Doku iskeleleri", "Biyoreaktörler"])],
    }),
    ("PSY", "Psikoloji", "Türkçe", [
        "Psikolojinin temel kuramlarını kullanma", "Araştırma tasarlama ve yürütme", "İstatistiksel analiz yapma",
        "Etik ilkelere uyma", "Etkili iletişim kurma", "Kültürel farklılıkları gözetme",
    ], {
        1: [("PSY 101", "Psikolojiye Giriş", ["Psikoloji ekolleri", "Öğrenme", "Bellek"]),
            ("PSY 103", "Davranışın Biyolojisi", ["Nöronlar", "Beyin bölgeleri", "Hormonlar"]),
            ("PSY 105", "Sosyolojiye Giriş", ["Toplumsal yapı", "Kültür", "Sosyal gruplar"])],
        2: [("PSY 201", "Araştırma Yöntemleri", ["Deney tasarımı", "Örnekleme", "Araştırma etiği"]),
            ("PSY 203", "Psikolojide İstatistik", ["Betimsel istatistik", "Hipotez testi", "Korelasyon"]),
            ("PSY 205", "Gelişim Psikolojisi", ["Bebeklik", "Ergenlik", "Yetişkinlik"])],
        3: [("PSY 301", "Sosyal Psikoloji", ["Tutumlar", "Grup davranışı", "Sosyal etki"]),
            ("PSY 303", "Bilişsel Psikoloji", ["Dikkat", "Algı", "Karar verme"]),
            ("PSY 305", "Kişilik Kuramları", ["Özellik kuramları", "Psikodinamik yaklaşım", "Hümanist yaklaşım"])],
        4: [("PSY 401", "Klinik Psikolojiye Giriş", ["Görüşme teknikleri", "Değerlendirme", "Terapi yaklaşımları"]),
            ("PSY 403", "Psikolojik Testler", ["Güvenirlik", "Geçerlik", "Test uygulama"]),
            ("PSY 405", "Endüstri ve Örgüt Psikolojisi", ["Personel seçimi", "Motivasyon", "Liderlik"])],
    }),
    ("MBG", "Moleküler Biyoloji ve Genetik", "İngilizce", [
        "Temel biyoloji bilgisini uygulama", "Laboratuvar tekniklerini kullanma", "Deney sonuçlarını yorumlama",
        "Bilimsel makale okuma ve yazma", "Biyogüvenlik ve etik", "Takım çalışması",
    ], {
        1: [("MBG 101", "Genel Biyoloji", ["Hücre", "Enerji metabolizması", "Canlıların sınıflandırılması"]),
            ("MBG 103", "Laboratuvar Teknikleri", ["Pipetleme", "Mikroskop kullanımı", "Laboratuvar güvenliği"]),
            ("MBG 105", "Organik Kimya", ["Fonksiyonel gruplar", "İzomerlik", "Tepkime mekanizmaları"])],
        2: [("MBG 201", "Genetik", ["Mendel genetiği", "Bağlantı haritaları", "Mutasyonlar"]),
            ("MBG 203", "Biyokimya", ["Proteinler", "Enzimler", "Karbonhidratlar"]),
            ("MBG 205", "Mikrobiyoloji", ["Bakteri yapısı", "Kültür yöntemleri", "Virüsler"])],
        3: [("MBG 301", "Moleküler Biyoloji", ["DNA eşlenmesi", "Transkripsiyon", "Translasyon"]),
            ("MBG 303", "Hücre Biyolojisi", ["Hücre döngüsü", "Sinyal iletimi", "Hücre iskeleti"]),
            ("MBG 305", "Gen Mühendisliği", ["Klonlama", "PCR", "CRISPR"])],
        4: [("MBG 401", "Biyoinformatik", ["Dizi hizalama", "Veri tabanları", "Filogenetik ağaçlar"]),
            ("MBG 403", "İmmünoloji", ["Doğal bağışıklık", "Antikorlar", "Aşılar"]),
            ("MBG 405", "Kanser Biyolojisi", ["Onkogenler", "Tümör baskılayıcılar", "Tedavi yaklaşımları"])],
    }),
]
ELECTIVES = [
    ("UNI 101", "Müzik Tarihi", ["Barok dönem", "Klasik dönem", "Çağdaş müzik"]),
    ("UNI 102", "Girişimcilik", ["İş modeli", "Pazar araştırması", "Yatırımcı sunumu"]),
    ("UNI 103", "Fotoğrafçılık", ["Işık ve pozlama", "Kompozisyon", "Düzenleme"]),
    ("UNI 104", "Sağlık Okuryazarlığı", ["Sağlıklı beslenme", "İlk yardım", "Güvenilir bilgi bulma"]),
]
FIRST = ("Ahmet Ayşe Burak Ceren Can Derya Emre Elif Furkan Gizem Hakan Irmak Kaan Leyla Mert Melis Onur Naz "
         "Ozan Pelin Serkan Sude Tolga Tuğçe Umut Yağmur Volkan Zeynep Barış Beren Deniz Defne Eren Ece Kerem "
         "İrem Oğuz Selin Yusuf Şevval").split()
LAST = ("Yılmaz Kaya Demir Çelik Şahin Yıldız Aydın Özdemir Arslan Doğan Kılıç Aslan Çetin Kara Koç Kurt Özkan "
        "Şimşek Polat Korkmaz Erdoğan Güneş Aksoy Bulut Tekin Acar Güler Yavuz Uçar Taş Sezer Bozkurt Ateş "
        "Keskin Turan Ünal Işık Avcı Duman Sarı").split()
ASCII = str.maketrans("çğıöşüÇĞİÖŞÜ", "cgiosuCGIOSU")


def new_password():
    return "Qualt-" + secrets.token_hex(4)


def build(password):
    now = timezone.now()
    hashed = make_password(password)  # hashed once: one by one would take a minute
    names = [(first, last) for first in FIRST for last in LAST]
    rng.shuffle(names)

    def person(role, department, email=None, **fields):
        first, last = names.pop()
        email = email or f"{first}.{last}".translate(ASCII).lower()
        return User.objects.create(
            username=email + DOMAIN, email=email + DOMAIN, first_name=first, last_name=last, role=role,
            department=department, password=hashed, must_change_password=False, **fields,
        )

    def term(year, season, **fields):
        return Term.objects.get_or_create(year=year, season=season, defaults=fields)[0]

    # Registration of the current term is open on purpose, so it can be shown live.
    current = term(2026, "FALL", teaching_start=date(2026, 10, 5), teaching_end=date(2027, 1, 22),
                   registration_start=now - timedelta(days=1), registration_end=now + timedelta(days=10),
                   add_drop_start=now + timedelta(days=11), add_drop_end=now + timedelta(days=16))

    def moment(year, month, day):
        return timezone.make_aware(datetime(year, month, day, 9))

    past = term(2025, "FALL", teaching_start=date(2025, 10, 6), teaching_end=date(2026, 1, 23),
                registration_start=moment(2025, 9, 15), registration_end=moment(2025, 9, 26),
                add_drop_start=moment(2025, 10, 6), add_drop_end=moment(2025, 10, 10))

    def course(code, name, topics, department, credit, ects):
        """The course, its learning outcomes and their links to the department's program outcomes."""
        item, created = Course.objects.get_or_create(code=code, defaults={
            "name": name, "kind": "MANDATORY" if department else "ELECTIVE", "department": department,
            "credit": credit, "ects": ects, "theory_hours": credit,
        })
        if created:
            programs = list(department.program_outcomes.filter(is_active=True)) if department else []
            start = rng.randrange(6)
            for number, topic in enumerate(topics, start=1):
                outcome = LearningOutcome.objects.create(
                    course=item, code=f"LO{number}", title=topic, display_order=number,
                    description=f"“{topic}” konusunu açıklar ve bir problemde uygular.",
                )
                for step, weight in ((0, 70), (1, 30)):
                    if len(programs) > 1:
                        OutcomeLink.objects.create(
                            learning_outcome=outcome, weight=weight,
                            program_outcome=programs[(start + number + step) % len(programs)],
                        )
        return item

    def section(item, when, teacher, weekday, hour, room, quota):
        # A number no other section of the course uses, so existing sections stay as they are.
        used = Section.objects.filter(course=item, term=when).order_by("-number").values_list("number", flat=True)
        made = Section.objects.create(course=item, term=when, number=(used.first() or 0) + 1,
                                      instructor=teacher, quota=quota)
        MeetingTime.objects.create(section=made, weekday=weekday, start_time=time(hour), end_time=time(hour + 2), room=room)
        for number, topic in enumerate(item.learning_outcomes.values_list("title", flat=True), start=1):
            Week.objects.create(section=made, number=number, topic=topic)
        return made

    ability = {}

    def grade(made, students, finished):
        """Midterm and project are published; the final only in a finished term."""
        outcomes = list(made.course.learning_outcomes.order_by("display_order"))
        for order, (kind, name, weight, measures) in enumerate([
            ("MIDTERM", "Vize", 30, {0: 100, 1: 50}), ("PROJECT", "Proje", 20, {1: 50, 2: 100}),
            ("FINAL", "Final", 50, {0: 60, 1: 60, 2: 60}),
        ], start=1):
            published = finished or kind != "FINAL"
            component = GradingComponent.objects.create(
                section=made, kind=kind, name=name, weight=weight, display_order=order,
                published_at=(moment(2026, 1, 30) if finished else now - timedelta(days=12)) if published else None,
            )
            ComponentOutcome.objects.bulk_create([
                ComponentOutcome(component=component, learning_outcome=outcomes[index], weight=share)
                for index, share in measures.items() if index < len(outcomes)
            ])
            if published:
                Grade.objects.bulk_create([
                    Grade(component=component, student=student, entered_by=made.instructor,
                          score=Decimal(max(15, min(100, round(rng.gauss(ability[student.pk], 9))))))
                    for student in students
                ])
            else:
                meeting = made.meeting_times.first()
                today = timezone.localtime(now)
                day = today + timedelta(days=6 - today.weekday() + meeting.weekday)  # next week, on the class day
                Exam.objects.create(component=component, minutes=90, starts_at=day.replace(
                    hour=meeting.start_time.hour, minute=0, second=0, microsecond=0))

    def register(student, when, sections, status):
        approved = status == "APPROVED"
        sent = now - timedelta(days=80) if when == current and approved else now - timedelta(hours=5)
        if when == past:
            sent = moment(2025, 9, 20)
        form = Registration.objects.create(
            student=student, term=when, status=status, submitted_at=sent,
            decided_at=sent if status != "SUBMITTED" else None,
            decided_by=student.advisor if status != "SUBMITTED" else None,
            advisor_note="Bir seçmeli dersi değiştirmeni öneririm." if status == "RETURNED" else "",
            last_approved_at=sent if approved else None,
            approved_items=[{"section": item.pk, "is_retake": False} for item in sections] if approved else [],
        )
        RegistrationItem.objects.bulk_create([RegistrationItem(registration=form, section=item) for item in sections])

    departments = []
    for code, name, language, program_titles, courses in DEPARTMENTS:
        department, _ = Department.objects.get_or_create(code=code, defaults={"name": name, "language": language})
        for number, title in enumerate(program_titles, start=1):
            ProgramOutcome.objects.get_or_create(department=department, code=f"PO{number}", defaults={
                "title": title, "display_order": number,
                "description": f"Mezunların kazanması beklenen yeterlik: {title.lower()}.",
            })
        head = person("HEAD", department, "baskan" if code == "CSE" else f"baskan.{code.lower()}")
        teachers = [person("INSTRUCTOR", department, "hoca" if code == "CSE" and number == 0 else None)
                    for number in range(4)]
        students = {year: [] for year in courses}
        for year in courses:
            for number in range(STUDENTS_PER_YEAR):
                easy = code == "CSE" and year == 3 and number == 0  # the account for the presentation
                student = person(
                    "STUDENT", department, "ogrenci" if easy else None, class_year=year,
                    advisor=teachers[0] if easy else teachers[(year + number) % 4],
                    student_no=f"{2027 - year}{len(departments) + 1}{number + 1:03}",
                )
                ability[student.pk] = 67 if easy else max(35, min(95, rng.gauss(71, 13)))
                students[year].append(student)
        departments.append((department, head, teachers, students, courses))

    electives = []
    for index, (code, name, topics) in enumerate(ELECTIVES):
        item = course(code, name, topics, None, 2, 4)
        electives.append(section(item, current, departments[index][2][3], 5, 9 + 2 * index, f"D{index + 1}01", 80))

    enrolled = {item.pk: [] for item in electives}
    for index, (department, head, teachers, students, courses) in enumerate(departments):
        made, earlier, building = {}, {}, "ABCD"[index]
        for year, rows in courses.items():
            items = [course(code, name, topics, department, 4, 8) for code, name, topics in rows]
            plan, created = TermPlan.objects.get_or_create(
                department=department, term=current, class_year=year, defaults={"elective_count": 1})
            if created:
                plan.mandatory_courses.set(items)
                plan.elective_options.set([item.course for item in electives])
            # Each class year has its own hours, so neither students nor instructors have a clash.
            hour = 7 + 2 * year
            made[year] = [
                section(item, current, teachers[(year + n + 1) % 4], n + 1, hour, f"{building}{year}0{n + 1}", 40)
                for n, item in enumerate(items)
            ]
            if year < 4:
                earlier[year] = [
                    section(item, past, teachers[(year + n + 1) % 4], n + 1, hour, f"{building}{year}0{n + 1}", 40)
                    for n, item in enumerate(items)
                ]
        for year, group in students.items():
            active = []
            for number, student in enumerate(group):
                for lower in range(1, year):
                    CompletedCourse.objects.bulk_create([
                        CompletedCourse(student=student, course=item.course, term=past if lower == year - 1 else None)
                        for item in earlier[lower]
                    ])
                if year > 1:
                    register(student, past, earlier[year - 1], "APPROVED")
                if number == 9:
                    continue  # has not registered yet: shows the empty form
                status = {7: "SUBMITTED", 8: "RETURNED"}.get(number, "APPROVED")
                choice = electives[(number + year) % len(electives)]
                register(student, current, [*made[year], choice], status)
                if status == "APPROVED":
                    active.append(student)
                    enrolled[choice.pk].append(student)
            for item in made[year]:
                grade(item, active, finished=False)
            if year > 1:
                for item in earlier[year - 1]:
                    grade(item, group, finished=True)
    for item in electives:
        grade(item, enrolled[item.pk], finished=False)

    cse, cse_head, cse_teachers, cse_students, _ = departments[0]
    star, friend, classmate = cse_students[3][:3]
    advisor = star.advisor
    for days, (author, channel, title, body) in enumerate([
        (star, "STUDENT", "İşletim Sistemleri çalışma grubu", "Final öncesi birlikte soru çözmek isteyen var mı? Kütüphanede buluşabiliriz."),
        (advisor, "OFFICIAL", "Danışmanlık saatleri", "Bu hafta çarşamba 14.00-16.00 arasında ofisimdeyim. Ders kaydı sorularınızı getirebilirsiniz."),
        (cse_head, "OFFICIAL", "Final sınavı programı yayınlandı", "Final tarihlerini takviminizden kontrol edin. Çakışma varsa bölüm sekreterliğine yazın."),
        (departments[1][1], "OFFICIAL", "Laboratuvar güvenliği eğitimi", "Tüm biyomedikal öğrencilerinin dönem sonuna kadar eğitimi tamamlaması gerekiyor."),
        (departments[2][3][2][0], "STUDENT", "Araştırma için gönüllü aranıyor", "Dikkat üzerine 15 dakikalık bir deney için katılımcı arıyoruz."),
        (departments[3][1], "OFFICIAL", "Seminer: Gen düzenleme", "Cuma 13.00'te konferans salonunda CRISPR uygulamaları konuşulacak."),
    ]):
        Announcement.objects.create(author=author, channel=channel, title=title, body=body, status="PUBLISHED",
                                    published_at=now - timedelta(days=days, hours=2))

    def feedback(student, title, body, audience, teacher=None, anonymous=True):
        return submit_feedback(student, {"title": title, "body": body, "audience": audience,
                                         "instructor": teacher, "is_anonymous": anonymous})

    taught = Section.objects.filter(term=current, course__department=cse, registration_items__registration__student=star)
    teacher = taught.exclude(instructor=None).first().instructor
    answered = feedback(star, "Derste daha çok örnek", "Vize öncesi bir ders daha örnek soru çözebilir miyiz?", "INSTRUCTOR", teacher)
    reply_privately(answered.pk, teacher, "Güzel öneri, önümüzdeki hafta son saati soru çözümüne ayıracağım.")
    feedback(friend, "Laboratuvar saatleri", "Laboratuvarın akşam da açık olması çok işimize yarar.", "HEAD")
    feedback(classmate, "Proje teslim tarihi", "Projenin teslimi başka bir dersin finaliyle aynı güne geliyor.", "INSTRUCTOR", teacher, False)

    # A suggestion the student allowed to be shared: an open discussion with a poll.
    source = feedback(star, "Haftalık tekrar saati", "Her hafta bir saatlik tekrar dersi konuları pekiştirmemize yardım eder.", "INSTRUCTOR", teacher)
    shared = request_sharing(source.pk, teacher, {
        "visible_to_students": True, "visible_to_heads": True, "reveal_identity": False,
        "show_results_to_students": True, "show_comments_to_students": True,
        "introduction": "Bir öğrencinizden gelen öneri. Sizce faydalı olur mu?",
        "poll_question": "Haftalık tekrar saatine katılır mısın?", "poll_options": ["Evet", "Hayır"],
        "poll_closes_at": now + timedelta(days=10),
    })
    respond_to_sharing(shared.pk, star, {"action": "approve"})
    publish_sharing(shared.pk, teacher)
    add_comment(shared.pk, friend, "Çözümlü sorularla kısa bir ders çok iyi olur.")
    add_comment(shared.pk, teacher, "Teşekkürler, en çok sorulan konulardan başlayabiliriz.")
    for number, student in enumerate(cse_students[3][:6]):
        cast_vote(shared.pk, student, 1 if number == 4 else 0)

    rooms = [StudyRoom.objects.get_or_create(name=f"Çalışma Odası {n}", defaults={"location": f"Kütüphane, {1 + n // 4}. kat"})[0]
             for n in range(1, 7)]
    hour = timezone.localtime(now).replace(minute=0, second=0, microsecond=0)
    for index, student in enumerate([star, friend, classmate, *cse_students[2][:4], *departments[1][3][1][:4]]):
        # The library's own rules decide; a time they refuse is simply left out.
        for ahead in (20 + index, 3 + index):
            try:
                with transaction.atomic():
                    book_room(student.pk, rooms[index % 6].pk, hour + timedelta(hours=ahead))
                break
            except APIException:
                continue


password = new_password()
existing = User.objects.filter(email__endswith=DOMAIN)
if existing.exists():
    print(f"Örnek veriler zaten yüklü. {existing.update(password=make_password(password))} hesabın şifresi yenilendi.")
else:
    with transaction.atomic():
        build(password)
    call_command("run_automations")  # early warnings, reports and notices from the new data
    created = User.objects.filter(email__endswith=DOMAIN)
    print(f"\nEklendi: {created.filter(role='STUDENT').count()} öğrenci, "
          f"{created.filter(role='INSTRUCTOR').count()} öğretim üyesi, {created.filter(role='HEAD').count()} bölüm başkanı, "
          f"{Grade.objects.filter(student__in=created).count()} not.")
print("Öğrenci        ogrenci@qualt.test")
print("Öğretim üyesi  hoca@qualt.test")
print("Bölüm başkanı  baskan@qualt.test")
print(f"Hepsinin şifresi: {password}")
