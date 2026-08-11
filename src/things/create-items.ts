import type { ThingsCommand, ThingsParams } from './types.ts';
import type { HistoryItemType } from '../config/history.ts';

export interface CreateItemDescriptor {
  title: string;
  type: HistoryItemType;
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
  if (!Array.isArray(data)) {
    return [];
  }

  const items: CreateItemDescriptor[] = [];
  for (const item of data) {
    if (typeof item !== 'object' || item === null) {
      continue;
    }
    const obj = item as Record<string, unknown>;
    const operation = obj.operation ?? 'create';
    if (operation === 'update') {
      continue;
    }
    if (obj.type === 'update' || obj.type === 'update-project') {
      continue;
    }
    if (obj.type !== 'to-do' && obj.type !== 'project') {
      continue;
    }

    const attrs = obj.attributes;
    const title =
      typeof attrs === 'object' && attrs !== null && typeof (attrs as Record<string, unknown>).title === 'string'
        ? ((attrs as Record<string, unknown>).title as string)
        : '(untitled)';

    items.push({
      title,
      type: obj.type === 'project' ? 'project' : 'todo',
    });
  }

  return items;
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
