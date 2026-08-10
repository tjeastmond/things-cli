import type { ParsedArgs } from '../cli/parser.ts';
import { getFlag } from '../cli/parser.ts';
import type { OutputContext } from '../cli/output.ts';
import { printError } from '../cli/output.ts';
import { EXIT_USAGE } from '../cli/exit-codes.ts';
import { printCommandHelp, runThingsCommand, type CommandDef } from './shared.ts';

const FLAGS = ['id', 'query', 'filter'];

const DEF: CommandDef = {
  name: 'show',
  allowedFlags: FLAGS,
  description: 'Navigate to a view or search result in Things.',
  options: [
    { flag: '--id', description: 'Built-in list ID or todo/project ID' },
    { flag: '--query', description: 'Search query' },
    { flag: '--filter', description: 'Filter type (e.g. errand)' },
  ],
  notes: [
    'Built-in IDs: inbox, today, anytime, upcoming, someday, logbook, tomorrow, deadlines, repeating, all-projects, logged-projects',
  ],
  examples: [
    'things show --id today',
    'things show --id inbox --json',
    'things show --query "Vacation" --filter errand',
  ],
};

export async function runShow(ctx: OutputContext, parsed: ParsedArgs): Promise<number> {
  if (parsed.global.help) {
    printCommandHelp(DEF);
    return 0;
  }

  if (!getFlag(parsed.flags, 'id') && !getFlag(parsed.flags, 'query')) {
    printError(ctx, {
      error: 'missing_required_flag',
      message: '--id or --query is required for show',
      example: DEF.examples[0]!,
    });
    return EXIT_USAGE;
  }

  return runThingsCommand(ctx, parsed, DEF);
}
