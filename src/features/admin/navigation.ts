import { HRM_PERMISSIONS } from '@/shared/lib/permissions';

export type HrAdminModuleSpec = {
  id: string;
  priority: number;
  labelKey: string;
  icon: string;
  permission?: string;
  excludesCreateFlow?: boolean;
};

/**
 * HR Admin navigation modules ordered per Lot 5 priority (1 to 8).
 * Employee creation (UC-01) is intentionally excluded until further notice.
 */
export const HR_ADMIN_MODULES: readonly HrAdminModuleSpec[] = [
  { id: 'dashboard', priority: 1, labelKey: 'shell:nav.dashboard', icon: 'grid-outline' },
  {
    id: 'leaves',
    priority: 2,
    labelKey: 'shell:nav.leaves',
    icon: 'calendar-outline',
    permission: HRM_PERMISSIONS.LEAVE_APPROVE,
  },
  {
    id: 'employees',
    priority: 3,
    labelKey: 'shell:nav.employees',
    icon: 'people-outline',
    permission: HRM_PERMISSIONS.EMPLOYEE_READ,
    excludesCreateFlow: true,
  },
  {
    id: 'contracts',
    priority: 4,
    labelKey: 'shell:nav.contracts',
    icon: 'document-outline',
    permission: HRM_PERMISSIONS.CONTRACT_READ,
  },
  {
    id: 'timesheets',
    priority: 5,
    labelKey: 'shell:nav.time',
    icon: 'time-outline',
    permission: HRM_PERMISSIONS.TIMESHEET_READ,
  },
  {
    id: 'expenses',
    priority: 6,
    labelKey: 'shell:nav.expenses',
    icon: 'receipt-outline',
    permission: HRM_PERMISSIONS.EXPENSE_READ,
  },
  {
    id: 'loans',
    priority: 7,
    labelKey: 'shell:nav.loans',
    icon: 'cash-outline',
    permission: HRM_PERMISSIONS.LOAN_READ,
  },
  {
    id: 'missions',
    priority: 8,
    labelKey: 'shell:nav.missions',
    icon: 'map-outline',
    permission: HRM_PERMISSIONS.MISSION_READ,
  },
];
