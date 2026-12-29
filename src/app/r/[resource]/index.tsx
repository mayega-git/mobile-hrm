import { useLocalSearchParams } from 'expo-router';

import { findResource } from '@/features/registry';
import { MissingResource } from '@/shared/resource/missing';
import { ResourceListScreen } from '@/shared/resource/screens';

export default function ResourceRoute() {
  const { resource, new: create } = useLocalSearchParams<{ resource: string; new?: string }>();
  const spec = findResource(resource);
  return spec ? <ResourceListScreen key={spec.key} spec={spec} startCreating={create === '1'} /> : <MissingResource />;
}
