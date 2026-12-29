import { apiRequest } from '@/shared/api/client';
import { currentPeriod, day, money, post, text } from '@/shared/resource/api';
import type { Action, Ctx, Field, Row, ResourceSpec } from '@/shared/resource/types';

import {
  API,
  CONTRACT_TYPES,
  createIn,
  enc,
  field,
  label,
  options,
  PAYMENT,
  req,
  step,
} from './shared';

const OFFER_STATUS = { DRAFT: 'Brouillon', PUBLISHED: 'Publiée', CLOSED: 'Clôturée' };
const APPLICATION_STATUS = {
  NEW: 'Nouvelle',
  SHORTLISTED: 'Présélectionnée',
  INTERVIEWING: 'En entretien',
  OFFERED: 'Offre faite',
  REJECTED: 'Rejetée',
  HIRED: 'Embauchée',
};
const INTERVIEW_TYPES = { RH: 'Ressources Humaines', TECHNIQUE: 'Technique', FINAL: 'Final' };
const INTERVIEW_RESULTS = { PENDING: 'À venir', PASS: 'Validé', FAIL: 'Refusé' };
const TASK_STATUS = { PENDING: 'À faire', IN_PROGRESS: 'En cours', COMPLETED: 'Terminée' };
const REVIEW_STATUS = { DRAFT: 'Brouillon', SUBMITTED: 'Soumise', ACKNOWLEDGED: 'Accusée', FINALIZED: 'Finalisée' };
const TRAINING_STATUS = { PLANNED: 'Planifiée', IN_PROGRESS: 'En cours', COMPLETED: 'Terminée', CANCELLED: 'Annulée' };
const ENROLLMENT_STATUS = { ENROLLED: 'Inscrit', COMPLETED: 'Terminé', CANCELLED: 'Annulé' };
const REQUEST_STATUS = { PENDING: 'En attente', APPROVED: 'Approuvée', REJECTED: 'Rejetée', CANCELLED: 'Annulée' };

const read = async (path: string) => (await apiRequest<Row[]>(path)) ?? [];
const average = (rows: Row[], key: string) => (rows.length ? Math.round((rows.reduce((sum, r) => sum + Number(r[key] ?? 0), 0) / rows.length) * 10) / 10 : 0);

/** Objective scores weighted by their weight, as the web evaluation studio suggests. */
export function weightedScore(objectives: Row[]): number | null {
  let weight = 0;
  let sum = 0;
  for (const objective of objectives) {
    const own = Number(objective.poids) > 0 ? Number(objective.poids) : 1;
    weight += own;
    sum += own * Number(objective.noteAtteinte ?? 0);
  }
  return weight > 0 ? Math.round((sum / weight) * 10) / 10 : null;
}

