import { create } from 'zustand';
import {
  computeStateDiffs,
  deepEqual,
  mergeSnapshots,
  WORKFLOW_STEPS,
  type ConflictPayload,
  type DeviceSession,
  type StateVersionRecord,
  type SyncStatus,
  type WorkspaceRecord,
  type WorkspaceSnapshotPayload,
} from '@statesync/shared';
import { localDb } from '../db/localDb';
import { api, ApiError, ConflictError } from '../lib/api';
import { useAuthStore } from './authStore';

export interface RecoveryNotice {
  source: 'local_draft' | 'cloud';
  deviceName: string;
  timestamp: string;
  workflowStep: number;
  workflowLabel: string;
  unsavedEditsRestored: boolean;
  message: string;
}

interface WorkspaceStoreState {
  workspaces: WorkspaceRecord[];
  activeWorkspace: WorkspaceRecord | null;
  draft: WorkspaceSnapshotPayload | null;
  baseVersion: number;
  syncStatus: SyncStatus;
  lastSavedLocalAt: string | null;
  lastSyncedAt: string | null;
  queuedCount: number;
  isOnline: boolean;
  loadingList: boolean;
  loadingWorkspace: boolean;
  error: string | null;
  recoveryNotice: RecoveryNotice | null;
  activeConflict: ConflictPayload | null;
  versions: StateVersionRecord[];
  devices: DeviceSession[];
  simulatedOffline: boolean;

  setOnlineStatus: (online: boolean) => void;
  toggleSimulatedOffline: () => void;
  dismissRecoveryNotice: () => void;
  loadWorkspaces: () => Promise<void>;
  createWorkspace: (name: string, description: string) => Promise<WorkspaceRecord | null>;
  deleteWorkspace: (id: string) => Promise<void>;
  openWorkspace: (id: string, opts?: { silent?: boolean }) => Promise<void>;
  updateDraft: (updater: (prev: WorkspaceSnapshotPayload) => WorkspaceSnapshotPayload) => void;
  flushLocalDraftNow: () => Promise<void>;
  syncNow: (opts?: { forceOverwrite?: boolean; snapshotOverride?: WorkspaceSnapshotPayload; summary?: string }) => Promise<void>;
  flushOutbox: () => Promise<void>;
  refreshVersions: (workspaceId: string) => Promise<void>;
  restoreVersion: (workspaceId: string, version: number) => Promise<void>;
  clearOldHistory: (workspaceId: string) => Promise<void>;
  loadDevices: () => Promise<void>;
  clearConflict: () => void;
  resolveConflict: (resolvedSnapshot: WorkspaceSnapshotPayload, summary: string) => Promise<void>;
  applyCloudVersionFromRemote: (workspaceId: string) => Promise<void>;
}

let localSaveTimer: ReturnType<typeof setTimeout> | null = null;
let cloudSyncTimer: ReturnType<typeof setTimeout> | null = null;
let syncInFlight = false;
let pendingResync = false;

function clearTimers() {
  if (localSaveTimer) {
    clearTimeout(localSaveTimer);
    localSaveTimer = null;
  }
  if (cloudSyncTimer) {
    clearTimeout(cloudSyncTimer);
    cloudSyncTimer = null;
  }
  pendingResync = false;
}

function getEffectiveOnline(simulatedOffline: boolean): boolean {
  return navigator.onLine && !simulatedOffline;
}

