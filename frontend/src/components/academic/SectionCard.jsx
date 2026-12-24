import { t, useLanguage } from '../../i18n/language.js';
import Icon from '../layout/Icon.jsx';
import { ListRow } from '../ui/basic.jsx';
import { dayNames, human, person } from '../../utils/format.js';

/** Course section summary on one line: course, instructor, seats and meeting times. */
export default function SectionCard({ section, children }) {
  useLanguage();
  const meetings = section.meeting_times.map(meeting =>
    `${t(dayNames[meeting.weekday])} ` +
    `${meeting.start_time.slice(0, 5)}–${meeting.end_time.slice(0, 5)}` +
    (meeting.room ? ' · ' + meeting.room : '')
  ).join(' · ');
  const free = Math.max(0, section.quota - section.seats_taken);

  return (
    <ListRow
      icon={<Icon name="book" size={17} />}
      title={`${section.course.code} · ${section.course.name}`}
      badges={<>
        <span className={'badge' + (section.course.kind === 'MANDATORY' ? ' accent' : '')}>
          {human(section.course.kind)}
        </span>
        <span className={'badge' + (free ? '' : ' danger')}>
          {`${free}/${section.quota}${t(" seats available")}`}
        </span>
      </>}
      meta={`${t("Section ")}${section.number} · ${person(section.instructor)} · ` +
        `${section.course.credit}${t(" credits · ")}${section.course.ects}${t(" ECTS")}`}
      extra={(
        <p className="list-extra">
          <Icon name="clock" size={14} /> {meetings || t('Meeting times have not been set.')}
        </p>
      )}
    >
      {children}
    </ListRow>
  );
}
