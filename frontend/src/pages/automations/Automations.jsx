import { useState } from 'react';
import { PageHead, Tabs } from '../../components/ui/basic.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import Progress from './Progress.jsx';
import Inbox from './Inbox.jsx';
import Waitlist from './Waitlist.jsx';
import Sections from './Sections.jsx';
import Policies from './Policies.jsx';
import ExamCalendar from './ExamCalendar.jsx';
import Advising from './Advising.jsx';
import Revision from './Revision.jsx';
import './automations.css';

export default function Automations() {
  const { is } = useAuth();
  const [tab, setTab] = useState('inbox');
  const tabs = [
    ['inbox', 'Inbox'],
    ['progress', is('STUDENT') ? 'My progress' : 'Student progress'],
    ['sections', is('STUDENT') ? 'Weeks and exams' : 'Section reports'],
  ];
  if (!is('ADMIN')) {
    tabs.push(['calendar', 'Exam calendar']);
    tabs.push(['revision', is('STUDENT') ? 'Revision plan' : 'Class revision']);
    tabs.push(['advising', is('STUDENT') ? 'Registration status' : 'Pending reviews']);
  }
  if (is('STUDENT')) tabs.push(['queue', 'Waitlist']);
  if (is('HEAD', 'ADMIN')) tabs.push(['policies', 'Department checks']);
  return (
    <div className="automation">
      <PageHead title="Automations" subtitle="Course updates, upcoming deadlines and academic progress." />
      <Tabs items={tabs} selected={tab} onChange={setTab} />
      {tab === 'inbox' && <Inbox tabs={tabs} open={setTab} />}
      {tab === 'progress' && <Progress />}
      {tab === 'sections' && <Sections />}
      {tab === 'calendar' && <ExamCalendar />}
      {tab === 'advising' && <Advising />}
      {tab === 'revision' && <Revision />}
      {tab === 'queue' && <Waitlist />}
      {tab === 'policies' && <Policies />}
    </div>
  );
}
