import type { JSX } from 'react';

/*
 * Inline SVG icons (no data: URIs, no fonts), so they render under a strict
 * Content-Security-Policy. They draw with `currentColor`; size, colour and stroke
 * come from --fs-icon-size, --fs-icon-color and --fs-icon-stroke.
 */

/** 24×24 stroke paths of the builtin icons. */
const PATHS: Record<string, string> = {
  trigger: 'M13 2 4 14h7l-1 8 9-12h-7z',
  condition: 'M12 3 21 12 12 21 3 12z',
  action: 'M7 4v16l13-8z',
  flow: 'M4 7h11M12 3l4 4-4 4M20 17H9M12 13l-4 4 4 4',
  ai: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
  approval: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM8 12.5l2.8 2.8L16.5 9.5',
  notification: 'M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9zM10 20a2 2 0 0 0 4 0',
  lock: 'M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11',
  undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  request: 'M9 11V5a1.5 1.5 0 0 1 3 0v5M12 10V4a1.5 1.5 0 0 1 3 0v6M15 10V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-3l-2.5-4.3a1.5 1.5 0 0 1 2.6-1.5L6 14V8a1.5 1.5 0 0 1 3 0v3',
  schedule: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 7v5l3 2',
  response: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
  analyze: 'M10.5 17a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13zM21 21l-5.6-5.6M10.5 7.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z',
  table: 'M4 4h16v16H4zM4 9.5h16M4 15h16M10 9.5V20',
  export: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  fallback: 'M5 5h14v14H5zM12 12h.01',
};

/** Common icon names mapped to a builtin. */
const ALIASES: Record<string, string> = {
  bolt: 'trigger',
  zap: 'trigger',
  branch: 'condition',
  filter: 'condition',
  play: 'action',
  repeat: 'flow',
  sparkle: 'ai',
  sparkles: 'ai',
  check: 'approval',
  hand: 'approval',
  approve: 'approval',
  bell: 'notification',
  notify: 'notification',
  'on-request': 'request',
  manual: 'request',
  launch: 'request',
  clock: 'schedule',
  calendar: 'schedule',
  cron: 'schedule',
  timer: 'schedule',
  send: 'response',
  reply: 'response',
  respond: 'response',
  analysis: 'analyze',
  'ai-analyze': 'analyze',
  recipe: 'table',
  chart: 'table',
  sheet: 'table',
  download: 'export',
};

/** The builtin drawn for `name`: the icon itself, else the category's, else the fallback. */
export function resolveIcon(name: string | undefined, category?: string): string {
  for (const candidate of [name, category]) {
    if (candidate === undefined) continue;
    if (PATHS[candidate]) return candidate;
    const alias = ALIASES[candidate];
    if (alias) return alias;
  }

  return 'fallback';
}

/**
 * `<span class="fs-icon fs-icon-{name}">` with the builtin SVG inside. The class
 * stays, so a host can still style `.fs-icon-{name}` (and hide the builtin with
 * `--fs-icon-svg-display: none`).
 */
export function Icon({ name, category, className }: { name: string | undefined; category?: string | undefined; className?: string }): JSX.Element {
  const drawn = resolveIcon(name, category);

  return (
    <span className={['fs-icon', `fs-icon-${name ?? drawn}`, className].filter(Boolean).join(' ')} data-fs-icon={drawn} aria-hidden="true">
      <svg className="fs-icon__svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" focusable="false">
        <path d={PATHS[drawn]} />
      </svg>
    </span>
  );
}