const skills: ResourceSpec = {
  key: 'skills',
  title: 'Compétences',
  note: 'Référentiel, cartographie et plans de développement.',
  permission: 'hrm:skill:read',
  empty: 'Aucune compétence définie.',
  list: () => `${API}/skills`,
  item: (id) => `${API}/skills/${enc(id)}`,
  stats: async (list, ctx) => {
    const marks = await read(`${API}/skills/employee-skills`);
    const nameOfSkill = (id: unknown) => String(list.find((s) => s.id === id)?.name ?? id);
    const of = (id: unknown) => marks.filter((m) => m.skillId === id);
    const experts = marks.filter((m) => Number(m.niveauActuel) >= 5);
    const evaluated = list.filter((s) => of(s.id).length > 0).sort((a, b) => of(b.id).length - of(a.id).length);
    return [
      ['Compétences', list.length],
      ['Évaluées', marks.length],
      ['Compétences rares', list.filter((s) => experts.filter((m) => m.skillId === s.id).length < 3).length],
      ['Score moyen', average(marks, 'niveauActuel')],
      ...evaluated.slice(0, 8).map((s): [string, string, number] => {
        const level = average(of(s.id), 'niveauActuel');
        const gap = Math.round((level - average(of(s.id), 'niveauAttendu')) * 10) / 10;
        return [String(s.name), `${level} / 5 (${gap > 0 ? '+' : ''}${gap})`, level / 5];
      }),
      ...experts.slice(0, 6).map((m): [string, string] => [`${ctx.nameOf(m.employeeId)} · ${nameOfSkill(m.skillId)}`, `${m.niveauActuel} / 5`]),
    ];
  },
  cards: [
    { label: 'Niveau moyen', path: (s) => `${API}/skills/${enc(s.id)}/employee-skills`, value: (data) => `${average(data as Row[], 'niveauActuel')} / ${average(data as Row[], 'niveauAttendu')}` },
    { label: 'Experts', path: (s) => `${API}/skills/${enc(s.id)}/employee-skills`, value: (data) => String((data as Row[]).filter((r) => Number(r.niveauActuel) >= 5).length) },
    {
      label: 'Répartition des niveaux (1 à 5)',
      path: (s) => `${API}/skills/${enc(s.id)}/employee-skills`,
      value: (data) => [1, 2, 3, 4, 5].map((level) => (data as Row[]).filter((r) => Math.min(5, Math.max(1, Math.round(Number(r.niveauActuel)))) === level).length).join(' · '),
    },
  ],
  rowTitle: (s) => text(s.name),
  rowSubtitle: (s) => [s.categorie, s.description].filter(Boolean).join(' · '),
  detail: [
    ['Catégorie', (s) => s.categorie],
    ['Description', (s) => s.description],
  ],
  create: {
    label: 'Nouvelle compétence',
    permission: 'hrm:skill:create',
    fields: () => [req('name', 'Nom'), field('categorie', 'Catégorie'), field('description', 'Description', { type: 'multiline' })],
    submit: createIn('skills'),
  },
  related: [
    {
      key: 'employee-skills',
      title: 'Salariés évalués',
      path: (s) => `${API}/skills/${enc(s.id)}/employee-skills`,
      rowTitle: (r, ctx) => ctx.nameOf(r.employeeId),
      rowSubtitle: (r) => `Niveau ${r.niveauActuel} sur ${r.niveauAttendu} attendu · ${day(r.dateEvaluation)}`,
      form: {
        label: 'Évaluer un salarié',
        permission: 'hrm:skill:create',
        fields: (ctx) => [
          req('employeeId', 'Salarié', { options: ctx.employeeOptions }),
          req('niveauActuel', 'Niveau actuel (1 à 5)', { type: 'number' }),
          req('niveauAttendu', 'Niveau attendu (1 à 5)', { type: 'number' }),
          field('dateEvaluation', 'Date d’évaluation', { type: 'date' }),
        ],
        submit: (body, _ctx, skill) => post(`${API}/skills/employee-skills`, { ...body, skillId: skill!.id }),
      },
    },
  ],
};

const recruitment: ResourceSpec = {
  key: 'recruitment',
  title: 'Recrutement',
  note: 'Pipeline de talents, offres ouvertes et entretiens.',
  permission: 'hrm:recruitment:read',
  empty: 'Aucune offre publiée.',
  list: () => `${API}/job-offers`,
  item: (id) => `${API}/job-offers/${enc(id)}`,
  stats: async (offers) => {
    const all = (await Promise.all(offers.map((o) => read(`${API}/job-offers/${enc(o.id)}/applications`)))).flat();
    return [
      ['Offres ouvertes', offers.filter((o) => o.status === 'PUBLISHED').length],
      ['Candidatures actives', all.filter((a) => a.status !== 'REJECTED' && a.status !== 'HIRED').length],
      ['Entretiens à venir', all.filter((a) => a.status === 'INTERVIEWING').length],
      ['Embauches', all.filter((a) => a.status === 'HIRED').length],
      ...Object.entries(APPLICATION_STATUS).map(([status, name]): [string, number, number] => {
        const value = all.filter((a) => a.status === status).length;
        return [`Étape : ${name}`, value, all.length ? value / all.length : 0];
      }),
    ];
  },
  rowTitle: (o) => text(o.poste),
  rowSubtitle: (o) => [o.departement, o.localisation].filter(Boolean).join(' · '),
  badge: (o) => label(OFFER_STATUS, o.status),
  filter: { value: (o) => o.status, options: { PUBLISHED: 'Ouvertes', DRAFT: 'Brouillons', CLOSED: 'Pourvues' }, all: 'Toutes' },
  detail: [
    ['Statut', (o) => label(OFFER_STATUS, o.status)],
    ['Département', (o) => o.departement],
    ['Localisation', (o) => o.localisation],
    ['Compétences requises', (o) => o.competencesRequises],
    ['Date limite', (o) => day(o.dateLimite)],
    ['Rémunération', (o) => o.packageSalarial],
  ],
  create: {
    label: 'Nouvelle offre',
    permission: 'hrm:recruitment:create',
    fields: () => [
      req('poste', 'Poste'),
      field('departement', 'Département'),
      field('localisation', 'Localisation'),
      field('competencesRequises', 'Compétences requises', { type: 'multiline' }),
      field('dateLimite', 'Date limite', { type: 'date' }),
      field('packageSalarial', 'Rémunération'),
    ],
    submit: createIn('job-offers'),
  },
  actions: [
    step('job-offers', 'publish', 'Publier', 'hrm:recruitment:manage', (o) => o.status === 'DRAFT'),
    step('job-offers', 'close', 'Clôturer', 'hrm:recruitment:manage', (o) => o.status === 'PUBLISHED'),
  ],
  related: [
    {
      key: 'applications',
      title: 'Candidatures',
      path: (o) => `${API}/job-offers/${enc(o.id)}/applications`,
      filter: { value: (a) => String(a.status), options: APPLICATION_STATUS },
      rowTitle: (a) => `${a.candidatPrenom} ${a.candidatNom}`,
      rowSubtitle: (a) => [a.candidatEmail, a.candidatTelephone].filter(Boolean).join(' · '),
      badge: (a) => label(APPLICATION_STATUS, a.status),
      open: (a) => `/r/applications/${enc(a.id)}`,
      form: {
        label: 'Ajouter un candidat',
        permission: 'hrm:recruitment:create',
        fields: () => [
          req('candidatPrenom', 'Prénom'),
          req('candidatNom', 'Nom'),
          field('candidatEmail', 'E-mail'),
          field('candidatTelephone', 'Téléphone'),
          field('cvFileId', 'CV', { type: 'file' }),
          field('lettreMotivationFileId', 'Lettre de motivation', { type: 'file' }),
        ],
        submit: (body, _ctx, offer) => post(`${API}/applications`, { ...body, jobOfferId: offer!.id }),
      },
    },
  ],
};

