import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { useEntitledMobileSpaces, useSession } from '@/features/auth';
import { apiRequest } from '@/shared/api/client';
import { useDataMode } from '@/shared/api/data-mode';
import { hasPermission } from '@/shared/lib/permissions';
import { Icon } from '@/shared/ui/Icon';
import { BrandHeader, PrimaryButton, ScreenFrame, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

import { MODULES } from './catalog';
import { toRecords, toRow } from './rows';

function useAvailableModules() {
  const { session } = useSession();
  const spaces = useEntitledMobileSpaces();
  const permissions = session?.user.permissions ?? [];
  return MODULES.filter(
    (module) =>
      module.spaces.some((space) => spaces.includes(space)) &&
      hasPermission(permissions, module.permission),
  );
}

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export function ModulesScreen() {
  const modules = useAvailableModules();
  return (
    <ScreenFrame testID="modules-screen">
      <BrandHeader title="Tous les modules" onBack={goBack} />
      <FlatList
        data={modules}
        keyExtractor={(item) => item.key}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.message}>Aucun module pour ce compte.</Text>}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            testID={`module-${item.key}`}
            onPress={() => router.push(`/modules/${item.key}` as never)}>
            <WhiteCard style={styles.row}>
              <Text style={styles.title}>{item.title}</Text>
              <Icon name="chevron-forward" color={colors.textTertiary} />
            </WhiteCard>
          </Pressable>
        )}
      />
    </ScreenFrame>
  );
}

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; records: Record<string, unknown>[] };

export function ModuleScreen({ moduleKey }: { moduleKey: string }) {
  const module = useAvailableModules().find((item) => item.key === moduleKey);
  const { useMockData, apiBaseUrl } = useDataMode();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const endpoint = module?.endpoint;

  const fetchRecords = useCallback(async () => {
    if (!endpoint || useMockData) return;
    try {
      const data = await apiRequest<unknown>(endpoint, { baseUrl: apiBaseUrl });
      let records = toRecords(data);
      // Most KSM records only carry the employee identifier: show the name instead.
      if (records.some((record) => record.employeeId && !record.employeeName)) {
        const employees = toRecords(await apiRequest<unknown>('/api/hrm/employees', { baseUrl: apiBaseUrl }).catch(() => []));
        const names = new Map(employees.map((e) => [e.id, e.actorDisplayName]));
        records = records.map((r) => ({ ...r, employeeName: r.employeeName ?? names.get(r.employeeId) }));
      }
      setLoad({ status: 'ready', records });
    } catch (error) {
      setLoad({ status: 'error', message: error instanceof Error ? error.message : 'Erreur inconnue.' });
    }
  }, [endpoint, useMockData, apiBaseUrl]);

  useEffect(() => {
    void Promise.resolve().then(fetchRecords);
  }, [fetchRecords]);

  const retry = () => {
    setLoad({ status: 'loading' });
    void fetchRecords();
  };

  return (
    <ScreenFrame testID={`module-screen-${moduleKey}`}>
      <BrandHeader title={module?.title ?? 'Module'} onBack={goBack} />
      {!module ? (
        <Text style={styles.message}>Ce module n’est pas accessible à ce compte.</Text>
      ) : useMockData ? (
        <Text style={styles.message}>Ce module affiche uniquement les données réelles.</Text>
      ) : load.status === 'loading' ? (
        <ActivityIndicator accessibilityLabel="Chargement" color={colors.primary} style={styles.spinner} />
      ) : load.status === 'error' ? (
        <View style={styles.list}>
          <Text accessibilityRole="alert" style={styles.message}>{load.message}</Text>
          <PrimaryButton label="Réessayer" onPress={retry} />
        </View>
      ) : (
        <FlatList
          data={load.records}
          keyExtractor={(item, index) => String(item.id ?? index)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.message}>Aucun élément pour le moment.</Text>}
          renderItem={({ item }) => {
            const row = toRow(item);
            return (
              <WhiteCard>
                <Text style={styles.title}>{row.title}</Text>
                {row.detail ? <Text style={styles.detail}>{row.detail}</Text> : null}
              </WhiteCard>
            );
          }}
        />
      )}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: TOUCH_TARGET_MIN },
  title: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
  detail: { fontSize: 13, color: colors.textSecondary },
  message: { fontSize: 14, color: colors.textSecondary, paddingHorizontal: spacing.lg, textAlign: 'center' },
  spinner: { marginTop: spacing.xxl },
});
