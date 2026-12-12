/** English defaults for every visible string. The host passes its own language via `labels`. */
export const defaultLabels = {
  'palette.title': 'Blocks',
} as const;

export type StudioLabels = { [K in keyof typeof defaultLabels]: string };
