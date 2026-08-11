import type { ParsedArgs } from '../cli/parser.ts';
import { getFlag } from '../cli/parser.ts';
import type { OutputContext } from '../cli/output.ts';
import { printError } from '../cli/output.ts';
import { EXIT_USAGE } from '../cli/exit-codes.ts';
import { printCommandHelp, type CommandDef } from './shared.ts';
import { runCreateCommand } from '../things/router.ts';

const FLAGS = [
  'title',
  'notes',
  'when',
  'deadline',
  'tags',
  'area',
  'area-id',
  'to-dos',
  'completed',
  'canceled',
  'creation-date',
  'completion-date',
  'reveal',
];

const DEF: CommandDef = {
  name: 'add-project',
  requiredFlags: ['title'],
  allowedFlags: FLAGS,
  description: 'Add a project to Things.',
  options: [
    { flag: '--title', description: 'Project title (required)' },
    { flag: '--notes', description: 'Project notes' },
    { flag: '--when', description: 'Scheduling' },
    { flag: '--deadline', description: 'Deadline date' },
    { flag: '--tags', description: 'Comma-separated tags' },
    { flag: '--area', description: 'Area name' },
    { flag: '--area-id', description: 'Area ID' },
    { flag: '--to-dos', description: 'Newline-separated todo titles to add to the project' },
    { flag: '--completed', description: 'Mark as completed (true/false)' },
    { flag: '--canceled', description: 'Mark as canceled (true/false)' },
    { flag: '--creation-date', description: 'ISO8601 creation timestamp' },
    { flag: '--completion-date', description: 'ISO8601 completion timestamp' },
    { flag: '--reveal', description: 'Reveal created project in Things' },
  ],
  examples: [
    'things add-project --title "Vacation Planning" --json',
    'things add-project --title "Home Reno" --area Home --to-dos $\'Paint\\nFix sink\'',
  ],
};

export async function runAddProject(ctx: OutputContext, parsed: ParsedArgs): Promise<number> {
  if (parsed.global.help) {
    printCommandHelp(DEF);
    return 0;
  }

  if (!getFlag(parsed.flags, 'title')) {
    printError(ctx, {
      error: 'missing_required_flag',
      message: '--title is required for add-project',
      example: DEF.examples[0]!,
    });
    return EXIT_USAGE;
  }

  return runCreateCommand(ctx, parsed, DEF);
}
