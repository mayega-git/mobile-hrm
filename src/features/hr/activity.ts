import { i18n } from '@/shared/i18n';
import { translate } from '@/shared/i18n/tx';
import { day, money, post, text } from '@/shared/resource/api';
import type { Ctx, Info, ResourceSpec, Row } from '@/shared/resource/types';

import {
  API,
  CERTIFICATE_STATUS,
  createIn,
  daysUntil,
  enc,
  EXPENSE_CATEGORIES,
  field,
  label,
  loanProgress,
  loanSchedule,
  SCHEDULE_CSV,
  options,
  req,
  step,
} from './shared';

const tx = (source: string, values?: Record<string, string | number>) => translate(i18n.language, source, values);
const count = (rows: Row[], status: string, key = 'status') => rows.filter((r) => r[key] === status).length;
const total = (rows: Row[], key: string) => rows.reduce((sum, r) => sum + Number(r[key] ?? 0), 0);
const matricule = (r: Row, ctx: Ctx) => String(ctx.employees.find((e) => e.id === r.employeeId)?.matricule ?? '');
const file = (key: string, name: string, fileId: unknown) =>
  fileId ? [{ key, label: name, name: key, fileId: String(fileId) }] : [];

/** « Débute dans n jours », as in the web leave queue. */
const startsIn = (l: Row) => {
  if (l.status !== 'PENDING' && l.status !== 'APPROVED') return '';
  const days = daysUntil(l.dateDebut);
  return days < 0 ? tx('Déjà débuté') : days === 0 ? tx('Débute aujourd’hui') : tx('Débute dans {days} j', { days });
};

const who = (r: Row, ctx: Ctx) => String(r.employeeName ?? ctx.nameOf(r.employeeId));
const employee: Info = ['Salarié', who];
const employeeField = (ctx: Ctx) => req('employeeId', 'Salarié', { options: ctx.employeeOptions });

const LEAVE_TYPES = { ANNUAL: 'Annuel', SICK: 'Maladie', MATERNITY: 'Maternité', PATERNITY: 'Paternité', UNPAID: 'Sans solde', SPECIAL: 'Spécial' };
const LEAVE_STATUS = { PENDING: 'En attente', APPROVED: 'Approuvé', REJECTED: 'Refusé', CANCELLED: 'Annulé' };
const TIMESHEET_STATUS = { DRAFT: 'Brouillon', SUBMITTED: 'Soumise', VALIDATED: 'Validée', REJECTED: 'Rejetée' };
const MISSION_STATUS = {
  DRAFT: 'Brouillon',
  PENDING_ACCEPTANCE: 'À accepter',
  APPROVED: 'Acceptée',
  DECLINED: 'Déclinée',
  IN_PROGRESS: 'En cours',
  COMPLETED: 'Terminée',
  CANCELLED: 'Annulée',
};
const LOAN_STATUS = { PENDING: 'En attente', APPROVED: 'Approuvé', IN_REPAYMENT: 'En remboursement', FULLY_REPAID: 'Remboursé', REJECTED: 'Refusé' };
const EXPENSE_STATUS = { DRAFT: 'Brouillon', SUBMITTED: 'Soumise', APPROVED: 'Approuvée', REJECTED: 'Refusée', REIMBURSED: 'Remboursée' };
const VISIT_TYPES = { EMBAUCHE: 'Embauche', PERIODIQUE: 'Périodique', REPRISE: 'Reprise', PRE_REPRISE: 'Pré-reprise', SPONTANEE: 'Spontanée' };
const APTITUDE = {
  APTE: 'Apte',
  APTE_AVEC_RESTRICTIONS: 'Apte avec restrictions',
  INAPTE_TEMPORAIRE: 'Inapte temporaire',
  INAPTE_DEFINITIF: 'Inapte définitif',
};
const CONVOCATION_STATUS = { PENDING: 'En attente', HONORED: 'Honorée', CANCELLED: 'Annulée' };
const DECLARATION_TYPES = { CNPS: 'CNPS', DIPE: 'DIPE', IRPP_CAC: 'IRPP et CAC' };
const DECLARATION_STATUS = { DRAFT: 'Brouillon', GENERATED: 'Générée', SUBMITTED: 'Soumise', ACKNOWLEDGED: 'Validée' };
const RUN_STATUS = { DRAFT: 'Brouillon', CALCULATED: 'Calculé', VALIDATED: 'Validé', APPROVED: 'Approuvé', PAID: 'Payé', CLOSED: 'Clôturé' };

const today = () => new Date().toISOString().slice(0, 10);

