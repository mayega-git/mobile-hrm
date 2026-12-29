import { Redirect } from 'expo-router';

import { useEntitledMobileSpaces, useSession } from '@/features/auth';
import { RoleTabs } from '@/shared/resource/RoleTabs';

export default function HrDirectorTabsLayout() {
  const { isAuthenticated } = useSession();
  const spaces = useEntitledMobileSpaces();

  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  if (!spaces.includes('hr-director')) return <Redirect href="/(employee)" />;

  return <RoleTabs space="hr-director" />;
}
