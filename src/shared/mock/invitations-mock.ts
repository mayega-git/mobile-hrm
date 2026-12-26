import { z } from 'zod';

/**
 * Schemas Zod miroirs de `hrm-frontend/src/shared/server/ksm/modules/employees.ts`
 * pour les demandes d'invitation d'employes et adhesions organisationnelles.
 */
export const employeeInvitationRequestSchema = z.object({
  id: z.string(),
  organizationId: z.string(),
  agencyId: z.string().nullable(),
  email: z.string().email(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  phoneNumber: z.string().nullable(),
  cnpsNumber: z.string().min(4),
  matricule: z.string().nullable(),
  requestedRoleCode: z.string().nullable(),
  hireDate: z.string().min(4),
  department: z.string().nullable(),
  jobTitle: z.string().nullable(),
  category: z.string().nullable(),
  echelon: z.string().nullable(),
  contractType: z.string().nullable(),
  baseSalary: z.number().nullable(),
  paymentChannel: z.enum(['BANK_TRANSFER', 'MOBILE_MONEY', 'CASH']).nullable(),
  bankName: z.string().nullable(),
  iban: z.string().nullable(),
  mobileOperator: z.enum(['MTN', 'ORANGE']).nullable(),
  mobileNumber: z.string().nullable(),
  status: z.enum(['PENDING_ADMIN_VALIDATION', 'INVITED', 'REJECTED', 'CANCELLED']),
  requestedByUserId: z.string(),
  requestedByActorId: z.string().nullable(),
  validatedByUserId: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  organizationMembershipId: z.string().nullable(),
  hrmEmployeeId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type DemoInvitationRequest = z.infer<typeof employeeInvitationRequestSchema>;

export const organizationMembershipSchema = z.object({
  id: z.string(),
  organizationId: z.string(),
  userId: z.string().nullable(),
  actorId: z.string().nullable(),
  email: z.string(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  matricule: z.string().nullable(),
  roleName: z.string().nullable(),
  status: z.enum(['PENDING', 'ACTIVE', 'REMOVED']),
  invitationToken: z.string().optional(),
  joinedAt: z.string().nullable(),
});

export type DemoOrgMembership = z.infer<typeof organizationMembershipSchema>;

export type InviteErrorCode =
  | 'EMPLOYEE_ACCOUNT_REQUIRED'
  | 'DUPLICATE_CNPS'
  | 'DUPLICATE_INVITATION_REQUEST'
  | 'VALIDATION_ERROR';

export const ALLOWED_INVITE_BUSINESS_ROLES = [
  'EMPLOYEE_ONLY',
  'MANAGER',
  'HR_ADMIN',
  'HR_DIRECTOR',
  'PAYROLL_MANAGER',
] as const;

export type InviteRequestedRole = (typeof ALLOWED_INVITE_BUSINESS_ROLES)[number];

/** Simulation fidele de la verification de compte yowauth (echec attendu sur `sanscompte@`). */
export function isKnownYowauthEmail(email: string): boolean {
  const lower = email.trim().toLowerCase();
  if (!lower.includes('@')) return false;
  if (lower.startsWith('sanscompte') || lower.includes('noaccount') || lower.includes('inconnu')) {
    return false;
  }
  return true;
}

export const INITIAL_INVITATION_REQUESTS: DemoInvitationRequest[] = [
  {
    id: 'inv-req-1',
    organizationId: 'demo-org',
    agencyId: 'ag-douala',
    email: 'nadia.ewane@yowauth.cm',
    firstName: 'Nadia',
    lastName: 'Ewane',
    phoneNumber: '+237 6 91 22 44 10',
    cnpsNumber: 'CNPS-CM-992104',
    matricule: null,
    requestedRoleCode: 'MANAGER',
    hireDate: '2027-01-04',
    department: 'Commercial',
    jobTitle: 'Responsable grands comptes',
    category: '9',
    echelon: 'B',
    contractType: 'CDI',
    baseSalary: 680000,
    paymentChannel: 'BANK_TRANSFER',
    bankName: 'Afriland First Bank',
    iban: 'CM211000500001882100441',
    mobileOperator: null,
    mobileNumber: null,
    status: 'PENDING_ADMIN_VALIDATION',
    requestedByUserId: 'demo-user-hr.admin',
    requestedByActorId: 'demo-actor-hr.admin',
    validatedByUserId: null,
    rejectionReason: null,
    organizationMembershipId: null,
    hrmEmployeeId: null,
    createdAt: "Aujourd'hui a 09:15",
    updatedAt: "Aujourd'hui a 09:15",
  },
  {
    id: 'inv-req-2',
    organizationId: 'demo-org',
    agencyId: 'ag-yaounde',
    email: 'sanscompte.test@yowauth.cm',
    firstName: 'Thierry',
    lastName: 'Biloa',
    phoneNumber: '+237 6 77 88 12 34',
    cnpsNumber: 'CNPS-CM-992280',
    matricule: null,
    requestedRoleCode: null,
    hireDate: '2027-01-11',
    department: 'Technique',
    jobTitle: 'Technicien reseau',
    category: '6',
    echelon: 'C',
    contractType: 'CDD',
    baseSalary: 320000,
    paymentChannel: 'MOBILE_MONEY',
    bankName: null,
    iban: null,
    mobileOperator: 'MTN',
    mobileNumber: '+237 6 77 88 12 34',
    status: 'PENDING_ADMIN_VALIDATION',
    requestedByUserId: 'demo-user-drh',
    requestedByActorId: 'demo-actor-drh',
    validatedByUserId: null,
    rejectionReason: null,
    organizationMembershipId: null,
    hrmEmployeeId: null,
    createdAt: 'Hier a 16:40',
    updatedAt: 'Hier a 16:40',
  },
];

export const INITIAL_ORG_MEMBERSHIPS: DemoOrgMembership[] = [
  {
    id: 'mem-pending-1',
    organizationId: 'demo-org',
    userId: 'u-mem-p1',
    actorId: 'a-mem-p1',
    email: 'gaelle.mbock@yowauth.cm',
    firstName: 'Gaelle',
    lastName: 'Mbock',
    matricule: 'EMP-0254',
    roleName: 'EMPLOYEE',
    status: 'PENDING',
    invitationToken: 'inv-tok-gaelle-2026',
    joinedAt: null,
  },
  {
    id: 'mem-active-1',
    organizationId: 'demo-org',
    userId: 'demo-user-employee',
    actorId: 'demo-actor-employee',
    email: 'sandrine.ngono@exemple.cm',
    firstName: 'Sandrine',
    lastName: 'Ngono',
    matricule: 'EMP-0248',
    roleName: 'EMPLOYEE',
    status: 'ACTIVE',
    joinedAt: '2024-03-01',
  },
  {
    id: 'mem-active-2',
    organizationId: 'demo-org',
    userId: 'demo-user-manager',
    actorId: 'demo-actor-manager',
    email: 'a.tchouameni@sotracam.cm',
    firstName: 'Alain',
    lastName: 'Tchouameni',
    matricule: 'EMP-0118',
    roleName: 'MANAGER',
    status: 'ACTIVE',
    joinedAt: '2023-07-10',
  },
];
