import { HRM_PERMISSIONS as P } from '@/shared/lib/permissions';
import type { MobileSession } from '@/shared/types/auth';

/** Signed-in sessions for the tests only. The application never builds one itself. */

const ACCOUNTS = {
  employee: {
    fullName: 'Sandrine Ngono',
    roles: ['EMPLOYEE#ORGANIZATION:org-1'],
    permissions: [
      P.LEAVE_READ, P.LEAVE_CREATE, P.EXPENSE_READ, P.EXPENSE_CREATE, P.LOAN_READ, P.LOAN_CREATE,
      P.TIMESHEET_READ, P.TIMESHEET_CREATE, P.MISSION_READ, P.MISSION_ACCEPT, P.TRAINING_READ,
      P.TRAINING_REQUEST, P.REVIEW_READ, P.SKILL_READ, P.MEDICAL_READ, P.CONTRACT_READ, P.DEPENDENT_READ,
    ],
  },
  'hr.admin': {
    fullName: 'Clarisse Ngobassa',
    roles: ['HR_ADMIN#ORGANIZATION:org-1', 'EMPLOYEE#ORGANIZATION:org-1'],
    permissions: [
      P.EMPLOYEE_READ, P.EMPLOYEE_CREATE, P.EMPLOYEE_UPDATE, P.EMPLOYEE_SUSPEND, P.EMPLOYEE_TERMINATE,
      P.EMPLOYEE_REACTIVATE, P.DEPENDENT_READ, P.DEPENDENT_CREATE, P.CONTRACT_READ, P.CONTRACT_CREATE,
      P.CONTRACT_UPDATE, P.LEAVE_READ, P.LEAVE_CREATE, P.LEAVE_APPROVE, P.TIMESHEET_READ,
      P.TIMESHEET_VALIDATE, P.EXPENSE_READ, P.EXPENSE_MANAGE, P.LOAN_READ, P.LOAN_APPROVE, P.MISSION_READ,
      P.MISSION_CREATE, P.MISSION_MANAGE, P.RECRUITMENT_READ, P.RECRUITMENT_CREATE, P.RECRUITMENT_MANAGE,
      P.ONBOARDING_READ, P.ONBOARDING_MANAGE, P.TRAINING_READ, P.TRAINING_CREATE, P.TRAINING_MANAGE,
      P.BUDGET_READ, P.BUDGET_CREATE, P.REVIEW_READ, P.REVIEW_CREATE, P.REVIEW_MANAGE, P.SKILL_READ,
      P.SKILL_MANAGE, P.DECLARATION_READ, P.DECLARATION_MANAGE, P.KPI_READ, P.KPI_CREATE, P.MEDICAL_READ,
      P.MEDICAL_FITNESS, P.PAYROLL_READ,
    ],
  },
  'super.admin': {
    fullName: 'Jean-Paul Onana',
    roles: ['SUPER_ADMIN#TENANT'],
    permissions: [
      P.TENANT_ADMIN, P.ADMIN_USERS_READ, P.ADMIN_ROLES_READ, P.ADMIN_ROLES_ASSIGN, P.ADMIN_AUDIT_READ,
      P.ORGANIZATIONS_READ, P.EMPLOYEE_READ, P.CONTRACT_READ, P.LEAVE_READ, P.TIMESHEET_READ, P.EXPENSE_READ,
      P.LOAN_READ, P.MISSION_READ, P.RECRUITMENT_READ, P.TRAINING_READ, P.BUDGET_READ, P.REVIEW_READ,
      P.SKILL_READ, P.DECLARATION_READ, P.KPI_READ, P.PAYROLL_READ, P.ORGANIZATIONS_MANAGE,
    ],
  },
};

export function sessionFor(key: keyof typeof ACCOUNTS): MobileSession {
  const account = ACCOUNTS[key];
  const [firstName, ...rest] = account.fullName.split(' ');
  return {
    expiresAt: Math.floor(Date.now() / 1000) + 7200,
    user: {
      userId: `user-${key}`,
      actorId: `actor-${key}`,
      tenantId: 'tenant-1',
      email: `${key}@exemple.test`,
      firstName,
      lastName: rest.join(' '),
      fullName: account.fullName,
      roles: [...account.roles],
      permissions: [...account.permissions],
    },
    workspace: {
      tenantId: 'tenant-1',
      tenantName: 'Groupe Test',
      organizationId: 'org-1',
      organizationName: 'Societe Test',
      subscribedServices: ['HRM', 'PAYROLL'],
    },
  };
}
