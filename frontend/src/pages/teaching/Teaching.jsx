import ActionButton from '../../components/ui/ActionButton.jsx';
import Paged from '../../components/ui/Paged.jsx';
import SectionCard from '../../components/academic/SectionCard.jsx';
import TermGate from '../../components/academic/TermGate.jsx';
import { openRoster } from '../../components/academic/Roster.jsx';
import { PageHead } from '../../components/ui/basic.jsx';
import { useDialog } from '../../context/DialogContext.jsx';

export default function Teaching() {
  const dialog = useDialog();

  return (
    <>
      <PageHead title="My teaching" subtitle="Your sections and student lists." />
      <TermGate>
        {(term, termQuery) => (
          <Paged
            key={term}
            path={'/api/courses/my-sections/' + termQuery}
            render={section => (
              <SectionCard section={section}>
                <ActionButton onClick={() => openRoster(
                  dialog,
                  `/api/courses/my-sections/${section.id}/students/`,
                  section.course.code
                )}>
                  View students
                </ActionButton>
              </SectionCard>
            )}
          />
        )}
      </TermGate>
    </>
  );
}