const leaves: ResourceSpec = {
  key: 'leaves',
  title: 'Gestion des congés',
  note: 'Demandes des employés à examiner, approuver ou refuser.',
  permission: ['hrm:leave:read', 'hrm:leave:approve'],
  empty: 'Aucune demande en attente.',
  list: () => `${API}/leaves`,
  item: (id) => `${API}/leaves/${enc(id)}`,
  rowTitle: (l, ctx) => `${who(l, ctx)} · ${label(LEAVE_TYPES, l.type)}`,
  rowSubtitle: (l) => [tx('{from} → {to} ({days} j)', { from: day(l.dateDebut), to: day(l.dateFin), days: Number(l.nbJours) }), startsIn(l)].filter(Boolean).join(' · '),
  rowActions: true,
  search: matricule,
  files: (l) => file('justificatif', 'Justificatif', l.justificatifFileId),
  kpis: (rows, ctx) => [
    { label: ctx.tx('À traiter'), value: String(count(rows, 'PENDING')), sub: ctx.tx('demandes en attente') },
    { label: ctx.tx('Jours en attente'), value: String(total(rows.filter((r) => r.status === 'PENDING'), 'nbJours').toFixed(1)), sub: ctx.tx('cumul à arbitrer') },
    { label: ctx.tx('Approuvées'), value: String(count(rows, 'APPROVED')), sub: ctx.tx('total') },
    { label: ctx.tx('Refusées'), value: String(count(rows, 'REJECTED')), sub: ctx.tx('total') },
  ],
  csv: {
    name: 'conges',
    columns: [
      ['Matricule', matricule],
      ['Salarié', who],
      ['Type', (l) => label(LEAVE_TYPES, l.type)],
      ['Du', (l) => day(l.dateDebut)],
      ['Au', (l) => day(l.dateFin)],
      ['Nombre de jours', (l) => l.nbJours],
      ['Statut', (l) => label(LEAVE_STATUS, l.status)],
    ],
  },
  badge: (l) => label(LEAVE_STATUS, l.status),
  filter: { value: (l) => l.status, options: LEAVE_STATUS, initial: 'PENDING', counts: true, all: 'Toutes', allLast: true },
  detail: [
    employee,
    ['Type', (l) => label(LEAVE_TYPES, l.type)],
    ['Statut', (l) => label(LEAVE_STATUS, l.status)],
    ['Du', (l) => day(l.dateDebut)],
    ['Au', (l) => day(l.dateFin)],
    ['Nombre de jours', (l) => l.nbJours],
    ['Motif', (l) => l.motif],
    ['Justificatif', (l) => (l.justificatifFileId ? 'Joint' : 'Aucun')],
    ['Décidé par', (l) => l.valideurDisplayName],
    ['Commentaire du valideur', (l) => l.commentaireValideur],
  ],
  create: {
    label: 'Nouvelle demande de congé',
    permission: 'hrm:leave:create',
    fields: (ctx) => [
      employeeField(ctx),
      req('type', 'Type', { options: options(LEAVE_TYPES), initial: 'ANNUAL' }),
      req('dateDebut', 'Du', { type: 'date' }),
      req('dateFin', 'Au', { type: 'date' }),
      field('motif', 'Motif', { type: 'multiline' }),
      field('justificatifFileId', 'Justificatif', { type: 'file' }),
    ],
    submit: createIn('leaves'),
  },
  actions: [
    step('leaves', 'approve', 'Approuver', 'hrm:leave:approve', (l) => l.status === 'PENDING'),
    step('leaves', 'reject', 'Rejeter', 'hrm:leave:approve', (l) => l.status === 'PENDING', [
      req('commentaire', 'Motif du refus', { type: 'multiline' }),
    ]),
    {
      key: 'cancel',
      label: 'Annuler la demande',
      permission: 'hrm:leave:create',
      when: (l, ctx) =>
        !ctx.can('hrm:leave:approve') && (l.status === 'PENDING' || (l.status === 'APPROVED' && String(l.dateDebut) > today())),
      run: (l) => post(`${API}/leaves/${enc(l.id)}/cancel`),
    },
  ],
};

