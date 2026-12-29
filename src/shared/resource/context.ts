import { useCallback, useMemo } from 'react';

import { useSession } from '@/features/auth';
import { useTx } from '@/shared/i18n/tx';
import { hasPermission } from '@/shared/lib/permissions';

import { useResource } from './api';
import type { Ctx, Row } from './types';

export function useCtx(): Ctx {
  const { session } = useSession();
  const tx = useTx();
  const permissions = session?.user.permissions;
  const can = useCallback(
    (required?: string | readonly string[]) => !required || hasPermission(permissions, required),
    [permissions],
  );
  const { data } = useResource<Row[]>(can('hrm:employee:read') ? '/api/hrm/employees' : null);
  const agencies = useResource<Row[]>(can('hrm:budget:read') ? '/api/agencies' : null).data;
  const actorId = session?.user.actorId;
  const organizationId = session?.workspace?.organizationId;

  return useMemo(() => {
    const employees = Array.isArray(data) ? data : [];
    const label = (e: Row) => String(e.actorDisplayName ?? e.matricule ?? e.id);
    const names = new Map(employees.map((e) => [e.id, label(e)]));
    const agencyName = (id: string) => {
      const agency = (Array.isArray(agencies) ? agencies : []).find((a) => a.id === id);
      return String(agency?.name ?? agency?.shortName ?? agency?.code ?? tx('Agence'));
    };
    return {
      agencyName,
      tx,
      can,
      employees,
      employeeOptions: employees.map((e) => ({ value: String(e.id), label: label(e) })),
      nameOf: (id) => names.get(id as string) ?? '—',
      me: employees.find((e) => e.actorId === actorId),
      actorId,
      organizationId,
    };
  }, [data, agencies, can, actorId, organizationId, tx]);
}
