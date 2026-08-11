import { describe, expect, test } from 'bun:test';
import { buildJsonImportUrl, buildJsonUrl, buildThingsUrl } from '../src/things/url.ts';

describe('buildThingsUrl', () => {
  test('add with title encodes spaces', () => {
    expect(buildThingsUrl('add', { title: 'Buy milk' })).toBe('things:///add?title=Buy%20milk');
  });

  test('add with multiple params', () => {
    const url = buildThingsUrl('add', {
      title: 'Dry cleaning',
      when: 'evening@6pm',
      tags: 'Errand',
    });
    expect(url).toBe('things:///add?title=Dry%20cleaning&when=evening%406pm&tags=Errand');
  });

  test('bulk add encodes newlines in titles', () => {
    const url = buildThingsUrl('add', { titles: 'Milk\nBeer\nCheese' });
    expect(url).toBe('things:///add?titles=Milk%0aBeer%0aCheese');
  });

  test('checklist-items encodes newlines', () => {
    const url = buildThingsUrl('add', {
      title: 'Groceries',
      'checklist-items': 'Milk\nEggs',
    });
    expect(url).toContain('checklist-items=Milk%0aEggs');
  });

  test('add-project with to-dos encodes newlines', () => {
    const url = buildThingsUrl('add-project', {
      title: 'Project',
      'to-dos': 'Task 1\nTask 2',
    });
    expect(url).toContain('to-dos=Task%201%0aTask%202');
  });

  test('empty value clears field on update', () => {
    const url = buildThingsUrl('update', { id: 'abc123', deadline: '' });
    expect(url).toBe('things:///update?id=abc123&deadline=');
  });

  test('boolean params encode as true/false strings', () => {
    const url = buildThingsUrl('add', {
      title: 'Done',
      completed: true,
      canceled: false,
    });
    expect(url).toContain('completed=true');
    expect(url).toContain('canceled=false');
  });

  test('ISO8601 creation-date is percent-encoded', () => {
    const url = buildThingsUrl('add', {
      title: 'Imported',
      'creation-date': '2026-08-01T09:00:00Z',
    });
    expect(url).toContain('creation-date=2026-08-01T09%3A00%3A00Z');
  });

  test('ISO8601 completion-date with offset', () => {
    const url = buildThingsUrl('update', {
      id: 'abc',
      'completion-date': '2026-08-10T18:00:00-04:00',
    });
    expect(url).toContain('completion-date=2026-08-10T18%3A00%3A00-04%3A00');
  });

  test('invalid ISO8601 throws', () => {
    expect(() =>
      buildThingsUrl('add', {
        title: 'Bad',
        'creation-date': 'not-a-date',
      }),
    ).toThrow(/Invalid ISO8601/);
  });

  test('show command with built-in id', () => {
    expect(buildThingsUrl('show', { id: 'today' })).toBe('things:///show?id=today');
  });

  test('search with query', () => {
    expect(buildThingsUrl('search', { query: 'Vacation' })).toBe('things:///search?query=Vacation');
  });

  test('version command with no params', () => {
    expect(buildThingsUrl('version', {})).toBe('things:///version');
  });

  test('update with auth-token', () => {
    const url = buildThingsUrl('update', {
      id: 'abc',
      'auth-token': 'secret-token',
      when: 'today',
    });
    expect(url).toContain('auth-token=secret-token');
    expect(url).toContain('when=today');
  });
});

describe('buildJsonUrl', () => {
  test('minifies JSON before encoding', () => {
    const pretty = '[\n  { "type": "to-do", "attributes": { "title": "Buy milk" } }\n]';
    const url = buildJsonUrl(pretty);
    expect(url).toContain('data=');
    expect(url).not.toContain('%0A');
    expect(decodeURIComponent(url.split('data=')[1]!)).toBe('[{"type":"to-do","attributes":{"title":"Buy milk"}}]');
  });
});

describe('buildJsonImportUrl', () => {
  test('includes reveal and auth-token when provided', () => {
    const url = buildJsonImportUrl([{ type: 'to-do', attributes: { title: 'Buy milk' } }], {
      reveal: true,
      authToken: 'secret',
    });
    expect(url).toContain('reveal=true');
    expect(url).toContain('auth-token=secret');
  });
});
