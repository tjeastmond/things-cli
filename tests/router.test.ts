import { describe, expect, test, beforeEach, afterEach } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Database } from 'bun:sqlite';
import { runCreateCommand } from '../src/things/router.ts';
import { setAppleScriptExecutor } from '../src/things/applescript.ts';
import { setOpenThingsUrlOverride } from '../src/things/open.ts';
import { setThingsDbPathOverride } from '../src/things/db.ts';
import type { ParsedArgs } from '../src/cli/parser.ts';
import type { CommandDef } from '../src/commands/shared.ts';

const ADD_DEF: CommandDef = {
  name: 'add',
  allowedFlags: ['notes', 'when', 'tags', 'list', 'reveal', 'titles'],
  description: 'Add todo',
  options: [],
  examples: ['things add "Buy milk"'],
};

function parsedArgs(overrides: Partial<ParsedArgs> = {}): ParsedArgs {
  return {
    command: 'add',
    subcommand: null,
    global: { json: true, dryRun: false, help: false },
    flags: {},
    positional: [],
    ...overrides,
  };
}

describe('runCreateCommand', () => {
  const originalLog = console.log;
  let jsonOutput: string | null;
  let openCalled: boolean;
  let tempDir: string;
  let dbPath: string;

  beforeEach(async () => {
    jsonOutput = null;
    openCalled = false;
    console.log = (value?: unknown) => {
      jsonOutput = String(value);
    };

    tempDir = await mkdtemp(join(tmpdir(), 'things-cli-router-'));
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
      const rows: [string, string][] = [
        ['db-id-1', 'Fallback task'],
        ['db-id-a', 'A'],
        ['db-id-b', 'B'],
      ];
      for (const [id, title] of rows) {
        db.run('INSERT INTO TMTask (uuid, creationDate, type, trashed, title) VALUES (?, ?, ?, ?, ?)', [
          id,
          now,
          0,
          0,
          title,
        ]);
      }
      db.close();
      return true;
    });
  });

  afterEach(async () => {
    setAppleScriptExecutor(null);
    setOpenThingsUrlOverride(null);
    setThingsDbPathOverride(null);
    console.log = originalLog;
    await rm(tempDir, { recursive: true, force: true });
  });

  test('uses AppleScript path without opening URL when AS succeeds', async () => {
    setAppleScriptExecutor(async () => ({
      stdout: 'as-id-1',
      stderr: '',
      exitCode: 0,
    }));

    const exitCode = await runCreateCommand({ json: true }, parsedArgs(), ADD_DEF, {
      title: 'Buy milk',
    });

    expect(exitCode).toBe(0);
    expect(openCalled).toBe(false);
    expect(jsonOutput).toBe(
      JSON.stringify({
        ok: true,
        command: 'add',
        url: 'things:///add?title=Buy%20milk',
        opened: true,
        background: true,
        items: [{ id: 'as-id-1', title: 'Buy milk', type: 'todo' }],
        saved: true,
      }),
    );
  });

  test('falls back to URL and DB poll when AppleScript fails', async () => {
    setAppleScriptExecutor(async () => ({
      stdout: '',
      stderr: 'not authorized',
      exitCode: 1,
    }));

    const exitCode = await runCreateCommand({ json: true }, parsedArgs(), ADD_DEF, { title: 'Fallback task' });

    expect(exitCode).toBe(0);
    expect(openCalled).toBe(true);
    const parsed = JSON.parse(jsonOutput!);
    expect(parsed.items).toEqual([{ id: 'db-id-1', title: 'Fallback task', type: 'todo' }]);
    expect(parsed.saved).toBe(true);
    expect(parsed.idCapture).toBeUndefined();
  });

  test('skips AppleScript for unsupported flags and uses URL fallback', async () => {
    let asCalled = false;
    setAppleScriptExecutor(async () => {
      asCalled = true;
      return { stdout: 'unused', stderr: '', exitCode: 0 };
    });

    const exitCode = await runCreateCommand({ json: true }, parsedArgs({ flags: { titles: 'A\nB' } }), ADD_DEF);

    expect(exitCode).toBe(0);
    expect(asCalled).toBe(false);
    expect(openCalled).toBe(true);
  });

  test('dry-run skips AppleScript and URL open', async () => {
    let asCalled = false;
    setAppleScriptExecutor(async () => {
      asCalled = true;
      return { stdout: 'unused', stderr: '', exitCode: 0 };
    });

    const exitCode = await runCreateCommand(
      { json: true },
      parsedArgs({ global: { json: true, dryRun: true, help: false } }),
      ADD_DEF,
      { title: 'Dry run' },
    );

    expect(exitCode).toBe(0);
    expect(asCalled).toBe(false);
    expect(openCalled).toBe(false);
    expect(jsonOutput).toBe(
      JSON.stringify({
        ok: true,
        command: 'add',
        url: 'things:///add?title=Dry%20run',
        opened: false,
        background: true,
      }),
    );
  });
});
