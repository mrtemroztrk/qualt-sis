import { useNavigate } from 'react-router-dom';
import { Card, Badge, Empty, Notice, Row } from '../../../../components/ui/basic.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import { useAuth } from '../../../../context/AuthContext.jsx';
import { date } from '../../../../utils/format.js';
import { useResource } from '../../components/shared.jsx';

const actions = {
  DRAFT: 'Check your selections and submit the form.',
  RETURNED: 'Review your advisor’s note before resubmitting.',
  SUBMITTED: 'Your advisor has the form. No action is needed.',
  APPROVED: 'Your approved courses are on your weekly schedule.',
};

export default function Advising() {
  const [state, refresh] = useResource('advising/');
  const { is } = useAuth();
  const student = is('STUDENT');
  const navigate = useNavigate();
  return <Loading state={state} retry={refresh}>{forms =>
    <Card title={student ? 'Registration status' : 'Forms waiting for your review'}>
      <Row>
        <button onClick={refresh}>Refresh</button>
        <button onClick={() => navigate(student ? '/registration' : '/advisor')}>
          {student ? 'Open course registration' : 'Open advisor review'}
        </button>
      </Row>
      {!forms.length && <Empty>{student ? 'No current form. Open registration to check term dates.' : 'No pending reviews.'}</Empty>}
      {forms.map(form => <article className="auto-line" key={form.id}>
        <Row>
          <strong>{!student && form.student + ' · '}{form.term}</strong>
          <Badge value={form.status} />
          {form.urgent && form.status !== 'APPROVED' && !(student && form.status === 'SUBMITTED') &&
            <span className="auto-state watch">Time sensitive</span>}
        </Row>
        {student && <p>{actions[form.status]}</p>}
        {form.note && <Notice>{form.note}</Notice>}
        {!form.has_advisor && <Notice>Contact student affairs to arrange an advisor.</Notice>}
        {form.submitted && <div>Submitted {date(form.submitted)}</div>}
        <small>Student registration deadline · {date(form.deadline)}</small>
      </article>)}
    </Card>
  }</Loading>;
}
