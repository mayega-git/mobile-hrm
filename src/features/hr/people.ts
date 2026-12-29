import { apiRequest } from '@/shared/api/client';
import { i18n } from '@/shared/i18n';
import { translate } from '@/shared/i18n/tx';
import { day, money, post, put, text } from '@/shared/resource/api';
import type { Ctx, Field, Related, ResourceSpec, Row } from '@/shared/resource/types';

import {
  API,
  CONTRACT_STATUS,
  CONTRACT_TYPES,
  createIn,
  enc,
  field,
  label,
  OPERATORS,
  options,
  PAYMENT,
  prefill,
  req,
  step,
} from './shared';

const STATUS = { ACTIVE: 'Actif', ON_LEAVE: 'En congé', SUSPENDED: 'Suspendu', TERMINATED: 'Résilié' };
const LEAVE_TYPES = { ANNUAL: 'Annuel', SICK: 'Maladie', MATERNITY: 'Maternité', PATERNITY: 'Paternité', UNPAID: 'Sans solde', SPECIAL: 'Spécial' };
const ROLES = { MANAGER: 'Manager', HR_ADMIN: 'Administrateur des Ressources Humaines', HR_DIRECTOR: 'Directeur des Ressources Humaines', PAYROLL_MANAGER: 'Responsable paie' };
const RELATIONS = { SPOUSE: 'Conjoint', CHILD: 'Enfant', PARENT: 'Parent', OTHER: 'Autre' };
const DOCUMENT_CATEGORIES = { GENERAL: 'Général', CONTRACT: 'Contrat', ID: 'Identité', DIPLOMA: 'Diplôme', CERTIFICATE: 'Certificat' };
const MARITAL = { SINGLE: 'Célibataire', MARRIED: 'Marié', DIVORCED: 'Divorcé', WIDOWED: 'Veuf' };

/** Every field of the web contract dialog. */
export const contractFields = (): Field[] => [
  req('type', 'Type de contrat', { options: options(CONTRACT_TYPES), initial: 'CDI' }),
  field('position', 'Poste'),
  req('dateDebut', 'Date de début', { type: 'date' }),
  field('dateFin', 'Date de fin', { type: 'date' }),
  req('salaireBase', 'Salaire de base', { type: 'number' }),
  field('avantagesNature', 'Avantages en nature', { type: 'number' }),
  field('periodeEssai', 'Période d’essai (jours)', { type: 'number' }),
];

const contractActions = (path: (row: Row) => string): NonNullable<ResourceSpec['actions']> => [
  {
    key: 'renew',
    label: 'Renouveler',
    permission: 'hrm:contract:update',
    when: (c) => (c.status === 'ACTIVE' || c.status === 'TRIAL') && c.type !== 'CDI',
    fields: () => [req('newDateFin', 'Nouvelle date de fin', { type: 'date' })],
    run: (c, body) => post(`${path(c)}/renew`, body),
  },
  {
    key: 'terminate',
    label: 'Résilier',
    permission: 'hrm:contract:update',
    when: (c) => c.status === 'ACTIVE' || c.status === 'TRIAL',
    fields: () => [req('motif', 'Motif', { type: 'multiline' })],
    run: (c, body) => post(`${path(c)}/terminate`, body),
  },
];

const tx = (source: string, values?: Record<string, string | number>) => translate(i18n.language, source, values);
const DAY = 86_400_000;
const time = (iso: unknown) => Date.parse(String(iso));

/** Share of a fixed term already elapsed, and days left, as on the web contract page. */
export function fixedTerm(c: Row, now = Date.now()) {
  const start = time(c.dateDebut);
  const end = time(c.dateFin);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return { ratio: Math.min(1, Math.max(0, (now - start) / (end - start))), daysLeft: Math.ceil((end - now) / DAY) };
}
export const trialEnd = (c: Row) => (Number(c.periodeEssai) > 0 ? time(c.dateDebut) + Number(c.periodeEssai) * DAY : null);
const inTrial = (c: Row) => c.status === 'ACTIVE' && (trialEnd(c) ?? 0) > Date.now();
export const expiringSoon = (c: Row, now = Date.now()) => {
  const term = fixedTerm(c, now);
  return (c.status === 'ACTIVE' || c.status === 'TRIAL') && (c.type === 'CDD' || c.type === 'STAGE') && term !== null && term.daysLeft >= 0 && term.daysLeft <= 90;
};
const monthly = (c: Row) => Number(c.salaireBase ?? 0) + Number(c.avantagesNature ?? 0);

