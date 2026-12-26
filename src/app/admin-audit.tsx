import { Redirect } from 'expo-router';
import React from 'react';

import { useEntitledMobileSpaces } from '@/features/auth';
import { SystemAdminAuditView } from '@/features/system-admin/SystemAdminViews';

export default function Screen() {
  if (!useEntitledMobileSpaces().includes('admin')) return <Redirect href="/" />;
  return <SystemAdminAuditView />;
}
