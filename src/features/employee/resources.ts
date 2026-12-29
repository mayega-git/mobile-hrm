import { loanProgress, loanSchedule, SCHEDULE_CSV } from '@/features/hr/shared';
import { apiRequest } from '@/shared/api/client';
import { day, money, post, text } from '@/shared/resource/api';
import type { ResourceSpec, Row } from '@/shared/resource/types';

import {
  APTITUDES,
  CERTIFICATE_TYPES,
  ENROLLMENT_STATUS,
  EXPENSE_CATEGORIES,
  EXPENSE_STATUS,
  labelOf,
  LOAN_STATUS,
  MISSION_STATUS,
  REQUEST_STATUS,
  REVIEW_STATUS,
  TIMESHEET_STATUS,
  toOptions,
  VISIT_TYPES,
} from './labels';
import { myEmployeeId } from './self-kit';

/** Self-service modules of the employee menu ("my" records only). */

const list = (value: unknown): Row[] => (Array.isArray(value) ? (value as Row[]) : []);
const at = (key: string) => (data: unknown) => list((data as Row)[key]);
const sum = (rows: Row[], key: string) => rows.reduce((total, row) => total + Number(row[key] ?? 0), 0);
const enc = encodeURIComponent;
const currentMonth = () => new Date().toISOString().slice(0, 7);

const payslips: ResourceSpec = {
  key: 'my-payslips',
  title: 'Mes bulletins',
  list: () => '/api/hrm/payroll/mine',
  id: (p) => String(p.entryId),
  rowTitle: (p) => `Bulletin ${p.periode}`,
  rowSubtitle: (p) => `Net ${money(p.net)}`,
  summary: (rows) => {
    const year = String(new Date().getFullYear());
    const ofYear = rows.filter((p) => String(p.periode).startsWith(year));
    const last = [...rows].sort((a, b) => String(b.periode).localeCompare(String(a.periode)))[0];
    return [
      [`Cumul brut ${year}`, money(sum(ofYear, 'brut'))],
      [`Cumul net ${year}`, money(sum(ofYear, 'net'))],
      [`Cumul impôt ${year}`, money(sum(ofYear, 'incomeTax'))],
      ['Part du net dans le brut', `${last && Number(last.brut) > 0 ? Math.round((Number(last.net) / Number(last.brut)) * 100) : 0} %`,
        last && Number(last.brut) > 0 ? Number(last.net) / Number(last.brut) : 0],
    ];
  },
  files: (p) => [
    {
      key: 'pdf',
      label: 'Bulletin (PDF)',
      name: `bulletin-${p.periode}`,
      create: async () => (await post(`/api/hrm/payroll/mine/${enc(p.entryId)}/document`)) as { fileId?: string; fileName?: string },
    },
  ],
  detail: [
    ['Salaire de base', (p) => money(p.salaireBase)],
    ['Brut', (p) => money(p.brut)],
    ['Retenues', (p) => money(p.totalDeductions)],
    ['Impôt sur le revenu', (p) => money(p.incomeTax)],
    ['Net à payer', (p) => money(p.net)],
    ['Charges patronales', (p) => money(p.employerCharges)],
    ['Date de paiement', (p) => day(p.paymentDate)],
  ],
  related: [
    {
      key: 'lines',
      title: 'Lignes du bulletin',
      path: (p) => `/api/hrm/payroll/mine/${enc(p.entryId)}/payslip`,
      rowTitle: (line) => text(line.libelle),
      rowSubtitle: (line) => money(line.montant),
    },
  ],
};

