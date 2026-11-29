import Loading from '../../components/ui/Loading.jsx';
import TermGate from '../../components/academic/TermGate.jsx';
import { Card, DataTable, Empty, PageHead } from '../../components/ui/basic.jsx';
import { request } from '../../api/client.js';
import useLoad from '../../hooks/useLoad.js';
import { date, itemNotes } from '../../utils/format.js';

function ScheduleTerm({ termQuery }) {
  const state = useLoad(async () => {
    try {
      return { data: await request('/api/registration/schedule/' + termQuery) };
    } catch (error) {
      if (error.status === 404) return { missing: error.message };
      throw error;
    }
  }, [termQuery]);

  return (
    <Loading state={state}>
      {({ data, missing }) => {
        if (missing) return <Empty>{missing}</Empty>;

        return (
          <>
            {data.has_pending_changes && (
              <p className="notice">
                Changes are awaiting approval. This schedule shows your last approved selection.
              </p>
            )}

            <p className="muted">{'Approved ' + date(data.approved_at)}</p>

            {data.days.map(day => (
              <Card key={day.name} title={day.name}>
                <DataTable
                  headers={['Time', 'Course', 'Room', 'Instructor', 'Notes']}
                  rows={day.slots.map(slot => [
                    slot.start_time.slice(0, 5) + '–' + slot.end_time.slice(0, 5),
                    slot.course.code + ' · ' + slot.course.name,
                    slot.room || '—',
                    slot.instructor || '—',
                    itemNotes(slot)
                  ])}
                />
              </Card>
            ))}

            {!data.days.length && <Empty>No meeting times are available.</Empty>}

            {data.unscheduled.length > 0 && (
              <p className="notice">{'Times pending: ' + data.unscheduled.join(', ')}</p>
            )}
          </>
        );
      }}
    </Loading>
  );
}

export default function Schedule() {
  return (
    <>
      <PageHead title="Weekly schedule" subtitle="Your most recently approved course selection." />
      <TermGate>
        {(term, termQuery) => <ScheduleTerm key={term} termQuery={termQuery} />}
      </TermGate>
    </>
  );
}
