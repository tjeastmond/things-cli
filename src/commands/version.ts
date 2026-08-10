import type { ParsedArgs } from '../cli/parser.ts';
import type { OutputContext } from '../cli/output.ts';
import { printCommandHelp, runThingsCommand, type CommandDef } from './shared.ts';

const DEF: CommandDef = {
  name: 'version',
  allowedFlags: [],
  description: 'Show Things version information in the app.',
  examples: ['things version', 'things version --json'],
};

export async function runVersion(ctx: OutputContext, parsed: ParsedArgs): Promise<number> {
  if (parsed.global.help) {
    printCommandHelp(DEF);
    return 0;
  }

  return runThingsCommand(ctx, parsed, DEF);
}