const expenses: ResourceSpec = {
  key: 'my-expenses',
  title: 'Mes notes de frais',
  permission: 'hrm:expense:read',
  list: () => '/api/hrm/expenses/mine',
  rows: at('reports'),
  rowTitle: (r) => text(r.motif ?? r.periode),
  rowSubtitle: (r) => `${r.periode} · ${money(r.totalMontant)}`,
  badge: (r) => labelOf(EXPENSE_STATUS, r.status),
  filter: { value: (r) => r.status, options: EXPENSE_STATUS },
  detail: [
    ['Statut', (r) => labelOf(EXPENSE_STATUS, r.status)],
    ['Période', (r) => r.periode],
    ['Total', (r) => money(r.totalMontant)],
  ],
  actions: [
    {
      key: 'submit',
      label: 'Soumettre',
      permission: 'hrm:expense:create',
      when: (r) => r.status === 'DRAFT',
      run: (r) => post(`/api/hrm/expenses/${enc(r.id)}/submit`),
    },
  ],
  create: {
    label: 'Nouvelle note',
    permission: 'hrm:expense:create',
    fields: () => [
      { key: 'motif', label: 'Objet', required: true },
      { key: 'periode', label: 'Période', type: 'month', required: true, initial: currentMonth() },
      {
        key: 'missionOrderId',
        label: 'Ordre de mission lié',
        source: {
          path: '/api/hrm/mission-orders/mine',
          rows: (data: { orders?: Record<string, never>[] }) => data.orders ?? [],
          option: (m: Row) => ({ value: String(m.id), label: `${m.destination} · ${day(m.dateDebut)}` }),
        },
      },
    ],
    submit: async (body) => post('/api/hrm/expenses', { ...body, employeeId: await myEmployeeId() }),
  },
  related: [
    {
      key: 'lines',
      title: 'Dépenses',
      path: (r) => `/api/hrm/expenses/${enc(r.id)}/lines`,
      rowTitle: (line) => text(line.description),
      rowSubtitle: (line) => `${labelOf(EXPENSE_CATEGORIES, line.categorie)} · ${money(line.montant)}`,
      form: {
        label: 'Ajouter une dépense',
        permission: 'hrm:expense:create',
        when: (report) => report?.status === 'DRAFT',
        fields: () => [
          { key: 'categorie', label: 'Catégorie', options: toOptions(EXPENSE_CATEGORIES), initial: 'TRANSPORT' },
          { key: 'description', label: 'Description', required: true },
          { key: 'montant', label: 'Montant (XAF)', type: 'number', required: true },
          { key: 'justificatifFileId', label: 'Justificatif', type: 'file' },
        ],
        submit: (body, _ctx, report) => post(`/api/hrm/expenses/${enc(report!.id)}/lines`, body),
      },
    },
  ],
};

const loans: ResourceSpec = {
  key: 'my-loans',
  title: 'Mes avances et prêts',
  permission: 'hrm:loan:read',
  list: () => '/api/hrm/loans/mine',
  rows: at('loans'),
  rowTitle: (l) => text(l.motif),
  rowSubtitle: (l) => `${money(l.montant)} · reste ${money(l.soldeRestant)}`,
  badge: (l) => labelOf(LOAN_STATUS, l.status),
  progress: loanProgress,
  filter: { value: (l) => l.status, options: LOAN_STATUS },
  csv: {
    name: 'mes-prets',
    columns: [
      ['Motif', (l) => l.motif],
      ['Montant', (l) => l.montant],
      ['Mensualité', (l) => l.mensualite],
      ['Solde restant', (l) => l.soldeRestant],
      ['Statut', (l) => labelOf(LOAN_STATUS, l.status)],
    ],
  },
  summary: (rows) => {
    const running = rows.filter((l) => l.status === 'APPROVED' || l.status === 'IN_REPAYMENT');
    return [
      ['Reste à rembourser', money(sum(running, 'soldeRestant'))],
      ['Mensualités en cours', money(sum(running, 'mensualite'))],
    ];
  },
  detail: [
    ['Statut', (l) => labelOf(LOAN_STATUS, l.status)],
    ['Montant', (l) => money(l.montant)],
    ['Solde restant', (l) => money(l.soldeRestant)],
    ['Mensualité', (l) => money(l.mensualite)],
    ['Échéances', (l) => l.nbEcheances],
    ['Début', (l) => day(l.dateDebut)],
  ],
  create: {
    label: 'Demander une avance',
    fields: () => [
      { key: 'montant', label: 'Montant (XAF)', type: 'number', required: true },
      {
        key: 'nbEcheances',
        label: 'Nombre de mensualités',
        type: 'number',
        required: true,
        hint: (v) =>
          Number(v.montant) > 0 && Number(v.nbEcheances) > 0
            ? `Mensualité estimée : ${money(Math.round(Number(v.montant) / Number(v.nbEcheances)))}`
            : null,
      },
      { key: 'motif', label: 'Motif', type: 'multiline', required: true },
    ],
    submit: (body) => post('/api/hrm/loans/mine', body),
  },
  related: [
    {
      key: 'schedule',
      title: 'Tableau d’amortissement',
      csv: SCHEDULE_CSV,
      path: (l) => `/api/hrm/loans/${enc(l.id)}/repayments`,
      rows: (data, _ctx, loan) => loanSchedule(loan, list(data)),
      rowTitle: (r) => `${r.n}. ${day(r.dueDate)}`,
      rowSubtitle: (r) => `Mensualité ${money(r.amount)} · capital restant ${money(r.remaining)}`,
      badge: (r) => String(r.state),
    },
    {
      key: 'repayments',
      title: 'Remboursements',
      path: (l) => `/api/hrm/loans/${enc(l.id)}/repayments`,
      rowTitle: (r) => `${r.period} · ${money(r.montant)}`,
      rowSubtitle: (r) => `Solde après : ${money(r.soldeApres)}`,
    },
  ],
};

