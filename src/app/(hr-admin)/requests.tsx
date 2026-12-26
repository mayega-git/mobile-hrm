import { useLocalSearchParams } from 'expo-router';

import { AdminRequestsView, type AdminRequestsTab } from '@/features/admin';

const VALID_TABS: ReadonlySet<string> = new Set([
  'leaves',
  'timesheets',
  'loans',
  'expenses',
  'missions',
]);

export default function HrAdminRequestsRoute() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const initialTab = tab && VALID_TABS.has(tab) ? (tab as AdminRequestsTab) : 'leaves';
  return <AdminRequestsView initialTab={initialTab} />;
}
