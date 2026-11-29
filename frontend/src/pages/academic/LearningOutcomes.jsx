import Paged from '../../components/ui/Paged.jsx';
import SectionCard from '../../components/academic/SectionCard.jsx';
import TermGate from '../../components/academic/TermGate.jsx';
import { Card, PageHead } from '../../components/ui/basic.jsx';
import {
  CourseManager,
  MyLearningProfile,
  SectionMatrix,
  StudentProfiles
} from './learningParts.jsx';
import { useRemembered } from '../../context/AppStateContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

function SectionPicker({ path, label, onOpen }) {
  return (
    <Paged
      path={path}
      render={section => (
        <SectionCard section={section}>
          <button type="button" className="primary" onClick={() => onOpen(String(section.id))}>
            {label}
          </button>
        </SectionCard>
      )}
    />
  );
}

export default function LearningOutcomes() {
  const { is } = useAuth();
  const [sectionId, setSectionId] = useRemembered('learningSectionId', '');
  const [managed, setManaged] = useRemembered('learningManagedSection', false);

  const open = (id, isManaged) => {
    setManaged(isManaged);
    setSectionId(id);
  };
  const back = () => setSectionId('');

  const head = (
    <PageHead
      title="Learning outcomes"
      subtitle="Connect course outcomes, grading components and program outcomes."
    />
  );

  if (is('STUDENT')) {
    return <>{head}<MyLearningProfile /></>;
  }

  const managedMatrixOpen = is('HEAD', 'ADMIN') && sectionId && managed;

  return (
    <>
      {head}

      {is('HEAD', 'ADMIN') && (
        <>
          <Card><CourseManager /></Card>

          <Card title="Managed section matrices">
            <TermGate>
              {(term, termQuery) => managedMatrixOpen
                ? <SectionMatrix sectionId={sectionId} managed onBack={back} />
                : (
                  <SectionPicker
                    key={term}
                    path={'/api/courses/manage/sections/' + termQuery}
                    label="Open managed matrix"
                    onOpen={id => open(id, true)}
                  />
                )}
            </TermGate>
          </Card>

          {!managedMatrixOpen && <StudentProfiles />}
        </>
      )}

      {is('INSTRUCTOR', 'HEAD') && !managedMatrixOpen && (
        <Card title="Teaching section matrix">
          <TermGate>
            {(term, termQuery) => sectionId && !managed
              ? <SectionMatrix sectionId={sectionId} onBack={back} />
              : (
                <SectionPicker
                  key={term}
                  path={'/api/courses/my-sections/' + termQuery}
                  label="Open outcome matrix"
                  onOpen={id => open(id, false)}
                />
              )}
          </TermGate>
        </Card>
      )}
    </>
  );
}
