import { describe, expect, test, beforeEach, afterEach } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { appendHistoryEntries, findHistoryEntry, readHistory, writeHistory } from '../src/config/history.ts';
import { setConfigDirOverride } from '../src/config/store.ts';

describe('history store', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'things-cli-history-'));
    setConfigDirOverride(tempDir);
  });

  afterEach(async () => {
    setConfigDirOverride(null);
    await rm(tempDir, { recursive: true, force: true });
  });

  test('appendHistoryEntries prepends new entries', async () => {
    await writeHistory([
      {
        id: 'old-id',
        title: 'Old task',
        type: 'todo',
        command: 'add',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);

    const added = await appendHistoryEntries([{ id: 'new-id', title: 'New task', type: 'todo', command: 'add' }]);

    expect(added).toHaveLength(1);
    expect(added[0]?.id).toBe('new-id');

    const entries = await readHistory();
    expect(entries).toHaveLength(2);
    expect(entries[0]?.id).toBe('new-id');
    expect(entries[1]?.id).toBe('old-id');
  });

  test('findHistoryEntry returns matching entry', async () => {
    await appendHistoryEntries([{ id: 'abc123', title: 'Milk', type: 'todo', command: 'add' }]);
    const entry = await findHistoryEntry('abc123');
    expect(entry?.title).toBe('Milk');
  });
});