const timesheets: ResourceSpec = {
  key: 'timesheets',
  title: 'Gestion du temps & présences',
  note: 'Consolidez les heures de l\'organisation pour la paie.',
  permission: ['hrm:timesheet:read', 'hrm:timesheet:validate'],
  period: 'month',
  empty: 'Aucun pointage pour cette période.',
  list: () => `${API}/timesheets`,
  item: (id) => `${API}/timesheets/${enc(id)}`,
  rowTitle: who,
  rowSubtitle: (t) =>
    tx('{period} · {normal} h normales, {overtime} h sup., {night} h nuit, {weekend} h week-end, {absent} j absence', {
      period: String(t.periode),
      normal: Number(t.heuresNormales ?? 0),
      overtime: Number(t.heuresSupplementaires ?? 0),
      night: Number(t.heuresNuit ?? 0),
      weekend: Number(t.heuresWeekend ?? 0),
      absent: Number(t.absencesNonJustifiees ?? 0),
    }),
  rowActions: true,
  search: matricule,
  kpis: (rows, ctx) => [
    { label: ctx.tx('À valider'), value: String(count(rows, 'SUBMITTED')), sub: ctx.tx('pointages soumis') },
    { label: ctx.tx('Validés'), value: String(count(rows, 'VALIDATED')), sub: ctx.tx('pris en compte paie') },
    { label: ctx.tx('Rejetés'), value: String(count(rows, 'REJECTED')), sub: ctx.tx('à corriger par l\'employé') },
    { label: ctx.tx('Heures totales'), value: String(['heuresNormales', 'heuresSupplementaires', 'heuresNuit', 'heuresWeekend'].reduce((sum, key) => sum + total(rows, key), 0)), sub: ctx.tx('cumul de la période') },
  ],
  csv: {
    name: 'temps',
    columns: [
      ['Matricule', matricule],
      ['Salarié', who],
      ['Période', (t) => t.periode],
      ['Heures normales', (t) => t.heuresNormales],
      ['Heures supplémentaires', (t) => t.heuresSupplementaires],
      ['Heures de nuit', (t) => t.heuresNuit],
      ['Heures de week-end', (t) => t.heuresWeekend],
      ['Absences non justifiées', (t) => t.absencesNonJustifiees],
      ['Statut', (t) => label(TIMESHEET_STATUS, t.status)],
    ],
  },
  badge: (t) => label(TIMESHEET_STATUS, t.status),
  filter: { value: (t) => t.status, options: TIMESHEET_STATUS, initial: 'SUBMITTED', counts: true, all: 'Tous', allLast: true },
  detail: [
    employee,
    ['Période', (t) => t.periode],
    ['Statut', (t) => label(TIMESHEET_STATUS, t.status)],
    ['Heures normales', (t) => t.heuresNormales],
    ['Heures supplémentaires', (t) => t.heuresSupplementaires],
    ['Heures de nuit', (t) => t.heuresNuit],
    ['Heures de week-end', (t) => t.heuresWeekend],
    ['Absences non justifiées', (t) => t.absencesNonJustifiees],
    ['Motif du rejet', (t) => t.rejectionComment],
  ],
  create: {
    label: 'Nouvelle feuille de temps',
    permission: 'hrm:timesheet:create',
    fields: (ctx) => [
      employeeField(ctx),
      req('periode', 'Période (AAAA-MM)', { type: 'month', initial: today().slice(0, 7) }),
      req('heuresNormales', 'Heures normales', { type: 'number' }),
      req('heuresSupplementaires', 'Heures supplémentaires', { type: 'number', initial: '0' }),
      req('heuresNuit', 'Heures de nuit', { type: 'number', initial: '0' }),
      req('heuresWeekend', 'Heures de week-end', { type: 'number', initial: '0' }),
      req('absencesNonJustifiees', 'Absences non justifiées', { type: 'number', initial: '0' }),
    ],
    submit: createIn('timesheets'),
  },
  actions: [
    step('timesheets', 'submit', 'Soumettre', 'hrm:timesheet:create', (t) => t.status === 'DRAFT'),
    step('timesheets', 'validate', 'Valider', 'hrm:timesheet:validate', (t) => t.status === 'SUBMITTED'),
    step('timesheets', 'reject', 'Rejeter', 'hrm:timesheet:validate', (t) => t.status === 'SUBMITTED', [
      req('comment', 'Motif du rejet', { type: 'multiline' }),
    ]),
  ],
};

const missionFields = (row?: Row) => [
  req('destination', 'Destination', { initial: row?.destination }),
  req('objet', 'Objet', { type: 'multiline', initial: row?.objet }),
  req('dateDebut', 'Du', { type: 'date', initial: row?.dateDebut?.slice(0, 10) }),
  req('dateFin', 'Au', { type: 'date', initial: row?.dateFin?.slice(0, 10) }),
  field('montantAvance', 'Avance', { type: 'number' }),
  field('centreCout', 'Centre de coût', { initial: row?.centreCout ?? undefined }),
];
const manageMission = 'hrm:mission:manage';
const isMine = (r: Row, ctx: Ctx) => !!ctx.me && ctx.me.id === r.employeeId;

