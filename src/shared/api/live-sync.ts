import { formatDateTime } from '@/shared/lib/format';
import { apiRequest } from '@/shared/api/client';
import { hasPermission, HRM_PERMISSIONS } from '@/shared/lib/permissions';
import type { MobileSession } from '@/shared/types/auth';
import type {
  DemoComplianceAlert,
  DemoConvocation,
  DemoDeclaration,
  DemoManagementAccount,
  DemoMedicalVisit,
  DemoNotification,
  DemoPayrollEntry,
  DemoPayrollRun,
  DemoRecruitmentOffer,
  DemoReviewCycle,
  DemoRoleAssignmentCard,
  DemoTrainingBudget,
  DemoTrainingCatalog,
} from '@/shared/mock/all-actors-store';
import type {
  DemoContract,
  DemoEmployee,
  DemoExpense,
  DemoLeave,
  DemoLoan,
  DemoMission,
  DemoPayslip,
  DemoProfile,
  DemoTimesheet,
} from '@/shared/mock/hrm-demo-data';
import type { DemoInvitationRequest, DemoOrgMembership } from '@/shared/mock/invitations-mock';

function toInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'U'
  );
}

async function safeGet<T>(path: string, baseUrl: string, fallback: T): Promise<T> {
  try {
    return await apiRequest<T>(path, { method: 'GET', baseUrl });
  } catch {
    return fallback;
  }
}

export function buildEmptyLiveProfile(session: MobileSession | null): DemoProfile {
  return {
    firstName: session?.user.firstName ?? session?.user.fullName.split(' ')[0] ?? '',
    lastName: session?.user.lastName ?? session?.user.fullName.split(' ').slice(1).join(' ') ?? '',
    jobTitle: '',
    matricule: '',
    email: session?.user.email ?? '',
    phone: '',
    address: '',
    city: '',
    maritalStatus: '',
    emergencyName: '',
    emergencyPhone: '',
    bankLabel: '',
  };
}

export type HydratedDemoData = {
  /** Employee record of the signed-in user, required by KSM write requests. */
  employeeId?: string;
  profile: DemoProfile;
  leaves: DemoLeave[];
  employees: DemoEmployee[];
  contracts: DemoContract[];
  expenses: DemoExpense[];
  timesheets: DemoTimesheet[];
  loans: DemoLoan[];
  missions: DemoMission[];
  payslips: DemoPayslip[];
  leaveBalanceDays: number;
};

