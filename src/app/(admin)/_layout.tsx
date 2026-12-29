import { Redirect, Tabs } from 'expo-router';

import { useEntitledMobileSpaces, useSession } from '@/features/auth';
import { tabIcon, useSharedTabScreenOptions } from '@/shared/ui/navigation-chrome';

export default function SystemAdminTabsLayout() {
  const { isAuthenticated } = useSession();
  const spaces = useEntitledMobileSpaces();
  const tabScreenOptions = useSharedTabScreenOptions();

  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  if (!spaces.includes('admin')) return <Redirect href="/(employee)" />;

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Accueil', tabBarIcon: tabIcon('shield-outline') }} />
      <Tabs.Screen name="users" options={{ title: 'Utilisateurs', tabBarIcon: tabIcon('people-outline') }} />
      <Tabs.Screen name="accounts" options={{ title: 'Invitations', tabBarIcon: tabIcon('mail-outline') }} />
      <Tabs.Screen name="roles" options={{ title: 'Rôles', tabBarIcon: tabIcon('key-outline') }} />
      <Tabs.Screen name="more" options={{ title: 'Plus', tabBarIcon: tabIcon('settings-outline') }} />
    </Tabs>
  );
}