export const useWorkspaceStore = create<WorkspaceStoreState>((set, get) => ({
  workspaces: [],
  activeWorkspace: null,
  draft: null,
  baseVersion: 1,
  syncStatus: navigator.onLine ? 'idle' : 'offline',
  lastSavedLocalAt: null,
  lastSyncedAt: null,
  queuedCount: 0,
  isOnline: navigator.onLine,
  loadingList: false,
  loadingWorkspace: false,
  error: null,
  recoveryNotice: null,
  activeConflict: null,
  versions: [],
  devices: [],
  simulatedOffline: false,

  setOnlineStatus: (online: boolean) => {
    const { simulatedOffline, activeConflict, activeWorkspace } = get();
    const effectiveOnline = online && !simulatedOffline;
    set({
      isOnline: effectiveOnline,
      syncStatus: activeConflict ? 'conflict' : effectiveOnline ? get().syncStatus : 'offline',
    });

    if (effectiveOnline) {
      void get().flushOutbox();
      if (activeWorkspace) {
        void get().syncNow();
      }
    }
  },

  toggleSimulatedOffline: () => {
    const nextSimulated = !get().simulatedOffline;
    const effectiveOnline = navigator.onLine && !nextSimulated;
    set({
      simulatedOffline: nextSimulated,
      isOnline: effectiveOnline,
      syncStatus: effectiveOnline ? 'saved_local' : 'offline',
    });
    if (effectiveOnline) {
      void get().flushOutbox();
      if (get().activeWorkspace) {
        void get().syncNow();
      }
    }
  },

  dismissRecoveryNotice: () => set({ recoveryNotice: null }),

  clearConflict: () => set({ activeConflict: null }),

  loadWorkspaces: async () => {
    const { token, user } = useAuthStore.getState();
    if (!token || !user) return;

    set({ loadingList: true, error: null });
    const effectiveOnline = getEffectiveOnline(get().simulatedOffline);

    let apiErrorMessage: string | null = null;

    try {
      if (effectiveOnline) {
        const { workspaces } = await api.listWorkspaces(token);
        await localDb.workspacesCache.bulkPut(workspaces);
        const outboxCount = await localDb.outbox.where('userId').equals(user.id).count();
        set({ workspaces, loadingList: false, queuedCount: outboxCount, isOnline: true });
        return;
      }
    } catch (err) {
      if (err instanceof ApiError) {
        apiErrorMessage = err.message;
      }
    }

    const cached = await localDb.workspacesCache.where('userId').equals(user.id).toArray();
    cached.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const outboxCount = await localDb.outbox.where('userId').equals(user.id).count();
    set({
      workspaces: cached,
      loadingList: false,
      queuedCount: outboxCount,
      isOnline: apiErrorMessage ? effectiveOnline : false,
      syncStatus: apiErrorMessage ? 'error' : 'offline',
      error: apiErrorMessage,
    });
  },

  createWorkspace: async (name: string, description: string) => {
    const { token, deviceId, deviceName, user } = useAuthStore.getState();
    if (!token || !user) return null;

    try {
      const { workspace } = await api.createWorkspace(token, {
        name,
        description,
        deviceId,
        deviceName,
      });
      await localDb.workspacesCache.put(workspace);
      set((state) => ({ workspaces: [workspace, ...state.workspaces] }));
      return workspace;
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to create workspace' });
      return null;
    }
  },

  deleteWorkspace: async (id: string) => {
    const { token } = useAuthStore.getState();
    if (!token) return;
    try {
      await api.deleteWorkspace(token, id);
      await localDb.workspacesCache.delete(id);
      await localDb.drafts.delete(id);
      await localDb.outbox.where('workspaceId').equals(id).delete();
      set((state) => ({
        workspaces: state.workspaces.filter((w) => w.id !== id),
      }));
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to delete workspace' });
    }
  },

  openWorkspace: async (id: string, opts) => {
    const { token, user, deviceId, deviceName } = useAuthStore.getState();
    if (!token || !user) return;

    clearTimers();
    set({ loadingWorkspace: true, error: null, activeConflict: null });

    const localDraft = await localDb.drafts.get(id);
    const cachedWs = await localDb.workspacesCache.get(id);
    const effectiveOnline = getEffectiveOnline(get().simulatedOffline);

    let cloudWs: WorkspaceRecord | null = null;
    if (effectiveOnline) {
      try {
        const res = await api.getWorkspace(token, id);
        cloudWs = res.workspace;
        await localDb.workspacesCache.put(cloudWs);
        void api
          .sendHeartbeat(token, {
            deviceId,
            deviceName,
            activeWorkspaceId: id,
            status: 'online',
          })
          .catch(() => {});
      } catch {
        cloudWs = null;
      }
    }

    // Offline or network failed: recover seamlessly from IndexedDB
    if (!cloudWs) {
      const fallbackWs = cachedWs;
      const snapshot = localDraft?.snapshot ?? fallbackWs?.snapshot ?? null;
      if (!snapshot || !fallbackWs) {
        set({
          loadingWorkspace: false,
          error: 'Workspace is not cached locally yet and server is unreachable.',
        });
        return;
      }

      const stepMeta = WORKFLOW_STEPS.find((s) => s.step === snapshot.workflowStep);
      const outboxCount = await localDb.outbox.where('userId').equals(user.id).count();

      set({
        activeWorkspace: fallbackWs,
        draft: snapshot,
        baseVersion: localDraft?.baseVersion ?? fallbackWs.currentVersion,
        syncStatus: 'offline',
        isOnline: false,
        lastSavedLocalAt: localDraft?.lastSavedLocalAt ?? fallbackWs.updatedAt,
        lastSyncedAt: localDraft?.lastSyncedAt ?? fallbackWs.updatedAt,
        queuedCount: outboxCount,
        loadingWorkspace: false,
        recoveryNotice: opts?.silent
          ? null
          : {
              source: 'local_draft',
              deviceName,
              timestamp: localDraft?.lastSavedLocalAt ?? fallbackWs.updatedAt,
              workflowStep: snapshot.workflowStep,
              workflowLabel: stepMeta?.label ?? `Step ${snapshot.workflowStep}`,
              unsavedEditsRestored: Boolean(localDraft?.isDirty),
              message: `Offline recovery active: restored Step ${snapshot.workflowStep} (${stepMeta?.label}) from local IndexedDB storage.`,
            },
      });
      return;
    }

    // Online + dirty local draft exists -> check version compatibility!
    if (localDraft && localDraft.isDirty) {
      if (localDraft.baseVersion === cloudWs.currentVersion) {
        const stepMeta = WORKFLOW_STEPS.find((s) => s.step === localDraft.snapshot.workflowStep);
        set({
          activeWorkspace: cloudWs,
          draft: localDraft.snapshot,
          baseVersion: cloudWs.currentVersion,
          syncStatus: 'saved_local',
          lastSavedLocalAt: localDraft.lastSavedLocalAt,
          lastSyncedAt: cloudWs.updatedAt,
          loadingWorkspace: false,
          recoveryNotice: opts?.silent
            ? null
            : {
                source: 'local_draft',
                deviceName,
                timestamp: localDraft.lastSavedLocalAt,
                workflowStep: localDraft.snapshot.workflowStep,
                workflowLabel: stepMeta?.label ?? `Step ${localDraft.snapshot.workflowStep}`,
                unsavedEditsRestored: true,
                message: `Your unsaved local work was restored at Step ${localDraft.snapshot.workflowStep} (${stepMeta?.label}) and is queued for cloud sync.`,
              },
        });
        void get().refreshVersions(id);
        void get().syncNow();
        return;
      }

      // Version mismatch between local unsaved draft and newer cloud state
      const diffs = computeStateDiffs(localDraft.snapshot, cloudWs.snapshot, null);
      const hasRealDiff = diffs.some((d) => d.status !== 'unchanged');
      if (hasRealDiff) {
        set({
          activeWorkspace: cloudWs,
          draft: localDraft.snapshot,
          baseVersion: localDraft.baseVersion,
          syncStatus: 'conflict',
          lastSavedLocalAt: localDraft.lastSavedLocalAt,
          lastSyncedAt: cloudWs.updatedAt,
          loadingWorkspace: false,
          activeConflict: {
            workspaceId: cloudWs.id,
            baseVersion: localDraft.baseVersion,
            cloudVersion: cloudWs.currentVersion,
            cloudDeviceId: cloudWs.lastDeviceId,
            cloudDeviceName: cloudWs.lastDeviceName,
            cloudUpdatedAt: cloudWs.updatedAt,
            cloudSnapshot: cloudWs.snapshot,
            localSnapshot: localDraft.snapshot,
            baseSnapshot: null,
            diffs,
          },
        });
        void get().refreshVersions(id);
        return;
      }
    }

    // Clean load from cloud -> save clean snapshot to IndexedDB & show cross-device recovery context
    const now = new Date().toISOString();
    await localDb.drafts.put({
      workspaceId: cloudWs.id,
      userId: user.id,
      baseVersion: cloudWs.currentVersion,
      isDirty: false,
      snapshot: cloudWs.snapshot,
      lastSavedLocalAt: now,
      lastSyncedAt: cloudWs.updatedAt,
      lastSyncedDeviceName: cloudWs.lastDeviceName,
      lastSyncError: null,
    });

    const stepMeta = WORKFLOW_STEPS.find((s) => s.step === cloudWs.snapshot.workflowStep);
    const fromAnotherDevice = cloudWs.lastDeviceId !== deviceId;
    const outboxCount = await localDb.outbox.where('userId').equals(user.id).count();

    set({
      activeWorkspace: cloudWs,
      draft: cloudWs.snapshot,
      baseVersion: cloudWs.currentVersion,
      syncStatus: 'synced',
      lastSavedLocalAt: now,
      lastSyncedAt: cloudWs.updatedAt,
      queuedCount: outboxCount,
      loadingWorkspace: false,
      recoveryNotice: opts?.silent
        ? null
        : {
            source: 'cloud',
            deviceName: cloudWs.lastDeviceName,
            timestamp: cloudWs.updatedAt,
            workflowStep: cloudWs.snapshot.workflowStep,
            workflowLabel: stepMeta?.label ?? `Step ${cloudWs.snapshot.workflowStep}`,
            unsavedEditsRestored: false,
            message: fromAnotherDevice
              ? `Your work has been restored from ${cloudWs.lastDeviceName}. You were editing at Step ${cloudWs.snapshot.workflowStep} (${stepMeta?.label}).`
              : `Resumed v${cloudWs.currentVersion} at Step ${cloudWs.snapshot.workflowStep} (${stepMeta?.label}).`,
          },
    });

    void get().refreshVersions(id);
  },

  updateDraft: (updater) => {
    const currentDraft = get().draft;
    const ws = get().activeWorkspace;
    const { user } = useAuthStore.getState();
    if (!currentDraft || !ws || !user) return;

    const nextDraft = updater(currentDraft);
    const effectiveOnline = getEffectiveOnline(get().simulatedOffline);

    set({
      draft: nextDraft,
      syncStatus: get().activeConflict ? 'conflict' : 'saving_local',
    });

    if (localSaveTimer) clearTimeout(localSaveTimer);
    if (cloudSyncTimer) clearTimeout(cloudSyncTimer);

    localSaveTimer = setTimeout(() => {
      void get().flushLocalDraftNow();
    }, 150);

    if (effectiveOnline && !get().activeConflict) {
      cloudSyncTimer = setTimeout(() => {
        void get().syncNow();
      }, 1000);
    }
  },

  flushLocalDraftNow: async () => {
    const ws = get().activeWorkspace;
    const latestDraft = get().draft;
    const { user, deviceId, deviceName } = useAuthStore.getState();
    if (!ws || !latestDraft || !user) return;

    // Skip flushing if there are no unsaved changes compared to the synced workspace
    if (get().syncStatus === 'synced' && deepEqual(latestDraft, ws.snapshot)) {
      return;
    }

    const now = new Date().toISOString();
    const baseVer = get().baseVersion;

    await localDb.drafts.put({
      workspaceId: ws.id,
      userId: user.id,
      baseVersion: baseVer,
      isDirty: true,
      snapshot: latestDraft,
      lastSavedLocalAt: now,
      lastSyncedAt: get().lastSyncedAt,
      lastSyncedDeviceName: ws.lastDeviceName,
      lastSyncError: null,
    });

    await localDb.localHistory.add({
      workspaceId: ws.id,
      userId: user.id,
      version: baseVer,
      source: 'local',
      deviceId,
      deviceName,
      summary: `Local checkpoint at Step ${latestDraft.workflowStep}`,
      createdAt: now,
      snapshot: latestDraft,
    });

    const allLocal = await localDb.localHistory.where('workspaceId').equals(ws.id).toArray();
    if (allLocal.length > 25) {
      const toDelete = allLocal
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .slice(0, allLocal.length - 25)
        .map((e) => e.id!)
        .filter(Boolean);
      await localDb.localHistory.bulkDelete(toDelete);
    }

    const nowOnline = getEffectiveOnline(get().simulatedOffline);
    if (!nowOnline) {
      await localDb.outbox.where('workspaceId').equals(ws.id).delete();
      await localDb.outbox.add({
        workspaceId: ws.id,
        userId: user.id,
        baseVersion: baseVer,
        snapshot: latestDraft,
        queuedAt: now,
        retryCount: 0,
        lastError: 'Offline',
      });
      const count = await localDb.outbox.where('userId').equals(user.id).count();
      set({
        lastSavedLocalAt: now,
        syncStatus: get().activeConflict ? 'conflict' : 'offline',
        queuedCount: count,
      });
    } else {
      set({
        lastSavedLocalAt: now,
        syncStatus: get().activeConflict ? 'conflict' : 'saved_local',
      });
    }
  },

  syncNow: async (opts) => {
    const { activeWorkspace, draft, baseVersion, simulatedOffline } = get();
    const { token, user, deviceId, deviceName } = useAuthStore.getState();
    const targetSnapshot = opts?.snapshotOverride ?? draft;
    if (!activeWorkspace || !targetSnapshot || !token || !user) return;

    if (syncInFlight && !opts?.forceOverwrite) {
      pendingResync = true;
      return;
    }

    const effectiveOnline = getEffectiveOnline(simulatedOffline);
    if (!effectiveOnline) {
      const now = new Date().toISOString();
      await localDb.outbox.where('workspaceId').equals(activeWorkspace.id).delete();
      await localDb.outbox.add({
        workspaceId: activeWorkspace.id,
        userId: user.id,
        baseVersion,
        snapshot: targetSnapshot,
        queuedAt: now,
        retryCount: 0,
        lastError: 'Device offline',
      });
      const count = await localDb.outbox.where('userId').equals(user.id).count();
      set({ syncStatus: 'offline', queuedCount: count });
      return;
    }

    syncInFlight = true;
    set({ syncStatus: 'syncing', error: null });

    try {
      const { workspace } = await api.syncWorkspace(token, activeWorkspace.id, {
        baseVersion,
        deviceId,
        deviceName,
        clientUpdatedAt: new Date().toISOString(),
        snapshot: targetSnapshot,
        forceOverwrite: opts?.forceOverwrite,
        summary: opts?.summary,
      });

      const now = new Date().toISOString();
      await localDb.workspacesCache.put(workspace);

      const latestInMemoryDraft = get().draft;
      const editedDuringFlight =
        Boolean(latestInMemoryDraft) && !deepEqual(latestInMemoryDraft, targetSnapshot);

      if (editedDuringFlight && latestInMemoryDraft) {
        await localDb.drafts.put({
          workspaceId: workspace.id,
          userId: user.id,
          baseVersion: workspace.currentVersion,
          isDirty: true,
          snapshot: latestInMemoryDraft,
          lastSavedLocalAt: now,
          lastSyncedAt: workspace.updatedAt,
          lastSyncedDeviceName: workspace.lastDeviceName,
          lastSyncError: null,
        });

        set({
          activeWorkspace: workspace,
          baseVersion: workspace.currentVersion,
          syncStatus: 'saved_local',
          lastSyncedAt: workspace.updatedAt,
          activeConflict: null,
          workspaces: get().workspaces.map((w) => (w.id === workspace.id ? workspace : w)),
        });
        pendingResync = true;
      } else {
        await localDb.drafts.put({
          workspaceId: workspace.id,
          userId: user.id,
          baseVersion: workspace.currentVersion,
          isDirty: false,
          snapshot: workspace.snapshot,
          lastSavedLocalAt: now,
          lastSyncedAt: workspace.updatedAt,
          lastSyncedDeviceName: workspace.lastDeviceName,
          lastSyncError: null,
        });
        await localDb.outbox.where('workspaceId').equals(workspace.id).delete();
        const count = await localDb.outbox.where('userId').equals(user.id).count();

        set({
          activeWorkspace: workspace,
          ...(opts?.snapshotOverride || opts?.forceOverwrite ? { draft: workspace.snapshot } : {}),
          baseVersion: workspace.currentVersion,
          syncStatus: 'synced',
          lastSyncedAt: workspace.updatedAt,
          queuedCount: count,
          activeConflict: null,
          workspaces: get().workspaces.map((w) => (w.id === workspace.id ? workspace : w)),
        });
      }

      void get().refreshVersions(workspace.id);
    } catch (err) {
      if (err instanceof ConflictError) {
        const hasTrueConflict = err.conflict.diffs.some((d) => d.status === 'conflict');
        if (!hasTrueConflict && err.conflict.baseSnapshot) {
          // Non-overlapping changes across devices: auto-merge cleanly without interrupting user
          const merged = mergeSnapshots(
            err.conflict.localSnapshot,
            err.conflict.cloudSnapshot,
            err.conflict.baseSnapshot
          );
          syncInFlight = false;
          set({ draft: merged, baseVersion: err.conflict.cloudVersion });
          await get().syncNow({
            forceOverwrite: true,
            snapshotOverride: merged,
            summary: `Auto-merged non-conflicting updates (${deviceName})`,
          });
          return;
        }

        if (err.conflict.cloudDeviceId === deviceId && !hasTrueConflict) {
          // Same-device race with no conflicting fields: fast-forward baseVersion and keep local draft
          syncInFlight = false;
          set({ baseVersion: err.conflict.cloudVersion, activeConflict: null });
          await get().syncNow({ forceOverwrite: true });
          return;
        }

        set({
          syncStatus: 'conflict',
          activeConflict: err.conflict,
        });
        return;
      }

      // Network or server error: preserve local draft and queue in outbox
      const now = new Date().toISOString();
      const message = err instanceof Error ? err.message : 'Sync failed';
      await localDb.outbox.where('workspaceId').equals(activeWorkspace.id).delete();
      await localDb.outbox.add({
        workspaceId: activeWorkspace.id,
        userId: user.id,
        baseVersion,
        snapshot: targetSnapshot,
        queuedAt: now,
        retryCount: 1,
        lastError: message,
      });
      const count = await localDb.outbox.where('userId').equals(user.id).count();
      set({
        syncStatus: navigator.onLine && !simulatedOffline ? 'error' : 'offline',
        queuedCount: count,
        error: message,
      });
    } finally {
      syncInFlight = false;
      if (pendingResync && !get().activeConflict) {
        pendingResync = false;
        setTimeout(() => {
          void get().syncNow();
        }, 250);
      }
    }
  },

  flushOutbox: async () => {
    const { token, user, deviceId, deviceName } = useAuthStore.getState();
    if (!token || !user || !getEffectiveOnline(get().simulatedOffline)) return;

    const items = await localDb.outbox.where('userId').equals(user.id).toArray();
    for (const item of items) {
      try {
        const { workspace } = await api.syncWorkspace(token, item.workspaceId, {
          baseVersion: item.baseVersion,
          deviceId,
          deviceName,
          clientUpdatedAt: item.queuedAt,
          snapshot: item.snapshot,
        });
        await localDb.workspacesCache.put(workspace);
        await localDb.outbox.delete(item.id!);
        await localDb.drafts.put({
          workspaceId: workspace.id,
          userId: user.id,
          baseVersion: workspace.currentVersion,
          isDirty: false,
          snapshot: workspace.snapshot,
          lastSavedLocalAt: new Date().toISOString(),
          lastSyncedAt: workspace.updatedAt,
          lastSyncedDeviceName: workspace.lastDeviceName,
          lastSyncError: null,
        });

        if (get().activeWorkspace?.id === workspace.id) {
          set({
            activeWorkspace: workspace,
            draft: workspace.snapshot,
            baseVersion: workspace.currentVersion,
            syncStatus: 'synced',
            lastSyncedAt: workspace.updatedAt,
          });
          void get().refreshVersions(workspace.id);
        }
      } catch (err) {
        if (err instanceof ConflictError) {
          if (get().activeWorkspace?.id === item.workspaceId) {
            set({ syncStatus: 'conflict', activeConflict: err.conflict });
          }
          await localDb.outbox.delete(item.id!);
        }
      }
    }

    const remaining = await localDb.outbox.where('userId').equals(user.id).count();
    set({ queuedCount: remaining });
  },

  refreshVersions: async (workspaceId: string) => {
    const { token, user } = useAuthStore.getState();
    if (!token || !user) return;

    const localEntries = await localDb.localHistory
      .where('workspaceId')
      .equals(workspaceId)
      .toArray();

    const mappedLocal: StateVersionRecord[] = localEntries.map((e) => ({
      id: `local-${e.id}`,
      workspaceId: e.workspaceId,
      version: e.version,
      deviceId: e.deviceId,
      deviceName: e.deviceName,
      source: 'local',
      summary: e.summary,
      createdAt: e.createdAt,
      snapshot: e.snapshot,
    }));

    let cloudVersions: StateVersionRecord[] = [];
    if (getEffectiveOnline(get().simulatedOffline)) {
      try {
        const res = await api.listVersions(token, workspaceId);
        cloudVersions = res.versions;
      } catch {
        cloudVersions = [];
      }
    }

    const combined = [...cloudVersions, ...mappedLocal].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    set({ versions: combined });
  },

  restoreVersion: async (workspaceId: string, version: number) => {
    const { token, user, deviceId, deviceName } = useAuthStore.getState();
    if (!token || !user) return;

    try {
      const { workspace } = await api.restoreVersion(token, workspaceId, {
        version,
        deviceId,
        deviceName,
      });

      const now = new Date().toISOString();
      await localDb.workspacesCache.put(workspace);
      await localDb.drafts.put({
        workspaceId: workspace.id,
        userId: user.id,
        baseVersion: workspace.currentVersion,
        isDirty: false,
        snapshot: workspace.snapshot,
        lastSavedLocalAt: now,
        lastSyncedAt: workspace.updatedAt,
        lastSyncedDeviceName: workspace.lastDeviceName,
        lastSyncError: null,
      });

      const stepMeta = WORKFLOW_STEPS.find((s) => s.step === workspace.snapshot.workflowStep);
      set({
        activeWorkspace: workspace,
        draft: workspace.snapshot,
        baseVersion: workspace.currentVersion,
        syncStatus: 'synced',
        lastSyncedAt: workspace.updatedAt,
        activeConflict: null,
        recoveryNotice: {
          source: 'cloud',
          deviceName: workspace.lastDeviceName,
          timestamp: workspace.updatedAt,
          workflowStep: workspace.snapshot.workflowStep,
          workflowLabel: stepMeta?.label ?? `Step ${workspace.snapshot.workflowStep}`,
          unsavedEditsRestored: false,
          message: `Restored v${version} safely as new v${workspace.currentVersion}. Final publish action was NOT re-triggered.`,
        },
      });
      void get().refreshVersions(workspaceId);
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to restore version' });
    }
  },

  clearOldHistory: async (workspaceId: string) => {
    const { token } = useAuthStore.getState();
    await localDb.localHistory.where('workspaceId').equals(workspaceId).delete();

    if (token && getEffectiveOnline(get().simulatedOffline)) {
      try {
        await api.clearOldVersions(token, workspaceId);
      } catch {
        // ignore if offline
      }
    }

    await get().refreshVersions(workspaceId);
  },

  loadDevices: async () => {
    const { token } = useAuthStore.getState();
    if (!token || !getEffectiveOnline(get().simulatedOffline)) return;
    try {
      const { devices } = await api.listDevices(token);
      set({ devices });
    } catch {
      // ignore offline
    }
  },

  resolveConflict: async (resolvedSnapshot, summary) => {
    const conflict = get().activeConflict;
    if (!conflict) return;

    // Update baseVersion to the latest cloudVersion and push resolved snapshot
    set({
      draft: resolvedSnapshot,
      baseVersion: conflict.cloudVersion,
    });

    await get().syncNow({
      forceOverwrite: true,
      snapshotOverride: resolvedSnapshot,
      summary,
    });
  },

  applyCloudVersionFromRemote: async (workspaceId: string) => {
    const { activeWorkspace, syncStatus } = get();
    if (!activeWorkspace || activeWorkspace.id !== workspaceId) return;

    const { token, user } = useAuthStore.getState();
    if (!token || !user) return;

    const localDraft = await localDb.drafts.get(workspaceId);
    const hasUnsavedLocal = Boolean(localDraft?.isDirty) || syncStatus === 'saving_local' || syncStatus === 'saved_local';

    try {
      const { workspace: cloudWs } = await api.getWorkspace(token, workspaceId);
      await localDb.workspacesCache.put(cloudWs);

      // Ignore stale or self-originated SSE notifications
      if (
        cloudWs.currentVersion <= get().baseVersion ||
        cloudWs.lastDeviceId === useAuthStore.getState().deviceId
      ) {
        return;
      }

      if (!hasUnsavedLocal && localDraft) {
        const now = new Date().toISOString();
        await localDb.drafts.put({
          workspaceId: cloudWs.id,
          userId: user.id,
          baseVersion: cloudWs.currentVersion,
          isDirty: false,
          snapshot: cloudWs.snapshot,
          lastSavedLocalAt: now,
          lastSyncedAt: cloudWs.updatedAt,
          lastSyncedDeviceName: cloudWs.lastDeviceName,
          lastSyncError: null,
        });

        const stepMeta = WORKFLOW_STEPS.find((s) => s.step === cloudWs.snapshot.workflowStep);
        set({
          activeWorkspace: cloudWs,
          draft: cloudWs.snapshot,
          baseVersion: cloudWs.currentVersion,
          syncStatus: 'synced',
          lastSyncedAt: cloudWs.updatedAt,
          recoveryNotice: {
            source: 'cloud',
            deviceName: cloudWs.lastDeviceName,
            timestamp: cloudWs.updatedAt,
            workflowStep: cloudWs.snapshot.workflowStep,
            workflowLabel: stepMeta?.label ?? `Step ${cloudWs.snapshot.workflowStep}`,
            unsavedEditsRestored: false,
            message: `Live update synced from ${cloudWs.lastDeviceName} (v${cloudWs.currentVersion}, Step ${cloudWs.snapshot.workflowStep}).`,
          },
        });
        void get().refreshVersions(workspaceId);
      } else if (hasUnsavedLocal && get().draft) {
        const diffs = computeStateDiffs(get().draft!, cloudWs.snapshot, null);
        if (diffs.some((d) => d.status !== 'unchanged')) {
          set({
            syncStatus: 'conflict',
            activeConflict: {
              workspaceId: cloudWs.id,
              baseVersion: get().baseVersion,
              cloudVersion: cloudWs.currentVersion,
              cloudDeviceId: cloudWs.lastDeviceId,
              cloudDeviceName: cloudWs.lastDeviceName,
              cloudUpdatedAt: cloudWs.updatedAt,
              cloudSnapshot: cloudWs.snapshot,
              localSnapshot: get().draft!,
              baseSnapshot: null,
              diffs,
            },
          });
        } else {
          set({
            activeWorkspace: cloudWs,
            draft: cloudWs.snapshot,
            baseVersion: cloudWs.currentVersion,
            syncStatus: 'synced',
            lastSyncedAt: cloudWs.updatedAt,
          });
        }
      }
    } catch {
      // ignore transient errors
    }
  },
}));