const HOURS = [
  ['heuresNormales', 'Heures normales'],
  ['heuresSupplementaires', 'Heures supplémentaires'],
  ['heuresNuit', 'Heures de nuit'],
  ['heuresWeekend', 'Heures de week-end'],
  ['absencesNonJustifiees', 'Absences non justifiées (h)'],
] as const;

/** Overtime premiums applied by payroll, as listed on the web. */
export function payImpact(sheet: Row | undefined): [string, string][] {
  const rows: [string, unknown, string][] = [
    ['Impact paie : heures sup. de jour (+25 %)', sheet?.heuresSupplementaires, 'h'],
    ['Impact paie : heures de nuit (+50 %)', sheet?.heuresNuit, 'h'],
    ['Impact paie : heures de week-end (+75 %)', sheet?.heuresWeekend, 'h'],
    ['Impact paie : absences retenues', sheet?.absencesNonJustifiees, 'j'],
  ];
  return rows.filter(([, value]) => Number(value) > 0).map(([label, value, unit]) => [label, `${Number(value)} ${unit}`]);
}

const timesheets: ResourceSpec = {
  key: 'my-timesheets',
  title: 'Mon temps',
  permission: 'hrm:timesheet:read',
  list: () => '/api/hrm/timesheets/mine',
  rows: at('history'),
  rowTitle: (t) => `Pointage ${t.periode}`,
  rowSubtitle: (t) => `${text(t.heuresNormales)} h normales · ${text(t.heuresSupplementaires)} h sup.`,
  badge: (t) => labelOf(TIMESHEET_STATUS, t.status),
  detail: [
    ['Statut', (t) => labelOf(TIMESHEET_STATUS, t.status)],
    ...HOURS.map(([key, label]) => [label, (t: Row) => t[key]] as [string, (t: Row) => unknown]),
    ['Motif du rejet', (t) => t.rejectionComment],
  ],
  actions: [
    {
      key: 'submit',
      label: 'Soumettre',
      permission: 'hrm:timesheet:create',
      when: (t) => t.status === 'DRAFT',
      run: (t) => post(`/api/hrm/timesheets/${enc(t.id)}/submit`),
    },
  ],
  create: {
    label: 'Nouveau pointage',
    permission: 'hrm:timesheet:create',
    fields: () => [
      { key: 'periode', label: 'Période', type: 'month', required: true, initial: currentMonth() },
      ...HOURS.map(([key, label], i) => ({
        key,
        label,
        type: 'number' as const,
        required: true,
        initial: i === 0 ? undefined : '0',
      })),
    ],
    submit: async (body) => post('/api/hrm/timesheets', { ...body, employeeId: await myEmployeeId() }),
  },
};

const missions: ResourceSpec = {
  key: 'my-mission-orders',
  title: 'Mes missions',
  permission: 'hrm:mission:read',
  list: () => '/api/hrm/mission-orders/mine',
  rows: at('orders'),
  rowTitle: (m) => text(m.destination),
  rowSubtitle: (m) => `${day(m.dateDebut)} → ${day(m.dateFin)}`,
  badge: (m) => labelOf(MISSION_STATUS, m.status),
  filter: { value: (m) => m.status, options: MISSION_STATUS },
  detail: [
    ['Statut', (m) => labelOf(MISSION_STATUS, m.status)],
    ['Objet', (m) => m.objet],
    ['Début', (m) => day(m.dateDebut)],
    ['Fin', (m) => day(m.dateFin)],
    ['Centre de coût', (m) => m.centreCout],
    ['Avance', (m) => money(m.reconciliation?.advance)],
    ['Dépenses approuvées', (m) => money(m.reconciliation?.approvedExpenses)],
    ['Dépenses en attente', (m) => money(m.reconciliation?.pendingExpenses)],
    ['Solde', (m) => money(m.reconciliation?.balance)],
    ['Motif de la décision', (m) => m.decisionReason],
  ],
  actions: [
    {
      key: 'accept',
      label: 'Accepter',
      permission: 'hrm:mission:accept',
      when: (m) => m.status === 'PENDING_ACCEPTANCE',
      run: (m) => post(`/api/hrm/mission-orders/${enc(m.id)}/accept`),
    },
    {
      key: 'decline',
      label: 'Refuser',
      permission: 'hrm:mission:accept',
      when: (m) => m.status === 'PENDING_ACCEPTANCE',
      fields: () => [{ key: 'reason', label: 'Motif', type: 'multiline', required: true }],
      run: (m, body) => post(`/api/hrm/mission-orders/${enc(m.id)}/decline`, body),
    },
    {
      key: 'justify',
      label: 'Justifier l’avance',
      permission: 'hrm:expense:create',
      when: (m) => Number(m.montantAvance ?? m.reconciliation?.advance ?? 0) > 0 && (m.status === 'IN_PROGRESS' || m.status === 'COMPLETED'),
      fields: (m) => [
        { key: 'motif', label: 'Objet', required: true, initial: `Mission ${m.destination}` },
        { key: 'periode', label: 'Période', type: 'month', required: true, initial: currentMonth() },
      ],
      run: async (m, body) => post('/api/hrm/expenses', { ...body, missionOrderId: m.id, employeeId: await myEmployeeId() }),
    },
  ],
};

