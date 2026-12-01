import Dexie, { type EntityTable } from 'dexie';
import type { WorkspaceSnapshotPayload } from '@statesync/shared';

export interface LocalDraftRecord {
  workspaceId: string;
  userId: string;
  baseVersion: number;
  isDirty: boolean;
  snapshot: WorkspaceSnapshotPayload;
  lastSavedLocalAt: string;
  lastSyncedAt: string | null;
  lastSyncedDeviceName: string | null;
  lastSyncError: string | null;
}

export interface SyncOutboxItem {
  id?: number;
  workspaceId: string;
  userId: string;
  baseVersion: number;
  snapshot: WorkspaceSnapshotPayload;
  queuedAt: string;
  retryCount: number;
  lastError: string | null;
}

export interface LocalHistoryEntry {
  id?: number;
  workspaceId: string;
  userId: string;
  version: number;
  source: 'local' | 'cloud';
  deviceId: string;
  deviceName: string;
  summary: string;
  createdAt: string;
  snapshot: WorkspaceSnapshotPayload;
}

export interface CachedWorkspaceMeta {
  id: string;
  userId: string;
  name: string;
  description: string;
  isDemo: boolean;
  currentVersion: number;
  lastDeviceId: string;
  lastDeviceName: string;
  updatedAt: string;
  createdAt: string;
  snapshot: WorkspaceSnapshotPayload;
}

class StateSyncLocalDb extends Dexie {
  drafts!: EntityTable<LocalDraftRecord, 'workspaceId'>;
  outbox!: EntityTable<SyncOutboxItem, 'id'>;
  localHistory!: EntityTable<LocalHistoryEntry, 'id'>;
  workspacesCache!: EntityTable<CachedWorkspaceMeta, 'id'>;

  constructor() {
    super('statesync_web_db');
    this.version(1).stores({
      drafts: 'workspaceId, userId, isDirty, lastSavedLocalAt',
      outbox: '++id, workspaceId, userId, queuedAt',
      localHistory: '++id, workspaceId, userId, createdAt',
      workspacesCache: 'id, userId, updatedAt',
    });
  }
}

export const localDb = new StateSyncLocalDb();
