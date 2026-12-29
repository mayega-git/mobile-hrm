import { Redirect, Tabs } from 'expo-router';

import { useEntitledMobileSpaces, useSession } from '@/features/auth';
import { tabIcon, useSharedTabScreenOptions } from '@/shared/ui/navigation-chrome';

export default function HrAdminTabsLayout() {
  const { isAuthenticated } = useSession();
  const spaces = useEntitledMobileSpaces();
  const tabScreenOptions = useSharedTabScreenOptions();

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }
  if (!spaces.includes('hr-admin')) {
    return <Redirect href="/(employee)" />;
  }

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Tableau de bord', tabBarIcon: tabIcon('speedometer-outline') }} />
      <Tabs.Screen name="menu" options={{ title: 'Menu', tabBarIcon: tabIcon('grid-outline') }} />
    </Tabs>
  );
}