const missions: ResourceSpec = {
  key: 'mission-orders',
  title: 'Ordres de mission',
  note: 'Déplacements professionnels, indemnités et validation de l\'employé.',
  permission: 'hrm:mission:read',
  empty: 'Aucun ordre de mission.',
  list: () => `${API}/mission-orders`,
  item: (id) => `${API}/mission-orders/${enc(id)}`,
  rowTitle: (m, ctx) => `${who(m, ctx)} · ${m.destination}`,
  rowSubtitle: (m) => [`${day(m.dateDebut)} → ${day(m.dateFin)}`, m.montantAvance ? money(m.montantAvance) : ''].filter(Boolean).join(' · '),
  rowActions: true,
  search: matricule,
  kpis: (rows, ctx) => [
    { label: ctx.tx('En cours'), value: String(count(rows, 'IN_PROGRESS')), sub: ctx.tx('En cours') },
    { label: ctx.tx('À valider'), value: String(count(rows, 'PENDING_ACCEPTANCE')), sub: ctx.tx('À valider (employé)') },
    { label: ctx.tx('Approuvées'), value: String(count(rows, 'APPROVED')), sub: ctx.tx('Approuvée') },
    { label: ctx.tx('Avances en cours'), value: String(money(total(rows.filter((r) => r.status === 'IN_PROGRESS' || r.status === 'APPROVED'), 'montantAvance'))), sub: ctx.tx('XAF décaissés (en cours)') },
  ],
  csv: {
    name: 'missions',
    columns: [
      ['Salarié', who],
      ['Destination', (m) => m.destination],
      ['Objet', (m) => m.objet],
      ['Du', (m) => day(m.dateDebut)],
      ['Au', (m) => day(m.dateFin)],
      ['Avance', (m) => m.montantAvance],
      ['Statut', (m) => label(MISSION_STATUS, m.status)],
    ],
  },
  forms: [
    {
      label: 'Créer et émettre',
      permission: 'hrm:mission:create',
      fields: (ctx) => [employeeField(ctx), ...missionFields()],
      submit: async (body) => {
        const created = (await post(`${API}/mission-orders`, body)) as Row;
        await post(`${API}/mission-orders/${enc(created.id)}/issue`);
      },
    },
  ],
  badge: (m) => label(MISSION_STATUS, m.status),
  filter: { value: (m) => m.status, options: MISSION_STATUS, counts: true, all: 'Toutes' },
  detail: [
    employee,
    ['Statut', (m) => label(MISSION_STATUS, m.status)],
    ['Destination', (m) => m.destination],
    ['Objet', (m) => m.objet],
    ['Du', (m) => day(m.dateDebut)],
    ['Au', (m) => day(m.dateFin)],
    ['Avance', (m) => money(m.montantAvance)],
    ['Centre de coût', (m) => m.centreCout],
    ['Motif de la décision', (m) => m.decisionReason],
  ],
  create: {
    label: 'Nouvel ordre de mission',
    permission: 'hrm:mission:create',
    fields: (ctx) => [employeeField(ctx), ...missionFields()],
    submit: createIn('mission-orders'),
  },
  actions: [
    step('mission-orders', 'issue', 'Émettre', manageMission, (m) => m.status === 'DRAFT'),
    { ...step('mission-orders', 'accept', 'Accepter', 'hrm:mission:accept', () => true), when: (m, ctx) => m.status === 'PENDING_ACCEPTANCE' && isMine(m, ctx) },
    {
      ...step('mission-orders', 'decline', 'Décliner', 'hrm:mission:accept', () => true, [req('reason', 'Motif', { type: 'multiline' })]),
      when: (m, ctx) => m.status === 'PENDING_ACCEPTANCE' && isMine(m, ctx),
    },
    {
      key: 'amend',
      label: 'Proposer un nouvel ordre',
      permission: manageMission,
      when: (m) => m.status === 'DECLINED',
      fields: (m) => missionFields(m),
      run: (m, body) => post(`${API}/mission-orders/${enc(m.id)}/amend`, body),
    },
    step('mission-orders', 'start', 'Démarrer', manageMission, (m) => m.status === 'APPROVED'),
    step('mission-orders', 'complete', 'Clôturer', manageMission, (m) => m.status === 'IN_PROGRESS'),
    step('mission-orders', 'cancel', 'Annuler', manageMission, (m) => !['COMPLETED', 'CANCELLED', 'DECLINED'].includes(m.status)),
  ],
};

const active = (l: Row) => l.status === 'IN_REPAYMENT' || l.status === 'APPROVED';
const sum = (rows: Row[], key: string) => money(rows.reduce((total, r) => total + Number(r[key] ?? 0), 0));

