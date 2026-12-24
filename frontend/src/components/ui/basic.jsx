import { t } from '../../i18n/language.js';
import { UNAVAILABLE } from '../../api/client.js';
import { human } from '../../utils/format.js';

/** White box with an optional title. */
export function Card({ title, children, className = '', tour }) {
  return (
    <section className={('card ' + className).trim()} data-tour={tour}>
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}

const BADGE_TONES = {
  APPROVED: 'success', PUBLISHED: 'success', ACTIVE: 'success', CONFIRMED: 'success', COMPLETED: 'success',
  SUBMITTED: 'accent', PENDING: 'accent', WAITLISTED: 'accent', OPEN: 'accent',
  RETURNED: 'danger', REJECTED: 'danger', CANCELLED: 'danger', ARCHIVED: '', INACTIVE: 'danger'
};

/** Status chip; known statuses get a colour (green done, blue waiting, red returned). */
export const Badge = ({ value }) => {
  const tone = BADGE_TONES[String(value).toUpperCase()];
  return <span className={'badge' + (tone ? ' ' + tone : '')}>{human(value)}</span>;
};

export const Empty = ({ children = t('Nothing to show yet.') }) =>
  <p className="empty">{children}</p>;

export const Notice = ({ children, copy = false }) =>
  <p className={copy ? 'notice copy' : 'notice'}>{children}</p>;

export const Muted = ({ children }) => <p className="muted">{children}</p>;

export const Copy = ({ children }) => <p className="copy">{children}</p>;

export function ErrorBox({ error }) {
  if (!error) return null;
  return <p className="message" role="alert">{t(error.message || UNAVAILABLE)}</p>;
}

export function PageHead({ title, subtitle, action }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {action && <div className="page-action">{action}</div>}
    </div>
  );
}

export const Row = ({ children }) => <div className="row">{children}</div>;

/** Toggle buttons such as Official / Student community / My posts.
 *  `action` (optional) is shown at the right end of the tab row. */
export function Tabs({ items, selected, onChange, action }) {
  const tabs = (
    <div className="row tabs" role="tablist">
      {items.map(([id, label]) => (
        <button
          key={id}
          type="button"
          data-tour={'tab-' + id}
          role="tab"
          aria-selected={id === selected}
          aria-pressed={String(id === selected)}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
  if (!action) return tabs;
  return <div className="tabs-bar">{tabs}<div className="tabs-action">{action}</div></div>;
}

/**
 * One line of a list: icon, title, a short meta line and actions on the right.
 * Still a `.card` with an `h2` so guided tours keep finding it.
 */
export function ListRow({ icon, title, meta, extra, badges, children, className = '' }) {
  return (
    <section className={('card list-row ' + className).trim()}>
      {icon && <span className="list-icon" aria-hidden="true">{icon}</span>}
      <div className="list-main">
        <div className="list-title">
          <h2>{title}</h2>
          {badges}
        </div>
        {meta && <p className="list-meta">{meta}</p>}
        {extra}
      </div>
      {children && <div className="list-actions">{children}</div>}
    </section>
  );
}

/** Simple table. Cells may be text or React elements. */
export function DataTable({ headers, rows }) {
  if (!rows.length) return <Empty />;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>{headers.map((header, index) => <th key={index}>{header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((values, rowIndex) => (
            <tr key={rowIndex}>
              {values.map((value, index) => (
                <td key={index}>{value ?? '—'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
