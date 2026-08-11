import type { ThingsCommand, ThingsParams } from './types.ts';
import type { HistoryItemType } from '../config/history.ts';
import { supportsAppleScriptCreate } from './applescript.ts';

export interface CreateItemDescriptor {
  title: string;
  type: HistoryItemType;
}

export interface JsonCreateOperation {
  raw: Record<string, unknown>;
  descriptor: CreateItemDescriptor;
  command: 'add' | 'add-project';
  params: ThingsParams;
}

const JSON_UPDATE_TYPES = new Set(['update', 'update-project']);

const JSON_URL_FALLBACK_ATTRS = new Set([
  'list-id',
  'heading-id',
  'heading',
  'deadline',
  'creation-date',
  'completion-date',
  'area-id',
]);

function isJsonUpdateObject(obj: Record<string, unknown>): boolean {
  const operation = obj.operation ?? 'create';
  if (operation === 'update') {
    return true;
  }
  if (typeof obj.type === 'string' && JSON_UPDATE_TYPES.has(obj.type)) {
    return true;
  }
  const attrs = obj.attributes;
  return typeof attrs === 'object' && attrs !== null && 'id' in attrs && attrs.id !== undefined;
}

function jsonAttributesToParams(attrs: Record<string, unknown>, reveal?: boolean): ThingsParams {
  const params: ThingsParams = {};

  if (typeof attrs.title === 'string' && attrs.title.length > 0) {
    params.title = attrs.title;
  }
  if (typeof attrs.notes === 'string') {
    params.notes = attrs.notes;
  }
  if (typeof attrs.when === 'string') {
    params.when = attrs.when;
  }
  if (typeof attrs.list === 'string') {
    params.list = attrs.list;
  }
  if (typeof attrs.area === 'string') {
    params.area = attrs.area;
  }
  if (attrs.completed === true) {
    params.completed = true;
  }
  if (attrs.canceled === true) {
    params.canceled = true;
  }
  if (Array.isArray(attrs.tags)) {
    const tags = attrs.tags.filter((tag): tag is string => typeof tag === 'string' && tag.length > 0);
    if (tags.length > 0) {
      params.tags = tags.join(',');
    }
  } else if (typeof attrs.tags === 'string' && attrs.tags.length > 0) {
    params.tags = attrs.tags;
  }
  if (reveal === true) {
    params.reveal = true;
  }

  return params;
}

export function jsonCreateNeedsUrlFallback(obj: Record<string, unknown>): boolean {
  const attrs = obj.attributes;
  if (typeof attrs !== 'object' || attrs === null) {
    return false;
  }

  const attrObj = attrs as Record<string, unknown>;
  if (Array.isArray(attrObj.items) && attrObj.items.length > 0) {
    return true;
  }
  if (Array.isArray(attrObj['checklist-items']) && attrObj['checklist-items'].length > 0) {
    return true;
  }

  for (const key of JSON_URL_FALLBACK_ATTRS) {
    const value = attrObj[key];
    if (value !== undefined && value !== null && value !== '') {
      return true;
    }
  }

  return false;
}

export function supportsAppleScriptJsonCreate(op: JsonCreateOperation): boolean {
  if (jsonCreateNeedsUrlFallback(op.raw)) {
    return false;
  }
  return supportsAppleScriptCreate(op.command, op.params);
}

export function extractJsonCreateOperations(data: unknown, reveal?: boolean): JsonCreateOperation[] {
  if (!Array.isArray(data)) {
    return [];
  }

  const ops: JsonCreateOperation[] = [];
  for (const item of data) {
    if (typeof item !== 'object' || item === null) {
      continue;
    }
    const obj = item as Record<string, unknown>;
    if (isJsonUpdateObject(obj)) {
      continue;
    }
    if (obj.type !== 'to-do' && obj.type !== 'project') {
      continue;
    }

    const attrs =
      typeof obj.attributes === 'object' && obj.attributes !== null ? (obj.attributes as Record<string, unknown>) : {};
    const title = typeof attrs.title === 'string' && attrs.title.length > 0 ? attrs.title : '(untitled)';
    const command = obj.type === 'project' ? 'add-project' : 'add';
    const params = jsonAttributesToParams(attrs, reveal);
    if (typeof params.title !== 'string') {
      params.title = title;
    }

    ops.push({
      raw: obj,
      descriptor: {
        title,
        type: obj.type === 'project' ? 'project' : 'todo',
      },
      command,
      params,
    });
  }

  return ops;
}

export function extractJsonUpdateOperations(data: unknown): Record<string, unknown>[] {
  if (!Array.isArray(data)) {
    return [];
  }

  const updates: Record<string, unknown>[] = [];
  for (const item of data) {
    if (typeof item !== 'object' || item === null) {
      continue;
    }
    const obj = item as Record<string, unknown>;
    if (isJsonUpdateObject(obj)) {
      updates.push(obj);
    }
  }
  return updates;
}

const CREATE_COMMANDS = new Set<ThingsCommand>(['add', 'add-project']);

export function commandCapturesCreatedItems(command: ThingsCommand): boolean {
  return CREATE_COMMANDS.has(command);
}

export function extractCreateItems(command: ThingsCommand, params: ThingsParams): CreateItemDescriptor[] {
  switch (command) {
    case 'add': {
      const titlesParam = params.titles;
      if (typeof titlesParam === 'string' && titlesParam.length > 0) {
        return titlesParam
          .split('\n')
          .map((title) => title.trim())
          .filter((title) => title.length > 0)
          .map((title) => ({ title, type: 'todo' as const }));
      }
      const title = params.title;
      if (typeof title === 'string' && title.length > 0) {
        return [{ title, type: 'todo' }];
      }
      return [];
    }
    case 'add-project': {
      const title = params.title;
      if (typeof title === 'string' && title.length > 0) {
        return [{ title, type: 'project' }];
      }
      return [];
    }
    default:
      return [];
  }
}

export function extractJsonCreateItems(data: unknown): CreateItemDescriptor[] {
  return extractJsonCreateOperations(data).map((op) => op.descriptor);
}

export function zipCreateItemsWithIds(
  items: CreateItemDescriptor[],
  ids: string[],
): { id: string; title: string; type: HistoryItemType }[] {
  const count = Math.min(items.length, ids.length);
  const paired: { id: string; title: string; type: HistoryItemType }[] = [];
  for (let i = 0; i < count; i++) {
    paired.push({
      id: ids[i]!,
      title: items[i]!.title,
      type: items[i]!.type,
    });
  }
  return paired;
}
