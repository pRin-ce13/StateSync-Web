import { useEffect } from 'react';
import { api } from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { useWorkspaceStore } from '../store/workspaceStore';

export function useSyncListeners() {
  const { token, deviceId } = useAuthStore();
  const { setOnlineStatus, applyCloudVersionFromRemote, loadWorkspaces, loadDevices } = useWorkspaceStore();

  useEffect(() => {
    const handleOnline = () => setOnlineStatus(true);
    const handleOffline = () => setOnlineStatus(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setOnlineStatus]);

  useEffect(() => {
    if (!token) return;

    const base = api.getApiBaseUrl();
    const url = `${base}/api/stream?token=${encodeURIComponent(token)}&deviceId=${encodeURIComponent(deviceId)}`;
    const es = new EventSource(url);

    es.addEventListener('workspace_updated', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as { workspaceId?: string };
        if (payload.workspaceId) {
          void applyCloudVersionFromRemote(payload.workspaceId);
          void loadWorkspaces();
          void loadDevices();
        }
      } catch {
        // ignore malformed event
      }
    });

    return () => {
      es.close();
    };
  }, [token, deviceId, applyCloudVersionFromRemote, loadWorkspaces, loadDevices]);
}