export async function hydrateLiveDemoData(
  session: MobileSession,
  baseUrl: string,
): Promise<HydratedDemoData> {
  const perms = session.user.permissions;
  const canReadEmp = hasPermission(perms, [HRM_PERMISSIONS.EMPLOYEE_READ, HRM_PERMISSIONS.PAYROLL_READ]);
  const canReadLeaves = hasPermission(perms, [HRM_PERMISSIONS.LEAVE_READ, HRM_PERMISSIONS.LEAVE_APPROVE]);
  const canReadTimesheets = hasPermission(perms, [HRM_PERMISSIONS.TIMESHEET_READ, HRM_PERMISSIONS.TIMESHEET_VALIDATE]);
  const canReadExpenses = hasPermission(perms, [HRM_PERMISSIONS.EXPENSE_READ, HRM_PERMISSIONS.EXPENSE_MANAGE]);
  const canReadLoans = hasPermission(perms, [HRM_PERMISSIONS.LOAN_READ, HRM_PERMISSIONS.LOAN_APPROVE]);
  const canReadMissions = hasPermission(perms, [HRM_PERMISSIONS.MISSION_READ, HRM_PERMISSIONS.MISSION_MANAGE]);
  const canReadContracts = hasPermission(perms, HRM_PERMISSIONS.CONTRACT_READ);

  const [dashMe, minePayslips, rawEmps, rawLeaves, rawTimesheets, rawExpenses, rawLoans, rawMissions, rawContracts] =
    await Promise.all([
      safeGet<Record<string, unknown> | null>('/api/hrm/dashboard/me', baseUrl, null),
      safeGet<Record<string, unknown>[]>('/api/hrm/payroll/mine', baseUrl, []),
      canReadEmp ? safeGet<Record<string, unknown>[]>('/api/hrm/employees', baseUrl, []) : Promise.resolve([]),
      canReadLeaves ? safeGet<Record<string, unknown>[]>('/api/hrm/leaves', baseUrl, []) : Promise.resolve([]),
      canReadTimesheets ? safeGet<Record<string, unknown>[]>('/api/hrm/timesheets', baseUrl, []) : Promise.resolve([]),
      canReadExpenses ? safeGet<Record<string, unknown>[]>('/api/hrm/expenses', baseUrl, []) : Promise.resolve([]),
      canReadLoans ? safeGet<Record<string, unknown>[]>('/api/hrm/loans', baseUrl, []) : Promise.resolve([]),
      canReadMissions ? safeGet<Record<string, unknown>[]>('/api/hrm/mission-orders', baseUrl, []) : Promise.resolve([]),
      canReadContracts ? safeGet<Record<string, unknown>[]>('/api/hrm/contracts', baseUrl, []) : Promise.resolve([]),
    ]);

  const meEmp = (dashMe?.employee as Record<string, unknown> | null) ?? null;
  const baseProfile = buildEmptyLiveProfile(session);
  const profile: DemoProfile = {
    ...baseProfile,
    firstName: String(meEmp?.firstName ?? baseProfile.firstName),
    lastName: String(meEmp?.lastName ?? baseProfile.lastName),
    jobTitle: String(meEmp?.jobTitle ?? meEmp?.poste ?? ''),
    matricule: String(meEmp?.matricule ?? ''),
    phone: String(meEmp?.phoneNumber ?? meEmp?.telephone ?? ''),
    bankLabel: String(meEmp?.modePaiement ?? ''),
  };

  const leaveBalanceDays = Number(dashMe?.annualLeaveBalance ?? 0);

  const employees: DemoEmployee[] = rawEmps.map((e) => {
    const fullName = String(
      e.actorDisplayName ?? (`${e.firstName ?? ''} ${e.lastName ?? ''}`.trim() || e.email || e.matricule || 'Collaborateur'),
    );
    return {
      id: String(e.id),
      initials: toInitials(fullName),
      fullName,
      jobTitle: String(e.jobTitle ?? e.poste ?? ''),
      department: String(e.departmentCode ?? e.departement ?? ''),
      matricule: String(e.matricule ?? ''),
      cnps: String(e.numCnps ?? ''),
      salary: Number(e.salaireBase ?? 0),
      paymentMethod: String(e.modePaiement ?? ''),
      hiredAt: String(e.dateEmbauche ?? ''),
      leaveBalance: Number(e.leaveBalance ?? 0),
      phone: String(e.phoneNumber ?? ''),
      email: String(e.email ?? ''),
      status: (e.status as DemoEmployee['status']) ?? 'ACTIVE',
      contractType: (e.contractType as DemoEmployee['contractType']) ?? 'CDI',
    };
  });

  const meName = `${profile.firstName} ${profile.lastName}`.trim();
  const leaves: DemoLeave[] = rawLeaves.map((l) => {
    const name = String(l.employeeName ?? meName);
    return {
      id: String(l.id),
      reference: String(l.reference ?? l.id),
      employeeName: name,
      employeeInitials: toInitials(name),
      employeeTitle: String(l.jobTitle ?? ''),
      department: String(l.department ?? ''),
      type: String(l.type ?? 'Congé'),
      periodLabel: l.dateDebut && l.dateFin ? `${String(l.dateDebut)} - ${String(l.dateFin)}` : '',
      days: Number(l.nbJours ?? 0),
      status: (l.status as DemoLeave['status']) ?? 'PENDING',
      reason: String(l.motif ?? l.reason ?? ''),
      submittedAt: String(l.createdAt ?? ''),
      balanceBefore: Number(l.balanceBefore ?? leaveBalanceDays),
      replacement: String(l.remplacant ?? ''),
    };
  });

  const expenses: DemoExpense[] = rawExpenses.map((ex) => {
    const name = String(ex.employeeName ?? meName);
    return {
      id: String(ex.id),
      employeeName: name,
      employeeInitials: toInitials(name),
      employeeTitle: '',
      category: String(ex.category ?? ex.categorie ?? 'Frais'),
      title: String(ex.title ?? ex.objet ?? ''),
      dateLabel: String(ex.createdAt ?? ''),
      amount: Number(ex.totalAmount ?? ex.montantTotal ?? 0),
      status: (ex.status as DemoExpense['status']) ?? 'SUBMITTED',
      receiptCount: Number(ex.receiptCount ?? 0),
    };
  });

  const timesheets: DemoTimesheet[] = rawTimesheets.map((ts) => {
    const name = String(ts.employeeName ?? meName);
    return {
      id: String(ts.id),
      employeeName: name,
      employeeInitials: toInitials(name),
      employeeTitle: '',
      site: String(ts.site ?? ''),
      periodLabel: String(ts.periode ?? ''),
      normalHours: Number(ts.heuresNormales ?? 0),
      overtimeHours: Number(ts.heuresSupplementaires ?? 0),
      dailyBreakdown: '',
      status: (ts.status as DemoTimesheet['status']) ?? 'SUBMITTED',
      submittedAt: String(ts.submittedAt ?? ''),
    };
  });

  const loans: DemoLoan[] = rawLoans.map((ln) => {
    const name = String(ln.employeeName ?? meName);
    const amount = Number(ln.montant ?? ln.amount ?? 0);
    const installments = Math.max(1, Number(ln.nbEcheances ?? 1));
    return {
      id: String(ln.id),
      employeeName: name,
      employeeInitials: toInitials(name),
      employeeTitle: '',
      kind: 'Avance / Pret',
      amount,
      installments,
      paidInstallments: Number(ln.paidInstallments ?? 0),
      monthlyAmount: Math.round(amount / installments),
      salaryRatioPct: 0,
      reason: String(ln.motif ?? ''),
      submittedAt: String(ln.createdAt ?? ''),
      status: (ln.status as DemoLoan['status']) ?? 'PENDING',
    };
  });

  const missions: DemoMission[] = rawMissions.map((ms) => {
    const name = String(ms.employeeName ?? meName);
    return {
      id: String(ms.id),
      employeeName: name,
      employeeInitials: toInitials(name),
      destination: String(ms.destination ?? ''),
      purpose: String(ms.objet ?? ms.purpose ?? ''),
      periodLabel: ms.dateDebut && ms.dateFin ? `${String(ms.dateDebut)} - ${String(ms.dateFin)}` : '',
      departure: String(ms.dateDebut ?? ''),
      transport: String(ms.moyenTransport ?? ''),
      manager: '',
      budget: Number(ms.budgetEstime ?? 0),
      status: (ms.status as DemoMission['status']) ?? 'PENDING_ACCEPTANCE',
    };
  });

  const contracts: DemoContract[] = rawContracts.map((c) => {
    const name = String(c.employeeName ?? c.employeeId ?? '');
    return {
      id: String(c.id),
      employeeId: String(c.employeeId ?? ''),
      employeeName: name,
      employeeInitials: toInitials(name),
      employeeTitle: '',
      type: (c.typeContrat as DemoContract['type']) ?? 'CDI',
      status: (c.status as DemoContract['status']) ?? 'ACTIVE',
      startDate: String(c.dateDebut ?? ''),
      endDate: c.dateFin ? String(c.dateFin) : undefined,
      salary: Number(c.salaireBase ?? 0),
      renewals: Number(c.renewals ?? 0),
    };
  });

  const payslips: DemoPayslip[] = minePayslips.map((p) => ({
    id: String(p.id),
    monthLabel: String(p.periode ?? ''),
    periodRange: String(p.periode ?? ''),
    year: String(p.periode ?? '').slice(0, 4),
    baseSalary: Number(p.baseSalary ?? 0),
    bonuses: Number(p.bonuses ?? 0),
    gross: Number(p.gross ?? p.totalGross ?? 0),
    socialContrib: Number(p.employeeDeductions ?? 0),
    incomeTax: Number(p.incomeTax ?? 0),
    loanDeduction: Number(p.loanDeduction ?? 0),
    net: Number(p.net ?? 0),
    paidAt: String(p.paidAt ?? ''),
  }));

  return {
    employeeId: typeof meEmp?.id === 'string' ? meEmp.id : undefined,
    profile,
    leaves,
    employees,
    contracts,
    expenses,
    timesheets,
    loans,
    missions,
    payslips,
    leaveBalanceDays,
  };
}

