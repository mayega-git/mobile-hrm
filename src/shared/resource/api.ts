import { useCallback, useEffect, useState } from 'react';

import { apiRequest } from '@/shared/api/client';
import { i18n } from '@/shared/i18n';
import { translate } from '@/shared/i18n/tx';

export const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Erreur inconnue.');

export const post = (path: string, body: unknown = {}) => apiRequest<unknown>(path, { method: 'POST', body });
export const put = (path: string, body: unknown = {}) => apiRequest<unknown>(path, { method: 'PUT', body });

export const text = (value: unknown): string =>
  value === null || value === undefined || value === '' ? '—' : typeof value === 'boolean' ? translate(i18n.language, value ? 'Oui' : 'Non') : String(value);
export const day = (value: unknown) => (value ? String(value).slice(0, 10) : '—');
export const money = (value: unknown) =>
  value === null || value === undefined || value === '' ? '—' : `${Number(value).toLocaleString(i18n.language?.startsWith('en') ? 'en-GB' : 'fr-FR')} XAF`;

type Result = { key: string; data: unknown; error: string | null };

/** GET with reload. Stays idle without a path and in demonstration mode. */
export function useResource<T>(path: string | null) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result>({ key: '', data: null, error: null });
  const active = path !== null;
  const key = `${path}#${version}`;

  useEffect(() => {
    if (!active) return;
    let alive = true;
    apiRequest<unknown>(path).then(
      (data) => alive && setResult({ key, data, error: null }),
      (error: unknown) => alive && setResult({ key, data: null, error: errorText(error) }),
    );
    return () => {
      alive = false;
    };
  }, [active, path, key]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = result.key === key;
  return {
    data: active && current ? (result.data as T) : null,
    error: active && current ? result.error : null,
    loading: active && !current,
    reload,
  };
}

export type PeriodKind = 'month' | 'quarter' | 'year';

export function currentPeriod(kind: PeriodKind, now = new Date()): string {
  const year = now.getFullYear();
  if (kind === 'year') return String(year);
  if (kind === 'quarter') return `${year}-Q${Math.floor(now.getMonth() / 3) + 1}`;
  return `${year}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/** Quarterly lists also step through the annual cycle: 2025-Q4, 2026 (annual), 2026-Q1. */
export function shiftPeriod(kind: PeriodKind, period: string, delta: number): string {
  const [head = '', tail = ''] = period.split('-');
  const year = Number(head);
  if (kind === 'year') return String(year + delta);
  if (kind === 'month') return currentPeriod('month', new Date(year, Number(tail) - 1 + delta, 1));
  const index = year * 5 + Number(tail.slice(1)) + delta;
  const quarter = index % 5;
  return quarter === 0 ? String(index / 5) : `${Math.floor(index / 5)}-Q${quarter}`;
}
