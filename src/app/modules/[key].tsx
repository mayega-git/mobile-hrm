import { useLocalSearchParams } from 'expo-router';

import { ModuleScreen } from '@/features/modules/ModuleScreens';

export default function ModuleRoute() {
  const { key } = useLocalSearchParams<{ key: string }>();
  return <ModuleScreen moduleKey={String(key)} />;
}
