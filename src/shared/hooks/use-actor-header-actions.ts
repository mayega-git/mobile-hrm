import { useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';

import { useEntitledMobileSpaces } from '@/features/auth';
import { getRoleDisplayLabel, SPACE_HOME_ROUTES, type RoleSlug } from '@/shared/lib/roles';
import { HeaderTools } from '@/shared/ui/HeaderTools';

/** Shared header navigation actions across all role workspaces (tools, modules, space switch). */
export function useActorHeaderActions(currentSlug: RoleSlug) {
  const router = useRouter();
  const { i18n } = useTranslation();
  const spaces = useEntitledMobileSpaces();
  const nextSlug = spaces.find((slug) => slug !== currentSlug);
  const lang = i18n.language.startsWith('en') ? 'en' : 'fr';

  return {
    rightAction: React.createElement(HeaderTools),
    onOpenModules: () => router.push('/modules' as never),
    onSwitchWorkspace: nextSlug
      ? () => {
          const target = SPACE_HOME_ROUTES[nextSlug as keyof typeof SPACE_HOME_ROUTES];
          if (target) router.replace(target as never);
        }
      : undefined,
    switchLabel: nextSlug ? getRoleDisplayLabel(nextSlug, lang) : undefined,
  };
}
