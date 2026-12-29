import { router } from 'expo-router';
import React from 'react';

import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { i18n } from '@/shared/i18n';
import { translate, useTx } from '@/shared/i18n/tx';
import { HeaderTools } from '@/shared/ui/HeaderTools';
import { Icon } from '@/shared/ui/Icon';
import { BrandHeader, PrimaryButton, ScreenFrame, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, spacing, TOUCH_TARGET_MIN, radius } from '@/shared/ui/theme';

import { errorText } from './api';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export function Screen({
  title,
  testID,
  onBack = goBack,
  root,
  children,
}: {
  title: string;
  testID?: string;
  onBack?: () => void;
  /** A tab root has no back button. */
  root?: boolean;
  children: React.ReactNode;
}) {
  return (
    <ScreenFrame testID={testID}>
      <BrandHeader title={title} onBack={root ? undefined : onBack} rightAction={root ? <HeaderTools /> : undefined} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </ScreenFrame>
  );
}

export function Status({
  resource,
  empty,
}: {
  resource: { loading: boolean; error: string | null; reload: () => void };
  empty?: string | false;
}) {
  const tx = useTx();
  if (resource.loading) return <ActivityIndicator accessibilityLabel={tx('Chargement')} color={colors.primary} />;
  if (resource.error) {
    return (
      <View style={styles.gap}>
        <Text accessibilityRole="alert" style={styles.error}>{tx(resource.error)}</Text>
        <PrimaryButton label={tx('Réessayer')} variant="outline" onPress={resource.reload} />
      </View>
    );
  }
  return empty ? <Text style={styles.muted}>{tx(empty)}</Text> : null;
}

export function Line({
  title,
  subtitle,
  badge,
  onPress,
  testID,
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  onPress?: () => void;
  testID?: string;
  children?: React.ReactNode;
}) {
  const body = (
    <View style={styles.row}>
      <View style={styles.flex}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.muted}>{subtitle}</Text> : null}
        {badge ? <Text style={styles.badge}>{badge}</Text> : null}
      </View>
      {onPress ? <Icon name="chevron-forward" color={colors.textTertiary} /> : null}
    </View>
  );
  return (
    <WhiteCard style={styles.gap}>
      {onPress ? (
        <Pressable accessibilityRole="button" testID={testID} onPress={onPress}>{body}</Pressable>
      ) : (
        body
      )}
      {children}
    </WhiteCard>
  );
}

export function confirm(message: string, onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm(message)) onConfirm();
    return;
  }
  Alert.alert('Confirmation', message, [
    { text: translate(i18n.language, 'Annuler'), style: 'cancel' },
    { text: translate(i18n.language, 'Confirmer'), onPress: onConfirm },
  ]);
}

export function notify(message: string) {
  if (Platform.OS === 'web') globalThis.alert(message);
  else Alert.alert(message);
}

export async function attempt(work: () => Promise<unknown>, done: () => void) {
  try {
    await work();
    done();
  } catch (error) {
    notify(`${translate(i18n.language, 'Action impossible')} : ${translate(i18n.language, errorText(error))}`);
  }
}

export const styles = StyleSheet.create({
  search: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
  },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  gap: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: TOUCH_TARGET_MIN },
  flex: { flex: 1 },
  title: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
  muted: { fontSize: 13, color: colors.textSecondary },
  badge: { fontSize: 13, fontWeight: '600', color: colors.primary },
  error: { fontSize: 14, color: colors.dangerText },
  value: { fontSize: 15, color: colors.textPrimary },
});
