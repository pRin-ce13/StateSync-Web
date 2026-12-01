import type { Response } from 'express';

interface SseClient {
  id: string;
  userId: string;
  deviceId: string;
  res: Response;
}

class SseHub {
  private clients = new Map<string, SseClient>();

  addClient(userId: string, deviceId: string, res: Response): string {
    const id = `${userId}:${deviceId}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
    this.clients.set(id, { id, userId, deviceId, res });
    return id;
  }

  removeClient(clientId: string): void {
    this.clients.delete(clientId);
  }

  broadcastToUser(userId: string, event: string, payload: unknown, excludeDeviceId?: string): void {
    const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of this.clients.values()) {
      if (client.userId === userId && client.deviceId !== excludeDeviceId) {
        client.res.write(data);
      }
    }
  }
}

export const sseHub = new SseHub();
