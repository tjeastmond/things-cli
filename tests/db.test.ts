import { describe, expect, test, beforeEach, afterEach } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Database } from 'bun:sqlite';
import { lookupCreatedItems, setThingsDbPathOverride } from '../src/things/db.ts';

function createTestDb(path: string): Database {
  const db = new Database(path);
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
  return new Database(path);
}

describe('lookupCreatedItems', () => {
  let tempDir: string;
  let dbPath: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'things-cli-db-'));
    dbPath = join(tempDir, 'main.sqlite');
    const db = createTestDb(dbPath);
    const now = Date.now() / 1000;
    db.run('INSERT INTO TMTask (uuid, creationDate, type, trashed, title) VALUES (?, ?, ?, ?, ?)', [
      'id-old',
      now - 100,
      0,
      0,
      'Old task',
    ]);
    db.run('INSERT INTO TMTask (uuid, creationDate, type, trashed, title) VALUES (?, ?, ?, ?, ?)', [
      'id-new',
      now,
      0,
      0,
      'Buy milk',
    ]);
    db.run('INSERT INTO TMTask (uuid, creationDate, type, trashed, title) VALUES (?, ?, ?, ?, ?)', [
      'id-project',
      now,
      1,
      0,
      'Vacation',
    ]);
    db.close();
    setThingsDbPathOverride(dbPath);
  });

  afterEach(async () => {
    setThingsDbPathOverride(null);
    await rm(tempDir, { recursive: true, force: true });
  });

  test('finds recently created todo by title', () => {
    const since = Date.now() / 1000 - 5;
    const items = lookupCreatedItems(dbPath, [{ title: 'Buy milk', type: 'todo' }], since);
    expect(items).toEqual([{ id: 'id-new', title: 'Buy milk', type: 'todo' }]);
  });

  test('finds recently created project by title and type', () => {
    const since = Date.now() / 1000 - 5;
    const items = lookupCreatedItems(dbPath, [{ title: 'Vacation', type: 'project' }], since);
    expect(items).toEqual([{ id: 'id-project', title: 'Vacation', type: 'project' }]);
  });

  test('ignores tasks created before sinceEpoch', () => {
    const since = Date.now() / 1000 + 10;
    const items = lookupCreatedItems(dbPath, [{ title: 'Buy milk', type: 'todo' }], since);
    expect(items).toEqual([]);
  });
});
