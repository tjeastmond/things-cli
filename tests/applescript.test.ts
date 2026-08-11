import { describe, expect, test, beforeEach, afterEach } from 'bun:test';
import {
  AppleScriptError,
  createProject,
  createTodo,
  paramsToCreateProjectProps,
  paramsToCreateTodoProps,
  runAppleScript,
  setAppleScriptExecutor,
  supportsAppleScriptCreate,
} from '../src/things/applescript.ts';

describe('runAppleScript', () => {
  afterEach(() => {
    setAppleScriptExecutor(null);
  });

  test('returns trimmed stdout on success', async () => {
    setAppleScriptExecutor(async () => ({
      stdout: '  abc-123  \n',
      stderr: '',
      exitCode: 0,
    }));

    await expect(runAppleScript('tell application "Things3"')).resolves.toBe('abc-123');
  });

  test('throws AppleScriptError on non-zero exit', async () => {
    setAppleScriptExecutor(async () => ({
      stdout: '',
      stderr: 'execution error: not authorized',
      exitCode: 1,
    }));

    await expect(runAppleScript('tell application "Things3"')).rejects.toMatchObject({
      name: 'AppleScriptError',
      message: 'execution error: not authorized',
      stderr: 'execution error: not authorized',
      exitCode: 1,
    });
  });
});

describe('supportsAppleScriptCreate', () => {
  test('supports simple add with positional title', () => {
    expect(supportsAppleScriptCreate('add', { title: 'Buy milk' })).toBe(true);
  });

  test('rejects bulk titles flag', () => {
    expect(supportsAppleScriptCreate('add', { title: 'One', titles: 'A\nB' })).toBe(false);
  });

  test('rejects unsupported when values', () => {
    expect(supportsAppleScriptCreate('add', { title: 'Buy milk', when: 'evening@6pm' })).toBe(false);
  });

  test('supports today when value', () => {
    expect(supportsAppleScriptCreate('add', { title: 'Buy milk', when: 'today' })).toBe(true);
  });

  test('rejects add-project with nested to-dos', () => {
    expect(supportsAppleScriptCreate('add-project', { title: 'Vacation', 'to-dos': 'Flights' })).toBe(false);
  });
});

describe('createTodo', () => {
  let lastScript: string | null;

  beforeEach(() => {
    lastScript = null;
    setAppleScriptExecutor(async (source) => {
      lastScript = source;
      return { stdout: 'todo-id-1', stderr: '', exitCode: 0 };
    });
  });

  afterEach(() => {
    setAppleScriptExecutor(null);
  });

  test('returns id and title from AppleScript', async () => {
    const result = await createTodo({ title: 'Buy milk' });
    expect(result).toEqual({ id: 'todo-id-1', title: 'Buy milk' });
  });

  test('escapes quotes in title', async () => {
    await createTodo({ title: 'Say "hello"' });
    expect(lastScript).toContain('name:"Say \\"hello\\""');
  });

  test('includes optional notes and tags', async () => {
    await createTodo({ title: 'Buy milk', notes: '2%', tags: 'Errand, Home' });
    expect(lastScript).toContain('set notes of newItem to "2%"');
    expect(lastScript).toContain('set tag names of newItem to "Errand, Home"');
  });

  test('places todo in Today when when=today', async () => {
    await createTodo({ title: 'Buy milk', when: 'today' });
    expect(lastScript).toContain('at beginning of list "Today"');
  });

  test('shows item when reveal is true', async () => {
    await createTodo({ title: 'Buy milk', reveal: true });
    expect(lastScript).toContain('show newItem');
  });
});

describe('createProject', () => {
  beforeEach(() => {
    setAppleScriptExecutor(async () => ({
      stdout: 'project-id-1',
      stderr: '',
      exitCode: 0,
    }));
  });

  afterEach(() => {
    setAppleScriptExecutor(null);
  });

  test('returns id and title from AppleScript', async () => {
    const result = await createProject({ title: 'Vacation' });
    expect(result).toEqual({ id: 'project-id-1', title: 'Vacation' });
  });

  test('maps params to create props', () => {
    expect(
      paramsToCreateProjectProps({
        title: 'Vacation',
        area: 'Personal',
        reveal: true,
      }),
    ).toEqual({
      title: 'Vacation',
      notes: undefined,
      tags: undefined,
      when: undefined,
      area: 'Personal',
      completed: false,
      canceled: false,
      reveal: true,
    });
  });
});

describe('paramsToCreateTodoProps', () => {
  test('maps boolean flags', () => {
    expect(
      paramsToCreateTodoProps({
        title: 'Done',
        completed: true,
        canceled: false,
      }),
    ).toEqual({
      title: 'Done',
      notes: undefined,
      tags: undefined,
      when: undefined,
      list: undefined,
      completed: true,
      canceled: false,
      reveal: false,
    });
  });
});

describe('AppleScriptError', () => {
  test('is instanceof Error', () => {
    const err = new AppleScriptError('failed', 'stderr', 1);
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(AppleScriptError);
  });
});
