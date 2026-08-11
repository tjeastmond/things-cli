import { access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { printError, type OutputContext } from '../cli/output.ts';
import { EXIT_ERROR } from '../cli/exit-codes.ts';

export const THINGS_APP_PATH = '/Applications/Things3.app';
export const THINGS_PROCESS_NAME = 'Things3';
export const THINGS_BUNDLE_ID = 'com.culturedcode.ThingsMac';

type InstalledCheck = () => Promise<boolean>;
type RunningCheck = () => Promise<boolean>;

let installedCheckOverride: InstalledCheck | null = null;
let runningCheckOverride: RunningCheck | null = null;

export function setRuntimeCheckOverrides(
  overrides: {
    isInstalled?: InstalledCheck;
    isRunning?: RunningCheck;
  } | null,
): void {
  installedCheckOverride = overrides?.isInstalled ?? null;
  runningCheckOverride = overrides?.isRunning ?? null;
}

async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function findAppByBundleId(bundleId: string): Promise<boolean> {
  const proc = Bun.spawn(['mdfind', `kMDItemCFBundleIdentifier == '${bundleId}'`], {
    stdout: 'pipe',
    stderr: 'ignore',
  });
  const text = await new Response(proc.stdout).text();
  await proc.exited;
  return text.trim().length > 0;
}

export async function isThingsInstalled(): Promise<boolean> {
  if (installedCheckOverride) {
    return installedCheckOverride();
  }

  if (await pathExists(THINGS_APP_PATH)) {
    return true;
  }

  return findAppByBundleId(THINGS_BUNDLE_ID);
}

export async function isThingsRunning(): Promise<boolean> {
  if (runningCheckOverride) {
    return runningCheckOverride();
  }

  const proc = Bun.spawn(['pgrep', '-x', THINGS_PROCESS_NAME], {
    stdout: 'ignore',
    stderr: 'ignore',
  });
  const exitCode = await proc.exited;
  return exitCode === 0;
}

export async function ensureThingsReady(ctx: OutputContext, options: { dryRun: boolean }): Promise<number | null> {
  if (options.dryRun) {
    return null;
  }

  if (!(await isThingsInstalled())) {
    printError(ctx, {
      error: 'things_not_installed',
      message: 'Things 3 is not installed.',
      example: 'Install Things 3 from the Mac App Store: https://culturedcode.com/things/',
    });
    return EXIT_ERROR;
  }

  if (!(await isThingsRunning())) {
    printError(ctx, {
      error: 'things_not_running',
      message: 'Open Things 3 before running this command.',
      example: 'Launch Things 3 from Applications or Spotlight, then retry.',
    });
    return EXIT_ERROR;
  }

  return null;
}
