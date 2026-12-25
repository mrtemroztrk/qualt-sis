const paths = {
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  eyeOff: 'M3 3l18 18M10.6 5.1 12 5c6.5 0 10 7 10 7a19 19 0 0 1-3.1 3.9M6.1 6.1A19 19 0 0 0 2 12s3.5 7 10 7a11 11 0 0 0 5.1-1.3M10 10a3 3 0 0 0 4 4',
  refresh: 'M20 7v5h-5M4 17v-5h5M6.1 7a7 7 0 0 1 11.6-1L20 9M4 15l2.3 3A7 7 0 0 0 18 17',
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
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6',
  plus: 'M12 5v14M5 12h14',
  search: 'M18 11a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l5 5',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
  users: 'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M1 21a8 7 0 0 1 16 0M16 4a4 4 0 0 1 0 8M19 14a6 6 0 0 1 4 7',
  chevron: 'M9 6l6 6-6 6',
  back: 'M15 6l-6 6 6 6',
  book: 'M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3zM4 17a3 3 0 0 1 3-3h11',
  layers: 'M12 3 2 8l10 5 10-5zM2 13l10 5 10-5',
  building: 'M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2m-2 4h2m-2 4h2',
  calendar: 'M3 6h18v15H3zM3 10h18M8 3v5m8-5v5',
  close: 'M6 6l12 12M18 6 6 18',
  send: 'M12 19V5m-6 6 6-6 6 6',
  down: 'M6 9l6 6 6-6',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7z',
  chat: 'M4 5h16v11H9l-5 4z',
  target: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
};
const aliases = { teaching: 'catalog', advisor: 'registration', users: 'profile', management: 'learningOutcomes', libraryAdmin: 'library' };

export default function Icon({ name, size = 19 }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[aliases[name] || name]} />
  </svg>;
}
