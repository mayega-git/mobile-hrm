import { Redirect } from 'expo-router';

import { useEntitledMobileSpaces, useSession } from '@/features/auth';
import { RoleTabs } from '@/shared/resource/RoleTabs';

export default function DoctorTabsLayout() {
  const { isAuthenticated } = useSession();
  const spaces = useEntitledMobileSpaces();

  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  if (!spaces.includes('doctor')) return <Redirect href="/(employee)" />;

  return <RoleTabs space="doctor" />;
}