const loans: ResourceSpec = {
  key: 'loans',
  title: 'Avances & Prêts',
  note: 'Gestion des avances de salaire et prêts au personnel',
  permission: 'hrm:loan:read',
  empty: 'Aucun prêt ou avance trouvé',
  list: () => `${API}/loans`,
  rowTitle: who,
  rowSubtitle: (l) =>
    tx('{amount} sur {count} échéances de {monthly} · reste {left}', {
      amount: money(l.montant),
      count: Number(l.nbEcheances),
      monthly: money(l.mensualite),
      left: money(l.soldeRestant),
    }),
  rowActions: true,
  progress: loanProgress,
  search: matricule,
  csv: {
    name: 'prets',
    columns: [
      ['Salarié', who],
      ['Montant', (l) => l.montant],
      ['Échéances', (l) => l.nbEcheances],
      ['Mensualité', (l) => l.mensualite],
      ['Solde restant', (l) => l.soldeRestant],
      ['Statut', (l) => label(LOAN_STATUS, l.status)],
    ],
  },
  related: [
    {
      key: 'schedule',
      title: 'Tableau d’amortissement',
      csv: SCHEDULE_CSV,
      path: () => `${API}/loans`,
      rows: (_data, _ctx, loan) => loanSchedule(loan, []),
      rowTitle: (r) => `${r.n}. ${day(r.dueDate)}`,
      rowSubtitle: (r) => tx('Mensualité {amount} · capital restant {left}', { amount: money(r.amount), left: money(r.remaining) }),
      badge: (r) => String(r.state),
    },
  ],
  badge: (l) => label(LOAN_STATUS, l.status),
  filter: {
    value: (l) => (l.status === 'APPROVED' ? 'IN_REPAYMENT' : String(l.status)),
    options: { PENDING: 'En attente', IN_REPAYMENT: 'En cours', FULLY_REPAID: 'Remboursés' },
    all: 'Tous',
  },
  kpis: (rows, ctx) => [
    { label: ctx.tx('En attente'), value: String(rows.filter((l) => l.status === 'PENDING').length), sub: `${ctx.tx('à approuver')} · ${sum(rows.filter((l) => l.status === 'PENDING'), 'montant')}` },
    { label: ctx.tx('Prêts actifs'), value: String(rows.filter(active).length), sub: `${sum(rows.filter(active), 'soldeRestant')} ${ctx.tx('en encours')}` },
    { label: ctx.tx('Remboursement (mois)'), value: sum(rows.filter(active), 'mensualite'), sub: ctx.tx('prélèvement paie') },
    { label: ctx.tx('Taux d\'incidents'), value: '0 %', sub: ctx.tx('aucun défaut · 12 mois') },
  ],
  detail: [
    employee,
    ['Statut', (l) => label(LOAN_STATUS, l.status)],
    ['Montant', (l) => money(l.montant)],
    ['Mensualité', (l) => money(l.mensualite)],
    ['Échéances', (l) => l.nbEcheances],
    ['Solde restant', (l) => money(l.soldeRestant)],
    ['Début', (l) => day(l.dateDebut)],
    ['Motif', (l) => l.motif],
  ],
  actions: [
    step('loans', 'approve', 'Approuver', 'hrm:loan:approve', (l) => l.status === 'PENDING'),
    step('loans', 'reject', 'Refuser', 'hrm:loan:approve', (l) => l.status === 'PENDING', [
      req('motif', 'Motif du refus', { type: 'multiline' }),
    ]),
  ],
};

const manageExpense = 'hrm:expense:manage';
const canAddLine = (r?: Row) => r?.status === 'DRAFT';

const expenses: ResourceSpec = {
  key: 'expenses',
  title: 'Notes de frais',
  note: 'Saisie, validation et remboursement des dépenses professionnelles.',
  permission: ['hrm:expense:read', 'hrm:expense:manage'],
  empty: 'Aucune note de frais.',
  list: () => `${API}/expenses`,
  item: (id) => `${API}/expenses/${enc(id)}`,
  rowTitle: (e, ctx) => `${who(e, ctx)} · ${e.periode}`,
  rowSubtitle: (e) => [money(e.totalMontant), e.motif].filter(Boolean).join(' · '),
  badge: (e) => label(EXPENSE_STATUS, e.status),
  filter: {
    value: (e) => e.status,
    options: { SUBMITTED: 'À traiter', APPROVED: 'Approuvées', REIMBURSED: 'Payées', REJECTED: 'Refusées' },
    all: 'Toutes',
  },
  search: matricule,
  kpis: (rows, ctx) => [
    { label: ctx.tx('À approuver'), value: String(count(rows, 'SUBMITTED')), sub: ctx.tx('En attente') },
    { label: ctx.tx('Approuvées'), value: String(count(rows, 'APPROVED')), sub: money(total(rows.filter((r) => r.status === 'APPROVED'), 'totalMontant')) },
    { label: ctx.tx('Remboursées'), value: String(count(rows, 'REIMBURSED')), sub: ctx.tx('Remboursée') },
    { label: ctx.tx('Refusées'), value: String(count(rows, 'REJECTED')), sub: ctx.tx('Refusée') },
  ],
  csv: {
    name: 'notes-de-frais',
    columns: [
      ['Salarié', who],
      ['Période', (e) => e.periode],
      ['Motif', (e) => e.motif],
      ['Total', (e) => e.totalMontant],
      ['Statut', (e) => label(EXPENSE_STATUS, e.status)],
    ],
  },
  detail: [
    employee,
    ['Période', (e) => e.periode],
    ['Statut', (e) => label(EXPENSE_STATUS, e.status)],
    ['Total', (e) => money(e.totalMontant)],
    ['Motif', (e) => e.motif],
  ],
  create: {
    label: 'Nouvelle note de frais',
    permission: 'hrm:expense:create',
    fields: (ctx) => [
      employeeField(ctx),
      req('periode', 'Période (AAAA-MM)', { type: 'month', initial: today().slice(0, 7) }),
      field('motif', 'Motif', { type: 'multiline' }),
      field('missionOrderId', 'Ordre de mission lié', {
        source: { path: `${API}/mission-orders`, option: (m) => ({ value: String(m.id), label: `${m.destination} · ${day(m.dateDebut)}` }) },
      }),
    ],
    submit: createIn('expenses'),
  },
  actions: [
    { ...step('expenses', 'submit', 'Soumettre', 'hrm:expense:create', () => true), when: (e, ctx) => e.status === 'DRAFT' && isMine(e, ctx) },
    step('expenses', 'approve', 'Approuver', manageExpense, (e) => e.status === 'SUBMITTED'),
    step('expenses', 'reject', 'Refuser', manageExpense, (e) => e.status === 'SUBMITTED'),
    step('expenses', 'reimburse', 'Rembourser', manageExpense, (e) => e.status === 'APPROVED'),
  ],
  related: [
    {
      key: 'lines',
      title: 'Lignes',
      path: (e) => `${API}/expenses/${enc(e.id)}/lines`,
      rowTitle: (l) => text(l.description),
      rowSubtitle: (l) => [money(l.montant), label(EXPENSE_CATEGORIES, l.categorie)].join(' · '),
      files: (l) => file('justificatif', 'Justificatif', l.justificatifFileId),
      form: {
        label: 'Ajouter une ligne',
        permission: 'hrm:expense:create',
        when: canAddLine,
        fields: () => [
          req('description', 'Description'),
          req('montant', 'Montant', { type: 'number' }),
          req('categorie', 'Catégorie', { options: options(EXPENSE_CATEGORIES), initial: 'TRANSPORT' }),
          field('justificatifFileId', 'Justificatif', { type: 'file' }),
        ],
        submit: (body, _ctx, report) => post(`${API}/expenses/${enc(report!.id)}/lines`, body),
      },
    },
  ],
};

