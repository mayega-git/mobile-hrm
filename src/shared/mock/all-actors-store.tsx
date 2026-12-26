import { Alert } from 'react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';

import { useSession } from '@/features/auth/session-context';
import { apiRequest } from '@/shared/api/client';
import { useDataMode } from '@/shared/api/data-mode';
import { hydrateLiveAllActorsData, type HydratedAllActorsData } from '@/shared/api/live-sync';
import { HttpError } from '@/shared/types/api';

import {
  INITIAL_INVITATION_REQUESTS,
  INITIAL_ORG_MEMBERSHIPS,
  isKnownYowauthEmail,
  type DemoInvitationRequest,
  type DemoOrgMembership,
  type InviteErrorCode,
} from './invitations-mock';

const reportFailure = (error: unknown) =>
  Alert.alert('Action impossible', error instanceof Error ? error.message : 'Erreur inconnue.');

/* ── Zod-checked domain records aligned 1:1 with web API payloads ──────── */

export const demoNotificationSchema = z.object({
  id: z.string(),
  kind: z.enum(['MISSION_PENDING', 'MISSION_DECLINED', 'EXPENSE_SUBMITTED', 'INVITATION_PENDING']),
  title: z.string(),
  subtitle: z.string(),
  dateLabel: z.string(),
  read: z.boolean(),
});
export type DemoNotification = z.infer<typeof demoNotificationSchema>;

export type DemoComplianceAlert = {
  id: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  category: 'CONTRACT_EXPIRY' | 'PROBATION_END' | 'MEDICAL_OVERDUE';
  employeeName: string;
  employeeInitials: string;
  dueLabel: string;
  detail: string;
};

export type DemoPayrollRun = {
  id: string;
  periode: string;
  runType: 'REGULAR' | 'OFF_CYCLE' | 'BONUS';
  status:
    | 'DRAFT'
    | 'CALCULATED'
    | 'VALIDATED'
    | 'APPROVED'
    | 'PAYMENT_INITIATED'
    | 'PAID'
    | 'CLOSED';
  currency: 'XAF';
  nbEmployes: number;
  totalGross: number;
  totalEmployeeDeductions: number;
  totalIncomeTax: number;
  totalNet: number;
  totalEmployerCharges: number;
  note?: string;
};

export type DemoPayrollEntry = {
  id: string;
  runId: string;
  employeeName: string;
  matricule: string;
  department: string;
  gross: number;
  deductions: number;
  irpp: number;
  net: number;
  paymentStatus: 'PENDING' | 'PAID';
};

export type DemoRecruitmentOffer = {
  id: string;
  title: string;
  department: string;
  contractType: 'CDI' | 'CDD' | 'STAGE';
  location: string;
  status: 'PUBLISHED' | 'DRAFT' | 'CLOSED';
  applicantsCount: number;
};

export type DemoCandidate = {
  id: string;
  offerId: string;
  fullName: string;
  email: string;
  stage: 'APPLIED' | 'SHORTLISTED' | 'INTERVIEW' | 'OFFER_SENT' | 'HIRED' | 'REJECTED';
  hasYowauthAccount: boolean;
  interviewScore?: string;
};

export type DemoTrainingCatalog = {
  id: string;
  title: string;
  provider: string;
  category: string;
  durationHours: number;
  budgetRequired: number;
  enrolledCount: number;
  status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';
};

export type DemoTrainingBudget = {
  id: string;
  year: number;
  department: string;
  allocated: number;
  committed: number;
  spent: number;
};

export type DemoReviewCycle = {
  id: string;
  employeeName: string;
  reviewerName: string;
  period: string;
  status: 'SELF_REVIEW' | 'MANAGER_REVIEW' | 'ACKNOWLEDGED' | 'COMPLETED';
  score: number;
  summary: string;
};

export type DemoDeclaration = {
  id: string;
  type: 'CNPS_MONTHLY' | 'DIPE_ANNUAL' | 'IRPP_DGI';
  period: string;
  status: 'DRAFT' | 'GENERATED' | 'SUBMITTED' | 'ACKNOWLEDGED';
  amountTotal: number;
  employeesCount: number;
};

export type ConvocationInput = {
  employeeId: string;
  /** Display only; not sent to KSM. */
  employeeName: string;
  visitType: 'EMBAUCHE' | 'PERIODIQUE' | 'REPRISE' | 'PRE_REPRISE' | 'SPONTANEE';
  dateConvocation: string;
  motif?: string;
};

export type DemoMedicalVisit = {
  id: string;
  employeeId?: string;
  employeeName: string;
  employeeInitials: string;
  visitType: 'PERIODIC' | 'PRE_EMPLOYMENT' | 'RETURN_TO_WORK' | 'SPONTANEOUS';
  scheduledDate: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'OVERDUE';
  fitness?: 'APTE' | 'APTE_AVEC_RESERVES' | 'INAPTE_TEMPORAIRE' | 'INAPTE_DEFINITIF';
  clinicalSummary?: string;
};

export type DemoConvocation = {
  id: string;
  employeeName: string;
  reason: string;
  dateLabel: string;
  status: 'PENDING' | 'HONORED' | 'CANCELLED';
};

export type DemoManagementAccount = {
  userId: string;
  username: string;
  fullName: string;
  email: string;
  functionCode: string;
  lastResetAt?: string;
  tempPasswordPreview?: string;
};

export type DemoRoleAssignmentCard = {
  roleId: string;
  code: string;
  name: string;
  description: string;
  multiple: boolean;
  holders: { userId: string; username: string; fullName: string; email: string }[];
  permissionsCount: number;
};

