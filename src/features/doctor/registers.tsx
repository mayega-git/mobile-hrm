import React from 'react';

import { findResource } from '@/features/registry';
import { ResourceListScreen } from '@/shared/resource/screens';

/** The visit and summons tabs are the shared medical registers, not a second implementation. */
function Register({ resource }: { resource: string }) {
  return <ResourceListScreen spec={findResource(resource)!} root />;
}

export const DoctorVisitsLive = () => <Register resource="medical" />;
export const DoctorConvocationsLive = () => <Register resource="medical-convocations" />;
