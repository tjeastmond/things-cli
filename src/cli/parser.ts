export interface GlobalFlags {
  json: boolean;
  dryRun: boolean;
  help: boolean;
  authToken?: string;
}

export interface ParsedArgs {
  command: string | null;
  subcommand: string | null;
  global: GlobalFlags;
  flags: Record<string, string>;
  positional: string[];
}

const GLOBAL_FLAGS = new Set(['json', 'dry-run', 'help', 'auth-token']);

const BOOLEAN_FLAG_NAMES = new Set(['completed', 'canceled', 'reveal', 'stdin', 'inbox', 'today']);

/** Commands whose first non-flag argument is a subcommand name (not a positional value). */
const COMMANDS_WITH_SUBCOMMANDS = new Set(['config']);

function isFlag(arg: string): boolean {
  return arg.startsWith('--');
}

function flagName(arg: string): string {
  return arg.slice(2);
}

function kebabToCamel(s: string): string {
  return s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
}

export function parseArgv(argv: string[]): ParsedArgs {
  const result: ParsedArgs = {
    command: null,
    subcommand: null,
    global: {
      json: false,
      dryRun: false,
      help: false,
    },
    flags: {},
    positional: [],
  };

  const args = [...argv];
  let i = 0;

  while (i < args.length) {
    const arg = args[i]!;

    if (isFlag(arg)) {
      const name = flagName(arg);

      if (name === 'json') {
        result.global.json = true;
        i++;
        continue;
      }
      if (name === 'dry-run') {
        result.global.dryRun = true;
        i++;
        continue;
      }
      if (name === 'help') {
        result.global.help = true;
        i++;
        continue;
      }
      if (name === 'auth-token') {
        const next = args[i + 1];
        if (next && !isFlag(next)) {
          result.global.authToken = next;
          i += 2;
        } else {
          i++;
        }
        continue;
      }

      const next = args[i + 1];
      if (BOOLEAN_FLAG_NAMES.has(name) && next && !isFlag(next)) {
        result.flags[name] = next;
        i += 2;
        continue;
      }

      if (BOOLEAN_FLAG_NAMES.has(name)) {
        result.flags[name] = 'true';
        i++;
        continue;
      }

      if (next && !isFlag(next)) {
        result.flags[name] = next;
        i += 2;
      } else {
        result.flags[name] = 'true';
        i++;
      }
      continue;
    }

    if (result.command === null) {
      result.command = arg;
      i++;
      continue;
    }

    if (
      result.command !== null &&
      COMMANDS_WITH_SUBCOMMANDS.has(result.command) &&
      result.subcommand === null &&
      !isFlag(arg)
    ) {
      result.subcommand = arg;
      i++;
      continue;
    }

    result.positional.push(arg);
    i++;
  }

  return result;
}

export function getFlag(flags: Record<string, string>, name: string): string | undefined {
  return flags[name] ?? flags[kebabToCamel(name)];
}

export function getBooleanFlag(flags: Record<string, string>, name: string): boolean | undefined {
  const value = getFlag(flags, name);
  if (value === undefined) {
    return undefined;
  }
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  return undefined;
}

export { GLOBAL_FLAGS, BOOLEAN_FLAG_NAMES };
