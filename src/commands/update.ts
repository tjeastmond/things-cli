import type { ParsedArgs } from '../cli/parser.ts';
import type { OutputContext } from '../cli/output.ts';
import { resolveAuthToken } from '../config/store.ts';
import { printError } from '../cli/output.ts';
import { EXIT_USAGE } from '../cli/exit-codes.ts';
import { printCommandHelp, runThingsCommand, type CommandDef } from './shared.ts';

const FLAGS = [
  'id',
  'title',
  'notes',
  'prepend-notes',
  'append-notes',
  'when',
  'deadline',
  'tags',
  'add-tags',
  'checklist-items',
  'prepend-checklist-items',
  'append-checklist-items',
  'list',
  'list-id',
  'heading',
  'heading-id',
  'completed',
  'canceled',
  'creation-date',
  'completion-date',
  'reveal',
];

const DEF: CommandDef = {
  name: 'update',
  requiredFlags: ['id'],
  allowedFlags: FLAGS,
  description: 'Update an existing todo in Things. Requires auth token.',
  options: [
    { flag: '--id', description: 'Todo ID (required)' },
    { flag: '--title', description: 'New title' },
    { flag: '--notes', description: 'Replace notes (empty string clears)' },
    { flag: '--prepend-notes', description: 'Prepend to notes' },
    { flag: '--append-notes', description: 'Append to notes' },
    { flag: '--when', description: 'Scheduling' },
    { flag: '--deadline', description: 'Deadline (empty string clears)' },
    { flag: '--tags', description: 'Replace tags' },
    { flag: '--add-tags', description: 'Add tags' },
    { flag: '--checklist-items', description: 'Replace checklist' },
    { flag: '--prepend-checklist-items', description: 'Prepend checklist items' },
    { flag: '--append-checklist-items', description: 'Append checklist items' },
    { flag: '--list', description: 'Move to list/project' },
    { flag: '--list-id', description: 'Move to list/project by ID' },
    { flag: '--heading', description: 'Move under heading' },
    { flag: '--heading-id', description: 'Move under heading by ID' },
    { flag: '--completed', description: 'Mark completed (true/false)' },
    { flag: '--canceled', description: 'Mark canceled (true/false)' },
    { flag: '--creation-date', description: 'ISO8601 creation timestamp' },
    { flag: '--completion-date', description: 'ISO8601 completion timestamp' },
    { flag: '--reveal', description: 'Reveal in Things' },
  ],
  notes: ['Auth: --auth-token, THINGS_AUTH_TOKEN env, or things config set-token'],
  examples: [
    'things update --id <todo-id> --when today --json',
    'things update --id <todo-id> --completed true --completion-date 2026-08-10T18:00:00-04:00 --json',
    'things update --id <todo-id> --deadline "" --json',
  ],
};

export async function runUpdate(ctx: OutputContext, parsed: ParsedArgs): Promise<number> {
  if (parsed.global.help) {
    printCommandHelp(DEF);
    return 0;
  }

  const token = await resolveAuthToken(parsed.global.authToken);
  if (!token) {
    printError(ctx, {
      error: 'missing_auth_token',
      message: 'Auth token required for update. Set via --auth-token, THINGS_AUTH_TOKEN, or things config set-token',
      example: 'things config set-token <token>',
    });
    return EXIT_USAGE;
  }

  return runThingsCommand(ctx, parsed, DEF, { 'auth-token': token });
}
