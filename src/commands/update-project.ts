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
  'to-dos',
  'area',
  'area-id',
  'completed',
  'canceled',
  'creation-date',
  'completion-date',
  'reveal',
];

const DEF: CommandDef = {
  name: 'update-project',
  requiredFlags: ['id'],
  allowedFlags: FLAGS,
  description: 'Update an existing project in Things. Requires auth token.',
  options: [
    { flag: '--id', description: 'Project ID (required)' },
    { flag: '--title', description: 'New title' },
    { flag: '--notes', description: 'Replace notes' },
    { flag: '--prepend-notes', description: 'Prepend to notes' },
    { flag: '--append-notes', description: 'Append to notes' },
    { flag: '--when', description: 'Scheduling' },
    { flag: '--deadline', description: 'Deadline' },
    { flag: '--tags', description: 'Replace tags' },
    { flag: '--add-tags', description: 'Add tags' },
    { flag: '--to-dos', description: 'Newline-separated todos to add' },
    { flag: '--area', description: 'Area name' },
    { flag: '--area-id', description: 'Area ID' },
    { flag: '--completed', description: 'Mark completed (true/false)' },
    { flag: '--canceled', description: 'Mark canceled (true/false)' },
    { flag: '--creation-date', description: 'ISO8601 creation timestamp' },
    { flag: '--completion-date', description: 'ISO8601 completion timestamp' },
    { flag: '--reveal', description: 'Reveal in Things' },
  ],
  notes: ['Auth: --auth-token, THINGS_AUTH_TOKEN env, or things config set-token'],
  examples: [
    'things update-project --id <project-id> --title "New Name" --json',
    'things update-project --id <project-id> --area Work --json',
  ],
};

export async function runUpdateProject(ctx: OutputContext, parsed: ParsedArgs): Promise<number> {
  if (parsed.global.help) {
    printCommandHelp(DEF);
    return 0;
  }

  const token = await resolveAuthToken(parsed.global.authToken);
  if (!token) {
    printError(ctx, {
      error: 'missing_auth_token',
      message:
        'Auth token required for update-project. Set via --auth-token, THINGS_AUTH_TOKEN, or things config set-token',
      example: 'things config set-token <token>',
    });
    return EXIT_USAGE;
  }

  return runThingsCommand(ctx, parsed, DEF, { 'auth-token': token });
}
