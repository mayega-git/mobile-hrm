import React from 'react';

import { useDataMode } from '@/shared/api/data-mode';
import { Text } from '@/shared/ui/Text';
import { colors } from '@/shared/ui/theme';

/** Sample content that has no backend source yet: never shown with real data. */
export function DemoOnly({ children, fallback }: { children: React.ReactNode; fallback?: string }) {
  const { useMockData } = useDataMode();
  if (useMockData) return <>{children}</>;
  if (!fallback) return null;
  return <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center' }}>{fallback}</Text>;
}