const manage = 'hrm:recruitment:manage';
const convertFields = (): Field[] => [
  field('numCnps', 'Numéro CNPS'),
  req('categorie', 'Catégorie', { type: 'number' }),
  field('echelon', 'Échelon'),
  req('dateEmbauche', 'Date d’embauche', { type: 'date' }),
  field('departmentCode', 'Département'),
  req('modePaiement', 'Mode de paiement', { options: options(PAYMENT), initial: 'BANK_TRANSFER' }),
  field('compteBancaire', 'Compte bancaire'),
  req('contractType', 'Type de contrat', { options: options(CONTRACT_TYPES), initial: 'CDI' }),
  req('contractDateDebut', 'Début du contrat', { type: 'date' }),
  field('contractDateFin', 'Fin du contrat', { type: 'date' }),
  req('salaireBase', 'Salaire de base', { type: 'number' }),
  field('avantagesNature', 'Avantages en nature', { type: 'number' }),
  field('periodeEssai', 'Période d’essai (jours)', { type: 'number', initial: '90' }),
];

const applications: ResourceSpec = {
  key: 'applications',
  title: 'Candidature',
  permission: 'hrm:recruitment:read',
  list: () => null,
  item: (id) => `${API}/applications/${enc(id)}`,
  rowTitle: (a) => `${a.candidatPrenom} ${a.candidatNom}`,
  files: (a) => [
    ...(a.cvFileId ? [{ key: 'cv', label: 'CV', name: 'cv', fileId: String(a.cvFileId) }] : []),
    ...(a.lettreMotivationFileId ? [{ key: 'lettre', label: 'Lettre de motivation', name: 'lettre', fileId: String(a.lettreMotivationFileId) }] : []),
  ],
  detail: [
    ['Statut', (a) => label(APPLICATION_STATUS, a.status)],
    ['E-mail', (a) => a.candidatEmail],
    ['Téléphone', (a) => a.candidatTelephone],
    ['CV', (a) => (a.cvFileId ? 'Joint' : 'Aucun')],
    ['Lettre de motivation', (a) => (a.lettreMotivationFileId ? 'Jointe' : 'Aucune')],
  ],
  actions: [
    step('applications', 'shortlist', 'Présélectionner', manage, (a) => a.status === 'NEW'),
    step('applications', 'offer', 'Faire une offre', manage, (a) => a.status === 'INTERVIEWING'),
    {
      ...step('applications', 'hire', 'Embaucher', manage, () => true),
      // With the right to create employees, an accepted offer goes through the conversion instead.
      when: (a, ctx) => a.status === 'INTERVIEWING' || (a.status === 'OFFERED' && !ctx.can('hrm:employee:create')),
    },
    step('applications', 'reject', 'Rejeter', manage, (a) => a.status !== 'REJECTED' && a.status !== 'HIRED'),
    {
      key: 'convert-to-employee',
      label: 'Embaucher et créer la fiche employé',
      permission: 'hrm:employee:create',
      when: (a, ctx: Ctx) => a.status === 'OFFERED' && ctx.can(manage),
      fields: () => convertFields(),
      run: (a, body) => post(`${API}/applications/${enc(a.id)}/convert-to-employee`, body),
    },
  ],
  related: [
    {
      key: 'interviews',
      title: 'Entretiens',
      path: (a) => `${API}/applications/${enc(a.id)}/interviews`,
      rowTitle: (i) => `Entretien ${label(INTERVIEW_TYPES, i.type)}`,
      rowSubtitle: (i) =>
        [String(i.dateHeure ?? '').replace('T', ' ').slice(0, 16), i.lieu, i.interviewerDisplayName, i.notes].filter(Boolean).join(' · '),
      badge: (i) => label(INTERVIEW_RESULTS, i.resultat),
      actions: [
        step('interviews', 'complete', 'Saisir le résultat', manage, (i) => i.resultat === 'PENDING', [
          req('resultat', 'Résultat', { options: options({ PASS: 'Validé', FAIL: 'Refusé' }) }),
          field('notes', 'Notes', { type: 'multiline' }),
        ]),
      ],
      form: {
        label: 'Planifier un entretien',
        permission: manage,
        when: (a) => a?.status === 'SHORTLISTED' || a?.status === 'INTERVIEWING',
        fields: () => [
          req('type', 'Type', { options: options(INTERVIEW_TYPES), initial: 'RH' }),
          req('date', 'Date', { type: 'date' }),
          req('heure', 'Heure (HH:MM)', { initial: '09:00' }),
          field('lieu', 'Lieu'),
          field('interviewerDisplayName', 'Intervieweur'),
        ],
        submit: ({ date, heure, ...body }, _ctx, application) =>
          post(`${API}/interviews`, {
            ...body,
            applicationId: application!.id,
            dateHeure: new Date(`${date}T${heure}:00`).toISOString(),
          }),
      },
    },
  ],
};

