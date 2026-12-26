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
      <Tabs.Screen
        name="index"
        options={{ title: "Aujourd'hui", tabBarIcon: tabIcon('checkmark-done-outline') }}
      />
      <Tabs.Screen
        name="team"
        options={{ title: 'Équipe', tabBarIcon: tabIcon('people-outline') }}
      />
      <Tabs.Screen
        name="requests"
        options={{ title: 'Demandes', tabBarIcon: tabIcon('albums-outline') }}
      />
      <Tabs.Screen
        name="more"
        options={{ title: 'Plus', tabBarIcon: tabIcon('grid-outline') }}
      />
    </Tabs>
  );
}
