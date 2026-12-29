import { Redirect, Tabs } from 'expo-router';

import { useEntitledMobileSpaces, useSession } from '@/features/auth';
import { tabIcon, useSharedTabScreenOptions } from '@/shared/ui/navigation-chrome';

export default function DoctorTabsLayout() {
  const { isAuthenticated } = useSession();
  const spaces = useEntitledMobileSpaces();
  const tabScreenOptions = useSharedTabScreenOptions();

  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  if (!spaces.includes('doctor')) return <Redirect href="/(employee)" />;

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Cockpit', tabBarIcon: tabIcon('pulse-outline') }} />
      <Tabs.Screen name="visits" options={{ title: 'Visites', tabBarIcon: tabIcon('medkit-outline') }} />
      <Tabs.Screen name="convocations" options={{ title: 'Convoc.', tabBarIcon: tabIcon('calendar-outline') }} />
      <Tabs.Screen name="report" options={{ title: 'Rapport', tabBarIcon: tabIcon('document-text-outline') }} />
    </Tabs>
  );
}
