import { useNavigate } from 'react-router-dom';
import { t, useLanguage } from '../../i18n/language.js';
import TeachingBrief from '../automations/components/TeachingBrief.jsx';
import DailyBrief from '../automations/components/DailyBrief.jsx';
import Paged from '../../components/ui/Paged.jsx';
import { Card, PageHead } from '../../components/ui/basic.jsx';
import PostCard from './PostCard.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { pathOf } from '../../navigation.js';

const STUDENT_LINKS = [
  ['registration', 'Plan your term', 'Review your course plan and submit your selections.'],
  ['schedule', 'Your weekly schedule', 'View the latest schedule approved by your advisor.'],
  ['library', 'A place to study', 'Check study room availability and manage reservations.']
];

const STAFF_LINKS = [
  ['catalog', 'Course catalog', 'Browse current course offerings.'],
  ['feedback', 'Private conversations', 'Read feedback and respond to your students.'],
  ['announcements', 'Campus notices', 'Stay connected with the campus community.']
];

export default function Overview() {
  useLanguage();
  const { user, is } = useAuth();
  const navigate = useNavigate();
  const links = is('STUDENT') ? STUDENT_LINKS : STAFF_LINKS;

  return (
    <>
      {is("STUDENT") ? <DailyBrief home open={(id, outcome) => navigate('/automations?tool=' + id + (outcome ? '&outcome=' + outcome : ''))} /> : <PageHead
        title={t("Welcome, ") + user.first_name}
        subtitle={t("Your academic life, in one place.")}
      />}

      {is('INSTRUCTOR', 'HEAD') && <TeachingBrief open={id => navigate('/automations?tool=' + id)} />}
      <div className="grid">
        {links.map(([id, title, description]) => (
          <Card key={id} title={t(title)}>
            <p className="muted">{t(description)}</p>
            <button type="button" onClick={() => navigate(pathOf(id))}>{t("Open")} →</button>
          </Card>
        ))}
      </div>

      <Card title={t("Official announcements")}>
        <Paged
          path="/api/announcements/official/?page_size=3"
          render={item => <PostCard announcement={item} channel="official" manage={false} />}
        />
      </Card>
    </>
  );
}
