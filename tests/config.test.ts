import { describe, expect, test, beforeEach, afterEach } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { resolveAuthToken, setAuthToken, setConfigDirOverride, writeConfig } from '../src/config/store.ts';

describe('resolveAuthToken', () => {
  let tempDir: string;
  const originalEnv = process.env.THINGS_AUTH_TOKEN;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'things-cli-test-'));
    setConfigDirOverride(tempDir);
    delete process.env.THINGS_AUTH_TOKEN;
  });

  afterEach(async () => {
    setConfigDirOverride(null);
    if (originalEnv !== undefined) {
      process.env.THINGS_AUTH_TOKEN = originalEnv;
    } else {
      delete process.env.THINGS_AUTH_TOKEN;
    }
    await rm(tempDir, { recursive: true, force: true });
  });

  test('flag takes precedence over env and file', async () => {
    process.env.THINGS_AUTH_TOKEN = 'env-token';
    await setAuthToken('file-token');
    const token = await resolveAuthToken('flag-token');
    expect(token).toBe('flag-token');
  });

  test('env takes precedence over file', async () => {
    process.env.THINGS_AUTH_TOKEN = 'env-token';
    await setAuthToken('file-token');
    const token = await resolveAuthToken();
    expect(token).toBe('env-token');
  });

  test('reads token from config file', async () => {
    await setAuthToken('file-token');
    const token = await resolveAuthToken();
    expect(token).toBe('file-token');
  });

  test('returns null when no token configured', async () => {
    const token = await resolveAuthToken();
    expect(token).toBeNull();
  });

  test('writeConfig persists auth token', async () => {
    await writeConfig({ authToken: 'persisted' });
    const token = await resolveAuthToken();
    expect(token).toBe('persisted');
  });
});
