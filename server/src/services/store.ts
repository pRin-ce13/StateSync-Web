import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  createDefaultSnapshot,
  type DeviceSession,
  type StateVersionRecord,
  type WorkspaceRecord,
  type WorkspaceSnapshotPayload,
} from '@statesync/shared';
import { env, isSupabaseConfigured } from '../config/env.js';
import { getSupabaseAdmin } from '../config/supabase.js';

export interface CreateWorkspaceInput {
  userId: string;
  name: string;
  description: string;
  isDemo?: boolean;
  deviceId: string;
  deviceName: string;
  snapshot?: WorkspaceSnapshotPayload;
}

export interface SaveStateInput {
  workspaceId: string;
  userId: string;
  nextVersion: number;
  deviceId: string;
  deviceName: string;
  summary: string;
  snapshot: WorkspaceSnapshotPayload;
}

export interface StateStore {
  listWorkspaces(userId: string): Promise<WorkspaceRecord[]>;
  getWorkspace(workspaceId: string, userId: string): Promise<WorkspaceRecord | null>;
  createWorkspace(input: CreateWorkspaceInput): Promise<WorkspaceRecord>;
  deleteWorkspace(workspaceId: string, userId: string): Promise<boolean>;
  saveSyncedState(input: SaveStateInput): Promise<WorkspaceRecord>;
  listVersions(workspaceId: string, userId: string): Promise<StateVersionRecord[]>;
  getVersion(workspaceId: string, userId: string, version: number): Promise<StateVersionRecord | null>;
  clearOldVersions(workspaceId: string, userId: string, keepVersion: number): Promise<number>;
  upsertDeviceSession(session: DeviceSession): Promise<void>;
  listDeviceSessions(userId: string): Promise<DeviceSession[]>;
}

interface LocalDbSchema {
  workspaces: WorkspaceRecord[];
  versions: StateVersionRecord[];
  devices: DeviceSession[];
}

export class LocalFileStore implements StateStore {
  private filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  private readDb(): LocalDbSchema {
    try {
      if (!fs.existsSync(this.filePath)) {
        return { workspaces: [], versions: [], devices: [] };
      }
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<LocalDbSchema>;
      return {
        workspaces: parsed.workspaces ?? [],
        versions: parsed.versions ?? [],
        devices: parsed.devices ?? [],
      };
    } catch {
      return { workspaces: [], versions: [], devices: [] };
    }
  }

