import { Redirect, Tabs } from 'expo-router';

import { useEntitledMobileSpaces, useSession } from '@/features/auth';
import { useTx } from '@/shared/i18n/tx';
import { tabIcon, useSharedTabScreenOptions } from '@/shared/ui/navigation-chrome';

export default function SystemAdminTabsLayout() {
  const { isAuthenticated } = useSession();
  const spaces = useEntitledMobileSpaces();
  const tabScreenOptions = useSharedTabScreenOptions();
  const tx = useTx();

  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  if (!spaces.includes('admin')) return <Redirect href="/(employee)" />;

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: tx('Accueil'), tabBarIcon: tabIcon('shield-outline') }} />
      <Tabs.Screen name="users" options={{ title: tx('Comptes'), tabBarIcon: tabIcon('people-outline') }} />
      <Tabs.Screen name="accounts" options={{ title: tx('Accès'), tabBarIcon: tabIcon('mail-outline') }} />
      <Tabs.Screen name="roles" options={{ title: tx('Rôles'), tabBarIcon: tabIcon('key-outline') }} />
      <Tabs.Screen name="more" options={{ title: tx('Plus'), tabBarIcon: tabIcon('settings-outline') }} />
    </Tabs>
  );
}
