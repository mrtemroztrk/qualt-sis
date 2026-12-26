import { Link, useNavigate } from 'react-router-dom';
import { t, text, useLanguage } from '../../i18n/language.js';
import TeachingBrief from '../automations/components/TeachingBrief.jsx';
import DailyBrief from '../automations/components/DailyBrief.jsx';
import Paged from '../../components/ui/Paged.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { Card } from '../../components/ui/basic.jsx';
import PostCard from './PostCard.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { PAGES, pathOf } from '../../navigation.js';
import WelcomePanel from './WelcomePanel.jsx';
import RecentPages from './RecentPages.jsx';
import './overview.css';

const SHORTCUTS = {
  STUDENT: [
    ['registration', 'Review your course plan and submit your selections.', 'Ders planını incele ve seçimlerini danışmanına gönder.'],
    ['schedule', 'Your approved classes, organised by day.', 'Onaylanan derslerini gün gün görüntüle.'],
    ['library', 'Find a room and make space for focused study.', 'Uygun bir oda bul, çalışmaya zaman ayır.']
  ],
  INSTRUCTOR: [
    ['teaching', 'Your sections, students and teaching materials.', 'Ders şubelerin, öğrencilerin ve ders bilgilerin.'],
    ['advisor', 'Review your advisees’ course selections.', 'Danışmanı olduğun öğrencilerin ders seçimlerini incele.'],
    ['feedback', 'Keep the conversation with your students going.', 'Öğrencilerinden gelen geri bildirimleri yanıtla.']
  ],
  HEAD: [
    ['management', 'Manage the academic structure of your department.', 'Bölümünün akademik yapısını düzenle.'],
    ['outcomes', 'Review the goals of your academic programme.', 'Programının akademik çıktılarını incele.'],
    ['teaching', 'Open your sections and student rosters.', 'Ders şubelerini ve öğrenci listelerini aç.']
  ],
  ADMIN: [
    ['users', 'Manage accounts and academic assignments.', 'Kullanıcı hesaplarını ve akademik atamaları yönet.'],
    ['management', 'Keep departments, courses and terms organised.', 'Bölümleri, dersleri ve dönemleri düzenle.'],
    ['libraryAdmin', 'Manage study rooms and reservations.', 'Çalışma odalarını ve rezervasyonları yönet.']
  ]
};

export default function Overview() {
  useLanguage();
  const { user, is } = useAuth();
  const navigate = useNavigate();
  const links = SHORTCUTS[user.role] || [];

  return <div className="home-overview">
    <WelcomePanel />
    <section className="home-shortcuts" aria-labelledby="quick-access-title">
      <div className="home-section-heading">
        <h2 id="quick-access-title">{text('Make your next move', 'Sıradaki adımın')}</h2>
        <span>{text('A few things, made easier.', 'İşlemlerin bir adım uzağında.')}</span>
      </div>
      <div className="grid">
        {links.map(([id, description, descriptionTr], index) => <Link key={id} className={'card quick-link quick-link-' + index} to={pathOf(id)}>
          <span className="shortcut-top"><span className={'list-icon shortcut-tone-' + index}><Icon name={id} size={21} /></span>
            <span className="shortcut-index" aria-hidden="true">0{index + 1}</span></span>
          <span className="quick-text"><strong>{t(PAGES[id].label)}</strong><small>{text(description, descriptionTr)}</small></span>
          <Icon name="arrow" size={18} />
        </Link>)}
      </div>
    </section>

    <RecentPages />

    <div className="home-workspace-grid">
      <div className="home-activity">
        <div className="home-section-heading activity-heading"><h2>{text('Your day, at a glance', 'Gününe bir bakış')}</h2><span>{text('Plan. Focus. Keep going.', 'Planla. Odaklan. Devam et.')}</span></div>
        {is('STUDENT') && <DailyBrief home showGreeting={false} open={(id, outcome) => navigate('/automations?tool=' + id + (outcome ? '&outcome=' + outcome : ''))} />}
        {is('INSTRUCTOR', 'HEAD') && <TeachingBrief open={id => navigate('/automations?tool=' + id)} />}
        <section className="campus-tools">
          <span className="campus-tools-icon"><Icon name="catalog" size={27} /></span>
          <div><span className="home-kicker">{text('EXPLORE YOUR CAMPUS', 'KAMPÜSÜNÜ KEŞFET')}</span>
            <h2>{text('A place for every next step.', 'Her adımın için bir yer.')}</h2>
            <p>{text('Find a course, follow a conversation or organise your next week.', 'Bir ders bul, bir sohbete katıl veya önündeki haftayı düzenle.')}</p>
            <div><Link to="/catalog">{t('Course catalog')} <Icon name="arrow" size={15} /></Link>
              <Link to="/discussions">{t('Discussions')} <Icon name="arrow" size={15} /></Link></div>
          </div>
        </section>
      </div>
      <div className="home-side">
      <Card className="home-announcements">
      <div className="home-section-heading">
        <div><span className="home-kicker">{text('CAMPUS', 'KAMPÜS')}</span><h2>{t('Official announcements')}</h2></div>
        <Link to={pathOf('announcements')} className="home-view-all">{text('View all', 'Tümünü gör')}<Icon name="arrow" size={16} /></Link>
      </div>
      <Paged itemsClassName="list" path="/api/announcements/official/?page_size=3"
        render={item => <PostCard announcement={item} channel="official" manage={false} />} />
      </Card>
      <section className="home-profile-note">
        <span className="profile-note-icon"><Icon name="profile" size={23} /></span>
        <span className="home-kicker">{text('YOUR SPACE', 'SANA AİT')}</span>
        <h2>{text('Stay connected.', 'Bağlantıda kal.')}</h2>
        <p>{text('Your account details and preferences, whenever you need them.', 'Hesap bilgilerin ve tercihlerin, ihtiyaç duyduğun her an elinin altında.')}</p>
        <Link to="/profile">{t('My account')}<Icon name="arrow" size={16} /></Link>
      </section>
      </div>
    </div>
  </div>;
}
