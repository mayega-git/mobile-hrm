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
  // Web rule: a third of the base salary, less the instalments already running.
  stats: async (rows) => {
    const profile = await apiRequest<{ contracts?: Row[] }>('/api/hrm/profile/me');
    const salary = Number(profile?.contracts?.find((c) => c.status === 'ACTIVE')?.salaireBase ?? 0);
    if (!salary) return [];
    const monthly = sum(rows.filter((l) => l.status === 'APPROVED' || l.status === 'IN_REPAYMENT'), 'mensualite');
    return [['Capacité de remboursement mensuelle', money(Math.max(0, Math.round(salary / 3) - monthly))]];
  },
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
  summary: (rows) => {
    const hours = (t: Row) => sum([t], 'heuresNormales') + sum([t], 'heuresSupplementaires') + sum([t], 'heuresNuit') + sum([t], 'heuresWeekend');
    const recent = [...rows].sort((a, b) => String(a.periode).localeCompare(String(b.periode))).slice(-6);
    const max = Math.max(1, ...recent.map(hours));
    return [
      ['Heures supplémentaires', sum(rows, 'heuresSupplementaires')],
      ['Heures de nuit', sum(rows, 'heuresNuit')],
      ['Heures de week-end', sum(rows, 'heuresWeekend')],
      ['Absences non justifiées (h)', sum(rows, 'absencesNonJustifiees')],
      ...recent.map((t): [string, string, number] => [String(t.periode), `${hours(t)} h`, hours(t) / max]),
      ...payImpact(recent[recent.length - 1]),
    ];
  },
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
  summary: (rows) => {
    const today = new Date().toISOString().slice(0, 10);
    const latest = rows.filter((r) => r.kind === 'visit').sort((a, b) => String(b.dateVisite).localeCompare(String(a.dateVisite)))[0];
    return [
      ['Aptitude actuelle', latest ? labelOf(APTITUDES, latest.resultatAptitude) : '—'],
      ['Prochaine visite', latest?.prochaineEcheance ? day(latest.prochaineEcheance) : '—'],
      ['Certificats expirés', rows.filter((r) => r.kind === 'certificate' && r.dateExpiration && String(r.dateExpiration) < today).length],
    ];
  },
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

export const EMPLOYEE_RESOURCES: ResourceSpec[] = [
  payslips,
  expenses,
  loans,
  timesheets,
  missions,
  medical,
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
