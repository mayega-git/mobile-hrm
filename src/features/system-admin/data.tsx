import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useSession } from '@/features/auth';
import { apiRequest } from '@/shared/api/client';
import { useApiBaseUrl } from '@/shared/api/server';
import { formatDateTime } from '@/shared/lib/format';
import { hasPermission, HRM_PERMISSIONS } from '@/shared/lib/permissions';
import type { MobileSession } from '@/shared/types/auth';

/** What the system administrator screens read and change, straight from the server. */

export type InvitationRequest = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  requestedRoleCode: string | null;
  cnpsNumber: string;
  hireDate: string;
  status: 'PENDING_ADMIN_VALIDATION' | 'INVITED' | 'REJECTED' | 'CANCELLED';
};

export type Membership = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  matricule: string | null;
  status: 'PENDING' | 'ACTIVE' | 'REMOVED';
};

export type ManagementAccount = {
  userId: string;
  fullName: string;
  email: string;
  functionCode: string;
  functionNames: string[];
  status: string;
  forcePasswordChange: boolean;
  createdAt: string;
};

export type RoleCard = {
  roleId: string;
  code: string;
  name: string;
  description: string;
  multiple: boolean;
  permissions: string[];
  holders: { userId: string; fullName: string; email: string }[];
};

export type AuditEntry = { id: string; action: string; actor: string; createdAt: string };

export type ActionResult = { ok: true; message: string } | { ok: false; errorCode?: string; message: string };
/** Every action answers once the server has accepted or refused it. */
export type ActionOutcome = Promise<ActionResult>;

export type AdminBlock = 'employees' | 'invitations' | 'accounts' | 'roles' | 'audit';
const BLOCKS: AdminBlock[] = ['employees', 'invitations', 'accounts', 'roles', 'audit'];

type AdminData = {
  /** Blocks still waiting for their first answer: show a spinner, never a zero. */
  loading: AdminBlock[];
  /** Blocks whose request failed: say so instead of showing them empty. */
  failed: AdminBlock[];
  employeeCount: number;
  invitationRequests: InvitationRequest[];
  memberships: Membership[];
  managementAccounts: ManagementAccount[];
  roleAssignments: RoleCard[];
  auditLogs: AuditEntry[];
};

type AdminContext = AdminData & {
  initiateEmployeeInvitation: (input: Record<string, unknown>) => Promise<ActionResult>;
  approveAndInviteRequest: (requestId: string) => Promise<ActionResult>;
  rejectInvitationRequest: (requestId: string, reason?: string) => Promise<ActionResult>;
  resendMembershipInvitation: (membershipId: string) => Promise<ActionResult>;
  cancelMembershipInvitation: (membershipId: string) => Promise<ActionResult>;
  assignRoleToAccount: (roleId: string, userId: string) => Promise<ActionResult>;
  revokeRole: (roleId: string, userId: string) => Promise<ActionResult>;
  provisionDefaultRoles: () => Promise<ActionResult>;
  /** Reload every block. */
  refresh: () => Promise<void>;
};

const EMPTY: AdminData = {
  loading: [],
  failed: [],
  employeeCount: 0,
  invitationRequests: [],
  memberships: [],
  managementAccounts: [],
  roleAssignments: [],
  auditLogs: [],
};

type Row = Record<string, unknown>;

type Publish = (block: AdminBlock, part: Partial<AdminData>, failed: boolean) => void;

/** Each block is published as soon as it answers: the slowest one (the functions) no longer hides the rest. */
async function load(session: MobileSession, baseUrl: string, publish: Publish): Promise<void> {
  const perms = session.user.permissions;
  const isAdmin = hasPermission(perms, HRM_PERMISSIONS.TENANT_ADMIN);
  const canRoles = hasPermission(perms, HRM_PERMISSIONS.ADMIN_ROLES_READ) || isAdmin;
  const canAudit = hasPermission(perms, HRM_PERMISSIONS.ADMIN_AUDIT_READ);
  const allowed = isAdmin || canRoles || canAudit;

  // One refused or failing source leaves its own block empty, not the whole screen.
  const block = async <T,>(name: AdminBlock, permitted: boolean, path: string, fallback: T, map: (value: T) => Partial<AdminData>) => {
    let failed = false;
    const value = permitted
      ? await apiRequest<T>(path, { method: 'GET', baseUrl }).catch(() => {
          failed = true;
          return fallback;
        })
      : fallback;
    publish(name, map(value), failed);
  };

  await Promise.all([
    block<Row[]>('employees', allowed && hasPermission(perms, HRM_PERMISSIONS.EMPLOYEE_READ), '/api/hrm/employees', [], (rows) => ({
      employeeCount: rows.length,
    })),
    block<{ requests: InvitationRequest[]; memberships: Membership[] } | null>('invitations', isAdmin, '/api/admin/employees', null, (value) => ({
      invitationRequests: value?.requests ?? [],
      memberships: value?.memberships ?? [],
    })),
    block<Row[]>('accounts', canRoles, '/api/admin/management-accounts', [], (accounts) => ({
      managementAccounts: accounts.map((a) => {
        const functions = (a.functions as { code?: string; name?: string }[] | undefined) ?? [];
        return {
          userId: String(a.id),
          fullName: String(a.username ?? a.email ?? ''),
          email: String(a.email ?? ''),
          functionCode: functions[0]?.code ?? 'EMPLOYEE',
          functionNames: functions.map((f) => String(f.name ?? f.code ?? '')),
          status: String(a.status ?? ''),
          forcePasswordChange: Boolean(a.forcePasswordChange),
          createdAt: a.createdAt ? String(a.createdAt).slice(0, 10) : '',
        };
      }),
    })),
    block<{ functions: Row[] } | null>('roles', canRoles, '/api/admin/role-assignments', null, (roles) => ({
      roleAssignments: (roles?.functions ?? []).map((f) => ({
        roleId: String(f.roleId),
        code: String(f.code),
        name: String(f.roleName ?? f.code),
        description: String(f.code ?? ''),
        multiple: Boolean(f.multiple),
        permissions: ((f.permissions as unknown[]) ?? []).map(String),
        holders: ((f.holders as Row[]) ?? []).map((h) => ({
          userId: String(h.userId),
          fullName: String(h.username ?? h.email ?? ''),
          email: String(h.email ?? ''),
        })),
      })),
    })),
    block<Row[]>('audit', canAudit, '/api/admin/audit?limit=30', [], (audit) => ({
      auditLogs: audit.map((a, index) => ({
        id: String(a.id ?? index),
        action: String(a.summary ?? 'Action d’administration'),
        actor: String(a.actorName ?? 'Système'),
        createdAt: a.occurredAt ? formatDateTime(String(a.occurredAt)) : '',
      })),
    })),
  ]);
}