/** Visits and certificates live in one list, told apart by `kind`. */
const medical: ResourceSpec = {
  key: 'my-medical',
  title: 'Mon suivi médical',
  permission: 'hrm:medical:read',
  list: () => '/api/hrm/medical/mine',
  rows: (data) => [
    ...list((data as Row).visits).map((v) => ({ ...v, kind: 'visit' })),
    ...list((data as Row).certificates).map((c) => ({ ...c, kind: 'certificate' })),
  ],
  rowTitle: (r) =>
    r.kind === 'visit' ? labelOf(VISIT_TYPES, r.visitType) : `Certificat ${labelOf(CERTIFICATE_TYPES, r.typeCertificat)}`,
  rowSubtitle: (r) =>
    r.kind === 'visit'
      ? `${day(r.dateVisite)} · prochaine échéance ${day(r.prochaineEcheance)}`
      : `${day(r.dateEmission)} → ${day(r.dateExpiration)}`,
  badge: (r) => (r.kind === 'visit' ? labelOf(APTITUDES, r.resultatAptitude) : r.statut),
  files: (r) =>
    r.kind === 'visit'
      ? [{ key: 'fitness', label: 'Fiche d’aptitude (PDF)', name: 'fiche-aptitude', path: `/api/hrm/medical/visits/${enc(r.id)}/fitness-certificate` }]
      : r.fichierId
        ? [{ key: 'certificat', label: 'Certificat', name: 'certificat', fileId: String(r.fichierId) }]
        : [],
  filter: { value: (r) => r.kind, options: { visit: 'Visites', certificate: 'Certificats' } },
  create: {
    label: 'Déposer un certificat',
    fields: () => [
      { key: 'typeCertificat', label: 'Type', options: toOptions(CERTIFICATE_TYPES), initial: 'ARRET_MALADIE', required: true },
      { key: 'dateEmission', label: 'Date d’émission', type: 'date', required: true },
      { key: 'dateExpiration', label: 'Date d’expiration', type: 'date', required: true },
      { key: 'fichierId', label: 'Fichier', type: 'file' },
    ],
    submit: (body) => post('/api/hrm/medical/mine', body),
  },
};

/** Enrollments, pending requests and the catalogue one can apply to. */
const trainingRows = (data: unknown): Row[] => {
  const payload = data as Row;
  const catalogue = list(payload.trainings);
  const titles = new Map(catalogue.map((t) => [t.id, t.intitule]));
  return [
    ...list(payload.enrollments).map((e) => ({ ...e, kind: 'enrollment', intitule: titles.get(e.trainingId) })),
    ...list(payload.requests).map((r) => ({ ...r, kind: 'request', intitule: titles.get(r.trainingId) })),
    ...catalogue.filter((t) => t.status === 'PLANNED').map((t) => ({ ...t, kind: 'catalogue' })),
  ];
};

const trainings: ResourceSpec = {
  key: 'my-trainings',
  title: 'Mes formations',
  permission: 'hrm:training:read',
  list: () => '/api/hrm/trainings/mine',
  rows: trainingRows,
  rowTitle: (r) => text(r.intitule),
  rowSubtitle: (r) =>
    r.kind === 'catalogue'
      ? [r.organisme, `${day(r.dateDebut)} → ${day(r.dateFin)}`, r.lieu].filter(Boolean).join(' · ')
      : text(r.motivation ?? r.noteEvaluation),
  badge: (r) =>
    r.kind === 'enrollment'
      ? labelOf(ENROLLMENT_STATUS, r.status)
      : r.kind === 'request'
        ? labelOf(REQUEST_STATUS, r.status)
        : undefined,
  filter: { value: (r) => r.kind, options: { enrollment: 'Mes inscriptions', request: 'Mes demandes', catalogue: 'Catalogue' } },
  summary: (rows) => [
    ['Formations terminées', rows.filter((r) => r.kind === 'enrollment' && r.status === 'COMPLETED').length],
    ['En cours', rows.filter((r) => r.kind === 'enrollment' && r.status === 'ENROLLED').length],
    ['Demandes en attente', rows.filter((r) => r.kind === 'request' && r.status === 'PENDING').length],
  ],
  files: (r) => (r.attestationFileId ? [{ key: 'attestation', label: 'Attestation', name: 'attestation', fileId: String(r.attestationFileId) }] : []),
  actions: [
    {
      key: 'request',
      label: 'Demander cette formation',
      permission: 'hrm:training:request',
      when: (r) => r.kind === 'catalogue',
      fields: () => [{ key: 'motivation', label: 'Motivation', type: 'multiline' }],
      run: (r, body) => post('/api/hrm/trainings/requests', { ...body, trainingId: r.id }),
    },
    {
      key: 'cancel-request',
      label: 'Annuler la demande',
      permission: 'hrm:training:request',
      when: (r) => r.kind === 'request' && r.status === 'PENDING',
      run: (r) => post(`/api/hrm/trainings/requests/${enc(r.id)}/cancel`),
    },
  ],
};

