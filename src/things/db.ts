import { readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Database } from 'bun:sqlite';
import type { HistoryItemType } from '../config/history.ts';
import type { CreateItemDescriptor } from './create-items.ts';

const THINGS_CONTAINER = join(homedir(), 'Library/Group Containers/JLMPQHK86H.com.culturedcode.ThingsMac');

const TYPE_TO_DB: Record<HistoryItemType, number> = {
  todo: 0,
  project: 1,
};

const DEFAULT_TIMEOUT_MS = 2_000;
const DEFAULT_INTERVAL_MS = 40;

export interface ResolvedCreatedItem {
  id: string;
  title: string;
  type: HistoryItemType;
}

let dbPathOverride: string | null = null;
let cachedDbPath: string | null | undefined;

export function setThingsDbPathOverride(path: string | null): void {
  dbPathOverride = path;
  cachedDbPath = undefined;
}

export function resolveThingsDbPathFromEnv(): string | null {
  const fromEnv = process.env.THINGS_DB;
  return fromEnv && fromEnv.length > 0 ? fromEnv : null;
}

async function pathExists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function resolveThingsDatabasePathUncached(): Promise<string | null> {
  const override = dbPathOverride ?? resolveThingsDbPathFromEnv();
  if (override) {
    return (await pathExists(override)) ? override : null;
  }

  let entries;
  try {
    entries = await readdir(THINGS_CONTAINER, { withFileTypes: true });
  } catch {
    return null;
  }

  const candidates: string[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith('ThingsData-')) {
      continue;
    }
    const path = join(THINGS_CONTAINER, entry.name, 'Things Database.thingsdatabase', 'main.sqlite');
    if (await pathExists(path)) {
      candidates.push(path);
    }
  }

  if (candidates.length === 0) {
    const legacy = join(THINGS_CONTAINER, 'Things Database.thingsdatabase', 'main.sqlite');
    return (await pathExists(legacy)) ? legacy : null;
  }

  let bestPath = candidates[0]!;
  let bestMtime = 0;
  for (const path of candidates) {
    const fileStat = await stat(path);
    if (fileStat.mtimeMs > bestMtime) {
      bestMtime = fileStat.mtimeMs;
      bestPath = path;
    }
  }

  return bestPath;
}

export async function findThingsDatabasePath(): Promise<string | null> {
  if (cachedDbPath !== undefined) {
    return cachedDbPath;
  }

  cachedDbPath = await resolveThingsDatabasePathUncached();
  return cachedDbPath;
}

function lookupCreatedItemsWithDb(
  db: Database,
  items: CreateItemDescriptor[],
  sinceEpoch: number,
): ResolvedCreatedItem[] {
  if (items.length === 0) {
    return [];
  }

  const usedIds = new Set<string>();
  const resolved: ResolvedCreatedItem[] = [];

  const stmt = db.prepare(`
    SELECT uuid, title
    FROM TMTask
    WHERE title = ?
      AND type = ?
      AND trashed = 0
      AND creationDate >= ?
    ORDER BY creationDate DESC
  `);

  for (const item of items) {
    const rows = stmt.all(item.title, TYPE_TO_DB[item.type], sinceEpoch) as { uuid: string; title: string }[];
    const match = rows.find((row) => !usedIds.has(row.uuid));
    if (!match) {
      continue;
    }
    usedIds.add(match.uuid);
    resolved.push({ id: match.uuid, title: match.title, type: item.type });
  }

  return resolved;
}

export function lookupCreatedItems(
  dbPath: string,
  items: CreateItemDescriptor[],
  sinceEpoch: number,
): ResolvedCreatedItem[] {
  const db = new Database(dbPath, { readonly: true });
  try {
    return lookupCreatedItemsWithDb(db, items, sinceEpoch);
  } finally {
    db.close();
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface WaitForCreatedItemsOptions {
  sinceEpoch: number;
  timeoutMs?: number;
  intervalMs?: number;
}

export async function waitForCreatedItems(
  items: CreateItemDescriptor[],
  options: WaitForCreatedItemsOptions,
): Promise<ResolvedCreatedItem[]> {
  if (items.length === 0) {
    return [];
  }

  const dbPath = await findThingsDatabasePath();
  if (!dbPath) {
    return [];
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS;
  const deadline = Date.now() + timeoutMs;

  while (true) {
    const db = new Database(dbPath, { readonly: true });
    let resolved: ResolvedCreatedItem[];
    try {
      resolved = lookupCreatedItemsWithDb(db, items, options.sinceEpoch);
    } finally {
      db.close();
    }

    if (resolved.length === items.length) {
      return resolved;
    }

    if (Date.now() >= deadline) {
      return resolved;
    }

    await sleep(intervalMs);
  }
}

export function epochSecondsBeforeNow(bufferSeconds = 2): number {
  return Date.now() / 1000 - bufferSeconds;
}
