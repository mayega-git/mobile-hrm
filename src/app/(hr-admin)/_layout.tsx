import { Redirect } from 'expo-router';

import { useEntitledMobileSpaces, useSession } from '@/features/auth';
import { RoleTabs } from '@/shared/resource/RoleTabs';

export default function HrAdminTabsLayout() {
  const { isAuthenticated } = useSession();
  const spaces = useEntitledMobileSpaces();

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }
  if (!spaces.includes('hr-admin')) {
    return <Redirect href="/(employee)" />;
  }

  return <RoleTabs space="hr-admin" />;
}
