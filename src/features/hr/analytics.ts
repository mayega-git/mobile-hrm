import { day, money, text } from '@/shared/resource/api';
import type { ResourceSpec, Row } from '@/shared/resource/types';

import { API, createIn, req } from './shared';

const latestFirst = (data: unknown): Row[] =>
  Array.isArray(data) ? [...(data as Row[])].sort((a, b) => String(b.periode).localeCompare(String(a.periode))) : [];
/** Rates are stored as fractions, as on the web. */
const percent = (value: unknown) => `${(Number(value ?? 0) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;

const dashboard = (key: string, title: string): ResourceSpec => ({
  key,
  title,
  note: key === 'kpi' ? 'Suivi des indicateurs clés de performance des Ressources Humaines' : 'Tableau de bord analytique de l\'organisation',
  permission: 'hrm:kpi:read',
  empty: 'Aucun indicateur capturé',
  list: () => `${API}/kpi`,
  rows: latestFirst,
  summary: (rows) => {
    const latest = rows[0]!;
    return [
      ['Effectif actif / total', `${latest.effectifActif} / ${latest.effectifTotal}`],
      ['Turnover', percent(latest.tauxTurnover)],
      ['Absentéisme', percent(latest.tauxAbsenteisme)],
      ['Masse salariale', money(latest.masseSalariale)],
      ['Couverture des compétences', percent(latest.couvertureCompetences)],
    ];
  },
  rowTitle: (s) => `Période ${text(s.periode)}`,
  rowSubtitle: (s) => `${s.effectifActif} actifs · turnover ${percent(s.tauxTurnover)} · absentéisme ${percent(s.tauxAbsenteisme)}`,
  detail: [
    ['Effectif total', (s) => s.effectifTotal],
    ['Effectif actif', (s) => s.effectifActif],
    ['Turnover', (s) => percent(s.tauxTurnover)],
    ['Absentéisme', (s) => percent(s.tauxAbsenteisme)],
    ['Masse salariale', (s) => money(s.masseSalariale)],
    ['Couverture des compétences', (s) => percent(s.couvertureCompetences)],
    ['Saisi le', (s) => day(s.createdAt)],
  ],
  create: {
    label: 'Nouveau snapshot',
    permission: 'hrm:kpi:create',
    fields: () => [
      req('periode', 'Période (AAAA-MM)', { type: 'month', initial: new Date().toISOString().slice(0, 7) }),
      req('effectifTotal', 'Effectif total', { type: 'number' }),
      req('effectifActif', 'Effectif actif', { type: 'number' }),
      req('tauxTurnover', 'Turnover (0-1)', { type: 'number' }),
      req('tauxAbsenteisme', 'Absentéisme (0-1)', { type: 'number' }),
      req('masseSalariale', 'Masse salariale', { type: 'number' }),
      req('couvertureCompetences', 'Couverture des compétences (0-1)', { type: 'number' }),
    ],
    submit: createIn('kpi'),
  },
});

export const ANALYTICS: ResourceSpec[] = [dashboard('analytics', 'Analytics des Ressources Humaines'), dashboard('kpi', 'Indicateurs des Ressources Humaines')];
