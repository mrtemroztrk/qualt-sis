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
  const state = useLoad(() => request('/api/grades/mine/' + termQuery), [termQuery]);

  return (
    <Loading state={state}>
      {sections => {
        if (!sections.length) return <Empty>No published grades are available for this term.</Empty>;

        return sections.map(item => (
          <Card key={item.section.id ?? item.course.code} title={`${item.course.code} - ${item.course.name}`}>
            <p className="muted">
              {`Section ${item.section.number} - ${item.instructor || 'Instructor not assigned'}`}
            </p>
            <p>
              {`Average: ${item.average ?? '-'} - Graded weight: ${item.graded_weight ?? 0}% - ` +
                `Earned: ${item.earned ?? '-'}`}
            </p>
            <DataTable
              headers={['Component', 'Weight', 'Score', 'Status']}
              rows={item.components.map(component => [
                component.name,
                `${component.weight}%`,
                component.score == null ? 'Not graded' : `${component.score} / ${component.max_score}`,
                component.is_published ? 'Published' : 'Pending'
              ])}
            />
          </Card>
        ));
      }}
    </Loading>
  );
}

function TeachingGrades({ term, termQuery }) {
  const [sectionId, setSectionId] = useRemembered('gradeSectionId', '');

  if (sectionId) return <GradeSheet sectionId={sectionId} onBack={() => setSectionId('')} />;

  return (
    <Paged
      key={term}
      path={'/api/courses/my-sections/' + termQuery}
      render={section => (
        <SectionCard section={section}>
          <button type="button" className="primary" onClick={() => setSectionId(String(section.id))}>
            Manage grades
          </button>
        </SectionCard>
      )}
    />
  );
}

export default function Grades() {
  const { is } = useAuth();

  if (is('STUDENT')) {
    return (
      <>
        <PageHead title="Grades" subtitle="Published scores and course averages." />
        <TermGate>
          {(term, termQuery) => <StudentGrades key={term} termQuery={termQuery} />}
        </TermGate>
      </>
    );
  }

  return (
    <>
      <PageHead title="Grades" subtitle="Manage components and scores for your sections." />
      <TermGate>
        {(term, termQuery) => <TeachingGrades term={term} termQuery={termQuery} />}
      </TermGate>
    </>
  );
}
