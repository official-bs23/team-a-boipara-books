/** One stroke style for every icon, drawn on a 24 by 24 grid. An icon always stands beside its word. */
const PATHS = {
  today: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  customers: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 20c1-4 4-6 8-6s7 2 8 6',
  enquiries: 'M5 4h11l3 3v13H5zM9 9h6M9 13h6M9 17h3',
  late: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 3',
  report: 'M5 20V10M12 20V4M19 20v-7',
  leave: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
  attendance: 'M4 12l5 5L20 6',
  roster: 'M4 5h16v15H4zM4 10h16M10 10v10M15 10v10',
  employees: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 19c.6-3 3-5 6-5s5.4 2 6 5M16 5.5a3 3 0 010 5.5M17 14c2.2.5 3.6 2.2 4 5',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 100-4 2 2 0 000 4zM8 19a2 2 0 100-4 2 2 0 000 4z',
  more: 'M5 7h14M5 12h14M5 17h14',
  signOut: 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4',
  open: 'M7 10l5 5 5-5',
  language: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
  bell: 'M18 8a6 6 0 00-12 0c0 7-2 7-2 9h16c0-2-2-2-2-9M10 20h4',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