/** Workers whose latest visit is anything but fit without restriction. */
const restricted = (visits: Row[]) => {
  const latest = new Map<unknown, Row>();
  for (const v of [...visits].sort((a, b) => String(a.dateVisite).localeCompare(String(b.dateVisite)))) latest.set(v.employeeId, v);
  return [...latest.values()].filter((v) => v.resultatAptitude && v.resultatAptitude !== 'APTE').length;
};

/** Same buckets as the web: expired, or expiring within 30 days. */
const alert = (value: unknown) => {
  if (!value) return '';
  const days = Math.ceil((Date.parse(String(value)) - Date.now()) / 86_400_000);
  return days < 0 ? 'Échue' : days <= 30 ? 'Échéance proche' : '';
};

const nextYear = () => `${new Date().getFullYear() + 1}${new Date().toISOString().slice(4, 10)}`;
const MEDICAL_TABS: [string, string][] = [['Visites médicales', 'medical'], ['Certificats médicaux', 'medical-certificates']];
const MEDICAL_FILTERS = { OVERDUE: 'Échues', DUE_SOON: 'À venir', RESTRICTIONS: 'Restrictions' };
const level = (value: unknown) => (alert(value) === 'Échue' ? 'OVERDUE' : alert(value) === 'Échéance proche' ? 'DUE_SOON' : 'OK');

