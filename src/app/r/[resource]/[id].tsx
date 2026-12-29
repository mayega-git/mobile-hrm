import { useLocalSearchParams } from 'expo-router';

import { findResource } from '@/features/registry';
import { MissingResource } from '@/shared/resource/missing';
import { ResourceDetailScreen } from '@/shared/resource/screens';

export default function ResourceDetailRoute() {
  const { resource, id } = useLocalSearchParams<{ resource: string; id: string }>();
  const spec = findResource(resource);
  return spec ? <ResourceDetailScreen key={spec.key} spec={spec} id={id} /> : <MissingResource />;
}
