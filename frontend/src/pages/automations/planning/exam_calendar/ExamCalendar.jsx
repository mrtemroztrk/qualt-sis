import { t, notice, useLanguage } from '../../../../i18n/language.js';
import { download } from '../../../../api/client.js';
import { Card, Empty, Row } from '../../../../components/ui/basic.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import { date } from '../../../../utils/format.js';
import { base, Run, useResource } from '../../components/shared.jsx';

export default function ExamCalendar() {
  useLanguage();
  const [state, refresh] = useResource('calendar/');
  return <Loading state={state} retry={refresh}>{items =>
    <Card title={t("Upcoming assessments")}>
      <p>{t("Times are local. Download a new calendar file after date changes.")}</p>
      <Row>
        <button onClick={refresh}>{t("Refresh")}</button>
        <Run disabled={!items.length} action={() => download(base + 'calendar/download/', 'qualt-exams.ics')}>
          {t("Download calendar (.ics)")}
        </Run>
      </Row>
      {!items.length && <Empty>{t("No upcoming assessments.")}</Empty>}
      {items.map(item => <article className="auto-line" key={item.id}>
        <strong>{notice(item.section)} · {item.name}</strong>
        <Row>
          {date(item.start)} – {date(item.end)}
          {item.overlap && <span className="auto-state watch">{t("Overlaps another assessment")}</span>}
        </Row>
      </article>)}
    </Card>
  }</Loading>;
}