const reviews: ResourceSpec = {
  key: 'my-reviews',
  title: 'Mes évaluations',
  permission: 'hrm:review:read',
  list: () => '/api/hrm/reviews/mine',
  rows: at('reviews'),
  rowTitle: (r) => `Évaluation ${r.periode}`,
  summary: (rows) =>
    rows
      .filter((r) => r.noteGlobale != null)
      .sort((a, b) => String(a.periode).localeCompare(String(b.periode)))
      .slice(-6)
      .map((r): [string, string, number] => [String(r.periode), `${r.noteGlobale} / 5`, Number(r.noteGlobale) / 5]),
  rowSubtitle: (r) => text(r.evaluateurDisplayName),
  badge: (r) => labelOf(REVIEW_STATUS, r.status),
  detail: [
    ['Statut', (r) => labelOf(REVIEW_STATUS, r.status)],
    ['Évaluateur', (r) => r.evaluateurDisplayName],
    ['Note globale', (r) => r.noteGlobale],
    ['Commentaires', (r) => r.commentaires],
    ['Plan d’action', (r) => r.planAction],
  ],
  actions: [
    {
      key: 'acknowledge',
      label: 'Accuser réception',
      when: (r) => r.status === 'SUBMITTED',
      run: (r) => post(`/api/hrm/reviews/${enc(r.id)}/acknowledge-mine`),
    },
  ],
  related: [
    {
      key: 'objectives',
      title: 'Objectifs',
      path: (r) => `/api/hrm/reviews/${enc(r.id)}/objectives`,
      rowTitle: (o) => text(o.description),
      rowSubtitle: (o) => [`Poids ${text(o.poids)} %`, `Note ${text(o.noteAtteinte)}`, o.commentaire].filter(Boolean).join(' · '),
    },
  ],
};

const skills: ResourceSpec = {
  key: 'my-skills',
  title: 'Mes compétences',
  permission: 'hrm:skill:read',
  list: () => '/api/hrm/skills/mine',
  rows: at('skills'),
  rowTitle: (s) => text(s.skillName),
  rowSubtitle: (s) =>
    [s.skillCategory, `Niveau ${text(s.niveauActuel)} sur ${text(s.niveauAttendu)} attendu`].filter(Boolean).join(' · '),
  progress: (s) => Number(s.niveauActuel ?? 0) / 5,
  badge: (s) => (Number(s.niveauActuel) < Number(s.niveauAttendu) ? 'À améliorer' : undefined),
  summary: (rows) => [
    ['Compétences', rows.length],
    ['Niveau moyen', rows.length ? Math.round((sum(rows, 'niveauActuel') / rows.length) * 10) / 10 : '—'],
    ['À améliorer', rows.filter((s) => Number(s.niveauActuel) < Number(s.niveauAttendu)).length],
  ],
};

/* Headers of the web pages (dark card, tiles, charts), with the web's own calculations. */

const num = (value: unknown) => Number(value ?? 0) || 0;
const yearOf = (value: unknown) => String(value ?? '').slice(0, 4);
const today = () => new Date().toISOString().slice(0, 10);
const bars = (entries: [string, number][]): [string, string, number][] => {
  const max = Math.max(1, ...entries.map(([, value]) => value));
  return entries.map(([label, value]) => [label, money(value), value / max]);
};

