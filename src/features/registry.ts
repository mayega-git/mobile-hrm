import { DOCTOR_ROUTES } from '@/features/doctor/routes';
import { EMPLOYEE_RESOURCES, EMPLOYEE_ROUTES } from '@/features/employee/resources';
import { HR_RESOURCES, HR_ROUTES } from '@/features/hr';
import { MANAGER_ROUTES } from '@/features/manager/routes';
import { ROLE_TABS } from '@/shared/resource/tabs';
import type { RoleSlug } from '@/shared/lib/roles';
import type { ResourceSpec } from '@/shared/resource/types';

/** Every module spec, and the `href -> route` overrides of each space. */
const RESOURCES: readonly ResourceSpec[] = [...HR_RESOURCES, ...EMPLOYEE_RESOURCES];
const ROUTES: Partial<Record<RoleSlug, Record<string, string>>> = {
  'hr-admin': { ...HR_ROUTES, '/dashboard': '/(hr-admin)', '/payroll': '/r/payroll-app' },
  'hr-director': { ...HR_ROUTES, '/dashboard': '/(hr-director)' },
  employee: EMPLOYEE_ROUTES,
  manager: MANAGER_ROUTES,
  doctor: DOCTOR_ROUTES,
};

export const findResource = (key: string) => RESOURCES.find((r) => r.key === key);
export const routeFor = (slug: RoleSlug, href: string) => {
  const tab = ROLE_TABS[slug]?.find((entry) => entry.href === href);
  if (tab) return tab.name === 'index' ? `/(${slug})` : `/(${slug})/${tab.name}`;
  return ROUTES[slug]?.[href] ?? `/r${href}`;
};
