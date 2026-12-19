import { t, notice, useLanguage } from '../../../i18n/language.js';
import { useResource } from './shared.jsx';
import { date } from '../../../utils/format.js';
import { ErrorBox } from '../../../components/ui/basic.jsx';

export default function AttentionPanel({ open }) {
  useLanguage();
  const [state, refresh] = useResource('inbox/');
  const unread = (state.data || []).filter(item => !item.read);
  return <section className="center-updates">
    <div className="row spread">
      <h2>{t("Recent updates")}</h2>
      <button onClick={() => open('inbox')}>{t("View inbox")} {unread.length > 0 && '· ' + unread.length + ' ' + t('Unread')}</button>
    </div>
    {state.error ? <><ErrorBox error={state.error} /><button onClick={refresh}>{t("Try again")}</button></>
      : state.loading ? <small>{t("Checking for updates…")}</small>
      : !state.data?.length ? <small>{t("You’re up to date.")}</small>
      : (unread.length ? unread : state.data).slice(0, 3).map(item => <div key={item.id} className="center-update">
          <span>{notice(item.message)}</span><small>{date(item.created_at)}</small>
        </div>)}
  </section>;
}
