import { useLocalSearchParams } from 'expo-router';

import { EmployeeFinanceView } from '@/features/employee';

export default function EmployeePayslipsRoute() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const initialTab = tab === 'loans' || tab === 'expenses' ? tab : 'payslips';
  return <EmployeeFinanceView initialTab={initialTab} />;
}
