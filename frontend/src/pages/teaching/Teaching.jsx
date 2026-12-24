import { t, useLanguage } from '../../i18n/language.js';
import IconButton from '../../components/ui/IconButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import SectionCard from '../../components/academic/SectionCard.jsx';
import TermGate from '../../components/academic/TermGate.jsx';
import { openRoster } from '../../components/academic/Roster.jsx';
import { PageHead } from '../../components/ui/basic.jsx';
import { useDialog } from '../../context/DialogContext.jsx';

export default function Teaching() {
  useLanguage();
  const dialog = useDialog();

  return (
    <>
      <PageHead title={t("My teaching")} subtitle={t("Your sections and student lists.")} />
      <TermGate>
        {(term, termQuery) => (
          <Paged
            key={term}
            path={'/api/courses/my-sections/' + termQuery}
            itemsClassName="list"
            render={section => (
              <SectionCard section={section}>
                <IconButton icon="users" label={t("View students")} onClick={() => openRoster(
                  dialog,
                  `/api/courses/my-sections/${section.id}/students/`,
                  section.course.code
                )} />
              </SectionCard>
            )}
          />
        )}
      </TermGate>
    </>
  );
}