  private writeDb(db: LocalDbSchema): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
    fs.renameSync(tmpPath, this.filePath);
  }

  async listWorkspaces(userId: string): Promise<WorkspaceRecord[]> {
    const db = this.readDb();
    return db.workspaces
      .filter((w) => w.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getWorkspace(workspaceId: string, userId: string): Promise<WorkspaceRecord | null> {
    const db = this.readDb();
    return db.workspaces.find((w) => w.id === workspaceId && w.userId === userId) ?? null;
  }

  async createWorkspace(input: CreateWorkspaceInput): Promise<WorkspaceRecord> {
    const db = this.readDb();
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const snapshot =
      input.snapshot ??
      createDefaultSnapshot({
        name: input.name,
        description: input.description,
      });

    const workspace: WorkspaceRecord = {
      id,
      userId: input.userId,
      name: snapshot.name,
      description: snapshot.description,
      isDemo: Boolean(input.isDemo),
      currentVersion: 1,
      lastDeviceId: input.deviceId,
      lastDeviceName: input.deviceName,
      createdAt: now,
      updatedAt: now,
      snapshot,
    };

    const initialVersion: StateVersionRecord = {
      id: crypto.randomUUID(),
      workspaceId: id,
      version: 1,
      deviceId: input.deviceId,
      deviceName: input.deviceName,
      source: 'cloud',
      summary: 'Initial workspace state',
      createdAt: now,
      snapshot,
    };

    db.workspaces.push(workspace);
    db.versions.push(initialVersion);
    this.writeDb(db);
    return workspace;
  }

  async deleteWorkspace(workspaceId: string, userId: string): Promise<boolean> {
    const db = this.readDb();
    const before = db.workspaces.length;
    db.workspaces = db.workspaces.filter((w) => !(w.id === workspaceId && w.userId === userId));
    if (db.workspaces.length === before) return false;
    db.versions = db.versions.filter((v) => v.workspaceId !== workspaceId);
    this.writeDb(db);
    return true;
  }

  async saveSyncedState(input: SaveStateInput): Promise<WorkspaceRecord> {
    const db = this.readDb();
    const idx = db.workspaces.findIndex((w) => w.id === input.workspaceId && w.userId === input.userId);
    if (idx === -1) {
      throw new Error('Workspace not found');
    }

    const now = new Date().toISOString();
    const existing = db.workspaces[idx];
    const updated: WorkspaceRecord = {
      ...existing,
      name: input.snapshot.name,
      description: input.snapshot.description,
      currentVersion: input.nextVersion,
      lastDeviceId: input.deviceId,
      lastDeviceName: input.deviceName,
      updatedAt: now,
      snapshot: input.snapshot,
    };

    db.workspaces[idx] = updated;
    db.versions.push({
      id: crypto.randomUUID(),
      workspaceId: input.workspaceId,
      version: input.nextVersion,
      deviceId: input.deviceId,
      deviceName: input.deviceName,
      source: 'cloud',
      summary: input.summary,
      createdAt: now,
      snapshot: input.snapshot,
    });

    this.writeDb(db);
    return updated;
  }

  async listVersions(workspaceId: string, userId: string): Promise<StateVersionRecord[]> {
    const ws = await this.getWorkspace(workspaceId, userId);
    if (!ws) return [];
    const db = this.readDb();
    return db.versions
      .filter((v) => v.workspaceId === workspaceId)
      .sort((a, b) => b.version - a.version);
  }

  async getVersion(workspaceId: string, userId: string, version: number): Promise<StateVersionRecord | null> {
    const ws = await this.getWorkspace(workspaceId, userId);
    if (!ws) return null;
    const db = this.readDb();
    return db.versions.find((v) => v.workspaceId === workspaceId && v.version === version) ?? null;
  }

  async clearOldVersions(workspaceId: string, userId: string, keepVersion: number): Promise<number> {
    const ws = await this.getWorkspace(workspaceId, userId);
    if (!ws) return 0;
    const db = this.readDb();
    const before = db.versions.length;
    db.versions = db.versions.filter((v) => v.workspaceId !== workspaceId || v.version === keepVersion);
    this.writeDb(db);
    return before - db.versions.length;
  }

  async upsertDeviceSession(session: DeviceSession): Promise<void> {
    const db = this.readDb();
    const idx = db.devices.findIndex((d) => d.userId === session.userId && d.deviceId === session.deviceId);
    if (idx >= 0) {
      db.devices[idx] = session;
    } else {
      db.devices.push(session);
    }
    this.writeDb(db);
  }

  async listDeviceSessions(userId: string): Promise<DeviceSession[]> {
    const db = this.readDb();
    return db.devices
      .filter((d) => d.userId === userId)
      .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
  }
}

export class SupabaseStore implements StateStore {
  private get client() {
    const c = getSupabaseAdmin();
    if (!c) {
      throw new Error('Supabase client is not configured');
    }
    return c;
  }

  async listWorkspaces(userId: string): Promise<WorkspaceRecord[]> {
    const { data, error } = await this.client
      .from('workspaces')
      .select('*, workspace_states(snapshot)')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error) throw new Error(error.message);

    return (data ?? []).map((row) => this.mapWorkspaceRow(row));
  }

  async getWorkspace(workspaceId: string, userId: string): Promise<WorkspaceRecord | null> {
    const { data, error } = await this.client
      .from('workspaces')
      .select('*, workspace_states(snapshot)')
      .eq('id', workspaceId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) return null;
    return this.mapWorkspaceRow(data);
  }

  async createWorkspace(input: CreateWorkspaceInput): Promise<WorkspaceRecord> {
    const now = new Date().toISOString();
    const snapshot =
      input.snapshot ??
      createDefaultSnapshot({
        name: input.name,
        description: input.description,
      });

    const { data: wsRow, error: wsErr } = await this.client
      .from('workspaces')
      .insert({
        user_id: input.userId,
        name: snapshot.name,
        description: snapshot.description,
        is_demo: Boolean(input.isDemo),
        current_version: 1,
        last_device_id: input.deviceId,
        last_device_name: input.deviceName,
        created_at: now,
        updated_at: now,
      })
      .select()
      .single();

    if (wsErr || !wsRow) throw new Error(wsErr?.message ?? 'Failed to create workspace');

    const { error: stateErr } = await this.client.from('workspace_states').insert({
      workspace_id: wsRow.id,
      user_id: input.userId,
      version: 1,
      device_id: input.deviceId,
      device_name: input.deviceName,
      snapshot,
      updated_at: now,
    });

    if (stateErr) throw new Error(stateErr.message);

    const { error: verErr } = await this.client.from('state_versions').insert({
      workspace_id: wsRow.id,
      user_id: input.userId,
      version: 1,
      device_id: input.deviceId,
      device_name: input.deviceName,
      source: 'cloud',
      summary: 'Initial workspace state',
      snapshot,
      created_at: now,
    });

    if (verErr) throw new Error(verErr.message);

    return {
      id: wsRow.id,
      userId: wsRow.user_id,
      name: wsRow.name,
      description: wsRow.description,
      isDemo: wsRow.is_demo,
      currentVersion: wsRow.current_version,
      lastDeviceId: wsRow.last_device_id,
      lastDeviceName: wsRow.last_device_name,
      createdAt: wsRow.created_at,
      updatedAt: wsRow.updated_at,
      snapshot,
    };
  }

  async deleteWorkspace(workspaceId: string, userId: string): Promise<boolean> {
    const { data, error } = await this.client
      .from('workspaces')
      .delete()
      .eq('id', workspaceId)
      .eq('user_id', userId)
      .select('id');

    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  }

  async saveSyncedState(input: SaveStateInput): Promise<WorkspaceRecord> {
    const now = new Date().toISOString();

    const { data: wsRow, error: wsErr } = await this.client
      .from('workspaces')
      .update({
        name: input.snapshot.name,
        description: input.snapshot.description,
        current_version: input.nextVersion,
        last_device_id: input.deviceId,
        last_device_name: input.deviceName,
        updated_at: now,
      })
      .eq('id', input.workspaceId)
      .eq('user_id', input.userId)
      .select()
      .single();

    if (wsErr || !wsRow) throw new Error(wsErr?.message ?? 'Workspace update failed');

    const { error: stateErr } = await this.client.from('workspace_states').upsert({
      workspace_id: input.workspaceId,
      user_id: input.userId,
      version: input.nextVersion,
      device_id: input.deviceId,
      device_name: input.deviceName,
      snapshot: input.snapshot,
      updated_at: now,
    });

    if (stateErr) throw new Error(stateErr.message);

    const { error: verErr } = await this.client.from('state_versions').insert({
      workspace_id: input.workspaceId,
      user_id: input.userId,
      version: input.nextVersion,
      device_id: input.deviceId,
      device_name: input.deviceName,
      source: 'cloud',
      summary: input.summary,
      snapshot: input.snapshot,
      created_at: now,
    });

    if (verErr) throw new Error(verErr.message);

    return {
      id: wsRow.id,
      userId: wsRow.user_id,
      name: wsRow.name,
      description: wsRow.description,
      isDemo: wsRow.is_demo,
      currentVersion: wsRow.current_version,
      lastDeviceId: wsRow.last_device_id,
      lastDeviceName: wsRow.last_device_name,
      createdAt: wsRow.created_at,
      updatedAt: wsRow.updated_at,
      snapshot: input.snapshot,
    };
  }

  async listVersions(workspaceId: string, userId: string): Promise<StateVersionRecord[]> {
    const { data, error } = await this.client
      .from('state_versions')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('user_id', userId)
      .order('version', { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      workspaceId: row.workspace_id,
      version: row.version,
      deviceId: row.device_id,
      deviceName: row.device_name,
      source: row.source === 'local' ? 'local' : 'cloud',
      summary: row.summary,
      createdAt: row.created_at,
      snapshot: row.snapshot as WorkspaceSnapshotPayload,
    }));
  }

  async getVersion(workspaceId: string, userId: string, version: number): Promise<StateVersionRecord | null> {
    const { data, error } = await this.client
      .from('state_versions')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('user_id', userId)
      .eq('version', version)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) return null;
    return {
      id: data.id,
      workspaceId: data.workspace_id,
      version: data.version,
      deviceId: data.device_id,
      deviceName: data.device_name,
      source: data.source === 'local' ? 'local' : 'cloud',
      summary: data.summary,
      createdAt: data.created_at,
      snapshot: data.snapshot as WorkspaceSnapshotPayload,
    };
  }

  async clearOldVersions(workspaceId: string, userId: string, keepVersion: number): Promise<number> {
    const { data, error } = await this.client
      .from('state_versions')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('user_id', userId)
      .neq('version', keepVersion)
      .select('id');

    if (error) throw new Error(error.message);
    return (data ?? []).length;
  }

  async upsertDeviceSession(session: DeviceSession): Promise<void> {
    const { error } = await this.client.from('device_sessions').upsert(
      {
        device_id: session.deviceId,
        user_id: session.userId,
        device_name: session.deviceName,
        active_workspace_id: session.activeWorkspaceId,
        status: session.status,
        last_seen_at: session.lastSeenAt,
      },
      { onConflict: 'user_id,device_id' }
    );
    if (error) throw new Error(error.message);
  }

  async listDeviceSessions(userId: string): Promise<DeviceSession[]> {
    const { data, error } = await this.client
      .from('device_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('last_seen_at', { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      deviceId: row.device_id,
      deviceName: row.device_name,
      userId: row.user_id,
      lastSeenAt: row.last_seen_at,
      activeWorkspaceId: row.active_workspace_id,
      status: row.status === 'offline' ? 'offline' : 'online',
    }));
  }

  private mapWorkspaceRow(row: Record<string, unknown>): WorkspaceRecord {
    const stateJoin = row.workspace_states as
      | { snapshot: WorkspaceSnapshotPayload }
      | Array<{ snapshot: WorkspaceSnapshotPayload }>
      | null
      | undefined;

    const snapshot = Array.isArray(stateJoin)
      ? stateJoin[0]?.snapshot
      : stateJoin?.snapshot;

    return {
      id: row.id as string,
      userId: row.user_id as string,
      name: row.name as string,
      description: row.description as string,
      isDemo: Boolean(row.is_demo),
      currentVersion: row.current_version as number,
      lastDeviceId: row.last_device_id as string,
      lastDeviceName: row.last_device_name as string,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
      snapshot:
        snapshot ??
        createDefaultSnapshot({
          name: row.name as string,
          description: row.description as string,
        }),
    };
  }
}

export function createStore(overrideFilePath?: string): StateStore {
  if (!overrideFilePath && isSupabaseConfigured) {
    return new SupabaseStore();
  }
  return new LocalFileStore(overrideFilePath ?? env.dataFilePath);
}
