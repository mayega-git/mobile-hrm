import { Redirect, Tabs } from 'expo-router';

import { useEntitledMobileSpaces, useSession } from '@/features/auth';
import { tabIcon, useSharedTabScreenOptions } from '@/shared/ui/navigation-chrome';

export default function HrDirectorTabsLayout() {
  const { isAuthenticated } = useSession();
  const spaces = useEntitledMobileSpaces();
  const tabScreenOptions = useSharedTabScreenOptions();

  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  if (!spaces.includes('hr-director')) return <Redirect href="/(employee)" />;

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Pilotage', tabBarIcon: tabIcon('speedometer-outline') }} />
      <Tabs.Screen name="talents" options={{ title: 'Talents', tabBarIcon: tabIcon('people-outline') }} />
      <Tabs.Screen name="development" options={{ title: 'Formations', tabBarIcon: tabIcon('school-outline') }} />
      <Tabs.Screen name="compliance" options={{ title: 'Conformite', tabBarIcon: tabIcon('shield-checkmark-outline') }} />
    </Tabs>
  );
}