const expenseHeader: Partial<ResourceSpec> = {
  note: 'Saisie, suivi de remboursement et historique.',
  rows: (data) => {
    const lines = list((data as Row).lines);
    return list((data as Row).reports).map((r) => ({ ...r, lineCount: lines.filter((l) => l.expenseReportId === r.id).length }));
  },
  rowSubtitle: (r) => `${r.periode} · ${money(r.totalMontant)} · ${r.lineCount} ligne(s)`,
  years: (r) => yearOf(r.periode),
  hero: (rows, ctx, _data, year) => {
    const due = rows.filter((r) => r.status === 'SUBMITTED' || r.status === 'APPROVED');
    const reimbursed = sum(rows.filter((r) => r.status === 'REIMBURSED' && yearOf(r.periode) === year), 'totalMontant');
    return {
      eyebrow: ctx.tx('En cours de remboursement'),
      title: money(sum(due, 'totalMontant')),
      lines: [
        ctx.tx('Montant que l\'entreprise vous doit'),
        ctx.tx('{count} en attente de validation', { count: rows.filter((r) => r.status === 'SUBMITTED').length }),
        ctx.tx('{count} approuvé · à payer', { count: rows.filter((r) => r.status === 'APPROVED').length }),
        `${ctx.tx('Remboursé en {year}', { year })} : ${money(reimbursed)}`,
      ],
    };
  },
  charts: (rows, ctx, data, year) => {
    const inYear = rows.filter((r) => yearOf(r.periode) === year);
    const periods = [...new Set(inYear.map((r) => String(r.periode)))].sort();
    const ids = new Set(inYear.map((r) => r.id));
    const byCategory = new Map<string, number>();
    for (const line of list((data as Row).lines)) {
      if (!ids.has(String(line.expenseReportId))) continue;
      const label = ctx.tx(labelOf(EXPENSE_CATEGORIES, String(line.categorie ?? 'AUTRES').toUpperCase()));
      byCategory.set(label, (byCategory.get(label) ?? 0) + num(line.montant));
    }
    return [
      { title: ctx.tx('Mes dépenses par mois'), figures: bars(periods.map((p) => [p, sum(inYear.filter((r) => r.periode === p), 'totalMontant')])) },
      { title: ctx.tx('Répartition par catégorie'), figures: bars([...byCategory.entries()].sort((a, b) => b[1] - a[1])) },
    ];
  },
};

const loanHeader: Partial<ResourceSpec> = {
  note: 'Demandes, échéanciers et historique de remboursement',
  hero: (rows, ctx) => {
    const active = rows.find((l) => l.status === 'IN_REPAYMENT') ?? rows.find((l) => l.status === 'APPROVED');
    if (!active) {
      return { eyebrow: ctx.tx('Aucun prêt actif'), title: '—', lines: [ctx.tx('Vous n\'avez aucun prêt en cours de remboursement.')] };
    }
    const total = num(active.montant);
    const remaining = num(active.soldeRestant);
    const monthly = num(active.mensualite);
    const paid = monthly > 0 ? Math.round((total - remaining) / monthly) : 0;
    return {
      eyebrow: ctx.tx('Prêt actif'),
      title: money(total),
      progress: {
        ratio: total > 0 ? (total - remaining) / total : 0,
        left: ctx.tx('Remboursé'),
        right: `${money(total - remaining)} / ${money(total)}`,
      },
      lines: [
        ctx.tx('{n} mensualités', { n: num(active.nbEcheances) }),
        `${ctx.tx('Mensualité')} : ${money(monthly)}`,
        `${ctx.tx('Restant dû')} : ${money(remaining)}`,
        `${ctx.tx('Échéances restantes')} : ${Math.max(0, num(active.nbEcheances) - paid)} / ${num(active.nbEcheances)}`,
      ],
    };
  },
  // Web rule: a third of the base salary, less the instalments already running.
  kpis: (rows, ctx, data) => {
    const salary = (data as Row).salaireBase;
    const monthly = sum(rows.filter((l) => l.status === 'APPROVED' || l.status === 'IN_REPAYMENT'), 'mensualite');
    return [
      { label: ctx.tx('Demandes en attente'), value: String(rows.filter((l) => l.status === 'PENDING').length), sub: ctx.tx('en cours d\'examen') },
      {
        label: ctx.tx('Capacité mensuelle'),
        value: salary == null ? '—' : money(Math.max(0, Math.round(num(salary) / 3) - monthly)),
        sub: ctx.tx('XAF · plafond 33% salaire'),
      },
      { label: ctx.tx('Cumul emprunté'), value: money(sum(rows, 'montant')), sub: ctx.tx('XAF depuis le début') },
      { label: ctx.tx('Taux d\'incidents'), value: String(rows.filter((l) => l.status === 'REJECTED').length), sub: ctx.tx('aucun · merci !') },
    ];
  },
};

const missionDays = (m: Row) => {
  const span = +new Date(String(m.dateFin)) - +new Date(String(m.dateDebut));
  return Number.isNaN(span) ? 0 : Math.max(1, Math.round(span / 86_400_000) + 1);
};
/** Whether the advance of a mission still needs settling, as on the web. */
const needsSettling = (m: Row) => {
  const r = m.reconciliation ?? {};
  if (!num(r.advance) && !num(r.reportCount)) return false;
  return (num(r.pendingExpenses) > 0 && num(r.approvedExpenses) < num(r.advance)) || num(r.balance) !== 0;
};

