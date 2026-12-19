import { t, locale } from '../i18n/language.js';

/** "IN_PROGRESS" -> "In Progress" */
export const human = value =>
  t(String(value ?? '')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, character => character.toUpperCase()));

export const person = user => user
  ? user.name ||
    [user.first_name, user.last_name].filter(Boolean).join(' ') ||
    user.email ||
    t('Campus member')
  : t('Not assigned');

export const date = value => value
  ? new Intl.DateTimeFormat(locale(), {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(value))
  : '—';

export const dayNames = [
  '',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday'
];

export const istanbulTime = value =>
  new Intl.DateTimeFormat(locale(), {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(value));

export const istanbulDate = value =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(value));

export function gradeStudentName(student) {
  return [student.student_no, student.first_name, student.last_name]
    .filter(Boolean)
    .join(' - ') || student.email || 'Student';
}

/** "Retake · Conflicts: CSE101" style note used in several tables. */
export const itemNotes = item => [
  item.is_retake ? t('Retake') : '',
  item.conflicts_with.length ? t('Conflicts: ') + item.conflicts_with.join(', ') : ''
].filter(Boolean).join(' · ');

export const termLabel = term => `${term.year} ${human(term.season)}`;
