import type { ParsedArgs } from '../cli/parser.ts';
import { getBooleanFlag } from '../cli/parser.ts';
import type { OutputContext } from '../cli/output.ts';
import { printError } from '../cli/output.ts';
import { EXIT_ERROR, EXIT_USAGE } from '../cli/exit-codes.ts';
import { AppleScriptError, listTodos, type ThingsListScope } from '../things/applescript.ts';
import { printSubcommandHelp } from './shared.ts';

const LIST_HELP = {
  description: 'List todos from a built-in Things list via AppleScript.',
  options: [
    { flag: '--inbox', description: 'List todos in Inbox' },
    { flag: '--today', description: 'List todos in Today' },
  ],
  notes: ['Requires Things 3 to be running.', 'Returns id and title for each todo in list order.'],
  examples: ['things list --inbox --json', 'things list --today', 'things list --today --json'],
} as const;

export async function runList(ctx: OutputContext, parsed: ParsedArgs): Promise<number> {
  if (parsed.global.help) {
    printSubcommandHelp(LIST_HELP);
    return 0;
  }

  const inbox = getBooleanFlag(parsed.flags, 'inbox') === true;
  const today = getBooleanFlag(parsed.flags, 'today') === true;

  if (inbox && today) {
    printError(ctx, {
      error: 'invalid_param',
      message: 'Pass only one of --inbox or --today',
      example: 'things list --inbox --json',
    });
    return EXIT_USAGE;
  }

  if (!inbox && !today) {
    printError(ctx, {
      error: 'missing_required_flag',
      message: 'One of --inbox or --today is required for list',
      example: LIST_HELP.examples[0]!,
    });
    return EXIT_USAGE;
  }

  const scope: ThingsListScope = inbox ? 'inbox' : 'today';

  try {
    const items = await listTodos(scope);

    if (ctx.json) {
      console.log(JSON.stringify({ ok: true, command: 'list', scope, items, count: items.length }));
      return 0;
    }

    if (items.length === 0) {
      console.log(`No todos in ${scope}.`);
      return 0;
    }

    for (const item of items) {
      console.log(`${item.title}  ${item.id}`);
    }
    return 0;
  } catch (err) {
    if (err instanceof AppleScriptError) {
      printError(ctx, {
        error: 'applescript_failed',
        message: err.message,
        example: LIST_HELP.examples[0]!,
      });
      return EXIT_ERROR;
    }
    printError(ctx, {
      error: 'list_failed',
      message: err instanceof Error ? err.message : String(err),
    });
    return EXIT_ERROR;
  }
}
