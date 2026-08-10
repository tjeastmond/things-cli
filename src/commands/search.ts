import type { ParsedArgs } from '../cli/parser.ts';
import type { OutputContext } from '../cli/output.ts';
import { printCommandHelp, runThingsCommand, type CommandDef } from './shared.ts';

const FLAGS = ['query'];

const DEF: CommandDef = {
  name: 'search',
  allowedFlags: FLAGS,
  description: 'Open Things search.',
  options: [{ flag: '--query', description: 'Search query (optional)' }],
  examples: ['things search', 'things search --query "Buy milk" --json'],
};

export async function runSearch(ctx: OutputContext, parsed: ParsedArgs): Promise<number> {
  if (parsed.global.help) {
    printCommandHelp(DEF);
    return 0;
  }

  return runThingsCommand(ctx, parsed, DEF);
}
