import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

import { clearRuntimeTokens, setRuntimeBaseUrl } from '@/shared/api/client';
import { publicEnv } from '@/shared/lib/env';

type DataModeContextValue = {
  /** `true` = mock data active, `false` = live server mode (`mobile-bff`). */
  useMockData: boolean;
  setUseMockData: (next: boolean) => void;
  apiBaseUrl: string;
  setApiBaseUrl: (nextUrl: string) => void;
};

const DataModeContext = createContext<DataModeContextValue>({
  useMockData: publicEnv.EXPO_PUBLIC_USE_MOCK_DATA,
  setUseMockData: () => undefined,
  apiBaseUrl: publicEnv.EXPO_PUBLIC_API_BASE_URL,
  setApiBaseUrl: () => undefined,
});

export function DataModeProvider({
  children,
  initialUseMockData = publicEnv.EXPO_PUBLIC_USE_MOCK_DATA,
  initialBaseUrl = publicEnv.EXPO_PUBLIC_API_BASE_URL,
}: {
  children: React.ReactNode;
  initialUseMockData?: boolean;
  initialBaseUrl?: string;
}) {
  const [useMockData, setUseMockState] = useState<boolean>(initialUseMockData);
  const [apiBaseUrl, setApiBaseUrlState] = useState<string>(initialBaseUrl);

  const setUseMockData = useCallback((next: boolean) => {
    setUseMockState(next);
    if (next) {
      clearRuntimeTokens();
    }
  }, []);

  const setApiBaseUrl = useCallback((nextUrl: string) => {
    const clean = nextUrl.trim();
    if (!clean) return;
    setApiBaseUrlState(clean);
    setRuntimeBaseUrl(clean);
  }, []);

  const value = useMemo<DataModeContextValue>(
    () => ({
      useMockData,
      setUseMockData,
      apiBaseUrl,
      setApiBaseUrl,
    }),
    [apiBaseUrl, setApiBaseUrl, setUseMockData, useMockData],
  );

  return <DataModeContext.Provider value={value}>{children}</DataModeContext.Provider>;
}

export function useDataMode(): DataModeContextValue {
  return useContext(DataModeContext);
}
