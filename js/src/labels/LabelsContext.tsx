import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { defaultLabels, type StudioLabels } from './defaultLabels';

const LabelsContext = createContext<StudioLabels>(defaultLabels);

/** Merges `labels` over the nearest outer provider (or the English defaults). */
export function LabelsProvider({ labels, children }: { labels?: Partial<StudioLabels> | undefined; children: ReactNode }) {
  const outer = useContext(LabelsContext);
  const merged = useMemo<StudioLabels>(() => (labels ? { ...outer, ...labels } : outer), [outer, labels]);

  return <LabelsContext.Provider value={merged}>{children}</LabelsContext.Provider>;
}

export type Translate = (key: keyof StudioLabels, vars?: Record<string, string | number>) => string;

export function interpolate(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;

  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole));
}

/** `t(key, vars)` bound to the nearest LabelsProvider. */
export function useLabels(): Translate {
  const labels = useContext(LabelsContext);

  return useCallback<Translate>((key, vars) => interpolate(labels[key] ?? key, vars), [labels]);
}
