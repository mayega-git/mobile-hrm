import type { RoleSlug } from '@/shared/lib/roles';

/** Same entries, order and permissions as hrm-frontend/src/shared/lib/sidebar.ts (see the parity test). */
export type MenuItem = { href: string; label: string; permission?: string };
export type MenuSection = { section: string; items: MenuItem[] };

const item = (href: string, label: string, permission?: string): MenuItem => ({ href, label, permission });
const section = (name: string, ...items: MenuItem[]): MenuSection => ({ section: name, items });

const PILOTAGE = section(
  'pilotage',
  item('/dashboard', 'dashboard'),
  item('/analytics', 'analytics', 'hrm:kpi:read'),
  item('/kpi', 'kpi', 'hrm:kpi:read'),
);
const PERSONNEL = section(
  'personnel',
  item('/employees', 'employees', 'hrm:employee:read'),
  item('/contracts', 'contracts', 'hrm:contract:read'),
  item('/skills', 'skills', 'hrm:skill:read'),
  item('/recruitment', 'recruitment', 'hrm:recruitment:read'),
  item('/recruitment/onboarding', 'onboarding', 'hrm:onboarding:read'),
);
const DEVELOPMENT = section(
  'development',
  item('/reviews', 'reviews', 'hrm:review:read'),
  item('/trainings', 'trainings', 'hrm:training:read'),
  item('/training-budgets', 'budget', 'hrm:budget:read'),
);
const PAYROLL = section('payroll', item('/payroll', 'payroll', 'hrm:payroll:read'));

export const MENUS: Partial<Record<RoleSlug, MenuSection[]>> = {
  'hr-admin': [
    PILOTAGE,
    PERSONNEL,
    section(
      'activity',
      item('/leaves', 'leaves', 'hrm:leave:read'),
      item('/timesheets', 'time', 'hrm:timesheet:read'),
      item('/mission-orders', 'missions', 'hrm:mission:read'),
    ),
    section('compensation', item('/loans', 'loans', 'hrm:loan:read'), item('/expenses', 'expenses', 'hrm:expense:read')),
    DEVELOPMENT,
    section('compliance', item('/medical', 'medical', 'hrm:medical:read'), item('/declarations', 'declarations', 'hrm:declaration:read')),
    PAYROLL,
  ],
  'hr-director': [
    PILOTAGE,
    PERSONNEL,
    DEVELOPMENT,
    section('compliance', item('/declarations', 'declarations', 'hrm:declaration:read')),
    PAYROLL,
  ],
  manager: [
    section('pilotage', item('/dashboard', 'dashboard')),
    section('team', item('/team-schedule', 'teamSchedule', 'hrm:leave:read'), item('/compliance-alerts', 'complianceAlerts', 'hrm:contract:read')),
    section(
      'operations',
      item('/leaves', 'leaves', 'hrm:leave:approve'),
      item('/timesheets', 'time', 'hrm:timesheet:validate'),
      item('/expenses', 'expenses', 'hrm:expense:manage'),
      item('/mission-orders', 'missions', 'hrm:mission:manage'),
      item('/reviews', 'reviews', 'hrm:review:manage'),
      item('/recruitment', 'recruitment', 'hrm:recruitment:manage'),
    ),
  ],
  doctor: [
    section('pilotage', item('/dashboard', 'dashboard'), item('/medical/report', 'medicalReport', 'hrm:medical:read')),
    section(
      'health',
      item('/medical', 'medical', 'hrm:medical:read'),
      item('/medical/convocations', 'convocations', 'hrm:medical:read'),
      item('/medical/visits/new', 'newVisit', 'hrm:medical:create'),
      item('/medical/certificates/new', 'newCertificate', 'hrm:medical:create'),
      item('/employees', 'directory', 'hrm:employee:read'),
    ),
  ],
  employee: [
    section('personal', item('/dashboard', 'myDashboard'), item('/profile', 'myProfile')),
    section('compensation', item('/payslips', 'myPayslips'), item('/expenses', 'myExpenses', 'hrm:expense:read'), item('/loans', 'myLoans', 'hrm:loan:read')),
    section(
      'activity',
      item('/leaves', 'myLeaves', 'hrm:leave:read'),
      item('/timesheets', 'myTime', 'hrm:timesheet:read'),
      item('/mission-orders', 'myMissions', 'hrm:mission:read'),
      item('/medical', 'myMedical', 'hrm:medical:read'),
    ),
    section('development', item('/trainings', 'myTrainings', 'hrm:training:read'), item('/reviews', 'myReviews', 'hrm:review:read'), item('/skills', 'mySkills', 'hrm:skill:read')),
  ],
};
