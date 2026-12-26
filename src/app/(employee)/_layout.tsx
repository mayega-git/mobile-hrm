import { Redirect, Tabs } from 'expo-router';

import { useEntitledMobileSpaces, useSession } from '@/features/auth';
import { tabIcon, useSharedTabScreenOptions } from '@/shared/ui/navigation-chrome';

export default function EmployeeTabsLayout() {
  const { isAuthenticated } = useSession();
  const spaces = useEntitledMobileSpaces();
  const tabScreenOptions = useSharedTabScreenOptions();

  if (!isAuthenticated || !spaces.includes('employee')) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Accueil', tabBarIcon: tabIcon('home-outline') }} />
      <Tabs.Screen
        name="leaves"
        options={{ title: 'Congés', tabBarIcon: tabIcon('calendar-outline') }}
      />
      <Tabs.Screen
        name="payslips"
        options={{ title: 'Paie', tabBarIcon: tabIcon('wallet-outline') }}
      />
      <Tabs.Screen
        name="activity"
        options={{ title: 'Activité', tabBarIcon: tabIcon('pulse-outline') }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profil', tabBarIcon: tabIcon('person-outline') }}
      />
    </Tabs>
  );
}
