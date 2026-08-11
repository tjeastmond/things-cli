import type { ParsedArgs } from '../cli/parser.ts';
import { getFlag } from '../cli/parser.ts';
import type { OutputContext } from '../cli/output.ts';
import { printError } from '../cli/output.ts';
import { EXIT_USAGE } from '../cli/exit-codes.ts';
import { printCommandHelp, type CommandDef } from './shared.ts';
import { runCreateCommand } from '../things/router.ts';

const ADD_FLAGS = [
  'titles',
  'notes',
  'when',
  'deadline',
  'tags',
  'checklist-items',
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
  name: 'add',
  allowedFlags: ADD_FLAGS,
  description: 'Add one or more todos to Things.',
  options: [
    { flag: '--titles', description: 'Newline-separated titles for bulk add' },
    { flag: '--notes', description: 'Notes for the todo(s)' },
    { flag: '--when', description: 'Scheduling (today, tomorrow, evening, someday, etc.)' },
    { flag: '--deadline', description: 'Deadline date' },
    { flag: '--tags', description: 'Comma-separated tags' },
    { flag: '--checklist-items', description: 'Newline-separated checklist items' },
    { flag: '--list', description: 'List/project name' },
    { flag: '--list-id', description: 'List/project ID' },
    { flag: '--heading', description: 'Heading name within a project' },
    { flag: '--heading-id', description: 'Heading ID' },
    { flag: '--completed', description: 'Mark as completed (true/false)' },
    { flag: '--canceled', description: 'Mark as canceled (true/false)' },
    { flag: '--creation-date', description: 'ISO8601 creation timestamp' },
    { flag: '--completion-date', description: 'ISO8601 completion timestamp (requires --completed or --canceled)' },
    { flag: '--reveal', description: 'Reveal created todo in Things' },
  ],
  examples: [
    'things add "Buy milk"',
    'things add "Dry cleaning" --when "evening@6pm" --tags "Errand"',
    'things add Buy milk --when today',
    "things add --titles $'Milk\\nBeer\\nCheese' --list Shopping",
    'things add "Imported task" --creation-date 2026-08-01T09:00:00Z --json',
  ],
};

function positionalTitle(parsed: ParsedArgs): string | undefined {
  if (parsed.positional.length === 0) {
    return undefined;
  }
  const title = parsed.positional.join(' ').trim();
  return title.length > 0 ? title : undefined;
}

export async function runAdd(ctx: OutputContext, parsed: ParsedArgs): Promise<number> {
  if (parsed.global.help) {
    printCommandHelp(DEF);
    return 0;
  }

  const titles = getFlag(parsed.flags, 'titles');
  const title = positionalTitle(parsed);

  if (!titles && !title) {
    printError(ctx, {
      error: 'missing_required_arg',
      message: 'A todo title is required for add (positional argument or --titles)',
      example: 'things add "Buy milk" or things add --titles $\'Milk\\nBeer\'',
    });
    return EXIT_USAGE;
  }

  const extraParams = titles ? {} : { title: title! };

  return runCreateCommand(ctx, parsed, DEF, extraParams);
}