const contractPath = (c: Row) => `${API}/employees/${enc(c.employeeId)}/contracts/${enc(c.id)}`;

const contractLines: Pick<Related, 'rowSubtitle' | 'badge'> = {
  rowSubtitle: (c) => `${day(c.dateDebut)} → ${day(c.dateFin)} · ${money(c.salaireBase)}`,
  badge: (c) => label(CONTRACT_STATUS, c.status),
};

const contracts: ResourceSpec = {
  key: 'contracts',
  title: 'Contrats',
  note: 'Suivi des contrats, avenants et fins de période d\'essai',
  permission: 'hrm:contract:read',
  empty: 'Aucun contrat trouvé.',
  list: () => `${API}/contracts`,
  id: (c) => `${c.employeeId}~${c.id}`,
  item: (id) => {
    const [employeeId = '', contractId = ''] = id.split('~');
    return `${API}/employees/${enc(employeeId)}/contracts/${enc(contractId)}`;
  },
  rowTitle: (c, ctx) => `${c.employeeName ?? ctx.nameOf(c.employeeId)} · ${label(CONTRACT_TYPES, c.type)}`,
  ...contractLines,
  progress: (c) => fixedTerm(c)?.ratio,
  kpis: (rows, ctx) => [
    { label: ctx.tx('Actifs'), value: String(rows.filter((c) => c.status === 'ACTIVE').length) },
    { label: ctx.tx('Période d’essai'), value: String(rows.filter(inTrial).length) },
    { label: ctx.tx('Fins de CDD / Stage (90j)'), value: String(rows.filter((c) => expiringSoon(c)).length), sub: ctx.tx('à anticiper') },
    { label: ctx.tx('CDI'), value: String(rows.filter((c) => c.type === 'CDI').length) },
    { label: ctx.tx('CDD'), value: String(rows.filter((c) => c.type === 'CDD').length) },
    { label: ctx.tx('Stages'), value: String(rows.filter((c) => c.type === 'STAGE').length) },
  ],
  charts: (rows) => [
    {
      title: 'Répartition par type',
      figures: Object.entries(CONTRACT_TYPES).map(([type, name]): [string, number, number] => {
        const value = rows.filter((c) => c.type === type).length;
        return [name, value, rows.length ? value / rows.length : 0];
      }),
    },
  ],
  csv: {
    name: 'contrats',
    columns: [
      ['Employé', (c, ctx) => c.employeeName ?? ctx.nameOf(c.employeeId)],
      ['Type de contrat', (c) => label(CONTRACT_TYPES, c.type)],
      ['Date de début', (c) => day(c.dateDebut)],
      ['Date de fin', (c) => day(c.dateFin)],
      ['Salaire de base', (c) => c.salaireBase],
      ['Statut', (c) => label(CONTRACT_STATUS, c.status)],
    ],
  },
  alerts: (c) => (expiringSoon(c) ? [tx('Ce contrat expire dans moins de 90 jours.')] : []),
  files: (c) => (c.documentFileId ? [{ key: 'contract', label: 'Contrat signé', name: 'contrat-signe', fileId: c.documentFileId }] : []),
  filter: {
    value: (c) => [String(c.type), inTrial(c) ? 'TRIAL' : ''],
    options: { CDI: 'CDI', CDD: 'CDD', STAGE: 'Stage', TRIAL: 'Essai' },
    all: 'Tous',
  },
  detail: [
    ['Salarié', (c, ctx) => ctx.nameOf(c.employeeId)],
    ['Type de contrat', (c) => label(CONTRACT_TYPES, c.type)],
    ['Statut', (c) => label(CONTRACT_STATUS, c.status)],
    ['Poste', (c) => c.position],
    ['Date de début', (c) => day(c.dateDebut)],
    ['Date de fin', (c) => day(c.dateFin)],
    ['Salaire de base', (c) => money(c.salaireBase)],
    ['Avantages en nature', (c) => money(c.avantagesNature)],
    ['Période d’essai (jours)', (c) => c.periodeEssai],
    ['Motif de fin', (c) => c.motifFin],
    ['Brut mensuel contractuel', (c) => money(monthly(c))],
    ['Brut annuel (× 12)', (c) => money(monthly(c) * 12)],
    ['Ancienneté contrat', (c) => tx('{days} jour(s)', { days: Math.max(0, Math.floor((Date.now() - time(c.dateDebut)) / DAY)) })],
    ['Jours restants', (c) => (fixedTerm(c) ? Math.max(0, fixedTerm(c)!.daysLeft) : null)],
    ['Fin de la période d’essai', (c) => (trialEnd(c) ? day(new Date(trialEnd(c)!).toISOString()) : null)],
    ['Document signé', (c) => tx(c.documentFileId ? 'Joint' : 'Aucun')],
  ],
  create: {
    label: 'Nouveau contrat',
    permission: 'hrm:contract:create',
    fields: (ctx) => [
      req('employeeId', 'Salarié', { options: ctx.employeeOptions }),
      ...contractFields(),
      field('documentFileId', 'Contrat signé', { type: 'file' }),
    ],
    submit: ({ employeeId, ...body }) => post(`${API}/employees/${enc(String(employeeId))}/contracts`, body),
  },
  edit: {
    label: 'Modifier le contrat',
    permission: 'hrm:contract:update',
    when: (c) => c?.status === 'ACTIVE' || c?.status === 'TRIAL',
    fields: (_ctx, row) => prefill(contractFields(), row),
    submit: (body, _ctx, row) => put(contractPath(row!), body),
  },
  actions: contractActions(contractPath),
};

