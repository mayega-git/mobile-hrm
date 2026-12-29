import type { RoleSlug } from './roles';

/** Workspaces served by this application. */
export const APP_SPACES: readonly RoleSlug[] = ['admin', 'hr-admin', 'hr-director', 'manager', 'doctor', 'employee'];

/** Application that serves the other workspaces. */
export const SIBLING_APP_NAME = 'Yowyob Paie';
