import { join } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { getConfigDir } from './store.ts';

export type HistoryItemType = 'todo' | 'project';

export interface HistoryEntry {
  id: string;
  title: string;
  type: HistoryItemType;
  command: string;
  createdAt: string;
}

export interface HistoryFile {
  entries: HistoryEntry[];
}

export function getHistoryPath(): string {
  return join(getConfigDir(), 'history.json');
}

export async function readHistory(): Promise<HistoryEntry[]> {
  const path = getHistoryPath();
  const file = Bun.file(path);
  if (!(await file.exists())) {
    return [];
  }
  try {
    const data = (await file.json()) as HistoryFile;
    if (!Array.isArray(data.entries)) {
      return [];
    }
    return data.entries;
  } catch {
    return [];
  }
}

export async function writeHistory(entries: HistoryEntry[]): Promise<void> {
  const dir = getConfigDir();
  await mkdir(dir, { recursive: true });
  const payload: HistoryFile = { entries };
  await Bun.write(getHistoryPath(), JSON.stringify(payload, null, 2) + '\n');
}

export async function appendHistoryEntries(items: Omit<HistoryEntry, 'createdAt'>[]): Promise<HistoryEntry[]> {
  if (items.length === 0) {
    return [];
  }

  const now = new Date().toISOString();
  const newEntries = items.map((item) => ({ ...item, createdAt: now }));
  const existing = await readHistory();
  await writeHistory([...newEntries, ...existing]);
  return newEntries;
}

export async function findHistoryEntry(id: string): Promise<HistoryEntry | undefined> {
  const entries = await readHistory();
  return entries.find((entry) => entry.id === id);
}
