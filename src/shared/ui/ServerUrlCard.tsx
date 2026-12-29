import React from 'react';
import { StyleSheet } from 'react-native';

import { useServer } from '@/shared/api/server';
import { WhiteCard } from '@/shared/ui/Primitives';
import { Text, TextInput } from '@/shared/ui/Text';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

export function ServerUrlCard() {
  const { apiBaseUrl, setApiBaseUrl } = useServer();
  return (
    <WhiteCard style={styles.card}>
      <Text style={styles.label}>URL du BFF serveur (mobile-bff)</Text>
      <TextInput
        testID="bff-url-input"
        value={apiBaseUrl}
        onChangeText={setApiBaseUrl}
        autoCapitalize="none"
        keyboardType="url"
        placeholder="http://10.0.2.2:4000"
        placeholderTextColor={colors.textTertiary}
        style={styles.input}
      />
    </WhiteCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs },
  label: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    color: colors.textPrimary,
  },
});