export type HydratedAllActorsData = {
  notifications: DemoNotification[];
  invitationRequests: DemoInvitationRequest[];
  memberships: DemoOrgMembership[];
  complianceAlerts: DemoComplianceAlert[];
  payrollRuns: DemoPayrollRun[];
  payrollEntries: DemoPayrollEntry[];
  offers: DemoRecruitmentOffer[];
  trainings: DemoTrainingCatalog[];
  budgets: DemoTrainingBudget[];
  reviews: DemoReviewCycle[];
  declarations: DemoDeclaration[];
  medicalVisits: DemoMedicalVisit[];
  convocations: DemoConvocation[];
  managementAccounts: DemoManagementAccount[];
  roleAssignments: DemoRoleAssignmentCard[];
  auditLogs: { id: string; action: string; actor: string; target: string; createdAt: string }[];
};

export async function hydrateLiveAllActorsData(
  session: MobileSession,
  baseUrl: string,
): Promise<HydratedAllActorsData> {
  const perms = session.user.permissions;
  const isAdmin = hasPermission(perms, HRM_PERMISSIONS.TENANT_ADMIN);
  const canRoles = hasPermission(perms, [HRM_PERMISSIONS.ADMIN_ROLES_READ]);
  const canAudit = hasPermission(perms, HRM_PERMISSIONS.ADMIN_AUDIT_READ);
  const canPayroll = hasPermission(perms, HRM_PERMISSIONS.PAYROLL_READ);
  const canMedical = hasPermission(perms, HRM_PERMISSIONS.MEDICAL_READ);

  const [
    notifRes,
    adminEmpRes,
    mgmtAccounts,
    roleAssignRes,
    auditRes,
    payrollRunsRes,
    visitsRes,
    convRes,
    complianceRes,
    offersRes,
    trainingsRes,
    budgetsRes,
    reviewsRes,
    declRes,
  ] = await Promise.all([
    safeGet<{ total: number; buckets: Record<string, number> } | null>('/api/hrm/notifications', baseUrl, null),
    isAdmin
      ? safeGet<{
          requests: DemoInvitationRequest[];
          memberships: DemoOrgMembership[];
        } | null>('/api/admin/employees', baseUrl, null)
      : Promise.resolve(null),
    canRoles ? safeGet<Record<string, unknown>[]>('/api/admin/management-accounts', baseUrl, []) : Promise.resolve([]),
    canRoles ? safeGet<{ functions: Record<string, unknown>[] } | null>('/api/admin/role-assignments', baseUrl, null) : Promise.resolve(null),
    canAudit ? safeGet<Record<string, unknown>[]>('/api/admin/audit?limit=30', baseUrl, []) : Promise.resolve([]),
    canPayroll ? safeGet<Record<string, unknown>[]>('/api/hrm/payroll/runs', baseUrl, []) : Promise.resolve([]),
    canMedical ? safeGet<Record<string, unknown>[]>('/api/hrm/medical/visits', baseUrl, []) : Promise.resolve([]),
    canMedical ? safeGet<Record<string, unknown>[]>('/api/hrm/medical/convocations', baseUrl, []) : Promise.resolve([]),
    hasPermission(perms, HRM_PERMISSIONS.CONTRACT_READ) ? safeGet<Record<string, unknown>[]>('/api/hrm/team/compliance', baseUrl, []) : Promise.resolve([]),
    hasPermission(perms, HRM_PERMISSIONS.RECRUITMENT_READ) ? safeGet<Record<string, unknown>[]>('/api/hrm/job-offers', baseUrl, []) : Promise.resolve([]),
    hasPermission(perms, HRM_PERMISSIONS.TRAINING_READ) ? safeGet<Record<string, unknown>[]>('/api/hrm/trainings', baseUrl, []) : Promise.resolve([]),
    hasPermission(perms, HRM_PERMISSIONS.BUDGET_READ) ? safeGet<Record<string, unknown>[]>('/api/hrm/training-budgets', baseUrl, []) : Promise.resolve([]),
    hasPermission(perms, HRM_PERMISSIONS.REVIEW_READ) ? safeGet<Record<string, unknown>[]>('/api/hrm/reviews', baseUrl, []) : Promise.resolve([]),
    hasPermission(perms, HRM_PERMISSIONS.DECLARATION_READ) ? safeGet<Record<string, unknown>[]>('/api/hrm/declarations', baseUrl, []) : Promise.resolve([]),
  ]);

  const notifications: DemoNotification[] = [];
  if (notifRes?.buckets?.pendingAcceptance) {
    notifications.push({
      id: 'live-notif-mission',
      kind: 'MISSION_PENDING',
      title: `${notifRes.buckets.pendingAcceptance} ordre(s) de mission a accepter`,
      subtitle: 'Serveur en direct',
      dateLabel: 'Actuel',
      read: false,
    });
  }

  return {
    notifications,
    invitationRequests: adminEmpRes?.requests ?? [],
    memberships: adminEmpRes?.memberships ?? [],
    complianceAlerts: complianceRes.map((a, idx) => ({
      id: String(a.id ?? idx),
      severity: (a.severity as DemoComplianceAlert['severity']) ?? 'MEDIUM',
      category: (a.category as DemoComplianceAlert['category']) ?? 'CONTRACT_EXPIRY',
      employeeName: String(a.employeeName ?? ''),
      employeeInitials: toInitials(String(a.employeeName ?? 'U')),
      dueLabel: String(a.dueDate ?? ''),
      detail: String(a.detail ?? a.message ?? ''),
    })),
    payrollRuns: payrollRunsRes.map((r) => ({
      id: String(r.id),
      periode: String(r.periode ?? ''),
      runType: (r.runType as DemoPayrollRun['runType']) ?? 'REGULAR',
      status: (r.status as DemoPayrollRun['status']) ?? 'DRAFT',
      currency: 'XAF',
      nbEmployes: Number(r.nbEmployes ?? 0),
      totalGross: Number(r.totalGross ?? 0),
      totalEmployeeDeductions: Number(r.totalEmployeeDeductions ?? 0),
      totalIncomeTax: Number(r.totalIncomeTax ?? 0),
      totalNet: Number(r.totalNet ?? 0),
      totalEmployerCharges: Number(r.totalEmployerCharges ?? 0),
    })),
    payrollEntries: [],
    offers: offersRes.map((o) => ({
      id: String(o.id),
      title: String(o.titre ?? o.title ?? ''),
      department: String(o.department ?? ''),
      contractType: (o.typeContrat as DemoRecruitmentOffer['contractType']) ?? 'CDI',
      location: String(o.lieu ?? ''),
      status: (o.status as DemoRecruitmentOffer['status']) ?? 'PUBLISHED',
      applicantsCount: Number(o.applicantsCount ?? 0),
    })),
    trainings: trainingsRes.map((t) => ({
      id: String(t.id),
      title: String(t.titre ?? t.title ?? ''),
      provider: String(t.organisme ?? ''),
      category: String(t.categorie ?? ''),
      durationHours: Number(t.dureeHeures ?? 0),
      budgetRequired: Number(t.cout ?? 0),
      enrolledCount: Number(t.enrolledCount ?? 0),
      status: (t.status as DemoTrainingCatalog['status']) ?? 'OPEN',
    })),
    budgets: budgetsRes.map((b) => ({
      id: String(b.id),
      year: Number(b.annee ?? new Date().getFullYear()),
      department: String(b.departement ?? ''),
      allocated: Number(b.montantAlloue ?? 0),
      committed: Number(b.montantEngage ?? 0),
      spent: Number(b.montantRealise ?? 0),
    })),
    reviews: reviewsRes.map((r) => ({
      id: String(r.id),
      employeeName: String(r.employeeName ?? ''),
      reviewerName: String(r.reviewerName ?? ''),
      period: String(r.periode ?? ''),
      status: (r.status as DemoReviewCycle['status']) ?? 'MANAGER_REVIEW',
      score: Number(r.note ?? 0),
      summary: String(r.commentaire ?? ''),
    })),
    declarations: declRes.map((d) => ({
      id: String(d.id),
      type: (d.type as DemoDeclaration['type']) ?? 'CNPS_MONTHLY',
      period: String(d.periode ?? ''),
      status: (d.status as DemoDeclaration['status']) ?? 'DRAFT',
      amountTotal: Number(d.montantTotal ?? 0),
      employeesCount: Number(d.nbEmployes ?? 0),
    })),
    medicalVisits: visitsRes.map((v) => ({
      id: String(v.id),
      employeeId: v.employeeId ? String(v.employeeId) : undefined,
      employeeName: String(v.employeeName ?? ''),
      employeeInitials: toInitials(String(v.employeeName ?? 'U')),
      visitType: ((v.visitType ?? v.typeVisite) as DemoMedicalVisit['visitType']) ?? 'PERIODIC',
      scheduledDate: String(v.dateVisite ?? ''),
      status: (v.status as DemoMedicalVisit['status']) ?? 'SCHEDULED',
      fitness: (v.resultatAptitude ?? v.aptitude) as DemoMedicalVisit['fitness'] | undefined,
    })),
    convocations: convRes.map((c) => ({
      id: String(c.id),
      employeeName: String(c.employeeName ?? ''),
      reason: String(c.motif ?? ''),
      dateLabel: String(c.dateConvocation ?? ''),
      status: (c.status as DemoConvocation['status']) ?? 'PENDING',
    })),
    managementAccounts: mgmtAccounts.map((a) => {
      const fns = (a.functions as { code?: string }[] | undefined) ?? [];
      return {
        userId: String(a.id),
        username: String(a.username ?? ''),
        fullName: String(a.username ?? a.email ?? ''),
        email: String(a.email ?? ''),
        functionCode: fns[0]?.code ?? 'EMPLOYEE',
      };
    }),
    roleAssignments: (roleAssignRes?.functions ?? []).map((f) => ({
      roleId: String(f.roleId),
      code: String(f.code),
      name: String(f.roleName ?? f.code),
      description: String(f.code ?? ''),
      multiple: Boolean(f.multiple),
      permissionsCount: Number(f.permissionCount ?? 0),
      holders: ((f.holders as Record<string, unknown>[]) ?? []).map((h) => ({
        userId: String(h.userId),
        username: String(h.username ?? ''),
        fullName: String(h.username ?? h.email ?? ''),
        email: String(h.email ?? ''),
      })),
    })),
    // The BFF already words each entry: what happened, and who did it.
    auditLogs: auditRes.map((a, idx) => ({
      id: String(a.id ?? idx),
      action: String(a.summary ?? 'Action d’administration'),
      actor: String(a.actorName ?? 'Système'),
      target: '',
      createdAt: a.occurredAt ? formatDateTime(String(a.occurredAt)) : '',
    })),
  };
}
