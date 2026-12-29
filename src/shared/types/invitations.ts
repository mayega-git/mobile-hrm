/** Business roles an employee invitation may request, as accepted by the server. */
export const ALLOWED_INVITE_BUSINESS_ROLES = [
  'EMPLOYEE_ONLY',
  'MANAGER',
  'HR_ADMIN',
  'HR_DIRECTOR',
  'PAYROLL_MANAGER',
] as const;

export type InviteRequestedRole = (typeof ALLOWED_INVITE_BUSINESS_ROLES)[number];
