import type { ThingsParams } from '../things/types.ts';
import { BOOLEAN_PARAMS } from '../things/types.ts';
import { getBooleanFlag, getFlag, type ParsedArgs } from '../cli/parser.ts';
import { buildThingsUrl, validateParams } from '../things/url.ts';
import { openThingsUrl } from '../things/open.ts';
import { printSubcommandHelp } from '../cli/render-help.ts';
import { printError, printSuccess, type OutputContext } from '../cli/output.ts';
import { EXIT_ERROR, EXIT_USAGE } from '../cli/exit-codes.ts';
import type { ThingsCommand } from '../things/types.ts';
import type { HelpOption, SubcommandHelpProps } from '../ui/help.ts';

const FOREGROUND_COMMANDS = new Set<ThingsCommand>(['show', 'search', 'version']);

function shouldOpenInBackground(command: ThingsCommand, params: ThingsParams): boolean {
  if (FOREGROUND_COMMANDS.has(command)) {
    return false;
  }
  if (params.reveal === true) {
    return false;
  }
  return true;
}

export type { HelpOption };
export { printSubcommandHelp };
export type CommandHelpDef = Pick<
  SubcommandHelpProps,
  'description' | 'options' | 'subcommands' | 'notes' | 'examples' | 'includeGlobalFlags'
>;

export interface CommandDef extends CommandHelpDef {
  name: ThingsCommand;
  requiredFlags?: string[];
  allowedFlags: string[];
}

export function flagsToParams(parsed: ParsedArgs, allowedFlags: string[]): ThingsParams {
  const params: ThingsParams = {};
  const allowed = new Set(allowedFlags);

  for (const [key, value] of Object.entries(parsed.flags)) {
    if (!allowed.has(key)) {
      continue;
    }
    if (BOOLEAN_PARAMS.has(key)) {
      const boolVal = getBooleanFlag(parsed.flags, key);
      if (boolVal !== undefined) {
        params[key] = boolVal;
      }
    } else {
      params[key] = value;
    }
  }

  return params;
}

export function getStringParam(parsed: ParsedArgs, name: string): string | undefined {
  return getFlag(parsed.flags, name);
}

export type PreparedCommandDispatch = { exitCode: number } | { params: ThingsParams; url: string };

export function prepareCommandDispatch(
  ctx: OutputContext,
  parsed: ParsedArgs,
  def: CommandDef,
  extraParams?: ThingsParams,
): PreparedCommandDispatch {
  for (const required of def.requiredFlags ?? []) {
    if (!getFlag(parsed.flags, required)) {
      printError(ctx, {
        error: 'missing_required_flag',
        message: `--${required} is required for ${def.name}`,
        example: def.examples[0],
      });
      return { exitCode: EXIT_USAGE };
    }
  }

  const params: ThingsParams = {
    ...flagsToParams(parsed, def.allowedFlags),
    ...extraParams,
  };

  const validationError = validateParams(params);
  if (validationError) {
    printError(ctx, {
      error: 'invalid_param',
      message: validationError,
      example: def.examples[0],
    });
    return { exitCode: EXIT_USAGE };
  }

  let url: string;
  try {
    url = buildThingsUrl(def.name, params);
  } catch (err) {
    printError(ctx, {
      error: 'invalid_param',
      message: err instanceof Error ? err.message : String(err),
      example: def.examples[0],
    });
    return { exitCode: EXIT_USAGE };
  }

  return { params, url };
}

export async function runThingsCommand(
  ctx: OutputContext,
  parsed: ParsedArgs,
  def: CommandDef,
  extraParams?: ThingsParams,
): Promise<number> {
  const prepared = prepareCommandDispatch(ctx, parsed, def, extraParams);
  if ('exitCode' in prepared) {
    return prepared.exitCode;
  }

  const { params, url } = prepared;

  try {
    const background = shouldOpenInBackground(def.name, params);
    const opened = await openThingsUrl(url, { dryRun: parsed.global.dryRun, background });

    printSuccess(ctx, {
      command: def.name,
      url,
      opened,
      background,
    });
    return 0;
  } catch (err) {
    printError(ctx, {
      error: 'open_failed',
      message: err instanceof Error ? err.message : String(err),
    });
    return EXIT_ERROR;
  }
}

export function printCommandHelp(def: CommandDef): void {
  printSubcommandHelp({
    description: def.description,
    options: def.options,
    subcommands: def.subcommands,
    notes: def.notes,
    examples: def.examples,
    includeGlobalFlags: def.includeGlobalFlags,
  });
}