const onboarding: ResourceSpec = {
  key: 'onboarding',
  title: 'Onboarding',
  permission: 'hrm:onboarding:read',
  list: () => `${API}/employees`,
  note: 'Choisissez un employé pour voir et gérer ses tâches d’intégration.',
  rowTitle: (e) => text(e.actorDisplayName ?? e.matricule),
  rowSubtitle: (e) => `Embauche le ${day(e.dateEmbauche)}`,
  detail: [
    ['Matricule', (e) => e.matricule],
    ['Date d’embauche', (e) => day(e.dateEmbauche)],
  ],
  related: [
    {
      key: 'tasks',
      title: 'Tâches',
      path: (e) => `${API}/onboarding-tasks/employee/${enc(e.id)}`,
      rowTitle: (t) => text(t.titre),
      rowSubtitle: (t) => [t.description, t.echeance ? `Échéance ${day(t.echeance)}` : ''].filter(Boolean).join(' · '),
      badge: (t) => label(TASK_STATUS, t.status),
      actions: [
        step('onboarding-tasks', 'start', 'Démarrer', 'hrm:onboarding:manage', (t) => t.status === 'PENDING'),
        step('onboarding-tasks', 'complete', 'Terminer', 'hrm:onboarding:manage', (t) => t.status === 'IN_PROGRESS'),
      ],
      form: {
        label: 'Ajouter une tâche',
        permission: 'hrm:onboarding:create',
        fields: () => [
          req('titre', 'Titre'),
          field('description', 'Description', { type: 'multiline' }),
          field('echeance', 'Échéance', { type: 'date' }),
        ],
        submit: (body, _ctx, employee) => post(`${API}/onboarding-tasks`, { ...body, employeeId: employee!.id }),
      },
    },
  ],
};

const reviewManage = 'hrm:review:manage';
const weights = (objectives: Row[]) => objectives.reduce((sum, o) => sum + Number(o.poids ?? 0), 0);

