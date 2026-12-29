import React, { createContext, useContext } from 'react';

import { publicEnv } from '@/shared/lib/env';

/** Address of the mobile BFF. It comes from the build environment only, never from a screen. */
const ServerContext = createContext({ apiBaseUrl: publicEnv.EXPO_PUBLIC_API_BASE_URL });

export function ServerProvider({ children }: { children: React.ReactNode }) {
  return <ServerContext.Provider value={{ apiBaseUrl: publicEnv.EXPO_PUBLIC_API_BASE_URL }}>{children}</ServerContext.Provider>;
}

export function useServer() {
  return useContext(ServerContext);
}

export function useApiBaseUrl(): string {
  return useContext(ServerContext).apiBaseUrl;
}
