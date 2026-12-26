import { useLocalSearchParams } from 'expo-router';

import { AdminContractsAndMoreView } from '@/features/admin';

export default function HrAdminMoreRoute() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  return <AdminContractsAndMoreView initialNewContract={tab === 'contracts'} />;
}