const reviews: ResourceSpec = {
  key: 'reviews',
  title: 'Évaluations',
  note: 'Campagnes périodiques, objectifs et plans de carrière.',
  permission: 'hrm:review:read',
  period: 'quarter',
  empty: 'Aucune évaluation pour cette période.',
  list: () => `${API}/reviews`,
  item: (id) => `${API}/reviews/${enc(id)}`,
  rowTitle: (r, ctx) => ctx.nameOf(r.employeeId),
  rowSubtitle: (r) => [`Période ${r.periode}`, r.evaluateurDisplayName].filter(Boolean).join(' · '),
  badge: (r) => label(REVIEW_STATUS, r.status),
  filter: { value: (r) => r.status, options: REVIEW_STATUS, counts: true, all: 'Toutes' },
  search: (r, ctx) => ctx.nameOf(r.employeeId),
  kpis: (rows, ctx) => {
    const count = (status: string) => rows.filter((r) => r.status === status).length;
    const scored = rows.filter((r) => r.noteGlobale != null);
    const done = count('FINALIZED') + count('ACKNOWLEDGED');
    return [
      { label: ctx.tx('À compléter'), value: String(count('DRAFT') + count('SUBMITTED')), sub: ctx.tx('Brouillons + soumises') },
      { label: ctx.tx('Score moyen'), value: scored.length ? String(average(scored, 'noteGlobale')) : '—', sub: ctx.tx('sur 5') },
      { label: ctx.tx('Avancement'), value: `${rows.length ? Math.round((done / rows.length) * 100) : 0} %` },
      { label: ctx.tx('Finalisées'), value: String(done), sub: `${rows.length} ${ctx.tx('au total')}` },
    ];
  },
  cards: [
    {
      label: 'Note suggérée par les objectifs',
      path: (r) => `${API}/reviews/${enc(r.id)}/objectives`,
      value: (data) => {
        const score = weightedScore(data as Row[]);
        return score === null ? null : `${score} / 5`;
      },
    },
  ],
  detail: [
    ['Statut', (r) => label(REVIEW_STATUS, r.status)],
    ['Période', (r) => r.periode],
    ['Évaluateur', (r) => r.evaluateurDisplayName],
    ['Note globale', (r) => r.noteGlobale],
    ['Commentaires', (r) => r.commentaires],
    ['Plan d’action', (r) => r.planAction],
  ],
  create: {
    label: 'Nouvelle évaluation',
    permission: 'hrm:review:create',
    fields: (ctx) => [
      req('employeeId', 'Salarié', { options: ctx.employeeOptions }),
      req('periode', 'Période (AAAA-Qn ou AAAA)', { initial: currentPeriod('quarter') }),
      field('evaluateurDisplayName', 'Nom de l’évaluateur'),
    ],
    submit: createIn('reviews'),
  },
  actions: [
    {
      ...step('reviews', 'submit', 'Lancer l’évaluation', reviewManage, (r) => r.status === 'DRAFT'),
      fields: () => [
        field('noteGlobale', 'Note globale (vide : note suggérée)', { type: 'number' }),
        req('commentaires', 'Commentaires', { type: 'multiline' }),
        field('planAction', 'Plan d’action', { type: 'multiline' }),
      ],
      run: async (r, body) => {
        const noteGlobale = body.noteGlobale ?? weightedScore(await read(`${API}/reviews/${enc(r.id)}/objectives`));
        if (noteGlobale === null) throw new Error('Saisissez une note globale.');
        return post(`${API}/reviews/${enc(r.id)}/submit`, { ...body, noteGlobale });
      },
    },
    step('reviews', 'acknowledge', 'Enregistrer l’accusé de réception', reviewManage, (r) => r.status === 'SUBMITTED'),
    step('reviews', 'finalize', 'Finaliser', reviewManage, (r) => r.status === 'ACKNOWLEDGED'),
  ],
  related: [
    {
      key: 'objectives',
      title: 'Objectifs (les poids doivent totaliser 100 % avant le lancement)',
      path: (r) => `${API}/reviews/${enc(r.id)}/objectives`,
      rows: (data) => {
        const list = Array.isArray(data) ? (data as Row[]) : [];
        return list.length ? [...list, { id: 'total', description: `Total des poids : ${weights(list)} %` }] : [];
      },
      rowTitle: (o) => text(o.description),
      rowSubtitle: (o) =>
        o.id === 'total' ? '' : [`Poids ${text(o.poids)} %`, `Note ${text(o.noteAtteinte)}`, o.commentaire].filter(Boolean).join(' · '),
      actions: [
        step('reviews/objectives', 'evaluate', 'Noter', reviewManage, (o) => o.id !== 'total', [
          req('noteAtteinte', 'Note atteinte', { type: 'number' }),
          field('commentaire', 'Commentaire', { type: 'multiline' }),
        ]),
      ],
      form: {
        label: 'Ajouter un objectif',
        permission: reviewManage,
        when: (review) => review?.status === 'DRAFT',
        fields: () => [req('description', 'Objectif', { type: 'multiline' }), req('poids', 'Poids (%)', { type: 'number' })],
        submit: (body, _ctx, review) => post(`${API}/reviews/${enc(review!.id)}/objectives`, body),
      },
    },
  ],
};

