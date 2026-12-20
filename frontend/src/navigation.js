import Overview from './pages/general/Overview.jsx';
import AutomationCenter from './pages/automations/AutomationCenter.jsx';
import Announcements from './pages/general/Announcements.jsx';
import Catalog from './pages/general/Catalog.jsx';
import Registration from './pages/student/Registration.jsx';
import Schedule from './pages/student/Schedule.jsx';
import Library from './pages/student/Library.jsx';
import Teaching from './pages/teaching/Teaching.jsx';
import Advisor from './pages/teaching/Advisor.jsx';
import Grades from './pages/grades/Grades.jsx';
import ProgramOutcomes from './pages/academic/ProgramOutcomes.jsx';
import LearningOutcomes from './pages/academic/LearningOutcomes.jsx';
import Feedback from './pages/feedback/Feedback.jsx';
import Sharing from './pages/feedback/Sharing.jsx';
import Discussions from './pages/feedback/Discussions.jsx';
import Notifications from './pages/feedback/Notifications.jsx';
import Management from './pages/management/Management.jsx';
import LibraryAdmin from './pages/management/LibraryAdmin.jsx';
import Users from './pages/management/Users.jsx';
import Profile from './pages/account/Profile.jsx';

const ALL = null;

/**
 * Every page: URL, menu label, who can open it, and its component.
 * roles = null means every signed-in user.
 */
export const PAGES = {
  overview: { path: '/overview', label: 'Overview', roles: ALL, component: Overview },
  automations: { path: '/automations', label: 'Automation Center', roles: ALL, component: AutomationCenter },
  announcements: { path: '/announcements', label: 'Announcements', roles: ALL, component: Announcements },
  catalog: { path: '/catalog', label: 'Course catalog', roles: ALL, component: Catalog },

  registration: { path: '/registration', label: 'Course registration', roles: ['STUDENT'], component: Registration },
  schedule: { path: '/schedule', label: 'Weekly schedule', roles: ['STUDENT'], component: Schedule },
  library: { path: '/library', label: 'Library', roles: ['STUDENT'], component: Library },
  teaching: { path: '/teaching', label: 'My teaching', roles: ['INSTRUCTOR', 'HEAD'], component: Teaching },
  advisor: { path: '/advisor', label: 'Advisor review', roles: ['INSTRUCTOR', 'HEAD'], component: Advisor },
  grades: { path: '/grades', label: 'Grades', roles: ['STUDENT', 'INSTRUCTOR', 'HEAD'], component: Grades },

  outcomes: { path: '/program-outcomes', label: 'Program outcomes', roles: ALL, component: ProgramOutcomes },
  learningOutcomes: { path: '/learning-outcomes', label: 'Learning outcomes', roles: ALL, component: LearningOutcomes },

  feedback: { path: '/feedback', label: 'Private feedback', roles: ALL, component: Feedback },
  sharing: { path: '/sharing', label: 'Sharing permissions', roles: ALL, component: Sharing },
  discussions: { path: '/discussions', label: 'Discussions', roles: ALL, component: Discussions },
  notifications: { path: '/notifications', label: 'Notifications', roles: ALL, component: Notifications },

  management: { path: '/management', label: 'Academic management', roles: ['HEAD', 'ADMIN'], component: Management },
  libraryAdmin: { path: '/library-admin', label: 'Library management', roles: ['ADMIN'], component: LibraryAdmin },
  users: { path: '/users', label: 'User accounts', roles: ['ADMIN'], component: Users },

  profile: { path: '/profile', label: 'My account', roles: ALL, component: Profile }
};

export const pathOf = id => PAGES[id].path;

export const canOpen = (id, is) => {
  const roles = PAGES[id].roles;
  return !roles || is(...roles);
};

/** Grouped side menu for the signed-in role (same groups as before). */
export function menuGroups(is) {
  const groups = [
    { label: 'General', items: ['overview', 'announcements', 'catalog', 'automations'] }
  ];

  const termItems = [];
  if (is('STUDENT')) termItems.push('registration', 'schedule', 'library', 'grades');
  if (is('INSTRUCTOR', 'HEAD')) termItems.push('teaching', 'advisor', 'grades');
  if (termItems.length) groups.push({ label: 'Course and term operations', items: termItems });

  groups.push({ label: 'Academic', items: ['outcomes', 'learningOutcomes'] });
  groups.push({
    label: 'Forms and feedback',
    items: ['feedback', 'sharing', 'discussions', 'notifications']
  });

  const managementItems = [];
  if (is('HEAD', 'ADMIN')) managementItems.push('management');
  if (is('ADMIN')) managementItems.push('libraryAdmin', 'users');
  if (managementItems.length) groups.push({ label: 'Management', items: managementItems });

  groups.push({ label: 'Account', items: ['profile'] });

  return groups;
}
