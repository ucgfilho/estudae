import { createHash } from 'node:crypto';
import type { ContestWorkspaceSummary } from '../../src/db/types';
import type { ISensitiveDataCipher } from '../interfaces/ISensitiveDataCipher';

let connection: ReturnType<typeof connect> | undefined;
let retryAfter = 0;

async function connect(url: string) {
  const { createClient } = await import('@redis/client');
  const client = createClient({
    url, socket: { connectTimeout: 500, reconnectStrategy: false },
    commandOptions: { timeout: 250 }, disableOfflineQueue: true,
  });
  client.on('error', () => {
    connection = undefined;
    retryAfter = Date.now() + 30000;
  });
  await client.connect();
  return client;
}

// Key by the exact encrypted revision so updates and deletes cannot serve stale summaries.
export async function cachedSummary(
  owner: string, scope: string, payload: string, cipher: ISensitiveDataCipher,
  compute: () => ContestWorkspaceSummary | null,
) {
  const url = process.env.REDIS_URL;
  if (!url || Date.now() < retryAfter) return compute();
  const key = 'summary:v1:' + createHash('sha256').update(JSON.stringify([owner, scope, payload])).digest('hex');
  let client;
  try {
    client = await (connection ??= connect(url));
    const hit = await client.get(key);
    if (hit) {
      const cached = JSON.parse(cipher.decryptForTenant(owner, hit));
      if (cached.key === key) return cached.summary as ContestWorkspaceSummary | null;
    }
  } catch {
    connection = undefined;
    retryAfter = Date.now() + 30000;
    return compute();
  }
  const summary = compute();
  const encrypted = cipher.encryptForTenant(owner, JSON.stringify({ key, summary }));
  await client.set(key, encrypted, { EX: 300 }).catch(() => {});
  return summary;
}
