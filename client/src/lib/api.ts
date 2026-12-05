import type {
  ConflictPayload,
  DeviceSession,
  StateVersionRecord,
  SyncRequest,
  WorkspaceRecord,
} from '@statesync/shared';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export class ConflictError extends Error {
  constructor(public readonly conflict: ConflictPayload) {
    super('Version conflict detected');
    this.name = 'ConflictError';
  }
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function requestJson<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));

  if (res.status === 409 && data.conflict) {
    throw new ConflictError(data.conflict as ConflictPayload);
  }

  if (!res.ok) {
    throw new ApiError(res.status, (data.error as string) ?? `Request failed (${res.status})`);
  }

  return data as T;
}

export interface HealthResponse {
  ok: boolean;
  service: string;
  storageMode: 'supabase' | 'local-file';
  demoModeEnabled: boolean;
  timestamp: string;
}

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  isDemo: boolean;
}

export const api = {
  getApiBaseUrl: () => API_BASE,

  health: () => requestJson<HealthResponse>('/api/health'),

  loginDemo: () =>
    requestJson<{ token: string; user: AuthUser; notice: string }>('/api/auth/demo', {
      method: 'POST',
    }),

  me: (token: string) => requestJson<{ user: AuthUser }>('/api/auth/me', {}, token),

  listWorkspaces: (token: string) => requestJson<{ workspaces: WorkspaceRecord[] }>('/api/workspaces', {}, token),

  createWorkspace: (
    token: string,
    body: { name: string; description: string; deviceId: string; deviceName: string }
  ) =>
    requestJson<{ workspace: WorkspaceRecord }>(
      '/api/workspaces',
      { method: 'POST', body: JSON.stringify(body) },
      token
    ),

  getWorkspace: (token: string, id: string) =>
    requestJson<{ workspace: WorkspaceRecord }>(`/api/workspaces/${id}`, {}, token),

  deleteWorkspace: (token: string, id: string) =>
    requestJson<{ ok: boolean }>(`/api/workspaces/${id}`, { method: 'DELETE' }, token),

  syncWorkspace: (token: string, id: string, payload: SyncRequest) =>
    requestJson<{ workspace: WorkspaceRecord }>(
      `/api/workspaces/${id}/sync`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  listVersions: (token: string, id: string) =>
    requestJson<{ versions: StateVersionRecord[] }>(`/api/workspaces/${id}/versions`, {}, token),

  clearOldVersions: (token: string, id: string) =>
    requestJson<{ ok: boolean; deletedCount: number; keptVersion: number }>(
      `/api/workspaces/${id}/versions`,
      { method: 'DELETE' },
      token
    ),

  restoreVersion: (
    token: string,
    id: string,
    body: { version: number; deviceId: string; deviceName: string }
  ) =>
    requestJson<{ workspace: WorkspaceRecord }>(
      `/api/workspaces/${id}/restore`,
      { method: 'POST', body: JSON.stringify(body) },
      token
    ),

  listDevices: (token: string) => requestJson<{ devices: DeviceSession[] }>('/api/devices', {}, token),

  sendHeartbeat: (
    token: string,
    body: { deviceId: string; deviceName: string; activeWorkspaceId: string | null; status: 'online' | 'offline' }
  ) =>
    requestJson<{ ok: boolean }>(
      '/api/devices/heartbeat',
      { method: 'POST', body: JSON.stringify(body) },
      token
    ),
};