const employeeFields = (ctx: Ctx): Field[] => [
  field('numCnps', 'Numéro CNPS'),
  req('categorie', 'Catégorie', { type: 'number' }),
  field('echelon', 'Échelon'),
  field('departmentCode', 'Département'),
  field('managerId', 'Manager', { options: ctx.employeeOptions }),
  field('modePaiement', 'Mode de paiement', { options: options(PAYMENT) }),
  field('compteBancaire', 'Compte bancaire'),
  field('operateurMm', 'Opérateur Mobile Money', { options: options(OPERATORS) }),
  field('numMobileMoney', 'Numéro Mobile Money'),
];

const PERSONAL_FIELDS: [string, string][] = [
  ['lieuNaissance', 'Lieu de naissance'],
  ['situationMatrimoniale', 'Situation matrimoniale'],
  ['typePiece', 'Type de pièce'],
  ['numeroPiece', 'Numéro de pièce'],
  ['dateEmissionPiece', 'Date d’émission de la pièce'],
  ['niuFiscal', 'NIU fiscal'],
  ['permisConduire', 'Permis de conduire'],
  ['languesParlees', 'Langues parlées'],
  ['emailPersonnel', 'E-mail personnel'],
  ['telephoneDomicile', 'Téléphone domicile'],
  ['whatsapp', 'WhatsApp'],
  ['adresseDomicile', 'Adresse du domicile'],
  ['adressePostale', 'Adresse postale'],
  ['ville', 'Ville'],
  ['region', 'Région'],
  ['codePostal', 'Code postal'],
];

const personalFields = (): Field[] =>
  PERSONAL_FIELDS.map(([key, name]) =>
    field(
      key,
      name,
      key === 'dateEmissionPiece' ? { type: 'date' } : key === 'situationMatrimoniale' ? { options: options(MARITAL) } : {},
    ),
  );

const employeePath = (e: Row) => `${API}/employees/${enc(e.id)}`;

