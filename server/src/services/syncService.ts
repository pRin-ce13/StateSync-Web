import {
  computeStateDiffs,
  createDefaultSnapshot,
  type ConflictPayload,
  type SyncRequest,
  type WorkspaceRecord,
} from '@statesync/shared';
import { sseHub } from './sseHub.js';
import type { StateStore } from './store.js';

export type SyncOutcome =
  | { kind: 'ok'; workspace: WorkspaceRecord }
  | { kind: 'not_found' }
  | { kind: 'conflict'; conflict: ConflictPayload };

export class SyncService {
  constructor(private readonly store: StateStore) {}

  async ensureDemoWorkspace(userId: string): Promise<WorkspaceRecord[]> {
    const existing = await this.store.listWorkspaces(userId);
    if (existing.length > 0) {
      return existing;
    }

    const demoSnapshot = createDefaultSnapshot({
      workflowStep: 2,
    });

    const created = await this.store.createWorkspace({
      userId,
      name: demoSnapshot.name,
      description: demoSnapshot.description,
      isDemo: true,
      deviceId: 'seed-laptop-a',
      deviceName: 'MacBook Pro (Sample Origin)',
      snapshot: demoSnapshot,
    });

    return [created];
  }

  async syncWorkspace(workspaceId: string, userId: string, req: SyncRequest): Promise<SyncOutcome> {
    const current = await this.store.getWorkspace(workspaceId, userId);
    if (!current) {
      return { kind: 'not_found' };
    }

    // Version-aware conflict detection:
    // Prevent stale clients from silently overwriting newer cloud versions.
    if (req.baseVersion !== current.currentVersion && !req.forceOverwrite) {
      const baseRecord = await this.store.getVersion(workspaceId, userId, req.baseVersion);
      const baseSnapshot = baseRecord?.snapshot ?? null;
      const diffs = computeStateDiffs(req.snapshot, current.snapshot, baseSnapshot);
      const hasRealDifference = diffs.some((d) => d.status !== 'unchanged');

      if (!hasRealDifference) {
        return { kind: 'ok', workspace: current };
      }

      return {
        kind: 'conflict',
        conflict: {
          workspaceId,
          baseVersion: req.baseVersion,
          cloudVersion: current.currentVersion,
          cloudDeviceId: current.lastDeviceId,
          cloudDeviceName: current.lastDeviceName,
          cloudUpdatedAt: current.updatedAt,
          cloudSnapshot: current.snapshot,
          localSnapshot: req.snapshot,
          baseSnapshot,
          diffs,
        },
      };
    }

    const nextVersion = current.currentVersion + 1;
    const summary =
      req.summary ??
      (req.forceOverwrite
        ? `Resolved conflict from ${req.deviceName}`
        : `Step ${req.snapshot.workflowStep} updated on ${req.deviceName}`);

    const updated = await this.store.saveSyncedState({
      workspaceId,
      userId,
      nextVersion,
      deviceId: req.deviceId,
      deviceName: req.deviceName,
      summary,
      snapshot: req.snapshot,
    });

    await this.store.upsertDeviceSession({
      deviceId: req.deviceId,
      deviceName: req.deviceName,
      userId,
      activeWorkspaceId: workspaceId,
      status: 'online',
      lastSeenAt: new Date().toISOString(),
    });

    sseHub.broadcastToUser(
      userId,
      'workspace_updated',
      {
        workspaceId: updated.id,
        version: updated.currentVersion,
        deviceId: updated.lastDeviceId,
        deviceName: updated.lastDeviceName,
        updatedAt: updated.updatedAt,
      },
      req.deviceId
    );

    return { kind: 'ok', workspace: updated };
  }

  async restoreVersion(
    workspaceId: string,
    userId: string,
    targetVersion: number,
    deviceId: string,
    deviceName: string
  ): Promise<WorkspaceRecord | null> {
    const current = await this.store.getWorkspace(workspaceId, userId);
    if (!current) return null;

    const target = await this.store.getVersion(workspaceId, userId, targetVersion);
    if (!target) return null;

    // Never re-trigger publishing during restoration
    const safeSnapshot = {
      ...target.snapshot,
      isPublished: false,
      publishedAt: null,
    };

    const updated = await this.store.saveSyncedState({
      workspaceId,
      userId,
      nextVersion: current.currentVersion + 1,
      deviceId,
      deviceName,
      summary: `Restored from v${targetVersion} (${target.deviceName})`,
      snapshot: safeSnapshot,
    });

    sseHub.broadcastToUser(
      userId,
      'workspace_updated',
      {
        workspaceId: updated.id,
        version: updated.currentVersion,
        deviceId: updated.lastDeviceId,
        deviceName: updated.lastDeviceName,
        updatedAt: updated.updatedAt,
      },
      deviceId
    );

    return updated;
  }
}
