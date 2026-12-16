import Paged from '../../components/ui/Paged.jsx';
import SectionCard from '../../components/academic/SectionCard.jsx';
import TermGate from '../../components/academic/TermGate.jsx';
import { Card, PageHead, Tabs } from '../../components/ui/basic.jsx';
import {
  CourseFilters,
  CourseManager,
  courseFilterQuery,
  MyLearningProfile,
  SectionMatrix,
  StudentProfiles
} from './learningParts.jsx';
import { useRemembered } from '../../context/AppStateContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

/** Management lists give course and instructor as ids; their details are in *_detail. */
const forCard = section => section.course_detail
  ? { ...section, course: section.course_detail, instructor: section.instructor_detail }
  : section;

function SectionPicker({ path, label, onOpen }) {
  return (
    <Paged
      path={path}
      render={section => (
        <SectionCard section={forCard(section)}>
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
  const [tab, setTab] = useRemembered('learningTab', 'outcomes');
  const [sectionKind, setSectionKind] = useRemembered('learningSectionKind', 'ALL');
  const [sectionDepartment, setSectionDepartment] = useRemembered('learningSectionDepartment', '');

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

  const teachingMatrices = (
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
  );

  if (!is('HEAD', 'ADMIN')) {
    return <>{head}{teachingMatrices}</>;
  }

  return (
    <>
      {head}

      <Tabs
        items={[
          ['outcomes', 'Course outcomes'],
          ['matrices', 'Section matrices'],
          ['profiles', 'Student profiles']
        ]}
        selected={tab}
        onChange={setTab}
      />

      {tab === 'outcomes' && <Card><CourseManager /></Card>}

      {tab === 'matrices' && (
        <>
          <Card title="Managed section matrices">
            {is('ADMIN') && !managedMatrixOpen && (
              <CourseFilters
                kind={sectionKind}
                setKind={setSectionKind}
                department={sectionDepartment}
                setDepartment={setSectionDepartment}
              />
            )}
            <TermGate>
              {(term, termQuery) => {
                const filters = courseFilterQuery(sectionKind, sectionDepartment);
                return managedMatrixOpen
                  ? <SectionMatrix sectionId={sectionId} managed onBack={back} />
                  : (
                    <SectionPicker
                      key={term + filters}
                      path={'/api/learning-outcomes/manage/sections/' + termQuery + (filters ? '&' + filters : '')}
                      label="Open managed matrix"
                      onOpen={id => open(id, true)}
                    />
                  );
              }}
            </TermGate>
          </Card>

          {is('HEAD') && !managedMatrixOpen && teachingMatrices}
        </>
      )}

      {tab === 'profiles' && <StudentProfiles />}
    </>
  );
}
