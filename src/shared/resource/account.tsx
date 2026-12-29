import { router, type Href } from 'expo-router';
import React from 'react';

import { useEntitledMobileSpaces, useSession } from '@/features/auth';
import { logoutFromBff } from '@/shared/api/auth-api';
import { useServer } from '@/shared/api/server';
import { useWebMessages } from '@/shared/i18n/useWebMessages';
import { SPACE_HOME_ROUTES, type RoleSlug } from '@/shared/lib/roles';
import { PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

import { styles } from './components';

/** Top of the web sidebar: the other spaces of the account. */
export function SpaceSwitch({ space }: { space: RoleSlug }) {
  const say = useWebMessages('shell');
  const others = (useEntitledMobileSpaces() as RoleSlug[]).filter((slug) => slug !== space);
  return (
    <>
      {others.map((slug) => (
        <PrimaryButton
          key={slug}
          testID={`switch-${slug}`}
          icon="swap-horizontal"
          variant="outline"
          label={say(`workspaces.${slug}`)}
          onPress={() => router.replace(SPACE_HOME_ROUTES[slug as keyof typeof SPACE_HOME_ROUTES] as Href)}
        />
      ))}
    </>
  );
}

/** Foot of the web sidebar: who is signed in, and the way out. */
export function AccountFooter({ space, testID = 'sign-out' }: { space: RoleSlug; testID?: string }) {
  const say = useWebMessages('shell');
  const { session, setSession } = useSession();
  const { apiBaseUrl } = useServer();
  return (
    <WhiteCard style={styles.gap}>
      <Text style={styles.title}>{session?.user.fullName}</Text>
      <Text style={styles.muted}>{say(`workspaces.${space}`)}</Text>
      <PrimaryButton
        testID={testID}
        label={say('topbar.logout')}
        icon="log-out-outline"
        variant="dangerSoft"
        onPress={() => {
          void logoutFromBff(apiBaseUrl);
          setSession(null);
          router.replace('/(auth)/login');
        }}
      />
    </WhiteCard>
  );
}
