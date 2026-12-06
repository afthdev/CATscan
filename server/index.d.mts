import type http from 'node:http';

export function verifyImageMagicBytes(
  buffer: Buffer,
): 'image/jpeg' | 'image/png' | 'image/webp' | null;

export function handleBffRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
): Promise<void>;

export function createBffServer(): http.Server;
