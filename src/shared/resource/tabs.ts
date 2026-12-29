import type { RoleSlug } from '@/shared/lib/roles';
import type { IconName } from '@/shared/ui/Icon';

/**
 * One entry of a bottom bar: a web sidebar entry, or "Plus" (no `href`) for all the others.
 * `short` replaces a web label too long for one line of the bar.
 */
export type RoleTab = { name: string; icon: IconName; href?: string; label?: string; short?: string };

const tab = (name: string, href: string, label: string, icon: IconName, short?: string): RoleTab => ({ name, href, label, icon, short });
const home = (label: string) => tab('index', '/dashboard', label, 'home-outline', 'Accueil');
const MORE: RoleTab = { name: 'menu', icon: 'grid-outline' };

/** The four first screens of each role, in the order of the web sidebar. */
export const ROLE_TABS: Partial<Record<RoleSlug, RoleTab[]>> = {
  employee: [
    home('myDashboard'),
    tab('payslips', '/payslips', 'myPayslips', 'wallet-outline'),
    tab('leaves', '/leaves', 'myLeaves', 'calendar-outline'),
    tab('time', '/timesheets', 'myTime', 'time-outline', 'Temps'),
    MORE,
  ],
  manager: [
    home('dashboard'),
    tab('schedule', '/team-schedule', 'teamSchedule', 'people-outline', 'Planning'),
    tab('alerts', '/compliance-alerts', 'complianceAlerts', 'alert-circle-outline', 'Alertes'),
    tab('leaves', '/leaves', 'leaves', 'calendar-outline'),
    MORE,
  ],
  doctor: [
    home('dashboard'),
    tab('report', '/medical/report', 'medicalReport', 'document-text-outline', 'Rapport'),
    tab('visits', '/medical', 'medical', 'medkit-outline', 'Médical'),
    tab('convocations', '/medical/convocations', 'convocations', 'calendar-outline', 'Convoc.'),
    MORE,
  ],
  'hr-admin': [
    home('dashboard'),
    tab('employees', '/employees', 'employees', 'people-outline'),
    tab('leaves', '/leaves', 'leaves', 'calendar-outline'),
    tab('time', '/timesheets', 'time', 'time-outline', 'Temps'),
    MORE,
  ],
  'hr-director': [
    home('dashboard'),
    tab('kpi', '/kpi', 'kpi', 'pulse-outline'),
    tab('employees', '/employees', 'employees', 'people-outline'),
    tab('recruitment', '/recruitment', 'recruitment', 'person-add-outline', 'Recrut.'),
    MORE,
  ],
};

/** Screens of a role folder reached from "Plus" rather than from the bar. */
export const HIDDEN_TABS: Partial<Record<RoleSlug, string[]>> = { employee: ['profile'] };