const missionHeader: Partial<ResourceSpec> = {
  note: 'Notifications, validations et historique de vos déplacements.',
  years: (m) => yearOf(m.dateDebut),
  hero: (rows, ctx) => {
    const now = today();
    const ongoing = rows.find((m) => m.status === 'IN_PROGRESS');
    const upcoming = rows
      .filter((m) => m.status === 'APPROVED' && String(m.dateDebut) >= now)
      .sort((a, b) => String(a.dateDebut).localeCompare(String(b.dateDebut)))[0];
    const latest = rows
      .filter((m) => m.status === 'APPROVED' || m.status === 'COMPLETED')
      .sort((a, b) => String(b.dateDebut).localeCompare(String(a.dateDebut)))[0];
    const mission = ongoing ?? upcoming ?? latest;
    const year = now.slice(0, 4);
    const worked = rows.filter((m) => ['APPROVED', 'IN_PROGRESS', 'COMPLETED'].includes(String(m.status)) && yearOf(m.dateDebut) === year);
    const total = `${ctx.tx('Jours en mission cette année')} : ${worked.reduce((days, m) => days + missionDays(m), 0)}`;
    if (!mission) {
      return { eyebrow: ctx.tx('Aucune mission active'), title: '—', lines: [ctx.tx('Vos ordres de mission validés apparaîtront ici.'), total] };
    }
    return {
      eyebrow: ctx.tx(ongoing ? 'Mission en cours' : upcoming ? 'Prochaine mission' : 'Dernière mission'),
      title: String(mission.destination),
      lines: [String(mission.objet ?? ''), `${day(mission.dateDebut)} → ${day(mission.dateFin)} · ${ctx.tx('{count} jours', { count: missionDays(mission) })}`, total].filter(Boolean),
    };
  },
  kpis: (rows, ctx) => {
    const done = rows.filter((m) => m.status === 'COMPLETED');
    const advance = (m: Row) => num(m.reconciliation?.advance);
    const justified = (m: Row) => num(m.reconciliation?.approvedExpenses);
    const total = (items: Row[], of: (m: Row) => number) => money(items.reduce((value, m) => value + of(m), 0));
    return [
      { label: ctx.tx('Avances reçues'), value: total(rows, advance) },
      { label: ctx.tx('Justifié (validé)'), value: total(rows, justified) },
      { label: ctx.tx('Reliquat à reverser'), value: total(done, (m) => Math.max(0, advance(m) - justified(m))) },
      { label: ctx.tx('À vous rembourser'), value: total(done, (m) => Math.max(0, justified(m) - advance(m))) },
      { label: ctx.tx('À valider'), value: String(rows.filter((m) => m.status === 'PENDING_ACCEPTANCE').length) },
      { label: ctx.tx('En cours'), value: String(rows.filter((m) => m.status === 'APPROVED' || m.status === 'IN_PROGRESS').length) },
      { label: ctx.tx('Avances à régulariser'), value: String(rows.filter(needsSettling).length) },
      { label: ctx.tx('Terminées'), value: String(done.length) },
    ];
  },
};

const overdue = (value: unknown) => Boolean(value) && String(value) < today();
const latestVisit = (rows: Row[]) =>
  rows.filter((r) => r.kind === 'visit').sort((a, b) => String(b.dateVisite).localeCompare(String(a.dateVisite)))[0];

const medicalHeader: Partial<ResourceSpec> = {
  note: 'Votre aptitude, vos échéances et vos certificats — au même endroit.',
  hero: (rows, ctx) => {
    const visit = latestVisit(rows);
    if (!visit) {
      return {
        eyebrow: ctx.tx('Aptitude actuelle'),
        title: '—',
        lines: [ctx.tx('Aucune visite médicale enregistrée'), ctx.tx('Votre première visite d\'aptitude apparaîtra ici une fois saisie par la médecine du travail.')],
      };
    }
    return {
      eyebrow: ctx.tx('Aptitude actuelle'),
      title: ctx.tx(labelOf(APTITUDES, visit.resultatAptitude)),
      lines: [
        [`${ctx.tx('Date visite')} · ${day(visit.dateVisite)}`, visit.medecin].filter(Boolean).join(' · '),
        `${ctx.tx('Prochaine échéance')} : ${visit.prochaineEcheance ? day(visit.prochaineEcheance) : '—'}`,
      ],
    };
  },
  kpis: (rows, ctx) => {
    const visit = latestVisit(rows);
    const certificates = rows.filter((r) => r.kind === 'certificate');
    const alerts =
      rows.filter((r) => r.kind === 'visit' && overdue(r.prochaineEcheance)).length + certificates.filter((c) => overdue(c.dateExpiration)).length;
    return [
      { label: ctx.tx('Aptitude actuelle'), value: visit ? ctx.tx(labelOf(APTITUDES, visit.resultatAptitude)) : '—' },
      { label: ctx.tx('Prochaine visite'), value: visit?.prochaineEcheance ? day(visit.prochaineEcheance) : '—' },
      { label: ctx.tx('Certificats valides'), value: String(certificates.filter((c) => !overdue(c.dateExpiration)).length) },
      { label: ctx.tx('Alertes'), value: String(alerts) },
    ];
  },
};

