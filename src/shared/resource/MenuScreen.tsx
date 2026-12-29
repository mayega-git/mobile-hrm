import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useEntitledMobileSpaces, useSession } from '@/features/auth';
import { ModulesScreen } from '@/features/modules/ModuleScreens';
import { routeFor } from '@/features/registry';
import { hasPermission } from '@/shared/lib/permissions';
import type { RoleSlug } from '@/shared/lib/roles';
import { Text } from '@/shared/ui/Text';

import { AccountFooter, SpaceSwitch } from './account';
import { Line, Screen, styles } from './components';
import { MENUS } from './menu';
import { ROLE_TABS } from './tabs';

/** The web sidebar of one space. Without `space`, the first one of the account that has a menu. */
export function MenuScreen({ space }: { space?: RoleSlug }) {
  const spaces = useEntitledMobileSpaces() as RoleSlug[];
  const current = space ?? spaces.find((s) => MENUS[s]);
  // The system administrator keeps the consultation list.
  return current ? <Menu space={current} tab={Boolean(space)} /> : <ModulesScreen />;
}

function Menu({ space, tab }: { space: RoleSlug; tab: boolean }) {
  const { t } = useTranslation('shell');
  const { session } = useSession();
  const permissions = session?.user.permissions;
  // Under "Plus", the entries already in the bottom bar are not repeated.
  const inBar = new Set(tab ? ROLE_TABS[space]?.map((entry) => entry.href) : []);

  return (
    <Screen title={tab ? 'Plus' : 'Menu'} testID="menu-screen" root={tab}>
      <SpaceSwitch space={space} />
      {MENUS[space]!.map(({ section, items }) => {
        const visible = items.filter((i) => !inBar.has(i.href) && (!i.permission || hasPermission(permissions, i.permission)));
        return visible.length === 0 ? null : (
          <View key={section} style={styles.gap}>
            <Text style={styles.muted}>{t(`sections.${section}`)}</Text>
            {visible.map((i) => (
              <Line key={i.href} testID={`menu-${i.href}`} title={t(`nav.${i.label}`)} onPress={() => router.push(routeFor(space, i.href) as never)} />
            ))}
          </View>
        );
      })}
      <AccountFooter space={space} />
    </Screen>
  );
}
