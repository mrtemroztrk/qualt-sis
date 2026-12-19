import { t, useLanguage } from '../../i18n/language.js';
import Loading from '../../components/ui/Loading.jsx';
import Paged from '../../components/ui/Paged.jsx';
import SectionCard from '../../components/academic/SectionCard.jsx';
import TermGate from '../../components/academic/TermGate.jsx';
import GradeSheet from './GradeSheet.jsx';
import { Card, DataTable, Empty, PageHead } from '../../components/ui/basic.jsx';
import { request } from '../../api/client.js';
import { useRemembered } from '../../context/AppStateContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import useLoad from '../../hooks/useLoad.js';

function StudentGrades({ termQuery }) {
  useLanguage();
  const state = useLoad(() => request('/api/grades/mine/' + termQuery), [termQuery]);

  return (
    <Loading state={state}>
      {sections => {
        if (!sections.length) return <Empty>{t("No published grades are available for this term.")}</Empty>;

        return sections.map(item => (
          <Card key={item.section.id ?? item.course.code} title={`${item.course.code} - ${item.course.name}`}>
            <p className="muted">
              {`${t("Section ")}${item.section.number} - ${item.instructor || t('Instructor not assigned')}`}
            </p>
            <p>
              {`${t("Average: ")}${item.average ?? '-'}${t(" - Graded weight: ")}${item.graded_weight ?? 0}% - ` +
                `${t("Earned: ")}${item.earned ?? '-'}`}
            </p>
            <DataTable
              headers={[t('Component'), t('Weight'), t('Score'), t('Status')]}
              rows={item.components.map(component => [
                component.name,
                `${component.weight}%`,
                component.score == null ? t('Not graded') : `${component.score} / ${component.max_score}`,
                component.is_published ? t('Published') : t('Pending')
              ])}
            />
          </Card>
        ));
      }}
    </Loading>
  );
}

function TeachingGrades({ term, termQuery }) {
  useLanguage();
  const [sectionId, setSectionId] = useRemembered('gradeSectionId', '');

  if (sectionId) return <GradeSheet sectionId={sectionId} onBack={() => setSectionId('')} />;

  return (
    <Paged
      key={term}
      path={'/api/courses/my-sections/' + termQuery}
      render={section => (
        <SectionCard section={section}>
          <button type="button" className="primary" onClick={() => setSectionId(String(section.id))}>
            {t("Manage grades")}
          </button>
        </SectionCard>
      )}
    />
  );
}

export default function Grades() {
  useLanguage();
  const { is } = useAuth();

  if (is('STUDENT')) {
    return (
      <>
        <PageHead title={t("Grades")} subtitle={t("Published scores and course averages.")} />
        <TermGate>
          {(term, termQuery) => <StudentGrades key={term} termQuery={termQuery} />}
        </TermGate>
      </>
    );
  }

  return (
    <>
      <PageHead title={t("Grades")} subtitle={t("Manage components and scores for your sections.")} />
      <TermGate>
        {(term, termQuery) => <TeachingGrades term={term} termQuery={termQuery} />}
      </TermGate>
    </>
  );
}
