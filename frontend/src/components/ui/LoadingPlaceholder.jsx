import { t, useLanguage } from '../../i18n/language.js';
import './loading-placeholder.css';

/** Visual loading feedback without inventing data or moving focus. */
export default function LoadingPlaceholder({ rows = 3 }) {
  useLanguage();
  return <div className="loading-placeholder" role="status" aria-live="polite">
    <span className="loading-caption">{t('Loading…')}</span>
    <div aria-hidden="true">{Array.from({ length: rows }, (_, index) => <div className="skeleton-row" key={index}>
      <span className="skeleton-icon" /><div><span className="skeleton-title" /><span className="skeleton-text" /></div>
    </div>)}</div>
  </div>;
}
