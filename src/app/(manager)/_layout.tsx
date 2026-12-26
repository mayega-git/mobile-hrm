import { Redirect, Tabs } from 'expo-router';

import { useEntitledMobileSpaces, useSession } from '@/features/auth';
import { tabIcon, useSharedTabScreenOptions } from '@/shared/ui/navigation-chrome';

export default function ManagerTabsLayout() {
  const { isAuthenticated } = useSession();
  const spaces = useEntitledMobileSpaces();
  const tabScreenOptions = useSharedTabScreenOptions();

  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  if (!spaces.includes('manager')) return <Redirect href="/(employee)" />;

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Équipe', tabBarIcon: tabIcon('people-outline') }} />
      <Tabs.Screen name="schedule" options={{ title: 'Planning', tabBarIcon: tabIcon('calendar-outline') }} />
      <Tabs.Screen name="alerts" options={{ title: 'Alertes', tabBarIcon: tabIcon('alert-circle-outline') }} />
      <Tabs.Screen name="operations" options={{ title: 'Operations', tabBarIcon: tabIcon('checkmark-done-outline') }} />
    </Tabs>
  );
}