const medical: ResourceSpec = {
  key: 'medical',
  title: 'Suivi médical',
  permission: 'hrm:medical:read',
  note: 'Visites, certificats et alertes d\'échéances.',
  tabs: MEDICAL_TABS,
  links: [['Convocations', 'medical-convocations', 'hrm:medical:read']],
  empty: 'Aucune visite enregistrée.',
  list: () => `${API}/medical/visits`,
  item: (id) => `${API}/medical/visits/${enc(id)}`,
  rowTitle: (v, ctx) => who(v, ctx),
  rowSubtitle: (v) =>
    [
      `${tx('{type} du {date}', { type: label(VISIT_TYPES, v.visitType), date: day(v.dateVisite) })} · ${label(APTITUDE, v.resultatAptitude)}`,
      v.medecin,
      v.prochaineEcheance ? `${tx('Prochaine échéance')} : ${day(v.prochaineEcheance)}` : '',
    ]
      .filter(Boolean)
      .join(' · '),
  badge: (v) => alert(v.prochaineEcheance) || tx('À jour'),
  filter: {
    value: (v) => [level(v.prochaineEcheance), v.resultatAptitude === 'APTE' ? '' : 'RESTRICTIONS'],
    options: MEDICAL_FILTERS,
    all: 'Toutes',
  },
  kpis: (rows, ctx) => [
    { label: ctx.tx('Visites cette année'), value: String(rows.filter((v) => String(v.dateVisite).startsWith(String(new Date().getFullYear()))).length) },
    { label: ctx.tx('Visites échues'), value: String(rows.filter((v) => level(v.prochaineEcheance) === 'OVERDUE').length) },
    { label: ctx.tx('Échéances < 30 j'), value: String(rows.filter((v) => level(v.prochaineEcheance) === 'DUE_SOON').length) },
    { label: ctx.tx('Restrictions actives'), value: String(restricted(rows)) },
  ],
  files: (v) => [
    { key: 'fitness', label: 'Fiche d’aptitude (PDF)', name: 'fiche-aptitude', path: `${API}/medical/visits/${enc(v.id)}/fitness-certificate` },
    ...file('certificat', 'Certificat', v.certificatFileId),
  ],
  detail: [
    employee,
    ['Type de visite', (v) => label(VISIT_TYPES, v.visitType)],
    ['Date', (v) => day(v.dateVisite)],
    ['Médecin', (v) => v.medecin],
    ['Motif', (v) => v.motif],
    ['Aptitude', (v) => label(APTITUDE, v.resultatAptitude)],
    ['Restrictions', (v) => v.restrictions],
    ['Prochaine échéance', (v) => day(v.prochaineEcheance)],
  ],
  create: {
    label: 'Nouvelle visite',
    permission: 'hrm:medical:create',
    fields: (ctx) => [
      employeeField(ctx),
      req('visitType', 'Type de visite', { options: options(VISIT_TYPES), initial: 'PERIODIQUE' }),
      field('motif', 'Motif'),
      req('dateVisite', 'Date de la visite', { type: 'date' }),
      req('medecin', 'Médecin (nom)'),
      req('resultatAptitude', 'Résultat d\'aptitude', { options: options(APTITUDE) }),
      field('restrictions', 'Restrictions', { type: 'multiline' }),
      req('prochaineEcheance', 'Prochaine échéance', { type: 'date' }),
      field('certificatFileId', 'Certificat (PDF)', { type: 'file' }),
    ],
    submit: createIn('medical/visits'),
  },
};

const certificates: ResourceSpec = {
  key: 'medical-certificates',
  title: 'Suivi médical',
  note: 'Visites, certificats et alertes d\'échéances.',
  tabs: MEDICAL_TABS,
  permission: 'hrm:medical:read',
  empty: 'Aucun certificat enregistré.',
  list: () => `${API}/medical/certificates`,
  item: (id) => `${API}/medical/certificates/${enc(id)}`,
  rowTitle: (c, ctx) => `${who(c, ctx)} · ${c.typeCertificat}`,
  rowSubtitle: (c) =>
    [`${day(c.dateEmission)} → ${day(c.dateExpiration)}`, label(CERTIFICATE_STATUS, c.statut), tx(c.fichierId ? 'Fichier joint' : 'Aucun fichier')].join(' · '),
  badge: (c) => alert(c.dateExpiration) || tx('À jour'),
  filter: { value: (c) => level(c.dateExpiration), options: { OVERDUE: 'Échues', DUE_SOON: 'À venir' }, all: 'Toutes' },
  files: (c) => file('certificat', 'Certificat', c.fichierId),
  detail: [
    employee,
    ['Type', (c) => c.typeCertificat],
    ['Émis le', (c) => day(c.dateEmission)],
    ['Expire le', (c) => day(c.dateExpiration)],
    ['Statut', (c) => label(CERTIFICATE_STATUS, c.statut)],
    ['Fichier', (c) => tx(c.fichierId ? 'Joint' : 'Aucun')],
  ],
  create: {
    label: 'Nouveau certificat',
    permission: 'hrm:medical:create',
    fields: (ctx) => [
      employeeField(ctx),
      req('typeCertificat', 'Type de certificat'),
      req('dateEmission', 'Date d\'émission', { type: 'date', initial: today() }),
      req('dateExpiration', 'Date d\'expiration', { type: 'date', initial: nextYear() }),
      req('statut', 'Statut', { options: options(CERTIFICATE_STATUS), initial: 'VALIDE' }),
      field('fichierId', 'Fichier (PDF)', { type: 'file' }),
    ],
    submit: createIn('medical/certificates'),
  },
};

const convocations: ResourceSpec = {
  key: 'medical-convocations',
  title: 'Convocations',
  note: 'Convoquez vos collaborateurs à leurs visites médicales.',
  permission: 'hrm:medical:read',
  empty: 'Aucune convocation.',
  list: () => `${API}/medical/convocations`,
  rowTitle: who,
  rowSubtitle: (c) => [label(VISIT_TYPES, c.visitType), String(c.dateConvocation ?? '').replace('T', ' ').slice(0, 16), c.motif].filter(Boolean).join(' · '),
  badge: (c) => label(CONVOCATION_STATUS, c.statut),
  create: {
    label: 'Convoquer',
    permission: 'hrm:medical:create',
    fields: (ctx) => [
      employeeField(ctx),
      req('visitType', 'Type de visite', { options: options(VISIT_TYPES), initial: 'PERIODIQUE' }),
      req('dateConvocation', 'Date', { type: 'date' }),
      field('motif', 'Motif'),
    ],
    submit: createIn('medical/convocations'),
  },
  actions: [
    step('medical/convocations', 'honor', 'Honorer', 'hrm:medical:create', (c) => c.statut === 'PENDING'),
    step('medical/convocations', 'cancel', 'Annuler', 'hrm:medical:create', (c) => c.statut === 'PENDING'),
  ],
};