const employeeRelated: Related[] = [
  {
    key: 'personal',
    title: 'Informations personnelles',
    permission: 'hrm:employee:read',
    path: (e) => `${employeePath(e)}/personal-info`,
    rows: (data, _ctx) => (data ? [data as Row] : []),
    rowTitle: (p) => [p.adresseDomicile, p.ville].filter(Boolean).join(', ') || 'Fiche personnelle',
    rowSubtitle: (p) =>
      PERSONAL_FIELDS.filter(([key]) => p[key])
        .map(([key, name]) => `${name} : ${p[key]}`)
        .join('\n'),
    form: {
      label: 'Modifier les informations personnelles',
      permission: 'hrm:employee:update',
      fields: () => personalFields(),
      submit: (body, _ctx, employee) => put(`${employeePath(employee!)}/personal-info`, body),
    },
  },
  {
    key: 'employee-contracts',
    title: 'Contrats',
    permission: 'hrm:contract:read',
    path: (e) => `${employeePath(e)}/contracts`,
    rowTitle: (c) => [label(CONTRACT_TYPES, c.type), c.position].filter(Boolean).join(' · '),
    ...contractLines,
    open: (c) => `/r/contracts/${enc(`${c.employeeId}~${c.id}`)}`,
    form: {
      label: 'Ajouter un contrat',
      permission: 'hrm:contract:create',
      fields: () => [...contractFields(), field('documentFileId', 'Contrat signé', { type: 'file' })],
      submit: (body, _ctx, employee) => post(`${employeePath(employee!)}/contracts`, body),
    },
  },
  {
    key: 'documents',
    title: 'Documents',
    path: (e) => `${employeePath(e)}/documents`,
    rowTitle: (d) => text(d.label ?? d.fileName ?? d.documentCategory),
    rowSubtitle: (d) => label(DOCUMENT_CATEGORIES, d.documentCategory),
    files: (d) => (d.fileId ? [{ key: 'document', label: 'Fichier', name: String(d.label ?? d.fileName ?? 'document'), fileId: d.fileId }] : []),
    form: {
      label: 'Ajouter un document',
      permission: 'hrm:employee:update',
      fields: () => [
        req('fileId', 'Fichier', { type: 'file' }),
        req('category', 'Catégorie', { options: options(DOCUMENT_CATEGORIES), initial: 'GENERAL' }),
        field('label', 'Libellé'),
      ],
      submit: (body, _ctx, employee) => post(`${employeePath(employee!)}/documents`, body),
    },
  },
  {
    key: 'dependents',
    title: 'Ayants droit',
    permission: 'hrm:dependent:read',
    path: (e) => `${employeePath(e)}/dependents`,
    rowTitle: (d) => `${d.prenom ?? ''} ${d.nom ?? ''}`.trim(),
    rowSubtitle: (d) => `${label(RELATIONS, d.lienParente)} · né(e) le ${day(d.dateNaissance)}`,
    form: {
      label: 'Ajouter un ayant droit',
      permission: 'hrm:dependent:create',
      fields: () => [
        req('prenom', 'Prénom'),
        req('nom', 'Nom'),
        req('dateNaissance', 'Date de naissance', { type: 'date' }),
        req('lienParente', 'Lien de parenté', { options: options(RELATIONS) }),
      ],
      submit: (body, _ctx, employee) => post(`${employeePath(employee!)}/dependents`, body),
    },
  },
  {
    key: 'balances',
    title: 'Soldes de congés',
    permission: 'hrm:leave:read',
    path: (e) => `${employeePath(e)}/leave-balances`,
    rowTitle: (b) => label(LEAVE_TYPES, b.type),
    rowSubtitle: (b) => `Acquis ${b.acquis} · pris ${b.pris} · reste ${b.soldeRestant}`,
  },
  {
    key: 'enrollments',
    title: 'Formations suivies',
    permission: 'hrm:training:read',
    path: (e) => `${employeePath(e)}/enrollments`,
    rowTitle: (r) => text(r.trainingTitle ?? r.intitule ?? r.trainingId),
    badge: (r) => text(r.status),
  },
  {
    key: 'employee-reviews',
    title: 'Évaluations',
    permission: 'hrm:review:read',
    path: (e) => `${employeePath(e)}/reviews`,
    rowTitle: (r) => `Période ${r.periode}`,
    rowSubtitle: (r) => `Note ${text(r.noteGlobale)}`,
    badge: (r) => text(r.status),
    open: (r) => `/r/reviews/${enc(r.id)}`,
  },
  {
    key: 'timeline',
    title: 'Parcours',
    permission: 'hrm:employee:read',
    path: (e) => `${employeePath(e)}/timeline`,
    rowTitle: (t) => text(t.title),
    rowSubtitle: (t) => [day(t.date), t.detail].filter(Boolean).join(' · '),
  },
];

