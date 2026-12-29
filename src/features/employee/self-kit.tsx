import React from 'react';
import { RefreshControl, ScrollView } from 'react-native';

import { useSession } from '@/features/auth';
import { apiRequest } from '@/shared/api/client';
import { useActorHeaderActions } from '@/shared/hooks/use-actor-header-actions';
import { styles } from '@/shared/resource/components';
import type { RoleSlug } from '@/shared/lib/roles';
import { BrandHeader, ScreenFrame } from '@/shared/ui/Primitives';
import { colors } from '@/shared/ui/theme';

/** Sample screen in demonstration mode, real records otherwise. */
/** Frame shared by the role tabs: header, pull to refresh, account actions. */
export function RoleScreen({
  slug,
  testID,
  title,
  greeting,
  subtitle,
  reload,
  children,
}: {
  slug: RoleSlug;
  testID: string;
  title?: string;
  /** Titles the screen "Bonjour, <first name>". */
  greeting?: boolean;
  subtitle?: string;
  reload?: () => void;
  children: React.ReactNode;
}) {
  const { session } = useSession();
  const headerActions = useActorHeaderActions();
  const firstName = session?.user.fullName?.split(' ')[0] ?? '';

  return (
    <ScreenFrame testID={testID}>
      <BrandHeader
        initials={firstName[0] ?? '?'}
        title={greeting ? `Bonjour, ${firstName}`.trim() : title}
        subtitle={subtitle}
        {...headerActions}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          reload ? <RefreshControl refreshing={false} onRefresh={reload} tintColor={colors.primary} /> : undefined
        }>
        {children}
      </ScrollView>
    </ScreenFrame>
  );
}

/** KSM keys self-service records by employee id, which the session does not carry. */
export async function myEmployeeId(): Promise<string> {
  const data = await apiRequest<{ employee: { id: string } | null }>('/api/hrm/employee/me');
  if (!data.employee) throw new Error('Aucune fiche employé rattachée à ce compte.');
  return data.employee.id;
}
