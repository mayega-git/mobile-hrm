import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useCan } from '@/features/auth';
import { useResource } from '@/shared/resource/api';
import { Icon } from '@/shared/ui/Icon';
import { Text } from '@/shared/ui/Text';
import { colors, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

export type Notifications = { total: number; buckets: { pendingAcceptance: number; declined: number; expensesToApprove: number } };

/** The web top bar tools: pending-work bell and employee search. */
export function HeaderTools() {
  const router = useRouter();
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
