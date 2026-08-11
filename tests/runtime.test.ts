import { describe, expect, test, beforeEach, afterEach } from 'bun:test';
import { EXIT_ERROR } from '../src/cli/exit-codes.ts';
import {
  ensureThingsReady,
  setRuntimeCheckOverrides,
  THINGS_APP_PATH,
  THINGS_BUNDLE_ID,
  THINGS_PROCESS_NAME,
} from '../src/things/runtime.ts';

describe('runtime constants', () => {
  test('exports expected Things 3 identifiers', () => {
    expect(THINGS_APP_PATH).toBe('/Applications/Things3.app');
    expect(THINGS_PROCESS_NAME).toBe('Things3');
    expect(THINGS_BUNDLE_ID).toBe('com.culturedcode.ThingsMac');
  });
});

describe('ensureThingsReady', () => {
  const originalLog = console.log;
  const originalError = console.error;
  let jsonOutput: string | null;
  let stderrLines: string[];

  beforeEach(() => {
    jsonOutput = null;
    stderrLines = [];
    console.log = (value?: unknown) => {
      jsonOutput = String(value);
    };
    console.error = (value?: unknown) => {
      stderrLines.push(String(value));
    };
  });

  afterEach(() => {
    setRuntimeCheckOverrides(null);
    console.log = originalLog;
    console.error = originalError;
  });

  test('skips guard when dryRun is true', async () => {
    setRuntimeCheckOverrides({
      isInstalled: async () => false,
      isRunning: async () => false,
    });

    const exitCode = await ensureThingsReady({ json: false }, { dryRun: true });
    expect(exitCode).toBeNull();
    expect(jsonOutput).toBeNull();
    expect(stderrLines).toEqual([]);
  });

  test('returns EXIT_ERROR when Things is not installed', async () => {
    setRuntimeCheckOverrides({
      isInstalled: async () => false,
      isRunning: async () => true,
    });

    const exitCode = await ensureThingsReady({ json: true }, { dryRun: false });
    expect(exitCode).toBe(EXIT_ERROR);
    expect(jsonOutput).toBe(
      JSON.stringify({
        ok: false,
        error: 'things_not_installed',
        message: 'Things 3 is not installed.',
        example: 'Install Things 3 from the Mac App Store: https://culturedcode.com/things/',
      }),
    );
  });

  test('returns EXIT_ERROR when Things is not running', async () => {
    setRuntimeCheckOverrides({
      isInstalled: async () => true,
      isRunning: async () => false,
    });

    const exitCode = await ensureThingsReady({ json: true }, { dryRun: false });
    expect(exitCode).toBe(EXIT_ERROR);
    expect(jsonOutput).toBe(
      JSON.stringify({
        ok: false,
        error: 'things_not_running',
        message: 'Open Things 3 before running this command.',
        example: 'Launch Things 3 from Applications or Spotlight, then retry.',
      }),
    );
  });

  test('returns null when Things is installed and running', async () => {
    setRuntimeCheckOverrides({
      isInstalled: async () => true,
      isRunning: async () => true,
    });

    const exitCode = await ensureThingsReady({ json: false }, { dryRun: false });
    expect(exitCode).toBeNull();
    expect(jsonOutput).toBeNull();
    expect(stderrLines).toEqual([]);
  });

  test('prints human-readable error when Things is not running', async () => {
    setRuntimeCheckOverrides({
      isInstalled: async () => true,
      isRunning: async () => false,
    });

    const exitCode = await ensureThingsReady({ json: false }, { dryRun: false });
    expect(exitCode).toBe(EXIT_ERROR);
    expect(stderrLines).toEqual([
      'Error: Open Things 3 before running this command.',
      'Example: Launch Things 3 from Applications or Spotlight, then retry.',
    ]);
  });
});
