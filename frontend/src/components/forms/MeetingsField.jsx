import { t, useLanguage } from '../../i18n/language.js';
import Field from './Field.jsx';
import { F, choice, newMeeting, opt } from './fields.js';
import { dayNames } from '../../utils/format.js';

const meetingSpecs = [
  choice('weekday', 'Day', dayNames.slice(1).map((day, index) => [index + 1, day]), {
    numeric: true
  }),
  F('start_time', 'Start', 'time'),
  F('end_time', 'End', 'time'),
  opt('room', 'Room')
];

/** Editable list of weekly meeting times for a course section. */
export default function MeetingsField({ value, onChange }) {
  useLanguage();
  const update = (key, name, fieldValue) =>
    onChange(value.map(meeting =>
      meeting.key === key ? { ...meeting, [name]: fieldValue } : meeting
    ));

  return (
    <section className="card">
      <h2>{t("Weekly meetings")}</h2>

      {value.map(meeting => (
        <div className="meeting" key={meeting.key}>
          <div className="row">
            {meetingSpecs.map(spec => (
              <Field
                key={spec.name}
                field={spec}
                value={meeting[spec.name]}
                onChange={fieldValue => update(meeting.key, spec.name, fieldValue)}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => onChange(value.filter(item => item.key !== meeting.key))}
          >
            {t("Remove meeting")}
          </button>
        </div>
      ))}

      <button type="button" onClick={() => onChange([...value, newMeeting()])}>
        {t("Add meeting")}
      </button>
    </section>
  );
}
