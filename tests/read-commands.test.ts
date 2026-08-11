import { describe, expect, test, beforeEach, afterEach } from 'bun:test';
import { runList } from '../src/commands/list.ts';
import { runGet } from '../src/commands/get.ts';
import { setAppleScriptExecutor } from '../src/things/applescript.ts';
import type { ParsedArgs } from '../src/cli/parser.ts';

function parsedArgs(overrides: Partial<ParsedArgs> = {}): ParsedArgs {
  return {
    command: 'list',
    subcommand: null,
    global: { json: true, dryRun: false, help: false },
    flags: {},
    positional: [],
    ...overrides,
  };
}

describe('runList', () => {
  const originalLog = console.log;
  let jsonOutput: string | null;

  beforeEach(() => {
    jsonOutput = null;
    console.log = (value?: unknown) => {
      jsonOutput = String(value);
    };
  });

  afterEach(() => {
    console.log = originalLog;
    setAppleScriptExecutor(null);
  });

  test('requires --inbox or --today', async () => {
    const exitCode = await runList({ json: true }, parsedArgs({ command: 'list' }));
    expect(exitCode).toBe(2);
    expect(jsonOutput).toContain('missing_required_flag');
  });

  test('returns inbox todos as JSON', async () => {
    setAppleScriptExecutor(async () => ({
      stdout: 'id-1\tMilk',
      stderr: '',
      exitCode: 0,
    }));

    const exitCode = await runList({ json: true }, parsedArgs({ flags: { inbox: 'true' } }));
    expect(exitCode).toBe(0);
    const payload = JSON.parse(jsonOutput!);
    expect(payload).toEqual({
      ok: true,
      command: 'list',
      scope: 'inbox',
      items: [{ id: 'id-1', title: 'Milk', type: 'todo' }],
      count: 1,
    });
  });
});

describe('runGet', () => {
  const originalLog = console.log;
  let jsonOutput: string | null;

  beforeEach(() => {
    jsonOutput = null;
    console.log = (value?: unknown) => {
      jsonOutput = String(value);
    };
  });

  afterEach(() => {
    console.log = originalLog;
    setAppleScriptExecutor(null);
  });

  test('requires --id', async () => {
    const exitCode = await runGet({ json: true }, parsedArgs({ command: 'get' }));
    expect(exitCode).toBe(2);
    expect(jsonOutput).toContain('missing_required_flag');
  });

  test('returns item as JSON', async () => {
    setAppleScriptExecutor(async () => ({
      stdout: 'todo\tabc\tTask\t\topen',
      stderr: '',
      exitCode: 0,
    }));

    const exitCode = await runGet({ json: true }, parsedArgs({ command: 'get', flags: { id: 'abc' } }));
    expect(exitCode).toBe(0);
    const payload = JSON.parse(jsonOutput!);
    expect(payload.item).toEqual({
      type: 'todo',
      id: 'abc',
      title: 'Task',
      status: 'open',
    });
  });
});
