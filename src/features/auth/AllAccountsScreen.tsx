import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { useDataMode } from '@/shared/api/data-mode';
import { getRoleDisplayLabel } from '@/shared/lib/roles';
import {
  buildDemoSessionForAccount,
  DEMO_ACCOUNTS_REGISTRY,
  resolveAccountSpaces,
  type DemoAccountCategory,
  type DemoAccountDescriptor,
} from '@/shared/mock/all-actors-registry';
import { Badge } from '@/shared/ui/Badge';
import { DataModeSwitchCard } from '@/shared/ui/DataModeSwitchCard';
import {
  BrandHeader,
  HeroDarkCard,
  InfoRow,
  InitialAvatar,
  PillTabs,
  PrimaryButton,
  ScreenFrame,
  SheetModal,
  WhiteCard,
} from '@/shared/ui/Primitives';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

import { useSession } from './session-context';
import { Icon } from '@/shared/ui/Icon';
import { Text, TextInput } from '@/shared/ui/Text';

export function AllAccountsScreen() {
  const { t, i18n } = useTranslation('mobile');
  const lang = i18n.language.startsWith('en') ? 'en' : 'fr';
  const { useMockData } = useDataMode();
  const { session, setSession } = useSession();
  const router = useRouter();

  const [category, setCategory] = useState<DemoAccountCategory>('ALL');
  const [search, setSearch] = useState('');
  const [inspected, setInspected] = useState<DemoAccountDescriptor | null>(null);

  const filtered = useMemo(() => {
    if (!useMockData) return [];
    const q = search.trim().toLowerCase();
    return DEMO_ACCOUNTS_REGISTRY.filter((acc) => {
      const catOk = category === 'ALL' || acc.category === category;
      const textOk =
        !q ||
        acc.fullName.toLowerCase().includes(q) ||
        acc.username.toLowerCase().includes(q) ||
        acc.title.toLowerCase().includes(q) ||
        acc.badgeText.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [category, search, useMockData]);

  if (!useMockData) {
    return (
      <ScreenFrame testID="all-accounts-disabled-screen">
        <BrandHeader title={t('accounts.title')} onBack={() => router.back()} />
        <View style={styles.listContent}>
          <DataModeSwitchCard redirectOnDisableMock={false} />
          <WhiteCard style={styles.accountCard}>
            <Text style={styles.accountName}>Mode serveur réel actif</Text>
            <Text style={styles.highlights}>
              Les comptes de demonstration sont masques lorsque les données mock sont desactivees.
              Connectez-vous avec un compte réel sur l ecran de connexion.
            </Text>
            <PrimaryButton
              label="Aller a la connexion reelle"
              icon="log-in-outline"
              onPress={() => router.replace('/(auth)/login' as never)}
            />
          </WhiteCard>
        </View>
      </ScreenFrame>
    );
  }

  const enterAccount = (acc: DemoAccountDescriptor) => {
    const nextSession = buildDemoSessionForAccount(acc.key);
    setSession(nextSession);
    router.replace('/');
  };

  return (
    <ScreenFrame testID="all-accounts-screen">
      <BrandHeader
        title={t('accounts.title')}
        subtitle={t('accounts.subtitle')}
        onBack={() => router.back()}
        badgeText={`${DEMO_ACCOUNTS_REGISTRY.length} rôles`}
      />

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.key}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.headerStack}>
            <HeroDarkCard>
              <View style={styles.heroTop}>
                <View style={styles.flexOne}>
                  <Text style={styles.heroOverline}>MATRICE KSM & PAIE</Text>
                  <Text style={styles.heroHeadline}>10 acteurs réels</Text>
                </View>
                <Badge label="Mock 1:1 Web" tone="orange" />
              </View>
              <Text style={styles.heroBody}>{t('accounts.singleHolderRule')}</Text>
              <View style={styles.heroActionRow}>
                <PrimaryButton
                  testID="accounts-to-invite-btn"
                  label={t('auth.acceptInvitation')}
                  icon="mail-open-outline"
                  variant="secondary"
                  onPress={() => router.push('/(auth)/invitation-accept' as never)}
                />
              </View>
            </HeroDarkCard>

            <View style={styles.searchWrap}>
              <Icon name="search-outline" size={18} color={colors.textTertiary} />
              <TextInput
                testID="accounts-search-input"
                value={search}
                onChangeText={setSearch}
                placeholder="Rechercher un compte, un rôle..."
                placeholderTextColor={colors.textTertiary}
                style={styles.searchInput}
              />
            </View>

            <PillTabs
              value={category}
              onChange={setCategory}
              options={[
                { id: 'ALL', label: 'Tous', count: DEMO_ACCOUNTS_REGISTRY.length },
                {
                  id: 'OPERATIONAL',
                  label: 'Ressources Humaines & Équipe',
                  count: DEMO_ACCOUNTS_REGISTRY.filter((a) => a.category === 'OPERATIONAL').length,
                },
                {
                  id: 'PAYROLL',
                  label: 'Paie & Finance',
                  count: DEMO_ACCOUNTS_REGISTRY.filter((a) => a.category === 'PAYROLL').length,
                },
                {
                  id: 'ADMIN',
                  label: 'Système',
                  count: DEMO_ACCOUNTS_REGISTRY.filter((a) => a.category === 'ADMIN').length,
                },
              ]}
            />
          </View>
        }
        renderItem={({ item }) => {
          const spaces = resolveAccountSpaces(item);
          const isCurrent = session?.user.email === item.email;
          const isStandalone = !item.subscribedServices.includes('HRM');
          return (
            <WhiteCard style={[styles.accountCard, isCurrent && styles.activeBorder]}>
              <View style={styles.cardTop}>
                <InitialAvatar initials={item.initials} tone={item.avatarTone} />
                <View style={styles.flexOne}>
                  <View style={styles.nameRow}>
                    <Text style={styles.accountName}>{item.fullName}</Text>
                    {isCurrent ? <Badge label="Actif" tone="success" /> : null}
                  </View>
                  <Text style={styles.accountMeta}>{item.title}</Text>
                </View>
                <Badge label={item.badgeText} tone="orange" />
              </View>

              <Text style={styles.highlights}>{item.highlights}</Text>

              <View style={styles.metaChips}>
                <Badge
                  label={isStandalone ? `${item.organizationName} (Paie seule)` : item.organizationName}
                  tone={isStandalone ? 'info' : 'gray'}
                />
                <Badge label={`${item.permissions.length} permissions`} tone="teal" />
                {spaces.allSlugs.length > 1 ? (
                  <Badge
                    label={`Espaces : ${spaces.allSlugs.map((s) => getRoleDisplayLabel(s, lang)).join(' / ')}`}
                    tone="violet"
                  />
                ) : null}
              </View>

              <View style={styles.actionsRow}>
                <View style={styles.flexOne}>
                  <PrimaryButton
                    testID={`enter-account-${item.key}`}
                    label={t('accounts.enterSpace')}
                    icon="arrow-forward-outline"
                    onPress={() => enterAccount(item)}
                  />
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setInspected(item)}
                  style={styles.inspectBtn}>
                  <Icon name="shield-checkmark-outline" size={18} color={colors.textPrimary} />
                </Pressable>
              </View>
            </WhiteCard>
          );
        }}
        ListFooterComponent={
          <WhiteCard style={styles.dormantCard}>
            <View style={styles.cardTop}>
              <Badge label="Dormant" tone="gray" />
              <Text style={styles.dormantTitle}>Contrôleur de gestion des Ressources Humaines</Text>
            </View>
            <Text style={styles.dormantBody}>{t('accounts.dormantNote')}</Text>
          </WhiteCard>
        }
      />

      <SheetModal
        visible={inspected !== null}
        title={inspected ? `${inspected.fullName} · ${inspected.badgeText}` : ''}
        onClose={() => setInspected(null)}>
        {inspected ? (
          <View style={styles.modalStack}>
            <InfoRow icon="briefcase-outline" label="Poste" value={inspected.title} />
            <InfoRow icon="mail-outline" label="Email" value={inspected.email} />
            <InfoRow icon="business-outline" label="Organisation" value={inspected.organizationName} />
            <InfoRow
              icon="layers-outline"
              label="Services souscrits"
              value={inspected.subscribedServices.join(', ')}
            />
            <InfoRow
              icon="key-outline"
              label="Rôles attribues"
              value={inspected.roleCodes.map((c) => getRoleDisplayLabel(c, lang)).join(' , ')}
            />
            <Text style={styles.permSectionTitle}>
              Permissions accordees ({inspected.permissions.length})
            </Text>
            <View style={styles.permWrap}>
              {inspected.permissions.map((perm) => (
                <View key={perm} style={styles.permChip}>
                  <Text style={styles.permText}>{perm}</Text>
                </View>
              ))}
            </View>
            <PrimaryButton
              label={t('accounts.enterSpace')}
              icon="log-in-outline"
              onPress={() => {
                const target = inspected;
                setInspected(null);
                enterAccount(target);
              }}
            />
          </View>
        ) : null}
      </SheetModal>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  headerStack: {
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroOverline: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.primary,
  },
  heroHeadline: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primaryText,
    marginTop: 2,
  },
  heroBody: {
    fontSize: 13,
    lineHeight: 19,
    color: '#D5CBC0',
  },
  heroActionRow: {
    marginTop: spacing.xs,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: TOUCH_TARGET_MIN,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
  },
  accountCard: {
    gap: spacing.sm,
  },
  activeBorder: {
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flexOne: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  accountName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  accountMeta: {
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  highlights: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  metaChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  inspectBtn: {
    minWidth: TOUCH_TARGET_MIN,
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dormantCard: {
    backgroundColor: colors.backgroundAccent,
    marginTop: spacing.xs,
  },
  dormantTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  dormantBody: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  modalStack: {
    gap: spacing.sm,
  },
  permSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.sm,
  },
  permWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  permChip: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  permText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
