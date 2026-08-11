import { describe, expect, test } from 'bun:test';
import { extractCreateItems, extractJsonCreateItems, zipCreateItemsWithIds } from '../src/things/create-items.ts';

describe('create item extraction', () => {
  test('extractCreateItems handles single add title', () => {
    const items = extractCreateItems('add', { title: 'Buy milk' });
    expect(items).toEqual([{ title: 'Buy milk', type: 'todo' }]);
  });

  test('extractCreateItems handles bulk titles', () => {
    const items = extractCreateItems('add', { titles: 'Milk\nBeer\n' });
    expect(items).toEqual([
      { title: 'Milk', type: 'todo' },
      { title: 'Beer', type: 'todo' },
    ]);
  });

  test('extractCreateItems handles add-project', () => {
    const items = extractCreateItems('add-project', { title: 'Vacation' });
    expect(items).toEqual([{ title: 'Vacation', type: 'project' }]);
  });

  test('extractJsonCreateItems skips update operations', () => {
    const items = extractJsonCreateItems([
      { type: 'to-do', attributes: { title: 'Create me' } },
      { type: 'to-do', operation: 'update', id: 'x', attributes: { title: 'Skip me' } },
      { type: 'project', attributes: { title: 'Project' } },
    ]);
    expect(items).toEqual([
      { title: 'Create me', type: 'todo' },
      { title: 'Project', type: 'project' },
    ]);
  });

  test('zipCreateItemsWithIds pairs by index', () => {
    const paired = zipCreateItemsWithIds(
      [
        { title: 'Milk', type: 'todo' },
        { title: 'Beer', type: 'todo' },
      ],
      ['id-1', 'id-2', 'extra-id'],
    );
    expect(paired).toEqual([
      { id: 'id-1', title: 'Milk', type: 'todo' },
      { id: 'id-2', title: 'Beer', type: 'todo' },
    ]);
  });
});
