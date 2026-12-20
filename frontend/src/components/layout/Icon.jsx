const paths = {
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  moon: 'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
  overview: 'M3 10 12 3l9 7v11h-7v-7h-4v7H3Z',
  announcements: 'M3 9h5l12-5v16L8 15H3z M8 9v6l2 6H6l-2-6',
  catalog: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  automations: 'M14 2 4 14h7l-1 8 10-12h-7z',
  registration: 'M5 4h14v17H5z M9 3h6v4H9z M8 14l3 3 5-6',
  schedule: 'M3 6h18v15H3z M3 10h18 M8 3v5m8-5v5M7 14h3m4 0h3M7 17h3',
  library: 'M2 8 12 3l10 5H2Zm3 3v7m5-7v7m4-7v7m5-7v7M2 21h20',
  grades: 'M4 3v18h17M8 16v-4m5 4V5m5 11V9',
  outcomes: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 12l8-8',
  learningOutcomes: 'M2 9 12 4l10 5-10 5zM6 12v5q6 5 12 0v-5M22 9v7',
  feedback: 'M3 4h18v13H9l-6 4zM7 9h10m-10 4h6',
  sharing: 'M12 3 3 6v6q1 6 9 10 8-4 9-10V6zM8 12l3 3 5-6',
  discussions: 'M3 4h14v11H8l-5 4zM20 9h1v12l-5-3h-5',
  notifications: 'M4 17h16l-2-4V9a6 6 0 1 0-12 0v4zM10 21h4',
  profile: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17v.2',
  menu: 'M3 6h18M3 12h18M3 18h18',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
};
const aliases = { teaching: 'catalog', advisor: 'registration', users: 'profile', management: 'learningOutcomes', libraryAdmin: 'library' };

export default function Icon({ name, size = 19 }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[aliases[name] || name]} />
  </svg>;
}
