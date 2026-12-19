import { t, notice, useLanguage } from '../../../../i18n/language.js';
import { download } from '../../../../api/client.js';
import { Card, DataTable, Empty, Notice, Row } from '../../../../components/ui/basic.jsx';
import { base, Run } from '../../components/shared.jsx';

export default function Report({ data, path, id }) {
  useLanguage();
  return <>
    <Card title={t("Academic checks")}>
      {data.issues.length
        ? <ul>{data.issues.map(issue => <li key={issue}>{notice(issue)}</li>)}</ul>
        : <Notice>{t("No configuration or grading gaps found.")}</Notice>}
    </Card>
    <Card title={t("Accreditation report")}>
      <p>{data.roster} {t("approved students · Target")} {data.target}{t("% · Published results only")}</p>
      <Row>
        {['pdf', 'xlsx'].map(type => <Run key={type} action={() =>
          download(base + path + 'report/' + type + '/', 'section-' + id + '.' + type)
        }>{t("Download")} {type === 'pdf' ? 'PDF' : 'Excel'}</Run>)}
      </Row>
      {data.improve.length > 0 && <Notice>{t("Below the mean target ·")} {data.improve.join(', ')}</Notice>}
      {!data.outcomes.length && <Empty>{t("No active learning outcomes.")}</Empty>}
      {data.outcomes.map(row => <div className="auto-line" key={row.code}>
        <strong>{row.code} · {row.title}</strong>
        <p>{t("Program links (relative weights) ·")} {row.links.join(', ') || t('None')}</p>
        {row.measured ? <>
          <Row>
            <progress value={row.average} max="100" aria-label={row.code + ' mean'} />
            {t("Mean")} {row.average}% · {row.met} / {row.measured} {t("measured students at target (")}{row.rate}%)
          </Row>
          {data.previous_term && <small>{data.previous_term} {t("mean ·")} {row.previous ?? t('Unmeasured')}</small>}
          <DataTable headers={[t('Below 50%'), t('50% to under 70%'), t('70% and above')]} rows={[row.distribution]} />
        </> : <Empty>{t("No published evidence yet.")}</Empty>}
      </div>)}
    </Card>
  </>;
}
