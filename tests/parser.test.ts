import { describe, expect, test } from 'bun:test';
import { parseArgv } from '../src/cli/parser.ts';

describe('parseArgv', () => {
  test('parses add positional title', () => {
    const parsed = parseArgv(['add', 'Buy milk']);
    expect(parsed.command).toBe('add');
    expect(parsed.positional).toEqual(['Buy milk']);
  });

  test('parses add quoted positional title with flags', () => {
    const parsed = parseArgv(['add', 'Buy milk', '--when', 'today', '--tags', 'Errand']);
    expect(parsed.command).toBe('add');
    expect(parsed.positional).toEqual(['Buy milk']);
    expect(parsed.flags.when).toBe('today');
    expect(parsed.flags.tags).toBe('Errand');
  });

  test('parses add unquoted multi-word positional title', () => {
    const parsed = parseArgv(['add', 'Buy', 'milk']);
    expect(parsed.command).toBe('add');
    expect(parsed.positional).toEqual(['Buy', 'milk']);
  });

  test('parses add flags before positional title', () => {
    const parsed = parseArgv(['add', '--when', 'today', 'Buy milk']);
    expect(parsed.command).toBe('add');
    expect(parsed.positional).toEqual(['Buy milk']);
    expect(parsed.flags.when).toBe('today');
  });

  test('parses global --json flag', () => {
    const parsed = parseArgv(['add', 'Test', '--json']);
    expect(parsed.global.json).toBe(true);
  });

  test('parses global --dry-run before subcommand', () => {
    const parsed = parseArgv(['--dry-run', 'add', 'Test']);
    expect(parsed.global.dryRun).toBe(true);
    expect(parsed.command).toBe('add');
    expect(parsed.positional).toEqual(['Test']);
  });

  test('parses --help flag', () => {
    const parsed = parseArgv(['add', '--help']);
    expect(parsed.global.help).toBe(true);
    expect(parsed.command).toBe('add');
  });

  test('parses --auth-token global flag', () => {
    const parsed = parseArgv(['update', '--id', 'abc', '--auth-token', 'my-token']);
    expect(parsed.global.authToken).toBe('my-token');
  });

  test('routes config subcommands', () => {
    const parsed = parseArgv(['config', 'set-token', 'secret']);
    expect(parsed.command).toBe('config');
    expect(parsed.subcommand).toBe('set-token');
    expect(parsed.positional).toEqual(['secret']);
  });

  test('parses boolean flags with values', () => {
    const parsed = parseArgv(['update', '--id', 'abc', '--completed', 'true']);
    expect(parsed.flags.completed).toBe('true');
  });

  test('parses --reveal as boolean true when alone', () => {
    const parsed = parseArgv(['add', 'Test', '--reveal']);
    expect(parsed.flags.reveal).toBe('true');
    expect(parsed.positional).toEqual(['Test']);
  });

  test('parses --stdin flag on json command', () => {
    const parsed = parseArgv(['json', '--stdin']);
    expect(parsed.flags.stdin).toBe('true');
  });

  test('parses --titles for bulk add', () => {
    const parsed = parseArgv(['add', '--titles', 'Milk\nBeer']);
    expect(parsed.flags.titles).toBe('Milk\nBeer');
    expect(parsed.positional).toEqual([]);
  });
});
