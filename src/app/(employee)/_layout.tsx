import { Redirect } from 'expo-router';

import { useEntitledMobileSpaces, useSession } from '@/features/auth';
import { RoleTabs } from '@/shared/resource/RoleTabs';

export default function EmployeeTabsLayout() {
  const { isAuthenticated } = useSession();
  const spaces = useEntitledMobileSpaces();

  if (!isAuthenticated || !spaces.includes('employee')) {
    return <Redirect href="/(auth)/login" />;
  }

  return <RoleTabs space="employee" />;
}