const trainingManage = 'hrm:training:manage';
const enrollmentActions: Action[] = [
  step('trainings/enrollments', 'complete', 'Valider la participation', trainingManage, (e) => e.status === 'ENROLLED', [
    req('note', 'Note', { type: 'number' }),
    field('attestationId', 'Attestation', { type: 'file' }),
  ]),
  step('trainings/enrollments', 'cancel', 'Annuler l’inscription', trainingManage, (e) => e.status === 'ENROLLED'),
];

const trainings: ResourceSpec = {
  key: 'trainings',
  title: 'Formations',
  note: 'Catalogue de formations et suivi des inscriptions.',
  permission: 'hrm:training:read',
  links: [['Demandes en attente', 'training-requests', trainingManage]],
  empty: 'Aucune session de formation.',
  list: () => `${API}/trainings`,
  item: (id) => `${API}/trainings/${enc(id)}`,
  rowTitle: (t) => text(t.intitule),
  rowSubtitle: (t) =>
    [t.organisme, t.lieu, `${day(t.dateDebut)} → ${day(t.dateFin)}`, t.nbPlaces ? `${t.nbPlaces} places` : '', t.cout ? money(t.cout) : ''].filter(Boolean).join(' · '),
  badge: (t) => label(TRAINING_STATUS, t.status),
  filter: {
    value: (t) => t.status,
    options: { PLANNED: 'Planifiées', IN_PROGRESS: 'En cours', COMPLETED: 'Terminées', CANCELLED: 'Annulées' },
    all: 'Toutes',
  },
  kpis: (rows, ctx) => {
    const of = (status: string) => rows.filter((r) => r.status === status).length;
    return [
      { label: ctx.tx('Formations actives'), value: String(of('PLANNED') + of('IN_PROGRESS')), sub: ctx.tx('Planifiées + en cours') },
      { label: ctx.tx('En cours'), value: String(of('IN_PROGRESS')) },
      { label: ctx.tx('Complétées'), value: String(of('COMPLETED')) },
      { label: ctx.tx('Budget (XAF)'), value: money(rows.reduce((sum, r) => sum + (r.status === 'CANCELLED' ? 0 : Number(r.cout ?? 0)), 0)), sub: ctx.tx('Sessions actives & terminées') },
    ];
  },
  detail: [
    ['Statut', (t) => label(TRAINING_STATUS, t.status)],
    ['Organisme', (t) => t.organisme],
    ['Début', (t) => day(t.dateDebut)],
    ['Fin', (t) => day(t.dateFin)],
    ['Coût', (t) => money(t.cout)],
    ['Places', (t) => t.nbPlaces],
    ['Lieu', (t) => t.lieu],
  ],
  create: {
    label: 'Planifier une formation',
    permission: 'hrm:training:create',
    fields: (ctx) => [
      req('intitule', 'Intitulé'),
      field('organisme', 'Organisme'),
      field('dateDebut', 'Date de début', { type: 'date' }),
      field('dateFin', 'Date de fin', { type: 'date' }),
      field('cout', 'Coût', { type: 'number' }),
      field('nbPlaces', 'Nombre de places', { type: 'number' }),
      field('lieu', 'Lieu'),
      field('participantEmployeeIds', 'Participants obligatoires', { type: 'multi', options: ctx.employeeOptions }),
    ],
    submit: createIn('trainings'),
  },
  actions: [
    step('trainings', 'start', 'Démarrer', trainingManage, (t) => t.status === 'PLANNED'),
    step('trainings', 'complete', 'Terminer', trainingManage, (t) => t.status === 'IN_PROGRESS'),
    step('trainings', 'cancel', 'Annuler la formation', trainingManage, (t) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED'),
  ],
  related: [
    {
      key: 'participants',
      title: 'Participants',
      path: (t) => `${API}/trainings/${enc(t.id)}/enrollments`,
      rowTitle: (e, ctx) => ctx.nameOf(e.employeeId),
      rowSubtitle: (e) => (e.noteEvaluation ? `Note ${e.noteEvaluation}` : ''),
      badge: (e) => label(ENROLLMENT_STATUS, e.status),
      actions: enrollmentActions,
      form: {
        label: 'Inscrire un salarié',
        permission: trainingManage,
        fields: (ctx) => [req('employeeId', 'Salarié', { options: ctx.employeeOptions })],
        submit: (body, _ctx, training) => post(`${API}/trainings/${enc(training!.id)}/enrollments`, body),
      },
    },
  ],
};

const trainingRequests: ResourceSpec = {
  key: 'training-requests',
  title: 'Demandes de formation',
  permission: trainingManage,
  list: () => `${API}/trainings/requests`,
  rowTitle: (r, ctx) => ctx.nameOf(r.employeeId),
  rowSubtitle: (r) => [r.motivation, r.decisionReason].filter(Boolean).join(' · '),
  badge: (r) => label(REQUEST_STATUS, r.status),
  filter: { value: (r) => r.status, options: REQUEST_STATUS },
  actions: [
    step('trainings/requests', 'approve', 'Approuver', trainingManage, (r) => r.status === 'PENDING'),
    step('trainings/requests', 'reject', 'Rejeter', trainingManage, (r) => r.status === 'PENDING', [
      req('reason', 'Motif', { type: 'multiline' }),
    ]),
  ],
};

const available = (b: Row) => Number(b.montantAlloue ?? 0) - Number(b.montantEngage ?? 0) - Number(b.montantRealise ?? 0);

const budgetAmount = (key: 'engage' | 'realiser', name: string): Action =>
  step('training-budgets', key, name, 'hrm:budget:manage', () => true, [req('montant', 'Montant', { type: 'number' })]);

const budgets: ResourceSpec = {
  key: 'training-budgets',
  title: 'Budget de formation',
  note: 'Allocation, consommation et reste à dépenser.',
  permission: 'hrm:budget:read',
  period: 'year',
  periodParam: 'annee',
  empty: 'Aucun budget alloué pour cette année.',
  list: () => `${API}/training-budgets`,
  rowTitle: (b) => `Exercice ${b.annee}`,
  rowSubtitle: (b, ctx) =>
    `${b.agencyId ? ctx.agencyName(String(b.agencyId)) : 'Organisation'} · alloué ${money(b.montantAlloue)} · engagé ${money(b.montantEngage)} · réalisé ${money(b.montantRealise)} · disponible ${money(available(b))}`,
  progress: (b) => (Number(b.montantAlloue) > 0 ? 1 - available(b) / Number(b.montantAlloue) : undefined),
  summary: (rows) => {
    const total = (key: string) => rows.reduce((sum, b) => sum + Number(b[key] ?? 0), 0);
    const allocated = total('montantAlloue');
    const used = total('montantEngage') + total('montantRealise');
    return [
      ['Alloué', money(allocated)],
      ['Engagé', money(total('montantEngage'))],
      ['Réalisé', money(total('montantRealise'))],
      ['Disponible', money(allocated - used)],
      ['Taux d’utilisation', `${allocated ? Math.round((used / allocated) * 100) : 0} %`, allocated ? used / allocated : 0],
    ];
  },
  create: {
    label: 'Nouveau budget',
    permission: 'hrm:budget:create',
    fields: () => [
      req('annee', 'Année', { type: 'number', initial: String(new Date().getFullYear()) }),
      req('montantAlloue', 'Montant alloué', { type: 'number' }),
      field('agencyId', 'Agence (facultatif)', {
        source: { path: '/api/agencies', option: (a: Row) => ({ value: String(a.id), label: String(a.name ?? a.shortName ?? a.code ?? a.id) }) },
      }),
    ],
    submit: createIn('training-budgets'),
  },
  actions: [budgetAmount('engage', 'Engager un montant'), budgetAmount('realiser', 'Constater une dépense')],
};

export const TALENT: ResourceSpec[] = [skills, recruitment, applications, onboarding, reviews, trainings, trainingRequests, budgets];
