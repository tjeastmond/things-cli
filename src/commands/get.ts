import type { ParsedArgs } from '../cli/parser.ts';
import { getFlag } from '../cli/parser.ts';
import type { OutputContext } from '../cli/output.ts';
import { printError } from '../cli/output.ts';
import { EXIT_ERROR, EXIT_USAGE } from '../cli/exit-codes.ts';
import { AppleScriptError, getThingById } from '../things/applescript.ts';
import { printSubcommandHelp } from './shared.ts';

const GET_HELP = {
  description: 'Get a todo or project by Things ID via AppleScript.',
  options: [{ flag: '--id', description: 'Things todo or project ID' }],
  notes: ['Requires Things 3 to be running.', 'Returns id, title, type, notes, and status when available.'],
  examples: ['things get --id SyJEz273ceSkabUbciM73A --json', 'things get --id SyJEz273ceSkabUbciM73A'],
} as const;

export async function runGet(ctx: OutputContext, parsed: ParsedArgs): Promise<number> {
  if (parsed.global.help) {
    printSubcommandHelp(GET_HELP);
    return 0;
  }

  const id = getFlag(parsed.flags, 'id');
  if (!id) {
    printError(ctx, {
      error: 'missing_required_flag',
      message: '--id is required for get',
      example: GET_HELP.examples[0]!,
    });
    return EXIT_USAGE;
  }

  try {
    const item = await getThingById(id);

    if (ctx.json) {
      console.log(JSON.stringify({ ok: true, command: 'get', item }));
      return 0;
    }

    console.log(`${item.title} (${item.type})`);
    console.log(`ID: ${item.id}`);
    if (item.status) {
      console.log(`Status: ${item.status}`);
    }
    if (item.notes) {
      console.log(`Notes: ${item.notes}`);
    }
    return 0;
  } catch (err) {
    if (err instanceof AppleScriptError) {
      const notFound = err.message.includes('Item not found') || err.stderr.includes('Item not found');
      printError(ctx, {
        error: notFound ? 'not_found' : 'applescript_failed',
        message: notFound ? `No todo or project with ID: ${id}` : err.message,
        example: GET_HELP.examples[0]!,
      });
      return notFound ? EXIT_USAGE : EXIT_ERROR;
    }
    printError(ctx, {
      error: 'get_failed',
      message: err instanceof Error ? err.message : String(err),
    });
    return EXIT_ERROR;
  }
}