export type DemoAuditEntry = {
  id: string;
  action: string;
  actor: string;
  target: string;
  createdAt: string;
};

export type InitiateInvitationInput = {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  numCnps: string;
  hireDate: string;
  departmentCode: string;
  jobTitle?: string;
  categorie: number;
  echelon: string;
  requestedRoleCode: string | null;
  paymentChannel: 'BANK_TRANSFER' | 'MOBILE_MONEY' | 'CASH';
  iban?: string;
  mobileOperator?: 'MTN' | 'ORANGE';
  mobileNumber?: string;
};

export type InvitationActionResult =
  | { ok: true; message: string; request?: DemoInvitationRequest; membership?: DemoOrgMembership }
  | { ok: false; errorCode: InviteErrorCode; message: string; email?: string };

const INITIAL_NOTIFICATIONS: DemoNotification[] = [
  {
    id: 'not-1',
    kind: 'MISSION_PENDING',
    title: 'Ordre de mission Yaounde a accepter',
    subtitle: 'Audit comptable antenne Centre - 28 au 30 déc. 2026',
    dateLabel: "Aujourd'hui",
    read: false,
  },
  {
    id: 'not-2',
    kind: 'EXPENSE_SUBMITTED',
    title: 'Note de frais soumise en attente',
    subtitle: 'Deplacement client Limbe - 48 500 FCFA',
    dateLabel: 'Hier',
    read: false,
  },
];

const INITIAL_COMPLIANCE_ALERTS: DemoComplianceAlert[] = [
  {
    id: 'al-1',
    severity: 'HIGH',
    category: 'CONTRACT_EXPIRY',
    employeeName: 'Brice Kamga',
    employeeInitials: 'BK',
    dueLabel: 'Echeance dans 9 jours',
    detail: 'CDD Commercial arrive a terme le 31 déc. 2026 (renouvellement #1)',
  },
  {
    id: 'al-2',
    severity: 'MEDIUM',
    category: 'MEDICAL_OVERDUE',
    employeeName: 'Ibrahim Njoya',
    employeeInitials: 'IN',
    dueLabel: 'Retard 14 jours',
    detail: 'Visite médicale périodique chauffeur non honoree',
  },
  {
    id: 'al-3',
    severity: 'LOW',
    category: 'PROBATION_END',
    employeeName: 'Nadia Ewane',
    employeeInitials: 'NE',
    dueLabel: 'Dans 21 jours',
    detail: 'Fin de période d essai a evaluer avant confirmation CDI',
  },
];

const INITIAL_PAYROLL_RUNS: DemoPayrollRun[] = [
  {
    id: 'run-2026-12',
    periode: '2026-12',
    runType: 'REGULAR',
    status: 'VALIDATED',
    currency: 'XAF',
    nbEmployes: 48,
    totalGross: 24850000,
    totalEmployeeDeductions: 2640000,
    totalIncomeTax: 2190000,
    totalNet: 20020000,
    totalEmployerCharges: 4120000,
  },
  {
    id: 'run-2026-11',
    periode: '2026-11',
    runType: 'REGULAR',
    status: 'CLOSED',
    currency: 'XAF',
    nbEmployes: 47,
    totalGross: 24100000,
    totalEmployeeDeductions: 2560000,
    totalIncomeTax: 2110000,
    totalNet: 19430000,
    totalEmployerCharges: 3980000,
  },
  {
    id: 'run-2026-10',
    periode: '2026-10',
    runType: 'REGULAR',
    status: 'CLOSED',
    currency: 'XAF',
    nbEmployes: 46,
    totalGross: 23750000,
    totalEmployeeDeductions: 2510000,
    totalIncomeTax: 2080000,
    totalNet: 19160000,
    totalEmployerCharges: 3910000,
  },
];

const INITIAL_PAYROLL_ENTRIES: DemoPayrollEntry[] = [
  {
    id: 'pe-1',
    runId: 'run-2026-12',
    employeeName: 'Sandrine Ngono',
    matricule: 'EMP-0248',
    department: 'Commercial',
    gross: 575000,
    deductions: 52000,
    irpp: 38000,
    net: 485000,
    paymentStatus: 'PENDING',
  },
  {
    id: 'pe-2',
    runId: 'run-2026-12',
    employeeName: 'Alain Tchouameni',
    matricule: 'EMP-0118',
    department: 'Commercial',
    gross: 890000,
    deductions: 84000,
    irpp: 72000,
    net: 734000,
    paymentStatus: 'PENDING',
  },
  {
    id: 'pe-3',
    runId: 'run-2026-12',
    employeeName: 'Ibrahim Njoya',
    matricule: 'EMP-0182',
    department: 'Logistique',
    gross: 285000,
    deductions: 24500,
    irpp: 12000,
    net: 248500,
    paymentStatus: 'PENDING',
  },
];

const INITIAL_OFFERS: DemoRecruitmentOffer[] = [
  {
    id: 'off-1',
    title: 'Analyste Paie & Déclarations CNPS',
    department: 'Finance',
    contractType: 'CDI',
    location: 'Douala - Akwa',
    status: 'PUBLISHED',
    applicantsCount: 14,
  },
  {
    id: 'off-2',
    title: 'Technicien Maintenance Industrielle',
    department: 'Technique',
    contractType: 'CDD',
    location: 'Douala - Bonaberi',
    status: 'PUBLISHED',
    applicantsCount: 9,
  },
];

