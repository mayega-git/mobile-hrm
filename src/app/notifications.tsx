import { useRouter } from 'expo-router';
import React from 'react';

import { useResource } from '@/shared/resource/api';
import { Line, Screen, Status } from '@/shared/resource/components';
import type { Notifications } from '@/shared/ui/HeaderTools';

/** Pending work, with the same three counts as the web bell. */
export default function NotificationsScreen() {
  const router = useRouter();
  const resource = useResource<Notifications>('/api/hrm/notifications');
  const buckets = resource.data?.buckets;
  const rows = [
    ['Missions à accepter', buckets?.pendingAcceptance, '/r/my-mission-orders'],
    ['Missions déclinées', buckets?.declined, '/r/mission-orders'],
    ['Notes de frais à approuver', buckets?.expensesToApprove, '/r/expenses'],
  ] as const;
  return (
    <Screen title="Notifications" testID="notifications-screen">
      <Status resource={resource} empty={resource.data?.total === 0 && 'Rien à traiter.'} />
      {rows.map(([label, count, href]) =>
        count ? <Line key={href} title={label} badge={String(count)} onPress={() => router.push(href as never)} /> : null,
      )}
    </Screen>
  );
}
