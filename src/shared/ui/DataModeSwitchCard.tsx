import { useRouter } from 'expo-router';
import React from 'react';
import {
  StyleSheet,
  Switch,
  View,
} from 'react-native';

import { useSession } from '@/features/auth';
import { clearRuntimeTokens } from '@/shared/api/client';
import { useDataMode } from '@/shared/api/data-mode';
import { Badge } from '@/shared/ui/Badge';
import { WhiteCard } from '@/shared/ui/Primitives';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';
import { Icon } from '@/shared/ui/Icon';
import { Text, TextInput } from '@/shared/ui/Text';

/**
 * Runtime toggle switching between Mock Data mode (`useMockData=true`)
 * and Live Server mode (`useMockData=false`, consuming `mobile-bff`).
 */
export function DataModeSwitchCard({
  showUrlInput = false,
  redirectOnDisableMock = true,
}: {
  showUrlInput?: boolean;
  redirectOnDisableMock?: boolean;
}) {
  const { useMockData, setUseMockData, apiBaseUrl, setApiBaseUrl } = useDataMode();
  const { setSession } = useSession();
  const router = useRouter();

  const onToggle = (nextMock: boolean) => {
    setUseMockData(nextMock);
    clearRuntimeTokens();
    setSession(null);
    if (!nextMock && redirectOnDisableMock) {
      router.replace('/(auth)/login' as never);
    }
  };

  return (
    <WhiteCard testID="data-mode-switch-card" style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.leftCol}>
          <View style={styles.titleRow}>
            <Icon
              name={useMockData ? 'flask-outline' : 'cloud-done-outline'}
              size={18}
              color={useMockData ? colors.warningText : colors.successText}
            />
            <Text style={styles.title}>Mode donnees simulees (Mock)</Text>
          </View>
          <Text style={styles.subtitle}>
            {useMockData
              ? 'Actif : l application affiche les jeux de test locaux.'
              : 'Desactive : aucune mock data, connexion reelle au BFF.'}
          </Text>
        </View>
        <Switch
          testID="mock-data-switch"
          accessibilityLabel="Activer ou desactiver les données mock"
          value={useMockData}
          onValueChange={onToggle}
          trackColor={{ false: colors.successText, true: colors.primary }}
          thumbColor={colors.surface}
        />
      </View>

      <View style={styles.badgeRow}>
        <Badge
          label={useMockData ? 'MOCK = TRUE' : 'MOCK = FALSE (SERVEUR REEL)'}
          tone={useMockData ? 'warning' : 'success'}
        />
      </View>

      {showUrlInput && !useMockData ? (
        <View style={styles.urlBox}>
          <Text style={styles.urlLabel}>URL du BFF serveur (mobile-bff)</Text>
          <TextInput
            testID="bff-url-input"
            value={apiBaseUrl}
            onChangeText={setApiBaseUrl}
            autoCapitalize="none"
            keyboardType="url"
            placeholder="http://10.0.2.2:4000"
            placeholderTextColor={colors.textTertiary}
            style={styles.urlInput}
          />
        </View>
      ) : null}
    </WhiteCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  leftCol: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.textSecondary,
  },
  badgeRow: {
    flexDirection: 'row',
  },
  urlBox: {
    gap: 4,
    marginTop: spacing.xs,
  },
  urlLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  urlInput: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
});
