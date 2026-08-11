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
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r/g, '\\r').replace(/\n/g, '\\n');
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

export type ThingsListScope = 'inbox' | 'today';

export interface ThingsReadItem {
  id: string;
  title: string;
  type: 'todo';
}

export interface ThingsReadItemDetail {
  id: string;
  title: string;
  type: HistoryItemType;
  notes?: string;
  status?: string;
}

const LIST_SCOPE_TO_NAME: Record<ThingsListScope, string> = {
  inbox: 'Inbox',
  today: 'Today',
};

function parseListLine(line: string): ThingsReadItem | null {
  const tabIndex = line.indexOf('\t');
  if (tabIndex <= 0) {
    return null;
  }
  const id = line.slice(0, tabIndex);
  const title = line.slice(tabIndex + 1);
  if (id.length === 0 || title.length === 0) {
    return null;
  }
  return { id, title, type: 'todo' };
}

function parseListOutput(stdout: string): ThingsReadItem[] {
  if (stdout.length === 0) {
    return [];
  }

  const items: ThingsReadItem[] = [];
  for (const line of stdout.split('\n')) {
    const item = parseListLine(line);
    if (item) {
      items.push(item);
    }
  }
  return items;
}

function buildListTodosScript(listName: string): string {
  const escapedListName = escapeAppleScriptString(listName);
  return [
    'tell application "Things3"',
    `  set output to ""`,
    `  repeat with t in to dos of list "${escapedListName}"`,
    '    if output is not "" then set output to output & linefeed',
    '    set output to output & (id of t as text) & tab & (name of t as text)',
    '  end repeat',
    '  return output',
    'end tell',
  ].join('\n');
}

export async function listTodos(scope: ThingsListScope): Promise<ThingsReadItem[]> {
  const stdout = await runAppleScript(buildListTodosScript(LIST_SCOPE_TO_NAME[scope]));
  return parseListOutput(stdout);
}

function parseDetailLine(stdout: string): ThingsReadItemDetail {
  const parts = stdout.split('\t');
  if (parts.length < 3) {
    throw new AppleScriptError('Invalid get response from Things', '', 1);
  }

  const [typeRaw, id, title, notes, status] = parts;
  if ((typeRaw !== 'todo' && typeRaw !== 'project') || !id || !title) {
    throw new AppleScriptError('Invalid get response from Things', '', 1);
  }

  return {
    type: typeRaw,
    id,
    title,
    notes: notes && notes.length > 0 ? notes : undefined,
    status: status && status.length > 0 ? status : undefined,
  };
}

function buildGetByIdScript(id: string): string {
  const escapedId = escapeAppleScriptString(id);
  return [
    'tell application "Things3"',
    '  set itemType to missing value',
    '  set theItem to missing value',
    '  try',
    `    set theItem to first to do whose id is "${escapedId}"`,
    '    set itemType to "todo"',
    '  end try',
    '  if theItem is missing value then',
    '    try',
    `      set theItem to first project whose id is "${escapedId}"`,
    '      set itemType to "project"',
    '    end try',
    '  end if',
    '  if theItem is missing value then',
    '    error "Item not found" number 404',
    '  end if',
    '  set itemNotes to notes of theItem',
    '  set itemStatus to status of theItem as text',
    '  return itemType & tab & (id of theItem as text) & tab & (name of theItem as text) & tab & itemNotes & tab & itemStatus',
    'end tell',
  ].join('\n');
}

export async function getThingById(id: string): Promise<ThingsReadItemDetail> {
  const stdout = await runAppleScript(buildGetByIdScript(id));
  return parseDetailLine(stdout);
}
