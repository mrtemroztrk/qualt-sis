import { t, useLanguage } from '../../../../i18n/language.js';
import { useState } from 'react';
import { request } from '../../../../api/client.js';
import { Card, Empty, Notice, Row } from '../../../../components/ui/basic.jsx';
import Loading from '../../../../components/ui/Loading.jsx';
import { date } from '../../../../utils/format.js';
import { base, Run, useResource } from '../../components/shared.jsx';

export default function Waitlist() {
  useLanguage();
  const [state, refresh] = useResource('waitlist/');
  const [message, setMessage] = useState('');
  async function change(path, method, success, data) {
    await request(base + 'waitlist/' + path, method, data);
    setMessage(success);
    refresh();
  }
  return <Loading state={state} retry={refresh}>{({ entries, sections }) => <>
    {message && <Notice>{message}</Notice>}
    <Card title={t("My waitlist")}>
      <p>{t("Seats are offered in order for up to two hours, until registration closes. Accepting adds the section to your draft. Submit it for advisor approval.")}</p>
      <button onClick={refresh}>{t("Refresh offers")}</button>
      {!entries.length && <Empty>{t("You have no active requests.")}</Empty>}
      {entries.map(item => {
        const active = new Date(item.expires_at) > new Date();
        return <div className="auto-line" key={item.id}>
          <strong>{item.name}</strong>
          <p>{!item.expires_at ? item.ahead + t(' waiting ahead of you') :
            active ? t('Accept by ') + date(item.expires_at) : t('Offer expired')}</p>
          <Row>
            {active && <Run primary action={() => change(item.id + '/', 'POST', t('Added to your registration draft.'))}>{t("Accept seat")}</Run>}
            <Run action={() => change(item.id + '/', 'DELETE', t('Request removed.'))}>{active ? t('Decline') : t('Leave waitlist')}</Run>
          </Row>
        </div>;
      })}
    </Card>
    <Card title={t("Full sections")}>
      {!sections.length && <Empty>{t("No other full sections are open for registration.")}</Empty>}
      {sections.map(s => <div className="auto-line row spread" key={s.id}>
        {s.name}
        <Run action={() => change('', 'POST', t('Joined the waitlist.'), { section: s.id })}>{t("Join waitlist")}</Run>
      </div>)}
    </Card>
  </>}</Loading>;
}
