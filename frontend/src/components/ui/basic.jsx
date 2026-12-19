import { t } from '../../i18n/language.js';
import { UNAVAILABLE } from '../../api/client.js';
import { human } from '../../utils/format.js';

/** White box with an optional title. */
export function Card({ title, children, className = '' }) {
  return (
    <section className={('card ' + className).trim()}>
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}

export const Badge = ({ value }) => <span className="badge">{human(value)}</span>;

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

export function PageHead({ title, subtitle }) {
  return (
    <div className="page-head">
      <h1>{title}</h1>
      {subtitle && <p className="muted">{subtitle}</p>}
    </div>
  );
}

export const Row = ({ children }) => <div className="row">{children}</div>;

/** Toggle buttons such as Official / Student community / My posts. */
export function Tabs({ items, selected, onChange }) {
  return (
    <div className="row tabs">
      {items.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={String(id === selected)}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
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
