import { t, useLanguage } from '../../i18n/language.js';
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
      itemsClassName="list"
      render={section => (
        <SectionCard section={forCard(section)}>
          <button type="button" className="primary" data-tour="open-matrix" onClick={() => onOpen(String(section.id))}>
            {label}
          </button>
        </SectionCard>
      )}
    />
  );
}

export default function LearningOutcomes() {
  useLanguage();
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
      title={t("Learning outcomes")}
      subtitle={t("Connect course outcomes, grading components and program outcomes.")}
    />
  );

  if (is('STUDENT')) {
    return <>{head}<MyLearningProfile /></>;
  }

  const managedMatrixOpen = is('HEAD', 'ADMIN') && sectionId && managed;

  const teachingMatrices = (
    <Card title={t("Teaching section matrix")}>
      <TermGate>
        {(term, termQuery) => sectionId && !managed
          ? <SectionMatrix sectionId={sectionId} onBack={back} />
          : (
            <SectionPicker
              key={term}
              path={'/api/courses/my-sections/' + termQuery}
              label={t("Open outcome matrix")}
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
          ['outcomes', t('Course outcomes')],
          ['matrices', t('Section matrices')],
          ['profiles', t('Student profiles')]
        ]}
        selected={tab}
        onChange={setTab}
      />

      {tab === 'outcomes' && <Card><CourseManager /></Card>}

      {tab === 'matrices' && (
        <>
          <Card title={t("Managed section matrices")}>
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
                      label={t("Open managed matrix")}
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
