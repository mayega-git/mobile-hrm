import type { RoleSlug } from '@/shared/lib/roles';

export interface ModuleDefinition {
  key: string;
  title: string;
  endpoint: string;
  permission: string;
  spaces: readonly RoleSlug[];
}

/** Read-only listings for the web features that have no dedicated mobile screen. */
export const MODULES: readonly ModuleDefinition[] = [
  { key: 'directory', title: 'Annuaire', endpoint: '/api/hrm/employees', permission: 'hrm:employee:read', spaces: ['employee', 'hr-admin', 'hr-director', 'doctor', 'manager', 'admin'] },
  { key: 'contracts', title: 'Contrats', endpoint: '/api/hrm/contracts', permission: 'hrm:contract:read', spaces: ['employee', 'hr-admin', 'hr-director', 'doctor', 'admin'] },
  { key: 'medical', title: 'Visites médicales', endpoint: '/api/hrm/medical/visits', permission: 'hrm:medical:read', spaces: ['hr-admin', 'doctor'] },
  { key: 'skills', title: 'Compétences', endpoint: '/api/hrm/skills', permission: 'hrm:skill:read', spaces: ['employee', 'hr-admin', 'hr-director', 'admin'] },
  { key: 'recruitment', title: 'Offres d’emploi', endpoint: '/api/hrm/job-offers', permission: 'hrm:recruitment:read', spaces: ['hr-admin', 'hr-director', 'manager', 'admin'] },
  { key: 'trainings', title: 'Formations', endpoint: '/api/hrm/trainings', permission: 'hrm:training:read', spaces: ['employee', 'hr-admin', 'hr-director', 'admin'] },
  { key: 'reviews', title: 'Évaluations', endpoint: '/api/hrm/reviews', permission: 'hrm:review:read', spaces: ['hr-admin', 'hr-director', 'manager', 'admin'] },
  { key: 'declarations', title: 'Déclarations', endpoint: '/api/hrm/declarations', permission: 'hrm:declaration:read', spaces: ['hr-admin', 'hr-director', 'admin'] },
  { key: 'kpi', title: 'Indicateurs et analyses', endpoint: '/api/hrm/kpi', permission: 'hrm:kpi:read', spaces: ['admin'] },
  { key: 'leaves', title: 'Congés', endpoint: '/api/hrm/leaves', permission: 'hrm:leave:read', spaces: ['admin'] },
  { key: 'timesheets', title: 'Feuilles de temps', endpoint: '/api/hrm/timesheets', permission: 'hrm:timesheet:read', spaces: ['admin'] },
  { key: 'missions', title: 'Ordres de mission', endpoint: '/api/hrm/mission-orders', permission: 'hrm:mission:read', spaces: ['admin'] },
  { key: 'loans', title: 'Prêts et avances', endpoint: '/api/hrm/loans', permission: 'hrm:loan:read', spaces: ['admin'] },
  { key: 'expenses', title: 'Notes de frais', endpoint: '/api/hrm/expenses', permission: 'hrm:expense:read', spaces: ['admin'] },
  { key: 'budgets', title: 'Budgets de formation', endpoint: '/api/hrm/training-budgets', permission: 'hrm:budget:read', spaces: ['admin'] },
];
