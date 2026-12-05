import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createDefaultSnapshot } from '@statesync/shared';
import { createApp } from '../app.js';
import { LocalFileStore } from '../services/store.js';

function createTestApp() {
  const tmpFile = path.join(os.tmpdir(), `statesync-test-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
  const store = new LocalFileStore(tmpFile);
  return { app: createApp(store), tmpFile };
}

const cleanupFiles: string[] = [];

afterEach(() => {
  for (const file of cleanupFiles.splice(0)) {
    if (fs.existsSync(file)) {
      fs.rmSync(file, { force: true });
    }
  }
});

describe('StateSync API & Sync Engine', () => {
  it('allows CORS from both dev (5173) and preview (4173) localhost origins', async () => {
    const { app, tmpFile } = createTestApp();
    cleanupFiles.push(tmpFile);

    for (const origin of ['http://localhost:5173', 'http://localhost:4173']) {
      const res = await request(app).post('/api/auth/demo').set('Origin', origin);
      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe(origin);
    }
  });

  it('rejects unauthenticated requests to workspaces', async () => {
    const { app, tmpFile } = createTestApp();
    cleanupFiles.push(tmpFile);

    const res = await request(app).get('/api/workspaces');
    expect(res.status).toBe(401);
  });

  it('supports demo auth, workspace creation, version sync, 409 conflict, and version restore', async () => {
    const { app, tmpFile } = createTestApp();
    cleanupFiles.push(tmpFile);

    const authRes = await request(app).post('/api/auth/demo');
    expect(authRes.status).toBe(200);
    const token = authRes.body.token as string;
    expect(token).toBe('demo:demo-judge');

    // List workspaces auto-provisions the sample workspace
    const listRes = await request(app).get('/api/workspaces').set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.workspaces.length).toBe(1);

    const ws = listRes.body.workspaces[0];
    expect(ws.currentVersion).toBe(1);

    // Device A syncs v1 -> v2
    const deviceASnapshot = createDefaultSnapshot({
      ...ws.snapshot,
      workflowStep: 3,
      unsavedNotes: 'Updated on Laptop A',
    });

    const syncA = await request(app)
      .put(`/api/workspaces/${ws.id}/sync`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        baseVersion: 1,
        deviceId: 'laptop-a',
        deviceName: 'Laptop A',
        clientUpdatedAt: new Date().toISOString(),
        snapshot: deviceASnapshot,
      });

    expect(syncA.status).toBe(200);
    expect(syncA.body.workspace.currentVersion).toBe(2);

    // Stale Device B tries to sync from baseVersion=1 -> triggers 409 Conflict
    const deviceBSnapshot = createDefaultSnapshot({
      ...ws.snapshot,
      name: 'Conflicting Title from Device B',
      unsavedNotes: 'Edited offline on Device B',
    });

    const syncB = await request(app)
      .put(`/api/workspaces/${ws.id}/sync`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        baseVersion: 1,
        deviceId: 'device-b',
        deviceName: 'Device B',
        clientUpdatedAt: new Date().toISOString(),
        snapshot: deviceBSnapshot,
      });

    expect(syncB.status).toBe(409);
    expect(syncB.body.conflict.cloudVersion).toBe(2);
    expect(syncB.body.conflict.baseVersion).toBe(1);
    const noteDiff = syncB.body.conflict.diffs.find((d: { field: string }) => d.field === 'unsavedNotes');
    expect(noteDiff.status).toBe('conflict');

    // Restore v1 safely -> creates v3 with v1 snapshot and never auto-publishes
    const restoreRes = await request(app)
      .post(`/api/workspaces/${ws.id}/restore`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        version: 1,
        deviceId: 'device-b',
        deviceName: 'Device B',
      });

    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.workspace.currentVersion).toBe(3);
    expect(restoreRes.body.workspace.snapshot.workflowStep).toBe(2);
    expect(restoreRes.body.workspace.snapshot.isPublished).toBe(false);

    // Clear old versions while keeping current v3
    const clearRes = await request(app)
      .delete(`/api/workspaces/${ws.id}/versions`)
      .set('Authorization', `Bearer ${token}`);
    expect(clearRes.status).toBe(200);
    expect(clearRes.body.keptVersion).toBe(3);

    const versionsAfter = await request(app)
      .get(`/api/workspaces/${ws.id}/versions`)
      .set('Authorization', `Bearer ${token}`);
    expect(versionsAfter.body.versions).toHaveLength(1);
    expect(versionsAfter.body.versions[0].version).toBe(3);
  });
});