const INITIAL_CANDIDATES: DemoCandidate[] = [
  {
    id: 'cand-1',
    offerId: 'off-1',
    fullName: 'Fabrice Ndoumbe',
    email: 'fabrice.ndoumbe@yowauth.cm',
    stage: 'OFFER_SENT',
    hasYowauthAccount: true,
    interviewScore: '4.6 / 5',
  },
  {
    id: 'cand-2',
    offerId: 'off-2',
    fullName: 'Kevin Mballa',
    email: 'sanscompte.kevin@exemple.cm',
    stage: 'INTERVIEW',
    hasYowauthAccount: false,
    interviewScore: '4.1 / 5',
  },
];

const INITIAL_TRAININGS: DemoTrainingCatalog[] = [
  {
    id: 'tr-1',
    title: 'Conformite Paie CEMAC & IRPP 2027',
    provider: 'Cabinet Douala Expertise',
    category: 'Finance & Paie',
    durationHours: 16,
    budgetRequired: 450000,
    enrolledCount: 8,
    status: 'OPEN',
  },
  {
    id: 'tr-2',
    title: 'Sécurité Routiere & Logistique Flotte',
    provider: 'AutoSecur Cameroun',
    category: 'HSE / Terrain',
    durationHours: 12,
    budgetRequired: 320000,
    enrolledCount: 14,
    status: 'IN_PROGRESS',
  },
];

const INITIAL_BUDGETS: DemoTrainingBudget[] = [
  { id: 'bg-1', year: 2026, department: 'Finance & Paie', allocated: 2500000, committed: 1450000, spent: 980000 },
  { id: 'bg-2', year: 2026, department: 'Commercial', allocated: 3200000, committed: 2100000, spent: 1650000 },
  { id: 'bg-3', year: 2026, department: 'Technique & HSE', allocated: 2800000, committed: 1900000, spent: 1200000 },
];

const INITIAL_REVIEWS: DemoReviewCycle[] = [
  {
    id: 'rev-1',
    employeeName: 'Sandrine Ngono',
    reviewerName: 'Alain Tchouameni',
    period: 'S2 2026',
    status: 'MANAGER_REVIEW',
    score: 4.3,
    summary: 'Atteinte a 108% des objectifs recouvrement Douala.',
  },
  {
    id: 'rev-2',
    employeeName: 'Brice Kamga',
    reviewerName: 'Mireille Fotso',
    period: 'S2 2026',
    status: 'COMPLETED',
    score: 4.6,
    summary: 'Clotures comptables mensuelles sans ecart.',
  },
];

const INITIAL_DECLARATIONS: DemoDeclaration[] = [
  { id: 'dec-1', type: 'CNPS_MONTHLY', period: '2026-11', status: 'ACKNOWLEDGED', amountTotal: 3980000, employeesCount: 47 },
  { id: 'dec-2', type: 'IRPP_DGI', period: '2026-12', status: 'GENERATED', amountTotal: 2190000, employeesCount: 48 },
];

const INITIAL_MEDICAL_VISITS: DemoMedicalVisit[] = [
  {
    id: 'mv-1',
    employeeName: 'Ibrahim Njoya',
    employeeInitials: 'IN',
    visitType: 'PERIODIC',
    scheduledDate: '08 déc. 2026',
    status: 'OVERDUE',
  },
  {
    id: 'mv-2',
    employeeName: 'Sandrine Ngono',
    employeeInitials: 'SN',
    visitType: 'PERIODIC',
    scheduledDate: '14 nov. 2026',
    status: 'COMPLETED',
    fitness: 'APTE',
    clinicalSummary: 'Bilan general satisfaisant, poste ecran valide.',
  },
  {
    id: 'mv-3',
    employeeName: 'Brenda Fotso',
    employeeInitials: 'BF',
    visitType: 'RETURN_TO_WORK',
    scheduledDate: '29 déc. 2026',
    status: 'SCHEDULED',
  },
];

const INITIAL_CONVOCATIONS: DemoConvocation[] = [
  {
    id: 'conv-1',
    employeeName: 'Ibrahim Njoya',
    reason: 'Visite périodique annuelle chauffeur',
    dateLabel: '26 déc. 2026 a 09:00',
    status: 'PENDING',
  },
  {
    id: 'conv-2',
    employeeName: 'Patrick Ndongo',
    reason: 'Renouvellement aptitude manutention',
    dateLabel: '05 jan. 2027 a 10:30',
    status: 'PENDING',
  },
];

const INITIAL_MANAGEMENT_ACCOUNTS: DemoManagementAccount[] = [
  { userId: 'demo-user-hr.admin', username: 'hr.admin', fullName: 'Clarisse Ngobassa', email: 'c.ngobassa@sotracam.cm', functionCode: 'HR_ADMIN' },
  { userId: 'demo-user-drh', username: 'drh', fullName: 'Mireille Fotso', email: 'm.fotso@sotracam.cm', functionCode: 'HR_DIRECTOR' },
  { userId: 'demo-user-payroll', username: 'payroll', fullName: 'Paul Ndzana', email: 'p.ndzana@sotracam.cm', functionCode: 'PAYROLL_MANAGER' },
  { userId: 'demo-user-accountant', username: 'accountant', fullName: 'Brice Kamga', email: 'b.kamga@sotracam.cm', functionCode: 'ACCOUNTANT' },
  { userId: 'demo-user-doctor', username: 'doctor', fullName: 'Dr. Emmanuel Atangana', email: 'e.atangana@sotracam.cm', functionCode: 'OCCUPATIONAL_DOCTOR' },
  { userId: 'demo-user-manager', username: 'manager', fullName: 'Alain Tchouameni', email: 'a.tchouameni@sotracam.cm', functionCode: 'MANAGER' },
  { userId: 'demo-user-recruiter', username: 'recruiter', fullName: 'Cedric Mbarga', email: 'c.mbarga@sotracam.cm', functionCode: 'RECRUITER' },
];