const worked = (t: Row) => num(t.heuresNormales) + num(t.heuresSupplementaires) + num(t.heuresNuit) + num(t.heuresWeekend);
const TIME_HINTS: Record<string, string> = {
  DRAFT: 'Brouillon — pensez à le soumettre pour validation.',
  SUBMITTED: 'En attente de validation par votre manager.',
  APPROVED: 'Validé — pris en compte dans votre paie.',
  VALIDATED: 'Validé — pris en compte dans votre paie.',
  REJECTED: 'Rejeté par votre manager. Consultez le motif ci-dessous.',
};

const timeHeader: Partial<ResourceSpec> = {
  note: 'Déclarez vos heures, suivez leur validation et leur impact sur votre paie.',
  period: 'month',
  rows: at('timesheets'),
  hero: (rows, ctx) => {
    const sheet = rows[0];
    if (!sheet) return { eyebrow: ctx.tx('Total déclaré'), title: '—', lines: [ctx.tx('Créez votre saisie de temps pour ce mois.')] };
    return {
      eyebrow: ctx.tx('Total déclaré'),
      title: rows.reduce((total, t) => total + worked(t), 0).toFixed(1),
      unit: 'h',
      lines: [ctx.tx(labelOf(TIMESHEET_STATUS, sheet.status)), ctx.tx(TIME_HINTS[String(sheet.status)] ?? '')].filter(Boolean),
    };
  },
  kpis: (rows, ctx) => [
    { label: ctx.tx('Total heures'), value: `${rows.reduce((total, t) => total + worked(t), 0).toFixed(1)} h`, sub: ctx.tx('Toutes catégories confondues') },
    { label: ctx.tx('Heures supplémentaires'), value: `${sum(rows, 'heuresSupplementaires').toFixed(1)} h`, sub: ctx.tx('Majorées selon le Code du travail') },
    { label: ctx.tx('Heures majorées'), value: `${(sum(rows, 'heuresNuit') + sum(rows, 'heuresWeekend')).toFixed(1)} h`, sub: ctx.tx('Nuit + week-end / férié') },
    { label: ctx.tx('Absences non justifiées'), value: `${sum(rows, 'absencesNonJustifiees').toFixed(1)} j`, sub: ctx.tx('Déduites du salaire') },
  ],
  charts: (rows, ctx, data) => {
    const history = list((data as Row).history);
    const periods = [...new Set(history.map((t) => String(t.periode)))].sort().slice(-6);
    const totals = periods.map((p): [string, number] => [p, history.filter((t) => t.periode === p).reduce((total, t) => total + worked(t), 0)]);
    const max = Math.max(1, ...totals.map(([, value]) => value));
    return [
      { title: ctx.tx('Tendance — 6 derniers mois'), figures: totals.map(([p, value]): [string, string, number] => [p, `${value} h`, value / max]) },
      { title: ctx.tx('Impact sur votre paie'), figures: payImpact(rows[0]) },
    ];
  },
};

export const EMPLOYEE_RESOURCES: ResourceSpec[] = [
  payslips,
  { ...expenses, ...expenseHeader },
  { ...loans, ...loanHeader },
  { ...timesheets, ...timeHeader },
  { ...missions, ...missionHeader },
  { ...medical, ...medicalHeader },
  trainings,
  reviews,
  skills,
];

export const EMPLOYEE_ROUTES: Record<string, string> = {
  '/dashboard': '/(employee)',
  '/profile': '/(employee)/profile',
  '/leaves': '/(employee)/leaves',
  '/payslips': '/r/my-payslips',
  '/expenses': '/r/my-expenses',
  '/loans': '/r/my-loans',
  '/timesheets': '/r/my-timesheets',
  '/mission-orders': '/r/my-mission-orders',
  '/medical': '/r/my-medical',
  '/trainings': '/r/my-trainings',
  '/reviews': '/r/my-reviews',
  '/skills': '/r/my-skills',
};
