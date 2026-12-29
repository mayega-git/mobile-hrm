import { i18n } from '@/shared/i18n';
import { translate } from '@/shared/i18n/tx';

/** French labels, same wording as the web translations. */
export const LEAVE_TYPES = {
  ANNUAL: 'Annuel',
  SICK: 'Maladie',
  MATERNITY: 'Maternité',
  PATERNITY: 'Paternité',
  UNPAID: 'Sans solde',
  SPECIAL: 'Spécial',
};
export const LEAVE_STATUS = { PENDING: 'En attente', APPROVED: 'Approuvé', REJECTED: 'Rejeté', CANCELLED: 'Annulé' };
export const LOAN_STATUS = {
  PENDING: 'En attente',
  APPROVED: 'Approuvé',
  IN_REPAYMENT: 'En cours',
  FULLY_REPAID: 'Remboursé',
  REJECTED: 'Refusé',
};
export const EXPENSE_STATUS = {
  DRAFT: 'Brouillon',
  SUBMITTED: 'En attente',
  APPROVED: 'Approuvée',
  REJECTED: 'Refusée',
  REIMBURSED: 'Remboursée',
};
export const EXPENSE_CATEGORIES = {
  TRANSPORT: 'Transport',
  REPAS: 'Repas',
  HEBERGEMENT: 'Hébergement',
  MATERIEL: 'Matériel',
  AUTRES: 'Autres',
};
export const TIMESHEET_STATUS = { DRAFT: 'Brouillon', SUBMITTED: 'Soumis', VALIDATED: 'Validé', REJECTED: 'Rejeté' };
export const MISSION_STATUS = {
  DRAFT: 'Brouillon',
  PENDING_ACCEPTANCE: 'À valider',
  APPROVED: 'Approuvée',
  DECLINED: 'Refusée',
  IN_PROGRESS: 'En cours',
  COMPLETED: 'Terminée',
  CANCELLED: 'Annulée',
};
export const VISIT_TYPES = {
  EMBAUCHE: 'Visite d’embauche',
  PERIODIQUE: 'Visite périodique',
  REPRISE: 'Visite de reprise',
  PRE_REPRISE: 'Visite de pré-reprise',
  SPONTANEE: 'Visite spontanée',
};
export const APTITUDES = {
  APTE: 'Apte',
  APTE_AVEC_RESTRICTIONS: 'Apte avec restrictions',
  INAPTE_TEMPORAIRE: 'Inapte temporaire',
  INAPTE_DEFINITIF: 'Inapte définitif',
};
export const CONVOCATION_STATUS = { PENDING: 'En attente', HONORED: 'Honorée', CANCELLED: 'Annulée' };
export const CERTIFICATE_TYPES = {
  ARRET_MALADIE: 'Arrêt maladie',
  APTITUDE: 'Aptitude',
  VACCINATION: 'Vaccination',
  AUTRE: 'Autre',
};
export const ENROLLMENT_STATUS = { ENROLLED: 'Inscrit', COMPLETED: 'Validé', CANCELLED: 'Annulée' };
export const REQUEST_STATUS = {
  PENDING: 'En attente d’approbation',
  APPROVED: 'Approuvée',
  REJECTED: 'Refusée',
  CANCELLED: 'Annulée',
};
export const REVIEW_STATUS = { DRAFT: 'Brouillon', SUBMITTED: 'Soumise', ACKNOWLEDGED: 'Reconnue', FINALIZED: 'Finalisée' };

export const labelOf = (labels: Record<string, string>, value: unknown) => {
  const found = labels[String(value)];
  return found ? translate(i18n.language, found) : String(value ?? '—');
};

export const toOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));
