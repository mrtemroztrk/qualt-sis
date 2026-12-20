import { t } from '../../i18n/language.js';
import StudyPlan from './planning/study_plan/StudyPlan.jsx';
import Progress from './academic/early_warning/Progress.jsx';
import Revision from './academic/revision_planner/Revision.jsx';
import Inbox from './notifications/inbox/Inbox.jsx';
import Digest from './notifications/weekly_digest/Digest.jsx';
import Calendar from './planning/exam_calendar/ExamCalendar.jsx';
import Advising from './planning/registration_tracker/Advising.jsx';
import Waitlist from './planning/waitlist/Waitlist.jsx';
import Policies from './quality/academic_checks/Policies.jsx';
import Sections from './quality/accreditation_reports/Sections.jsx';
import Matrix from './quality/curriculum_matrix/Matrix.jsx';
import History from './operations/history/History.jsx';

export const categories = {
  updates: 'Updates', academic: 'Academic performance', planning: 'Planning & registration',
  teaching: 'Teaching tools', quality: 'Quality & accreditation', operations: 'Administration',
};

// This is the only list used for cards, search results and permitted detail screens.
export function toolsFor(role) {
  const student = role === 'STUDENT';
  const admin = role === 'ADMIN';
  const teacher = role === 'INSTRUCTOR' || role === 'HEAD';
  const manager = role === 'HEAD' || admin;
  return [
    student && { id: "study", group: "planning", title: "Daily plan", text: "Find time to study before exams.", page: StudyPlan },
    { id: 'inbox', group: 'updates', title: 'Inbox', text: 'Check reminders and recent decisions.', page: Inbox },
    !admin && { id: 'digest', group: 'updates', title: 'Weekly digest',
      text: 'See what is coming up this week.', page: Digest },
    { id: 'progress', group: 'academic', title: student ? 'My progress' : 'Student progress',
      text: 'Trace program outcomes back to published grades.', page: Progress },
    !admin && { id: 'revision', group: 'academic', title: student ? 'Revision plan' : 'Class revision',
      text: 'Find topics to revisit before each exam.', page: Revision },
    !admin && { id: 'calendar', group: 'planning', title: 'Exam calendar',
      text: 'Check overlaps and download upcoming dates.', page: Calendar },
    !admin && { id: 'advising', group: 'planning', title: student ? 'Registration status' : 'Pending reviews',
      text: student ? 'Check your form and advisor notes.' : 'Review time-sensitive submissions first.', page: Advising },
    student && { id: 'queue', group: 'planning', title: 'Waitlist',
      text: 'Join a full section or accept a seat offer.', page: Waitlist },
    { id: 'sections', group: student ? 'planning' : 'quality', title: student ? 'Weeks and exams' : 'Section reports',
      text: student ? 'Browse weekly topics and assessment dates.' : 'Check grading gaps and export LO reports.', page: Sections },
    teacher && { id: 'schedule', group: 'teaching', title: 'Schedule an exam',
      text: 'Check student and instructor conflicts before saving.', page: Sections },
    !student && { id: 'syllabus', group: 'teaching', title: 'Import a syllabus',
      text: 'Review outcomes, assessments and weeks from a PDF.', page: Sections },
    manager && { id: 'matrix', group: 'quality', title: 'Curriculum matrix',
      text: 'Explore course links and gaps in PO coverage.', page: Matrix },
    manager && { id: 'policies', group: 'quality', title: 'Department checks',
      text: 'Set targets and review unmapped outcomes.', page: Policies },
    admin && { id: 'runs', group: 'operations', title: 'Run history',
      text: 'Inspect scheduled tasks and start a new run.', page: History },
  ].filter(Boolean).map(tool => ({ ...tool, title: t(tool.title), text: t(tool.text) }));
}
