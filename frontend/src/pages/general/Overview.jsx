import { useNavigate } from 'react-router-dom';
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
  const { user, is } = useAuth();
  const navigate = useNavigate();
  const links = is('STUDENT') ? STUDENT_LINKS : STAFF_LINKS;

  return (
    <>
      <PageHead
        title={`Welcome, ${user.first_name || 'back'}.`}
        subtitle="Your academic life, in one place."
      />

      <div className="grid">
        {links.map(([id, title, description]) => (
          <Card key={id} title={title}>
            <p className="muted">{description}</p>
            <button type="button" onClick={() => navigate(pathOf(id))}>Open</button>
          </Card>
        ))}
      </div>

      <Card title="Official announcements">
        <Paged
          path="/api/announcements/official/?page_size=3"
          render={item => <PostCard announcement={item} channel="official" manage={false} />}
        />
      </Card>
    </>
  );
}