const INITIAL_ROLE_ASSIGNMENTS: DemoRoleAssignmentCard[] = [
  {
    roleId: 'role-hr-admin',
    code: 'HR_ADMIN',
    name: 'Administrateur des Ressources Humaines',
    description: 'Gestion operationnelle complete du module des Ressources Humaines (titulaire unique)',
    multiple: false,
    permissionsCount: 55,
    holders: [{ userId: 'demo-user-hr.admin', username: 'hr.admin', fullName: 'Clarisse Ngobassa', email: 'c.ngobassa@sotracam.cm' }],
  },
  {
    roleId: 'role-hr-dir',
    code: 'HR_DIRECTOR',
    name: 'Directeur des Ressources Humaines',
    description: 'Pilotage des Ressources Humaines, formations, budgets et evaluations (titulaire unique)',
    multiple: false,
    permissionsCount: 27,
    holders: [{ userId: 'demo-user-drh', username: 'drh', fullName: 'Mireille Fotso', email: 'm.fotso@sotracam.cm' }],
  },
  {
    roleId: 'role-payroll',
    code: 'PAYROLL_MANAGER',
    name: 'Gestionnaire de paie',
    description: 'Cycles de paie, bulletins et déclarations sociales (titulaire unique)',
    multiple: false,
    permissionsCount: 18,
    holders: [{ userId: 'demo-user-payroll', username: 'payroll', fullName: 'Paul Ndzana', email: 'p.ndzana@sotracam.cm' }],
  },
  {
    roleId: 'role-accountant',
    code: 'ACCOUNTANT',
    name: 'Comptable / Directeur Administratif et Financier',
    description: 'Approbation paie et ecritures comptables (titulaire unique)',
    multiple: false,
    permissionsCount: 12,
    holders: [{ userId: 'demo-user-accountant', username: 'accountant', fullName: 'Brice Kamga', email: 'b.kamga@sotracam.cm' }],
  },
  {
    roleId: 'role-doctor',
    code: 'OCCUPATIONAL_DOCTOR',
    name: 'Médecin du travail',
    description: 'Visites medicales, certificats et aptitudes (titulaire unique)',
    multiple: false,
    permissionsCount: 5,
    holders: [{ userId: 'demo-user-doctor', username: 'doctor', fullName: 'Dr. Emmanuel Atangana', email: 'e.atangana@sotracam.cm' }],
  },
  {
    roleId: 'role-manager',
    code: 'MANAGER',
    name: 'Manager',
    description: 'Congés, temps et evaluations de son équipe (plusieurs titulaires)',
    multiple: true,
    permissionsCount: 21,
    holders: [{ userId: 'demo-user-manager', username: 'manager', fullName: 'Alain Tchouameni', email: 'a.tchouameni@sotracam.cm' }],
  },
  {
    roleId: 'role-recruiter',
    code: 'RECRUITER',
    name: 'Recruteur',
    description: 'Offres, candidatures et onboarding (plusieurs titulaires)',
    multiple: true,
    permissionsCount: 11,
    holders: [{ userId: 'demo-user-recruiter', username: 'recruiter', fullName: 'Cedric Mbarga', email: 'c.mbarga@sotracam.cm' }],
  },
];

const INITIAL_AUDIT: DemoAuditEntry[] = [
  { id: 'aud-1', action: 'Rôle « Directeur des Ressources Humaines » attribué à Mireille Fotso', actor: 'Jean-Paul Onana', target: '', createdAt: '18 déc. 11:05' },
  { id: 'aud-2', action: 'Rôle « Gestionnaire de paie » attribué à Paul Ndzana', actor: 'Jean-Paul Onana', target: '', createdAt: '17 déc. 16:40' },
];

type AllActorsContextValue = {
  notifications: DemoNotification[];
  markAllNotificationsRead: () => void;
  invitationRequests: DemoInvitationRequest[];
  memberships: DemoOrgMembership[];
  initiateEmployeeInvitation: (input: InitiateInvitationInput) => InvitationActionResult;
  approveAndInviteRequest: (requestId: string) => InvitationActionResult;
  rejectInvitationRequest: (requestId: string, reason?: string) => void;
  resendMembershipInvitation: (membershipId: string) => void;
  cancelMembershipInvitation: (membershipId: string) => void;
  revokeRole: (roleId: string, userId: string) => void;
  acceptInvitationToken: (token: string) => { ok: boolean; email?: string; errorCode?: string; message: string };
  complianceAlerts: DemoComplianceAlert[];
  payrollRuns: DemoPayrollRun[];
  payrollEntries: DemoPayrollEntry[];
  transitionPayrollRun: (id: string, nextStatus: DemoPayrollRun['status']) => void;
  createPayrollRun: (periode: string, runType: DemoPayrollRun['runType']) => void;
  offers: DemoRecruitmentOffer[];
  candidates: DemoCandidate[];
  convertCandidateToEmployee: (candidateId: string) => InvitationActionResult;
  trainings: DemoTrainingCatalog[];
  budgets: DemoTrainingBudget[];
  reviews: DemoReviewCycle[];
  acknowledgeReview: (id: string) => void;
  declarations: DemoDeclaration[];
  advanceDeclaration: (id: string) => void;
  medicalVisits: DemoMedicalVisit[];
  convocations: DemoConvocation[];
  recordMedicalFitness: (visitId: string, fitness: NonNullable<DemoMedicalVisit['fitness']>) => void;
  createMedicalConvocation: (input: ConvocationInput) => Promise<void>;
  updateConvocationStatus: (id: string, status: DemoConvocation['status']) => void;
  managementAccounts: DemoManagementAccount[];
  roleAssignments: DemoRoleAssignmentCard[];
  assignRoleToAccount: (roleId: string, userId: string) => { ok: boolean; message: string };
  auditLogs: DemoAuditEntry[];
  orgStatus: 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
  setOrgStatus: (next: 'ACTIVE' | 'SUSPENDED' | 'CLOSED') => void;
};

