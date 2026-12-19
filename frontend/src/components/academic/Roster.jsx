import { t, useLanguage } from '../../i18n/language.js';
import Paged from '../ui/Paged.jsx';
import { Card } from '../ui/basic.jsx';
import { human, person } from '../../utils/format.js';

/** Student list of a section, shown inside the dialog. */
export default function Roster({ path }) {
  useLanguage();
  return (
    <Paged
      path={path}
      render={student => (
        <Card title={person(student)}>
          <p>
            {`${student.student_no || '—'} · ` +
              `${t("Year ")}${student.class_year ?? '—'} · ` +
              human(student.registration_status) +
              (student.is_retake ? t(' · Retake') : '')}
          </p>
          <p className="muted">{student.email}</p>
        </Card>
      )}
    />
  );
}

/** Opens the roster dialog. */
export const openRoster = (dialog, path, title) =>
  dialog.openModal(title + t(' · Student list'), <Roster path={path} />);
