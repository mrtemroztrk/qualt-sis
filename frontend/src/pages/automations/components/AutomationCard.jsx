import { t, useLanguage } from '../../../i18n/language.js';
const paths = {
  study: 'M4 3h16v18H4z M8 8h8 M8 13l3 3 5-6',
  inbox: 'M3 4h18v16H3z M3 12h5l2 3h4l2-3h5',
  digest: 'M5 3h14v18H5z M8 8h8M8 12h8M8 16h5',
  progress: 'M3 3v18h18 M7 16l4-6 4 3 6-8',
  revision: 'M12 6Q7 2 2 5v14q5-3 10 1 5-4 10-1V5q-5-3-10 1v14',
  calendar: 'M3 5h18v16H3z M7 3v4M17 3v4M3 10h18M7 14h2m4 0h2M7 17h2',
  advising: 'M5 4h14v17H5z M9 3h6v3H9z M8 13l3 3 5-6',
  queue: 'M5 3h14M5 21h14M7 3v5l5 4-5 4v5M17 3v5l-5 4 5 4v5',
  sections: 'M3 20h18M5 16V9h3v7zm6 0V4h3v12zm6 0v-5h3v5z',
  schedule: 'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18 M12 7v5l4 2',
  syllabus: 'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
  matrix: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  policies: 'M4 7h7m4 0h5M4 17h3m4 0h9M11 5h4v4h-4zM7 15h4v4H7z',
  runs: 'M3 11a9 9 0 1 1 2 7M3 4v7h6M12 7v5l4 2',
};

export default function AutomationCard({ tool, open, pinned, toggle }) {
  useLanguage();
  return <article className={'tool-card tone-' + tool.group}>
    <button className="tool-open" onClick={() => open(tool.id)} aria-label={tool.title}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[tool.id]} /></svg>
      <strong>{tool.title}</strong>
      <span>{tool.text}</span>
    </button>
    <button className="tool-star" aria-pressed={pinned} aria-label={t('Favorite ') + tool.title}
      title={pinned ? t('Remove favorite') : t('Add favorite')} onClick={() => toggle(tool.id)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 3 6 6 1-4.5 4.5 1 6-5.5-3-5.5 3 1-6L3 10l6-1z" /></svg>
    </button>
  </article>;
}
