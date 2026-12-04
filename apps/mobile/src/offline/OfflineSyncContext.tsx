import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Alert } from 'react-native';
import { API_BASE_URL, getToken, refreshAccessToken } from '../services/apiClient';
import { useOfflineSync } from './useOfflineSync';

type OfflineSyncApi = ReturnType<typeof useOfflineSync>;

const OfflineSyncContext = createContext<OfflineSyncApi | null>(null);

async function getAccessTokenForSync(): Promise<string | null> {
  const current = await getToken();
  if (current) return current;
  const refreshed = await refreshAccessToken();
  if (!refreshed) return null;
  return getToken();
}

export function OfflineSyncProvider({ children }: { children: ReactNode }) {
  const options = useMemo(
    () => ({
      apiBaseUrl: API_BASE_URL,
      getAccessToken: getAccessTokenForSync,
      onRejected: (result: { reason: string | null }) => {
        Alert.alert('Evento rechazado', result.reason ?? 'El servidor rechazó el evento');
      },
    }),
    [],
  );

  const sync = useOfflineSync(options);

  return <OfflineSyncContext.Provider value={sync}>{children}</OfflineSyncContext.Provider>;
}

export function useAppOfflineSync(): OfflineSyncApi {
  const ctx = useContext(OfflineSyncContext);
  if (!ctx) {
    throw new Error('useAppOfflineSync debe usarse dentro de OfflineSyncProvider');
  }
  return ctx;
}