const employees: ResourceSpec = {
  key: 'employees',
  title: 'Employés',
  note: 'Gérez votre personnel : identités, contrats, dépendants et cycle de vie.',
  kpis: (rows, ctx) => [
    { label: ctx.tx('Tous'), value: String(rows.length) },
    { label: ctx.tx('Actifs'), value: String(rows.filter((e) => e.status === 'ACTIVE').length) },
    { label: ctx.tx('En congé'), value: String(rows.filter((e) => e.status === 'ON_LEAVE').length) },
    { label: ctx.tx('Suspendus'), value: String(rows.filter((e) => e.status === 'SUSPENDED').length) },
  ],
  permission: ['hrm:employee:read', 'hrm:employee:create', 'hrm:recruitment:create'],
  empty: 'Aucun employé pour l\'instant.',
  list: (ctx) => (ctx.can('hrm:employee:read') ? `${API}/employees` : null),
  item: (id) => `${API}/employees/${enc(id)}/profile`,
  rowTitle: (e) => text(e.actorDisplayName ?? e.matricule),
  rowSubtitle: (e) => [e.matricule, e.departmentCode, e.echelon, e.dateEmbauche ? day(e.dateEmbauche) : ''].filter(Boolean).join(' · '),
  badge: (e) => label(STATUS, e.status),
  filter: {
    value: (e) => e.status,
    options: { ACTIVE: 'Actifs', ON_LEAVE: 'En congé', SUSPENDED: 'Suspendus', TERMINATED: 'Résiliés' },
    counts: true,
  },
  groups: { label: 'Département', value: (e) => String(e.departmentCode ?? '') },
  search: (e) => `${e.matricule ?? ''} ${e.actorEmail ?? ''}`,
  csv: {
    name: 'employes',
    columns: [
      ['Matricule', (e) => e.matricule],
      ['Employé', (e) => e.actorDisplayName],
      ['Département', (e) => e.departmentCode],
      ['Cat. / Éch.', (e) => [e.categorie, e.echelon].filter(Boolean).join(' / ')],
      ['Embauche', (e) => day(e.dateEmbauche)],
      ['Statut', (e) => label(STATUS, e.status)],
    ],
  },
  links: [['Demandes d’invitation en attente', 'invitation-requests', 'hrm:employee:create']],
  tabbed: true,
  cards: [
    {
      label: 'Salaire de base',
      permission: 'hrm:contract:read',
      path: (e) => `${employeePath(e)}/contracts`,
      value: (data) => {
        const active = (data as Row[]).find((c) => c.status === 'ACTIVE');
        return active ? money(active.salaireBase) : tx('Aucun contrat actif');
      },
    },
    {
      label: 'Solde congés',
      permission: 'hrm:leave:read',
      path: (e) => `${employeePath(e)}/leave-balances`,
      value: (data) => {
        const annual = (data as Row[]).find((b) => b.type === 'ANNUAL');
        return annual ? tx('{days} jour(s)', { days: Number(annual.soldeRestant) }) : null;
      },
    },
    {
      label: 'Performance',
      permission: 'hrm:review:read',
      path: (e) => `${employeePath(e)}/reviews`,
      value: (data) => {
        const latest = [...(data as Row[])].filter((r) => r.noteGlobale != null).sort((a, b) => String(b.periode).localeCompare(String(a.periode)))[0];
        return latest ? `${Number(latest.noteGlobale).toFixed(1)} / 5 · ${latest.periode}` : tx('Aucune évaluation');
      },
    },
    {
      label: 'Formations',
      permission: 'hrm:training:read',
      path: (e) => `${employeePath(e)}/enrollments`,
      value: (data) => {
        const rows = data as Row[];
        return tx('{done} terminées, {ongoing} en cours', {
          done: rows.filter((r) => r.status === 'COMPLETED').length,
          ongoing: rows.filter((r) => r.status === 'ENROLLED').length,
        });
      },
    },
  ],
  alerts: (e, ctx) =>
    ctx.can('hrm:employee:update') && e.status !== 'TERMINATED' && !e.numCnps
      ? [tx('Données de paie incomplètes : numéro CNPS manquant.')]
      : [],
  detail: [
    ['Matricule', (e) => e.matricule],
    ['Statut', (e) => label(STATUS, e.status)],
    ['E-mail', (e) => e.actorEmail],
    ['Téléphone', (e) => e.actorPhoneNumber],
    ['Genre', (e) => e.actorGender],
    ['Nationalité', (e) => e.actorNationality],
    ['Date de naissance', (e) => day(e.actorBirthDate)],
    ['Date d’embauche', (e) => day(e.dateEmbauche)],
    ['Département', (e) => e.departmentCode],
    ['Catégorie', (e) => e.categorie],
    ['Échelon', (e) => e.echelon],
    ['Numéro CNPS', (e) => e.numCnps],
    ['Manager', (e) => e.managerDisplayName],
    ['Mode de paiement', (e) => (e.modePaiement ? label(PAYMENT, e.modePaiement) : null)],
    ['Compte bancaire', (e) => e.compteBancaire],
    ['Mobile Money', (e) => [e.operateurMm, e.numMobileMoney].filter(Boolean).join(' ')],
  ],
  // The system administrator still validates the request before an account exists.
  create: {
    label: 'Nouvel employé',
    permission: ['hrm:employee:create', 'hrm:recruitment:create'],
    fields: (ctx) => [
      req('firstName', 'Prénom'),
      req('lastName', 'Nom'),
      req('email', 'E-mail'),
      field('phoneNumber', 'Téléphone'),
      req('numCnps', 'Numéro CNPS'),
      req('categorie', 'Catégorie', { type: 'number' }),
      field('echelon', 'Échelon'),
      req('dateEmbauche', 'Date d’embauche', { type: 'date' }),
      field('departmentCode', 'Département'),
      field('jobTitle', 'Poste'),
      field('managerId', 'Manager', { options: ctx.employeeOptions }),
      field('requestedRoleCode', 'Rôle demandé', { options: options(ROLES) }),
      field('contractType', 'Type de contrat', { options: options(CONTRACT_TYPES) }),
      field('salaireBase', 'Salaire de base', { type: 'number' }),
      field('modePaiement', 'Mode de paiement', { options: options(PAYMENT) }),
      field('compteBancaire', 'Compte bancaire'),
      field('operateurMm', 'Opérateur Mobile Money', { options: options(OPERATORS) }),
      field('numMobileMoney', 'Numéro Mobile Money'),
    ],
    submit: createIn('employees'),
    success: 'Demande envoyée. L’administrateur système doit la valider avant la création du compte.',
  },
  edit: {
    label: 'Modifier la fiche',
    when: (e) => e?.status !== 'TERMINATED',
    permission: 'hrm:employee:update',
    fields: (ctx, row) => prefill(employeeFields(ctx), row),
    submit: (body, _ctx, row) => put(employeePath(row!), body),
  },
  actions: [
    step('employees', 'suspend', 'Suspendre', 'hrm:employee:suspend', (e) => e.status === 'ACTIVE', [
      req('reason', 'Motif', { type: 'multiline' }),
    ]),
    step('employees', 'reactivate', 'Réactiver', 'hrm:employee:reactivate', (e) => e.status === 'SUSPENDED'),
    step('employees', 'terminate', 'Mettre fin au contrat de travail', 'hrm:employee:terminate', (e) => e.status !== 'TERMINATED', [
      req('terminationDate', 'Date de départ', { type: 'date' }),
      req('reason', 'Motif', { type: 'multiline' }),
    ]),
    {
      key: 'photo',
      label: 'Changer la photo',
      permission: 'hrm:employee:update',
      fields: () => [req('fileId', 'Photo', { type: 'file' })],
      run: (e, body) => put(`${employeePath(e)}/photo`, body),
    },
  ],
  related: employeeRelated,
};

/** Requests waiting for the system administrator, as listed above the web employee list. */
const invitationRequests: ResourceSpec = {
  key: 'invitation-requests',
  title: 'Demandes d’invitation en attente',
  permission: 'hrm:employee:create',
  list: () => `${API}/invitation-requests`,
  rows: (data) => (Array.isArray(data) ? (data as Row[]).filter((r) => r.status === 'PENDING_ADMIN_VALIDATION') : []),
  rowTitle: (r) => `${r.firstName ?? ''} ${r.lastName ?? ''}`.trim() || text(r.email),
  rowSubtitle: (r) => [r.email, r.jobTitle, day(r.hireDate)].filter(Boolean).join(' · '),
  badge: () => 'En attente de validation',
  actions: [
    {
      key: 'cancel',
      label: 'Annuler la demande',
      when: () => true,
      run: (r) => apiRequest(`${API}/invitation-requests/${enc(r.id)}`, { method: 'DELETE' }),
    },
  ],
};

export const PEOPLE: ResourceSpec[] = [employees, contracts, invitationRequests];
