import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useEntitledMobileSpaces } from '@/features/auth';
import { useDataMode } from '@/shared/api/data-mode';
import { getRoleDisplayLabel, SPACE_HOME_ROUTES, type RoleSlug } from '@/shared/lib/roles';

/** Shared header navigation actions across all role workspaces (space switch + All Accounts in mock mode). */
export function useActorHeaderActions(currentSlug: RoleSlug) {
  const router = useRouter();
  const { i18n } = useTranslation();
  const { useMockData } = useDataMode();
  const spaces = useEntitledMobileSpaces();
  const nextSlug = spaces.find((slug) => slug !== currentSlug);
  const lang = i18n.language.startsWith('en') ? 'en' : 'fr';

  return {
    onOpenModules: () => router.push('/modules' as never),
    onOpenAccounts: useMockData ? () => router.push('/(auth)/accounts' as never) : undefined,
    accountsLabel: useMockData ? (lang === 'en' ? 'Accounts' : 'Comptes') : undefined,
    onSwitchWorkspace: nextSlug
      ? () => {
          const target = SPACE_HOME_ROUTES[nextSlug as keyof typeof SPACE_HOME_ROUTES];
          if (target) router.replace(target as never);
        }
      : undefined,
    switchLabel: nextSlug ? getRoleDisplayLabel(nextSlug, lang) : undefined,
  };
}
