import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

import { setRuntimeBaseUrl } from '@/shared/api/client';
import { publicEnv } from '@/shared/lib/env';

/** Address of the mobile BFF, editable from the app to point at another server. */
type ServerContextValue = { apiBaseUrl: string; setApiBaseUrl: (nextUrl: string) => void };

const ServerContext = createContext<ServerContextValue>({
  apiBaseUrl: publicEnv.EXPO_PUBLIC_API_BASE_URL,
  setApiBaseUrl: () => undefined,
});

export function ServerProvider({ children }: { children: React.ReactNode }) {
  const [apiBaseUrl, setApiBaseUrlState] = useState<string>(publicEnv.EXPO_PUBLIC_API_BASE_URL);

  const setApiBaseUrl = useCallback((nextUrl: string) => {
    const clean = nextUrl.trim();
    if (!clean) return;
    setApiBaseUrlState(clean);
    setRuntimeBaseUrl(clean);
  }, []);

  const value = useMemo(() => ({ apiBaseUrl, setApiBaseUrl }), [apiBaseUrl, setApiBaseUrl]);

  return <ServerContext.Provider value={value}>{children}</ServerContext.Provider>;
}

export function useServer(): ServerContextValue {
  return useContext(ServerContext);
}

export function useApiBaseUrl(): string {
  return useContext(ServerContext).apiBaseUrl;
}
