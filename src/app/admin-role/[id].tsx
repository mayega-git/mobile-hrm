import { Redirect, useLocalSearchParams } from 'expo-router';
import React from 'react';

import { useEntitledMobileSpaces } from '@/features/auth';

import { SystemAdminRoleView } from '@/features/system-admin/SystemAdminViews';

export default function Screen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!useEntitledMobileSpaces().includes('admin')) return <Redirect href="/" />;
  return <SystemAdminRoleView roleId={id} />;
}
