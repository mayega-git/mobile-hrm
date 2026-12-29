import { Tabs } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';

import { useSession } from '@/features/auth';
import { hasPermission } from '@/shared/lib/permissions';
import type { RoleSlug } from '@/shared/lib/roles';
import { tabIcon, useSharedTabScreenOptions } from '@/shared/ui/navigation-chrome';

import { MENUS } from './menu';
import { HIDDEN_TABS, ROLE_TABS } from './tabs';

/** The bottom bar of one space. An entry the account may not read is not shown, as on the web. */
export function RoleTabs({ space }: { space: RoleSlug }) {
  const { t } = useTranslation('shell');
  const { session } = useSession();
  const screenOptions = useSharedTabScreenOptions();
  const entries = MENUS[space]!.flatMap((s) => s.items);
  const allowed = (href?: string) => {
    const permission = entries.find((entry) => entry.href === href)?.permission;
    return !permission || hasPermission(session?.user.permissions, permission);
  };

  return (
    <Tabs screenOptions={screenOptions}>
      {ROLE_TABS[space]!.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.href ? (tab.short ?? t(`nav.${tab.label}`)) : 'Plus',
            tabBarIcon: tabIcon(tab.icon),
            ...(allowed(tab.href) ? {} : { href: null }),
          }}
        />
      ))}
      {(HIDDEN_TABS[space] ?? []).map((name) => (
        <Tabs.Screen key={name} name={name} options={{ href: null }} />
      ))}
    </Tabs>
  );
}