const AllActorsContext = createContext<AllActorsContextValue | null>(null);

const EMPTY_LIVE_ALL_ACTORS: HydratedAllActorsData = {
  notifications: [],
  invitationRequests: [],
  memberships: [],
  complianceAlerts: [],
  payrollRuns: [],
  payrollEntries: [],
  offers: [],
  trainings: [],
  budgets: [],
  reviews: [],
  declarations: [],
  medicalVisits: [],
  convocations: [],
  managementAccounts: [],
  roleAssignments: [],
  auditLogs: [],
};

export function AllActorsProvider({ children }: { children: React.ReactNode }) {
  const { useMockData, apiBaseUrl } = useDataMode();
  const { session } = useSession();

  const [notifications, setNotifications] = useState<DemoNotification[]>(INITIAL_NOTIFICATIONS);
  const [invitationRequests, setInvitationRequests] = useState<DemoInvitationRequest[]>(INITIAL_INVITATION_REQUESTS);
  const [memberships, setMemberships] = useState<DemoOrgMembership[]>(INITIAL_ORG_MEMBERSHIPS);
  const [complianceAlerts] = useState<DemoComplianceAlert[]>(INITIAL_COMPLIANCE_ALERTS);
  const [payrollRuns, setPayrollRuns] = useState<DemoPayrollRun[]>(INITIAL_PAYROLL_RUNS);
  const [payrollEntries] = useState<DemoPayrollEntry[]>(INITIAL_PAYROLL_ENTRIES);
  const [offers] = useState<DemoRecruitmentOffer[]>(INITIAL_OFFERS);
  const [candidates, setCandidates] = useState<DemoCandidate[]>(INITIAL_CANDIDATES);
  const [trainings] = useState<DemoTrainingCatalog[]>(INITIAL_TRAININGS);
  const [budgets] = useState<DemoTrainingBudget[]>(INITIAL_BUDGETS);
  const [reviews, setReviews] = useState<DemoReviewCycle[]>(INITIAL_REVIEWS);
  const [declarations, setDeclarations] = useState<DemoDeclaration[]>(INITIAL_DECLARATIONS);
  const [medicalVisits, setMedicalVisits] = useState<DemoMedicalVisit[]>(INITIAL_MEDICAL_VISITS);
  const [convocations, setConvocations] = useState<DemoConvocation[]>(INITIAL_CONVOCATIONS);
  const [managementAccounts] = useState<DemoManagementAccount[]>(INITIAL_MANAGEMENT_ACCOUNTS);
  const [roleAssignments, setRoleAssignments] = useState<DemoRoleAssignmentCard[]>(INITIAL_ROLE_ASSIGNMENTS);
  const [auditLogs, setAuditLogs] = useState<DemoAuditEntry[]>(INITIAL_AUDIT);
  const [orgStatus, setOrgStatus] = useState<'ACTIVE' | 'SUSPENDED' | 'CLOSED'>('ACTIVE');

  const [live, setLive] = useState<HydratedAllActorsData>(EMPTY_LIVE_ALL_ACTORS);

  const refreshLive = useCallback(async () => {
    if (useMockData || !session) return;
    const next = await hydrateLiveAllActorsData(session, apiBaseUrl);
    setLive(next);
  }, [apiBaseUrl, session, useMockData]);

  useEffect(() => {
    if (useMockData || !session) return;
    let cancelled = false;
    void hydrateLiveAllActorsData(session, apiBaseUrl).then((next) => {
      if (!cancelled) setLive(next);
    });
    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl, session, useMockData]);

  const value = useMemo<AllActorsContextValue>(() => {
    if (!useMockData) {
      return {
        notifications: live.notifications,
        markAllNotificationsRead: () =>
          setLive((prev) => ({
            ...prev,
            notifications: prev.notifications.map((n) => ({ ...n, read: true })),
          })),
        invitationRequests: live.invitationRequests,
        memberships: live.memberships,
        initiateEmployeeInvitation: (input) => {
          void apiRequest('/api/hrm/employees', {
            method: 'POST',
            baseUrl: apiBaseUrl,
            body: input,
          })
            .then(() => refreshLive())
            .catch(reportFailure);
          return { ok: true, message: 'Demande d invitation envoyée au serveur.' };
        },
        approveAndInviteRequest: (requestId) => {
          void apiRequest(`/api/admin/employees/requests/${requestId}/approve`, {
            method: 'POST',
            baseUrl: apiBaseUrl,
            body: {},
          })
            .then(() => refreshLive())
            .catch(reportFailure);
          return { ok: true, message: 'Validation transmise au serveur.' };
        },
        rejectInvitationRequest: (requestId, reason) => {
          void apiRequest(`/api/admin/employees/requests/${requestId}/reject`, {
            method: 'POST',
            baseUrl: apiBaseUrl,
            body: { reason },
          })
            .then(() => refreshLive())
            .catch(reportFailure);
        },
        resendMembershipInvitation: (membershipId) => {
          void apiRequest(`/api/admin/employees/${membershipId}/resend-invitation`, {
            method: 'POST',
            baseUrl: apiBaseUrl,
          })
            .then(() => refreshLive())
            .catch(reportFailure);
        },
        cancelMembershipInvitation: (membershipId) => {
          void apiRequest(`/api/admin/employees/${membershipId}`, {
            method: 'DELETE',
            baseUrl: apiBaseUrl,
          })
            .then(() => refreshLive())
            .catch(reportFailure);
        },
        acceptInvitationToken: () => ({
          ok: false,
          errorCode: 'USE_LIVE_SCREEN',
          message: 'Acceptation geree par l ecran serveur.',
        }),
        complianceAlerts: live.complianceAlerts,
        payrollRuns: live.payrollRuns,
        payrollEntries: live.payrollEntries,
        transitionPayrollRun: (id, nextStatus) => {
          const action =
            nextStatus === 'VALIDATED'
              ? 'validate'
              : nextStatus === 'APPROVED'
                ? 'approve'
                : nextStatus === 'PAID'
                  ? 'initiate-payment'
                  : 'close';
          void apiRequest(`/api/hrm/payroll/${id}/${action}`, {
            method: 'POST',
            baseUrl: apiBaseUrl,
            body: {},
          })
            .then(() => refreshLive())
            .catch(reportFailure);
        },
        createPayrollRun: (periode, runType) => {
          void apiRequest('/api/hrm/payroll', {
            method: 'POST',
            baseUrl: apiBaseUrl,
            body: { period: periode, runType },
          })
            .then(() => refreshLive())
            .catch(reportFailure);
        },
        offers: live.offers,
        candidates: [],
        convertCandidateToEmployee: (candidateId) => {
          void apiRequest(`/api/hrm/applications/${candidateId}/convert-to-employee`, {
            method: 'POST',
            baseUrl: apiBaseUrl,
            body: {},
          })
            .then(() => refreshLive())
            .catch((err) => {
              if (err instanceof HttpError) return err.message;
              return undefined;
            });
          return { ok: true, message: 'Conversion transmise au serveur.' };
        },
        trainings: live.trainings,
        budgets: live.budgets,
        reviews: live.reviews,
        acknowledgeReview: () => undefined,
        declarations: live.declarations,
        advanceDeclaration: () => undefined,
        medicalVisits: live.medicalVisits,
        convocations: live.convocations,
        recordMedicalFitness: (visitId, fitness) => {
          const employeeId = live.medicalVisits.find((v) => v.id === visitId)?.employeeId;
          if (!employeeId) {
            reportFailure(new Error('Visite sans salarié rattaché.'));
            return;
          }
          void apiRequest('/api/hrm/medical/certificates', {
            method: 'POST',
            baseUrl: apiBaseUrl,
            body: {
              employeeId,
              typeCertificat: `Aptitude : ${fitness}`,
              dateEmission: new Date().toISOString().slice(0, 10),
              // NOT NULL côté KSM : validité d'un an, comme une visite périodique.
              dateExpiration: new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10),
              statut: 'VALIDE',
            },
          })
            .then(() => refreshLive())
            .catch(reportFailure);
        },
        createMedicalConvocation: async ({ employeeName: _, ...body }) => {
          await apiRequest('/api/hrm/medical/convocations', { method: 'POST', baseUrl: apiBaseUrl, body });
          await refreshLive();
        },
        updateConvocationStatus: (id, status) => {
          const verb = status === 'HONORED' ? 'honor' : 'cancel';
          void apiRequest(`/api/hrm/medical/convocations/${id}/${verb}`, { method: 'POST', baseUrl: apiBaseUrl, body: {} })
            .then(() => refreshLive())
            .catch(reportFailure);
        },
        managementAccounts: live.managementAccounts,
        roleAssignments: live.roleAssignments,
        assignRoleToAccount: (roleId, userId) => {
          void apiRequest('/api/admin/role-assignments', {
            method: 'POST',
            baseUrl: apiBaseUrl,
            body: { roleId, userId },
          })
            .then(() => refreshLive())
            .catch(reportFailure);
          return { ok: true, message: 'Attribution transmise au serveur.' };
        },
        revokeRole: (roleId, userId) => {
          void apiRequest('/api/admin/role-assignments', {
            method: 'POST',
            baseUrl: apiBaseUrl,
            body: { roleId, userId: null, revokeUserId: userId },
          })
            .then(() => refreshLive())
            .catch(reportFailure);
        },
        auditLogs: live.auditLogs,
        orgStatus,
        setOrgStatus: (next) => {
          setOrgStatus(next);
          const action = next === 'SUSPENDED' ? 'suspend' : next === 'CLOSED' ? 'close' : 'reopen';
          void apiRequest(`/api/admin/organization/${action}`, {
            method: 'POST',
            baseUrl: apiBaseUrl,
            body: {},
          }).catch(reportFailure);
        },
      };
    }

    return {
      notifications,
      markAllNotificationsRead: () =>
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true }))),
      invitationRequests,
      memberships,
      initiateEmployeeInvitation: (input) => {
        const email = input.email.trim().toLowerCase();
        const cnps = input.numCnps.trim();
        if (!email || !cnps || !input.firstName.trim() || !input.lastName.trim()) {
          return {
            ok: false,
            errorCode: 'VALIDATION_ERROR',
            message: 'Prenom, nom, email et numéro CNPS sont obligatoires.',
          };
        }
        if (invitationRequests.some((r) => r.status === 'PENDING_ADMIN_VALIDATION' && r.cnpsNumber === cnps)) {
          return {
            ok: false,
            errorCode: 'DUPLICATE_CNPS',
            message: 'Ce numéro CNPS est deja rattache a une demande ou a un employé.',
          };
        }
        if (invitationRequests.some((r) => r.status === 'PENDING_ADMIN_VALIDATION' && r.email.toLowerCase() === email)) {
          return {
            ok: false,
            errorCode: 'DUPLICATE_INVITATION_REQUEST',
            message: 'Une demande d invitation est deja en attente pour cet email.',
          };
        }
        if (!isKnownYowauthEmail(email)) {
          return {
            ok: false,
            errorCode: 'EMPLOYEE_ACCOUNT_REQUIRED',
            email,
            message: `Aucun compte yowauth n a ete trouve pour ${email}. Demandez au futur collaborateur de créer son compte d abord.`,
          };
        }
        const req: DemoInvitationRequest = {
          id: `inv-req-${Date.now()}`,
          organizationId: 'demo-org',
          agencyId: 'ag-douala',
          email,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          phoneNumber: input.phoneNumber?.trim() || null,
          cnpsNumber: cnps,
          matricule: null,
          requestedRoleCode: input.requestedRoleCode && input.requestedRoleCode !== 'EMPLOYEE_ONLY' ? input.requestedRoleCode : null,
          hireDate: input.hireDate,
          department: input.departmentCode || null,
          jobTitle: input.jobTitle?.trim() || null,
          category: String(input.categorie),
          echelon: input.echelon || null,
          contractType: 'CDI',
          baseSalary: 450000,
          paymentChannel: input.paymentChannel,
          bankName: input.paymentChannel === 'BANK_TRANSFER' ? 'Afriland First Bank' : null,
          iban: input.iban?.trim() || null,
          mobileOperator: input.mobileOperator ?? null,
          mobileNumber: input.mobileNumber?.trim() || null,
          status: 'PENDING_ADMIN_VALIDATION',
          requestedByUserId: 'demo-user-hr.admin',
          requestedByActorId: 'demo-actor-hr.admin',
          validatedByUserId: null,
          rejectionReason: null,
          organizationMembershipId: null,
          hrmEmployeeId: null,
          createdAt: "A l'instant",
          updatedAt: "A l'instant",
        };
        setInvitationRequests((prev) => [req, ...prev]);
        setAuditLogs((prev) => [
          { id: `aud-${Date.now()}`, action: "Demande d'invitation employé", actor: 'Administrateur des Ressources Humaines', target: email, createdAt: "A l'instant" },
          ...prev,
        ]);
        return { ok: true, message: 'Demande transmise a l administrateur système.', request: req };
      },
      approveAndInviteRequest: (requestId) => {
        const req = invitationRequests.find((r) => r.id === requestId);
        if (!req) {
          return { ok: false, errorCode: 'VALIDATION_ERROR', message: 'Demande introuvable.' };
        }
        if (!isKnownYowauthEmail(req.email)) {
          return {
            ok: false,
            errorCode: 'EMPLOYEE_ACCOUNT_REQUIRED',
            email: req.email,
            message: `Aucun compte yowauth rattache a ${req.email}. Le collaborateur doit créer son compte yowauth avant l envoi.`,
          };
        }
        const membershipId = `mem-${Date.now()}`;
        const membership: DemoOrgMembership = {
          id: membershipId,
          organizationId: req.organizationId,
          userId: `u-${Date.now()}`,
          actorId: `a-${Date.now()}`,
          email: req.email,
          firstName: req.firstName,
          lastName: req.lastName,
          matricule: `EMP-${Math.floor(260 + Math.random() * 700)}`,
          roleName: req.requestedRoleCode || 'EMPLOYEE',
          status: 'PENDING',
          invitationToken: `inv-tok-${Date.now()}`,
          joinedAt: null,
        };
        setMemberships((prev) => [membership, ...prev]);
        setInvitationRequests((prev) =>
          prev.map((item) =>
            item.id === requestId
              ? { ...item, status: 'INVITED', validatedByUserId: 'demo-user-super.admin', organizationMembershipId: membershipId }
              : item,
          ),
        );
        setAuditLogs((prev) => [
          { id: `aud-${Date.now()}`, action: 'Invitation employé envoyée', actor: 'Super Administrateur', target: req.email, createdAt: "A l'instant" },
          ...prev,
        ]);
        return { ok: true, message: 'Invitation envoyée et fiche HRM créée.', membership };
      },
      rejectInvitationRequest: (requestId, reason) => {
        setInvitationRequests((prev) =>
          prev.map((item) =>
            item.id === requestId
              ? { ...item, status: 'REJECTED', rejectionReason: reason || 'Refuse par l administrateur système' }
              : item,
          ),
        );
      },
      resendMembershipInvitation: (membershipId) => {
        setAuditLogs((prev) => [
          { id: `aud-${Date.now()}`, action: "Renvoi d'invitation", actor: 'Super Administrateur', target: membershipId, createdAt: "A l'instant" },
          ...prev,
        ]);
      },
      cancelMembershipInvitation: (membershipId) => {
        setMemberships((prev) => prev.filter((m) => m.id !== membershipId));
      },
      acceptInvitationToken: (token) => {
        const clean = token.trim();
        if (!clean) {
          return { ok: false, errorCode: 'TOKEN_REQUIRED', message: "Jeton d'invitation manquant." };
        }
        if (clean.toLowerCase().includes('expire')) {
          return { ok: false, errorCode: 'INVITATION_EXPIRED', message: "Ce lien d'invitation a expire." };
        }
        const matched = memberships.find((m) => m.invitationToken === clean || m.status === 'PENDING');
        if (!matched) {
          return { ok: false, errorCode: 'INVITATION_EXPIRED', message: 'Aucune invitation active trouvee pour ce jeton.' };
        }
        setMemberships((prev) =>
          prev.map((m) => (m.id === matched.id ? { ...m, status: 'ACTIVE', joinedAt: "Aujourd'hui" } : m)),
        );
        return {
          ok: true,
          email: matched.email,
          message: `Rattachement a Sotracam SA active pour ${matched.email}.`,
        };
      },
      complianceAlerts,
      payrollRuns,
      payrollEntries,
      transitionPayrollRun: (id, nextStatus) =>
        setPayrollRuns((prev) => prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r))),
      createPayrollRun: (periode, runType) =>
        setPayrollRuns((prev) => [
          {
            id: `run-${Date.now()}`,
            periode,
            runType,
            status: 'DRAFT',
            currency: 'XAF',
            nbEmployes: 48,
            totalGross: 24900000,
            totalEmployeeDeductions: 2645000,
            totalIncomeTax: 2195000,
            totalNet: 20060000,
            totalEmployerCharges: 4125000,
          },
          ...prev,
        ]),
      offers,
      candidates,
      convertCandidateToEmployee: (candidateId) => {
        const cand = candidates.find((c) => c.id === candidateId);
        if (!cand) return { ok: false, errorCode: 'VALIDATION_ERROR', message: 'Candidat introuvable.' };
        if (!cand.hasYowauthAccount) {
          return {
            ok: false,
            errorCode: 'EMPLOYEE_ACCOUNT_REQUIRED',
            email: cand.email,
            message: 'Aucun compte yowauth associe a ce candidat. Demandez lui de créer son compte puis reessayez.',
          };
        }
        setCandidates((prev) => prev.map((c) => (c.id === candidateId ? { ...c, stage: 'HIRED' } : c)));
        return { ok: true, message: `${cand.fullName} converti en collaborateur et demande d accès créée.` };
      },
      trainings,
      budgets,
      reviews,
      acknowledgeReview: (id) =>
        setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'ACKNOWLEDGED' } : r))),
      declarations,
      advanceDeclaration: (id) =>
        setDeclarations((prev) =>
          prev.map((d) =>
            d.id === id
              ? { ...d, status: d.status === 'DRAFT' ? 'GENERATED' : d.status === 'GENERATED' ? 'SUBMITTED' : 'ACKNOWLEDGED' }
              : d,
          ),
        ),
      medicalVisits,
      convocations,
      recordMedicalFitness: (visitId, fitness) =>
        setMedicalVisits((prev) =>
          prev.map((v) => (v.id === visitId ? { ...v, status: 'COMPLETED', fitness } : v)),
        ),
      createMedicalConvocation: async (input) =>
        setConvocations((prev) => [
          {
            id: `conv-${Date.now()}`,
            employeeName: input.employeeName,
            reason: input.motif ?? '',
            dateLabel: input.dateConvocation,
            status: 'PENDING',
          },
          ...prev,
        ]),
      updateConvocationStatus: (id, status) =>
        setConvocations((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c))),
      managementAccounts,
      roleAssignments,
      revokeRole: (roleId, userId) =>
        setRoleAssignments((prev) =>
          prev.map((r) => (r.roleId === roleId ? { ...r, holders: r.holders.filter((h) => h.userId !== userId) } : r)),
        ),
      assignRoleToAccount: (roleId, userId) => {
        const target = roleAssignments.find((r) => r.roleId === roleId);
        const account = managementAccounts.find((a) => a.userId === userId);
        if (!target || !account) return { ok: false, message: 'Rôle ou compte introuvable.' };
        const conflicting = roleAssignments.find(
          (r) => r.roleId !== roleId && r.holders.some((h) => h.userId === userId),
        );
        if (conflicting) {
          return {
            ok: false,
            message: `Cumul interdit : ${account.fullName} occupe deja la fonction "${conflicting.name}".`,
          };
        }
        setRoleAssignments((prev) =>
          prev.map((r) => {
            if (r.roleId !== roleId) return r;
            const holderObj = {
              userId: account.userId,
              username: account.username,
              fullName: account.fullName,
              email: account.email,
            };
            const holders = r.multiple
              ? [...r.holders.filter((h) => h.userId !== userId), holderObj]
              : [holderObj];
            return { ...r, holders };
          }),
        );
        return { ok: true, message: `${target.name} attribue a ${account.fullName}.` };
      },
      auditLogs,
      orgStatus,
      setOrgStatus,
    };
  }, [
      apiBaseUrl,
      auditLogs,
      budgets,
      candidates,
      complianceAlerts,
      convocations,
      declarations,
      invitationRequests,
      live,
      managementAccounts,
      medicalVisits,
      memberships,
      notifications,
      offers,
      orgStatus,
      payrollEntries,
      payrollRuns,
      refreshLive,
      reviews,
      roleAssignments,
      trainings,
      useMockData,
    ]);

  return <AllActorsContext.Provider value={value}>{children}</AllActorsContext.Provider>;
}

export function useAllActorsData(): AllActorsContextValue {
  const ctx = useContext(AllActorsContext);
  if (!ctx) throw new Error('useAllActorsData must be used inside AllActorsProvider');
  return ctx;
}
