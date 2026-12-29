import React from 'react';

import { findResource } from '@/features/registry';
import { MissingResource } from '@/shared/resource/missing';
import { ResourceListScreen } from '@/shared/resource/screens';

/** A list of the web sidebar shown as an entry of the bottom bar. */
export function ResourceTab({ resource }: { resource: string }) {
  const spec = findResource(resource);
  return spec ? <ResourceListScreen key={spec.key} spec={spec} root /> : <MissingResource />;
}
