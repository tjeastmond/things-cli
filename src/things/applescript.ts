import type { ThingsCommand, ThingsParams } from './types.ts';
import type { HistoryItemType } from '../config/history.ts';

export class AppleScriptError extends Error {
  readonly stderr: string;
  readonly exitCode: number;

  constructor(message: string, stderr: string, exitCode: number) {
    super(message);
    this.name = 'AppleScriptError';
    this.stderr = stderr;
    this.exitCode = exitCode;
  }
}

export interface AppleScriptRunResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

type AppleScriptExecutor = (source: string) => Promise<AppleScriptRunResult>;

let executorOverride: AppleScriptExecutor | null = null;

export function setAppleScriptExecutor(executor: AppleScriptExecutor | null): void {
  executorOverride = executor;
}

async function defaultExecutor(source: string): Promise<AppleScriptRunResult> {
  const proc = Bun.spawn(['osascript', '-e', source], {
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { stdout: stdout.trim(), stderr: stderr.trim(), exitCode };
}

export async function runAppleScript(source: string): Promise<string> {
  const executor = executorOverride ?? defaultExecutor;
  const { stdout, stderr, exitCode } = await executor(source);
  if (exitCode !== 0) {
    throw new AppleScriptError(stderr || `osascript exited with code ${exitCode}`, stderr, exitCode);
  }
  return stdout.trim();
}

export interface CreateTodoProps {
  title: string;
  notes?: string;
  tags?: string;
  when?: string;
  list?: string;
  completed?: boolean;
  canceled?: boolean;
  reveal?: boolean;
}

export interface CreateProjectProps {
  title: string;
  notes?: string;
  tags?: string;
  when?: string;
  area?: string;
  completed?: boolean;
  canceled?: boolean;
  reveal?: boolean;
}

export interface CreatedThing {
  id: string;
  title: string;
}

const WHEN_TO_LIST: Record<string, string> = {
  today: 'Today',
  someday: 'Someday',
  anytime: 'Anytime',
};

const UNSUPPORTED_ADD_FLAGS = new Set([
  'titles',
  'checklist-items',
  'list-id',
  'heading',
  'heading-id',
  'deadline',
  'creation-date',
  'completion-date',
]);

const UNSUPPORTED_PROJECT_FLAGS = new Set(['to-dos', 'area-id', 'deadline', 'creation-date', 'completion-date']);

function hasUnsupportedFlag(params: ThingsParams, unsupported: Set<string>): boolean {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') {
      continue;
    }
    if (unsupported.has(key)) {
      return true;
    }
  }
  return false;
}

function isSupportedWhen(when: string | undefined): boolean {
  if (!when) {
    return true;
  }
  return when.toLowerCase() in WHEN_TO_LIST;
}

export function supportsAppleScriptCreate(command: ThingsCommand, params: ThingsParams): boolean {
  switch (command) {
    case 'add':
      if (hasUnsupportedFlag(params, UNSUPPORTED_ADD_FLAGS)) {
        return false;
      }
      if (typeof params.when === 'string' && !isSupportedWhen(params.when)) {
        return false;
      }
      return typeof params.title === 'string' && params.title.length > 0;
    case 'add-project':
      if (hasUnsupportedFlag(params, UNSUPPORTED_PROJECT_FLAGS)) {
        return false;
      }
      if (typeof params.when === 'string' && !isSupportedWhen(params.when)) {
        return false;
      }
      return typeof params.title === 'string' && params.title.length > 0;
    default:
      return false;
  }
}

function escapeAppleScriptString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function appendPropertyLines(lines: string[], props: Record<string, string | boolean | undefined>): void {
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === '') {
      continue;
    }
    if (typeof value === 'boolean') {
      lines.push(`  set ${key} of newItem to ${value ? 'true' : 'false'}`);
      continue;
    }
    lines.push(`  set ${key} of newItem to "${escapeAppleScriptString(value)}"`);
  }
}

function buildStatusLines(completed: boolean | undefined, canceled: boolean | undefined): string[] {
  const lines: string[] = [];
  if (completed === true) {
    lines.push('  set status of newItem to completed');
  } else if (canceled === true) {
    lines.push('  set status of newItem to canceled');
  }
  return lines;
}

function buildPlacementSuffix(props: CreateTodoProps | CreateProjectProps, kind: 'to do' | 'project'): string {
  if ('list' in props && typeof props.list === 'string' && props.list.length > 0) {
    return ` at beginning of project "${escapeAppleScriptString(props.list)}"`;
  }
  if ('area' in props && typeof props.area === 'string' && props.area.length > 0) {
    return ` at beginning of area "${escapeAppleScriptString(props.area)}"`;
  }
  if (typeof props.when === 'string') {
    const listName = WHEN_TO_LIST[props.when.toLowerCase()];
    if (listName) {
      return ` at beginning of list "${listName}"`;
    }
  }
  if (kind === 'to do') {
    return '';
  }
  return '';
}

function buildCreateScript(
  kind: 'to do' | 'project',
  title: string,
  props: CreateTodoProps | CreateProjectProps,
): string {
  const escapedTitle = escapeAppleScriptString(title);
  const placement = buildPlacementSuffix(props, kind);
  const lines = [
    'tell application "Things3"',
    `  set newItem to make new ${kind} with properties {name:"${escapedTitle}"}${placement}`,
  ];

  appendPropertyLines(lines, {
    notes: props.notes,
    'tag names': props.tags,
  });
  lines.push(...buildStatusLines(props.completed, props.canceled));

  if (props.reveal === true) {
    lines.push('  show newItem');
  }

  lines.push('  return id of newItem');
  lines.push('end tell');
  return lines.join('\n');
}

export async function createTodo(props: CreateTodoProps): Promise<CreatedThing> {
  const id = await runAppleScript(buildCreateScript('to do', props.title, props));
  return { id, title: props.title };
}

export async function createProject(props: CreateProjectProps): Promise<CreatedThing> {
  const id = await runAppleScript(buildCreateScript('project', props.title, props));
  return { id, title: props.title };
}

export function paramsToCreateTodoProps(params: ThingsParams): CreateTodoProps {
  return {
    title: params.title as string,
    notes: typeof params.notes === 'string' ? params.notes : undefined,
    tags: typeof params.tags === 'string' ? params.tags : undefined,
    when: typeof params.when === 'string' ? params.when : undefined,
    list: typeof params.list === 'string' ? params.list : undefined,
    completed: params.completed === true,
    canceled: params.canceled === true,
    reveal: params.reveal === true,
  };
}

export function paramsToCreateProjectProps(params: ThingsParams): CreateProjectProps {
  return {
    title: params.title as string,
    notes: typeof params.notes === 'string' ? params.notes : undefined,
    tags: typeof params.tags === 'string' ? params.tags : undefined,
    when: typeof params.when === 'string' ? params.when : undefined,
    area: typeof params.area === 'string' ? params.area : undefined,
    completed: params.completed === true,
    canceled: params.canceled === true,
    reveal: params.reveal === true,
  };
}

export async function createViaAppleScript(
  command: ThingsCommand,
  params: ThingsParams,
): Promise<{ id: string; title: string; type: HistoryItemType }[]> {
  switch (command) {
    case 'add': {
      const created = await createTodo(paramsToCreateTodoProps(params));
      return [{ ...created, type: 'todo' }];
    }
    case 'add-project': {
      const created = await createProject(paramsToCreateProjectProps(params));
      return [{ ...created, type: 'project' }];
    }
    default:
      return [];
  }
}
