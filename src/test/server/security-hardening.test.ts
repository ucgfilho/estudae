import { describe, it, expect, vi } from 'vitest';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serveStaticFile } from '../../../server/index';
import { handleApiRequest } from '../../../server/app';
import { createAppContainer } from '../../../server/container';
import { parseRegisterDto, parseLoginDto } from '../../../server/dtos/auth.dto';
import { TooManyRequestsError } from '../../../server/errors/AppError';
import { AuthControls } from '../../../server/security/AuthState';

describe('security hardening', () => {
  it('requires eight characters at registration while allowing legacy login', () => {
    expect(() => parseRegisterDto({ email: 'a@example.com', password: '1234567' })).toThrow();
    expect(parseRegisterDto({ email: 'a@example.com', password: '12345678' }).password).toBe('12345678');
    expect(parseLoginDto({ email: 'a@example.com', password: '123456' }).password).toBe('123456');
  });
  it('limits mutations separately per user', async () => {
    const counts = new Map<string, number>();
    const controls = new AuthControls(Promise.resolve({ increment: async key => { const n = (counts.get(key) ?? 0) + 1; counts.set(key, n); return n; }, revoke: async () => {}, isRevoked: async () => false }), 'secret', false, [], 1);
    await controls.limitMutation('one');
    await expect(controls.limitMutation('one')).rejects.toMatchObject({ statusCode: 429 });
    await expect(controls.limitMutation('two')).resolves.toBeUndefined();
  });
  it('sends matching headers for static, error and API responses', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'headers-'));
    writeFileSync(join(dir, 'index.html'), 'ok');
    const container = createAppContainer({ dbPath: ':memory:', mongoUri: '', jwtSecret: 'test-secret-key-for-jwt-signing-only-2026', dataEncryptionKey: 'test-secret-key-for-data-encryption-only-2026', seedFilePath: '__none__' });
    const server = createServer((req, res) => { void handleApiRequest(container, req, res).then(handled => { if (!handled) serveStaticFile(dir, req, res); }); });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No address');
    try {
      for (const path of ['/', '/health', '/%00', '/api/health']) {
        const response = await fetch(`http://127.0.0.1:${address.port}${path}`);
        expect(response.headers.get('x-frame-options')).toBe('DENY');
        expect(response.headers.get('referrer-policy')).toBe('no-referrer');
        expect(response.headers.get('permissions-policy')).toBe('geolocation=(), microphone=(), camera=()');
        expect(response.headers.get('cross-origin-opener-policy')).toBe('same-origin');
        expect(response.headers.get('x-content-type-options')).toBe('nosniff');
        expect(response.headers.get('strict-transport-security')).toContain('max-age=');
      }
    } finally { server.close(); rmSync(dir, { recursive: true, force: true }); }
  });
  it('applies the mutation limiter to all protected write routes', async () => {
    const container = createAppContainer({ dbPath: ':memory:', mongoUri: '', jwtSecret: 'test-secret-key-for-jwt-signing-only-2026', dataEncryptionKey: 'test-secret-key-for-data-encryption-only-2026', seedFilePath: '__none__' });
    await container.seedReady;
    vi.spyOn(container.authGuard, 'authenticate').mockResolvedValue({ id: 'user', email: 'a@example.com', name: 'Test' });
    const limit = vi.spyOn(container.authControls, 'limitMutation').mockRejectedValue(new TooManyRequestsError());
    const server = createServer((req, res) => { void handleApiRequest(container, req, res); });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No address');
    try {
      for (const [method, path] of [['POST', '/api/study-data/batch'], ['PUT', '/api/study-data/workspace'], ['POST', '/api/study-data/reset'], ['POST', '/api/study-data/table/topics'], ['PATCH', '/api/auth/me'], ['DELETE', '/api/auth/me']]) {
        expect((await fetch(`http://127.0.0.1:${address.port}${path}`, { method })).status).toBe(429);
      }
      expect(limit).toHaveBeenCalledTimes(6);
      expect(limit).toHaveBeenCalledWith('user');
    } finally { server.close(); }
  });

  it('rejects dangerous nested JSON keys in authenticated writes', async () => {
    const container = createAppContainer({ dbPath: ':memory:', mongoUri: '', jwtSecret: 'test-secret-key-for-jwt-signing-only-2026', dataEncryptionKey: 'test-secret-key-for-data-encryption-only-2026', seedFilePath: '__none__' });
    await container.seedReady;
    vi.spyOn(container.authGuard, 'authenticate').mockResolvedValue({ id: 'user', email: 'a@example.com', name: 'Test' });
    const server = createServer((req, res) => { void handleApiRequest(container, req, res); });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No address');
    try {
      for (const key of ['$operator', '$', '__proto__', 'constructor', 'prototype']) {
        const body = JSON.stringify({ nested: [{ [key]: 'value' }] });
        const response = await fetch(`http://127.0.0.1:${address.port}/api/study-data/batch`, { method: 'POST', body, headers: { 'content-type': 'application/json' } });
        expect(response.status, key).toBe(422);
        expect((await response.json()).error).toBe('Chave inválida no JSON.');
      }
    } finally { server.close(); }
  });

  it('revokes the current token and clears the cookie when deleting the account', async () => {
    const container = createAppContainer({ dbPath: ':memory:', mongoUri: '', jwtSecret: 'test-secret-key-for-jwt-signing-only-2026', dataEncryptionKey: 'test-secret-key-for-data-encryption-only-2026', seedFilePath: '__none__' });
    await container.seedReady;
    const server = createServer((req, res) => { void handleApiRequest(container, req, res); });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No address');
    const base = `http://127.0.0.1:${address.port}/api/auth`;
    try {
      const registration = await fetch(`${base}/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'delete@example.com', password: 'password123' }) });
      expect(registration.status).toBe(201);
      const { token, user } = await registration.json();
      const cookie = `estudae_session=${token}`;
      const deletion = await fetch(`${base}/me`, { method: 'DELETE', headers: { cookie, 'x-estudae-session': user.id } });
      expect(deletion.status).toBe(200);
      expect(deletion.headers.get('set-cookie')).toMatch(/estudae_session=;.*Max-Age=0/);
      expect(await container.authControls.isRevoked(token)).toBe(true);
      expect((await fetch(`${base}/me`, { headers: { authorization: `Bearer ${token}` } })).status).toBe(401);
      expect((await fetch(`${base}/me`, { headers: { cookie, 'x-estudae-session': user.id } })).status).toBe(401);
    } finally { server.close(); }
  });

});
