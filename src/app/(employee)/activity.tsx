import { useLocalSearchParams } from 'expo-router';

import { EmployeeActivityView, type ActivityTab } from '@/features/employee';

const VALID_TABS: ReadonlySet<string> = new Set([
  'hours',
  'missions',
  'trainings',
  'medical',
  'onboarding',
  'reviews',
  'skills',
]);

export default function EmployeeActivityRoute() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const initialTab = tab && VALID_TABS.has(tab) ? (tab as ActivityTab) : 'hours';
  return <EmployeeActivityView initialTab={initialTab} />;
}
