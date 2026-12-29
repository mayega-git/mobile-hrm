import { router } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useCan } from '@/features/auth';
import { useResource } from '@/shared/resource/api';
import { Icon } from '@/shared/ui/Icon';
import { Text } from '@/shared/ui/Text';
import { colors, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

export type Notifications = { total: number; buckets: { pendingAcceptance: number; declined: number; expensesToApprove: number } };

/** The web top bar tools: employee search, language, help and pending-work bell. */
export function HeaderTools() {
  const { i18n } = useTranslation();
  const language = i18n.language.startsWith('en') ? 'en' : 'fr';
  const canSearch = useCan('hrm:employee:read');
  const total = useResource<Notifications>('/api/hrm/notifications').data?.total ?? 0;
  return (
    <View style={styles.row}>
      {canSearch ? (
        <Pressable
          testID="search-employees"
          accessibilityRole="button"
          accessibilityLabel="Rechercher un employé"
          onPress={() => router.push('/r/employees' as never)}
          style={styles.button}>
          <Icon name="search-outline" color={colors.primary} />
        </Pressable>
      ) : null}
      <Pressable
        testID="toggle-language-button"
        accessibilityRole="button"
        accessibilityLabel={language === 'fr' ? 'English' : 'Français'}
        onPress={() => void i18n.changeLanguage(language === 'fr' ? 'en' : 'fr')}
        style={styles.button}>
        <Text style={styles.count}>{language.toUpperCase()}</Text>
      </Pressable>
      <Pressable
        testID="open-help"
        accessibilityRole="button"
        accessibilityLabel="Aide"
        onPress={() => router.push('/help' as never)}
        style={styles.button}>
        <Icon name="information-circle-outline" color={colors.primary} />
      </Pressable>
      <Pressable
        testID="open-notifications"
        accessibilityRole="button"
        accessibilityLabel={`Notifications : ${total}`}
        onPress={() => router.push('/notifications' as never)}
        style={styles.button}>
        <Icon name="notifications-outline" color={colors.primary} />
        {total > 0 ? <Text style={styles.count}>{total}</Text> : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  button: { minWidth: TOUCH_TARGET_MIN, minHeight: TOUCH_TARGET_MIN, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  count: { fontSize: 12, fontWeight: '700', color: colors.primary },
});