const Context = createContext<AdminContext | null>(null);

export function AdminDataProvider({ children }: { children: React.ReactNode }) {
  const apiBaseUrl = useApiBaseUrl();
  const { session } = useSession();
  const owner = session?.user.userId ?? '';
  // Kept with its owner so that one account never sees what another one loaded.
  const [loaded, setLoaded] = useState<{ owner: string; data: AdminData }>({ owner: '', data: EMPTY });
  const data = useMemo(() => (loaded.owner === owner ? loaded.data : { ...EMPTY, loading: BLOCKS }), [loaded, owner]);

  const refresh = useCallback(async () => {
    if (!session) return;
    const user = session.user.userId;
    await load(session, apiBaseUrl, (block, part, failed) =>
      setLoaded((previous) => {
        const base = previous.owner === user ? previous.data : { ...EMPTY, loading: BLOCKS };
        return { owner: user, data: { ...base, ...part, loading: base.loading.filter((b) => b !== block), failed: [...base.failed.filter((b) => b !== block), ...(failed ? [block] : [])] } };
      }),
    );
  }, [apiBaseUrl, session]);

  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);

  const value = useMemo<AdminContext>(() => {
    // The success message is shown only once the server has accepted.
    const send = async (path: string, method: 'POST' | 'DELETE', body: unknown, success: string): Promise<ActionResult> => {
      let warnings: string[] = [];
      try {
        const data = await apiRequest<{ warnings?: string[] } | null>(path, { method, baseUrl: apiBaseUrl, ...(body === undefined ? {} : { body }) });
        warnings = data?.warnings ?? [];
      } catch (error) {
        return {
          ok: false,
          errorCode: (error as { errorCode?: string }).errorCode ?? 'SERVER_ERROR',
          message: error instanceof Error ? error.message : 'Erreur inconnue.',
        };
      }
      await refresh();
      return { ok: true, message: [success, ...warnings].join(' ') };
    };
    return {
      ...data,
      refresh,
      initiateEmployeeInvitation: (input) => send('/api/hrm/employees', 'POST', input, 'Demande d’invitation envoyée.'),
      approveAndInviteRequest: (id) =>
        send(`/api/admin/employees/requests/${id}/approve`, 'POST', {}, 'Invitation envoyée et fiche employé créée.'),
      rejectInvitationRequest: (id, reason) =>
        send(`/api/admin/employees/requests/${id}/reject`, 'POST', { reason }, 'Demande refusée.'),
      resendMembershipInvitation: (id) =>
        send(`/api/admin/employees/${id}/resend-invitation`, 'POST', undefined, 'Invitation renvoyée par e-mail.'),
      cancelMembershipInvitation: (id) => send(`/api/admin/employees/${id}`, 'DELETE', undefined, 'Invitation annulée.'),
      assignRoleToAccount: (roleId, userId) =>
        send('/api/admin/role-assignments', 'POST', { roleId, userId }, 'Fonction attribuée.'),
      revokeRole: (roleId, userId) =>
        send('/api/admin/role-assignments', 'POST', { roleId, userId: null, revokeUserId: userId }, 'Fonction libérée.'),
      provisionDefaultRoles: () => send('/api/admin/roles/defaults', 'POST', {}, 'Rôles par défaut provisionnés.'),
    };
  }, [apiBaseUrl, data, refresh]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAdminData(): AdminContext {
  const value = useContext(Context);
  if (!value) throw new Error('useAdminData must be used inside AdminDataProvider');
  return value;
}
