import type { ParsedArgs } from '../cli/parser.ts';
import { getFlag } from '../cli/parser.ts';
import type { OutputContext } from '../cli/output.ts';
import { printError } from '../cli/output.ts';
import { EXIT_USAGE } from '../cli/exit-codes.ts';
import { findHistoryEntry, readHistory } from '../config/history.ts';
import { printSubcommandHelp } from './shared.ts';

const HISTORY_HELP = {
  description: 'Review locally saved created todos and projects (title + ID).',
  options: [
    { flag: '--id', description: 'Look up a single saved item by Things ID' },
    { flag: '--limit', description: 'Maximum number of entries to show (default: 50)' },
  ],
  notes: [
    'Saved automatically when add, add-project, or json create operations resolve IDs from the Things database.',
    'Storage: ~/.config/things/history.json',
    'Use saved IDs with things update --id <id> or things show --id <id>.',
  ],
  examples: [
    'things history',
    'things history --json',
    'things history --id SyJEz273ceSkabUbciM73A --json',
    'things history --limit 10',
  ],
} as const;

function parseLimit(raw: string | undefined): number | null {
  if (raw === undefined) {
    return 50;
  }
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value < 1) {
    return null;
  }
  return value;
}

export async function runHistory(ctx: OutputContext, parsed: ParsedArgs): Promise<number> {
  if (parsed.global.help) {
    printSubcommandHelp(HISTORY_HELP);
    return 0;
  }

  const id = getFlag(parsed.flags, 'id');
  if (id) {
    const entry = await findHistoryEntry(id);
    if (!entry) {
      printError(ctx, {
        error: 'not_found',
        message: `No saved item with ID: ${id}`,
        example: 'things history --json',
      });
      return EXIT_USAGE;
    }

    if (ctx.json) {
      console.log(JSON.stringify({ ok: true, entry }));
      return 0;
    }

    console.log(`${entry.title} (${entry.type})`);
    console.log(`ID: ${entry.id}`);
    console.log(`Command: ${entry.command}`);
    console.log(`Created: ${entry.createdAt}`);
    return 0;
  }

  const limit = parseLimit(getFlag(parsed.flags, 'limit'));
  if (limit === null) {
    printError(ctx, {
      error: 'invalid_param',
      message: '--limit must be a positive integer',
      example: 'things history --limit 10',
    });
    return EXIT_USAGE;
  }

  const entries = (await readHistory()).slice(0, limit);

  if (ctx.json) {
    console.log(JSON.stringify({ ok: true, entries, count: entries.length }));
    return 0;
  }

  if (entries.length === 0) {
    console.log('No saved items yet. Create todos with things add to populate history.');
    return 0;
  }

  for (const entry of entries) {
    console.log(`${entry.createdAt}  ${entry.title}  [${entry.type}]  ${entry.id}`);
  }
  return 0;
}