const manageDeclaration = 'hrm:declaration:manage';

const declarations: ResourceSpec = {
  key: 'declarations',
  title: 'Déclarations sociales',
  note: 'Création, génération, soumission et validation des déclarations CNPS, DIPE et IRPP/CAC.',
  permission: 'hrm:declaration:read',
  empty: 'Aucune déclaration enregistrée.',
  list: () => `${API}/declarations`,
  item: (id) => `${API}/declarations/${enc(id)}`,
  rowTitle: (d) => `${label(DECLARATION_TYPES, d.type)} · ${d.periode}`,
  rowSubtitle: (d) => String(d.format),
  badge: (d) => label(DECLARATION_STATUS, d.statut),
  filter: {
    value: (d) => d.statut,
    options: { DRAFT: 'Brouillons', GENERATED: 'Générées', SUBMITTED: 'Soumises', ACKNOWLEDGED: 'Validées' },
    all: 'Toutes',
  },
  kpis: (rows, ctx) => [
    { label: ctx.tx('À générer'), value: String(rows.filter((d) => d.statut === 'DRAFT').length) },
    { label: ctx.tx('À soumettre'), value: String(rows.filter((d) => d.statut === 'GENERATED').length) },
    { label: ctx.tx('Soumises'), value: String(rows.filter((d) => d.statut === 'SUBMITTED').length) },
    { label: ctx.tx('Validées'), value: String(rows.filter((d) => d.statut === 'ACKNOWLEDGED').length) },
  ],
  files: (d) => file('declaration', 'Fichier de la déclaration', d.fichierId),
  detail: [
    ['Type', (d) => label(DECLARATION_TYPES, d.type)],
    ['Période', (d) => d.periode],
    ['Format', (d) => d.format],
    ['Statut', (d) => label(DECLARATION_STATUS, d.statut)],
    ['Fichier', (d) => (d.fichierId ? 'Joint' : 'Aucun')],
    ['Générée le', (d) => day(d.generatedAt)],
    ['Soumise le', (d) => day(d.submittedAt)],
  ],
  create: {
    label: 'Nouvelle déclaration',
    permission: 'hrm:declaration:create',
    fields: () => [
      req('type', 'Type', { options: options(DECLARATION_TYPES), initial: 'CNPS' }),
      req('periode', 'Période (AAAA-MM)', { type: 'month', initial: today().slice(0, 7) }),
      req('format', 'Format', { options: options({ PDF: 'PDF', CSV: 'CSV', XML: 'XML' }), initial: 'PDF' }),
    ],
    submit: createIn('declarations'),
  },
  actions: [
    step('declarations', 'generate', 'Joindre le fichier généré', manageDeclaration, (d) => d.statut === 'DRAFT', [
      req('fichierId', 'Fichier', { type: 'file' }),
    ]),
    step('declarations', 'submit', 'Marquer déposée', manageDeclaration, (d) => d.statut === 'GENERATED'),
    step('declarations', 'acknowledge', 'Enregistrer l’accusé', manageDeclaration, (d) => d.statut === 'SUBMITTED'),
  ],
};

/** Read-only synthesis shown to the director of Human Resources. */
const payroll: ResourceSpec = {
  key: 'payroll',
  title: 'Paie',
  permission: 'hrm:payroll:read',
  note: 'Synthèse des cycles de paie, en lecture seule.',
  list: () => `${API}/payroll/runs`,
  rowTitle: (r) => `${r.periode} · ${text(r.runType)}`,
  rowSubtitle: (r) => `${r.nbEmployes ?? 0} salariés · net ${money(r.totalNet)}`,
  badge: (r) => label(RUN_STATUS, r.status),
  detail: [
    ['Statut', (r) => label(RUN_STATUS, r.status)],
    ['Nombre de salariés', (r) => r.nbEmployes],
    ['Total brut', (r) => money(r.totalGross)],
    ['Total net', (r) => money(r.totalNet)],
    ['Charges patronales', (r) => money(r.totalEmployerCharges)],
    ['Devise', (r) => r.currency],
  ],
};

/** The web sends the administrator of Human Resources to the payroll application. */
const payrollApp: ResourceSpec = {
  key: 'payroll-app',
  title: 'Paie',
  permission: 'hrm:payroll:read',
  note: 'La paie se gère dans l’application Paie, avec le même compte.',
  list: () => null,
  rowTitle: () => '',
};

export const ACTIVITY: ResourceSpec[] = [
  leaves,
  timesheets,
  missions,
  loans,
  expenses,
  medical,
  certificates,
  convocations,
  declarations,
  payroll,
  payrollApp,
];
