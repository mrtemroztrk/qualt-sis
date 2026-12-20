import { t, useLanguage } from '../../i18n/language.js';
import { Card } from '../ui/basic.jsx';
import { dayNames, human, person } from '../../utils/format.js';

/** Course section summary: course, instructor, seats and meeting times. */
export default function SectionCard({ section, children }) {
  useLanguage();
  const meetings = section.meeting_times.map(meeting =>
    `${t(dayNames[meeting.weekday])} ` +
    `${meeting.start_time.slice(0, 5)}–${meeting.end_time.slice(0, 5)}` +
    (meeting.room ? ' · ' + meeting.room : '')
  ).join('\n');

  return (
    <Card title={`${section.course.code} · ${section.course.name}`}>
      <p className="muted">
        {`${human(section.course.kind)}${t(" · Section ")}${section.number} · ` +
          `${section.course.credit}${t(" credits · ")}${section.course.ects}${t(" ECTS")}`}
      </p>
      <p>
        {`${person(section.instructor)} · ` +
          `${Math.max(0, section.quota - section.seats_taken)} ` +
          `/ ${section.quota}${t(" seats available")}`}
      </p>
      <p className="copy">{meetings || t('Meeting times have not been set.')}</p>
      {children}
    </Card>
  );
}
