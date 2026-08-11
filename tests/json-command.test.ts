import { describe, expect, test, beforeEach, afterEach } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Database } from 'bun:sqlite';
import { runJsonCreates } from '../src/things/router.ts';
import { setAppleScriptExecutor } from '../src/things/applescript.ts';
import { setOpenThingsUrlOverride } from '../src/things/open.ts';
import { setThingsDbPathOverride } from '../src/things/db.ts';
import { extractJsonCreateOperations } from '../src/things/create-items.ts';

describe('runJsonCreates', () => {
  let tempDir: string;
  let dbPath: string;
  let openCalled: boolean;

  beforeEach(async () => {
    openCalled = false;
    tempDir = await mkdtemp(join(tmpdir(), 'things-cli-json-'));
    dbPath = join(tempDir, 'main.sqlite');
    const db = new Database(dbPath);
    db.run(`
      CREATE TABLE TMTask (
        uuid TEXT PRIMARY KEY,
        creationDate REAL,
        type INTEGER,
        trashed INTEGER,
        title TEXT
      )
    `);
    db.close();
    setThingsDbPathOverride(dbPath);

    setOpenThingsUrlOverride(async () => {
      openCalled = true;
      const db = new Database(dbPath);
      const now = Date.now() / 1000;
      db.run('INSERT INTO TMTask (uuid, creationDate, type, trashed, title) VALUES (?, ?, ?, ?, ?)', [
        'db-json-1',
        now,
        0,
        0,
        'Fallback todo',
      ]);
      db.close();
      return true;
    });
  });

  afterEach(async () => {
    setAppleScriptExecutor(null);
    setOpenThingsUrlOverride(null);
    setThingsDbPathOverride(null);
    await rm(tempDir, { recursive: true, force: true });
  });

  test('uses AppleScript for simple create-only JSON without opening URL', async () => {
    setAppleScriptExecutor(async () => ({
      stdout: 'as-json-1',
      stderr: '',
      exitCode: 0,
    }));

    const payload = [{ type: 'to-do', attributes: { title: 'Buy milk' } }];
    const createOps = extractJsonCreateOperations(payload);
    const result = await runJsonCreates(createOps);

    expect(openCalled).toBe(false);
    expect(result.items).toEqual([{ id: 'as-json-1', title: 'Buy milk', type: 'todo' }]);
    expect(result.saved).toBe(true);
    expect(result.opened).toBe(true);
    expect(result.url).toContain('things:///json?data=');
  });

  test('falls back to URL and DB poll when AppleScript fails', async () => {
    setAppleScriptExecutor(async () => ({
      stdout: '',
      stderr: 'not authorized',
      exitCode: 1,
    }));

    const payload = [{ type: 'to-do', attributes: { title: 'Fallback todo' } }];
    const createOps = extractJsonCreateOperations(payload);
    const result = await runJsonCreates(createOps);

    expect(openCalled).toBe(true);
    expect(result.items).toEqual([{ id: 'db-json-1', title: 'Fallback todo', type: 'todo' }]);
    expect(result.saved).toBe(true);
  });

  test('returns partial idCapture when AppleScript fails mid-batch', async () => {
    let callCount = 0;
    setAppleScriptExecutor(async () => {
      callCount += 1;
      if (callCount === 1) {
        return { stdout: 'as-first', stderr: '', exitCode: 0 };
      }
      return { stdout: '', stderr: 'not authorized', exitCode: 1 };
    });

    const payload = [
      { type: 'to-do', attributes: { title: 'First' } },
      { type: 'to-do', attributes: { title: 'Second' } },
    ];
    const createOps = extractJsonCreateOperations(payload);
    const result = await runJsonCreates(createOps);

    expect(openCalled).toBe(false);
    expect(result.items).toEqual([{ id: 'as-first', title: 'First', type: 'todo' }]);
    expect(result.idCapture).toBe('partial');
    expect(result.idCaptureExpected).toBe(2);
    expect(result.saved).toBe(true);
  });

  test('uses URL fallback for nested project items', async () => {
    let asCalled = false;
    setAppleScriptExecutor(async () => {
      asCalled = true;
      return { stdout: 'unused', stderr: '', exitCode: 0 };
    });

    const payload = [
      {
        type: 'project',
        attributes: {
          title: 'Shopping',
          items: [{ type: 'to-do', attributes: { title: 'Milk' } }],
        },
      },
    ];
    const createOps = extractJsonCreateOperations(payload);
    const result = await runJsonCreates(createOps);

    expect(asCalled).toBe(false);
    expect(openCalled).toBe(true);
    expect(result.items).toEqual([]);
    expect(result.idCapture).toBe('failed');
  });
});
