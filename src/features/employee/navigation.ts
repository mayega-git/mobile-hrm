import { HRM_PERMISSIONS } from '@/shared/lib/permissions';

export type MobileNavItem = {
  id: string;
  labelKey: string;
  icon: string;
  permission?: string;
  readOnly?: boolean;
};

/**
 * Employee self-service navigation blueprint for Android.
 * Deliberately excludes employee directory (ecart E8) and defers attendance/notifications per audit decisions.
 */
export const EMPLOYEE_NAV_ITEMS: readonly MobileNavItem[] = [
  { id: 'dashboard', labelKey: 'shell:nav.myDashboard', icon: 'home-outline' },
  {
    id: 'leaves',
    labelKey: 'shell:nav.myLeaves',
    icon: 'calendar-outline',
    permission: HRM_PERMISSIONS.LEAVE_READ,
  },
  {
    id: 'loans',
    labelKey: 'shell:nav.myLoans',
    icon: 'cash-outline',
    permission: HRM_PERMISSIONS.LOAN_READ,
  },
  { id: 'payslips', labelKey: 'shell:nav.myPayslips', icon: 'document-text-outline' },
  {
    id: 'expenses',
    labelKey: 'shell:nav.myExpenses',
    icon: 'receipt-outline',
    permission: HRM_PERMISSIONS.EXPENSE_READ,
  },
  {
    id: 'timesheets',
    labelKey: 'shell:nav.myTime',
    icon: 'time-outline',
    permission: HRM_PERMISSIONS.TIMESHEET_READ,
  },
  {
    id: 'missions',
    labelKey: 'shell:nav.myMissions',
    icon: 'map-outline',
    permission: HRM_PERMISSIONS.MISSION_READ,
  },
  {
    id: 'trainings',
    labelKey: 'shell:nav.myTrainings',
    icon: 'school-outline',
    permission: HRM_PERMISSIONS.TRAINING_READ,
  },
  {
    id: 'reviews',
    labelKey: 'shell:nav.myReviews',
    icon: 'ribbon-outline',
    permission: HRM_PERMISSIONS.REVIEW_READ,
  },
  {
    id: 'skills',
    labelKey: 'shell:nav.mySkills',
    icon: 'sparkles-outline',
    permission: HRM_PERMISSIONS.SKILL_READ,
  },
  {
    id: 'medical',
    labelKey: 'shell:nav.myMedical',
    icon: 'medkit-outline',
    permission: HRM_PERMISSIONS.MEDICAL_READ,
    readOnly: true,
  },
  { id: 'onboarding', labelKey: 'shell:nav.onboarding', icon: 'checkbox-outline', readOnly: true },
  { id: 'profile', labelKey: 'shell:nav.myProfile', icon: 'person-outline' },
];
