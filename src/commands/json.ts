import type { ParsedArgs } from '../cli/parser.ts';
import { getBooleanFlag, getFlag } from '../cli/parser.ts';
import type { OutputContext } from '../cli/output.ts';
import { printError, printSuccess } from '../cli/output.ts';
import { EXIT_ERROR, EXIT_USAGE } from '../cli/exit-codes.ts';
import { resolveAuthToken } from '../config/store.ts';
import { buildThingsUrl } from '../things/url.ts';
import { openThingsUrl } from '../things/open.ts';
import { printSubcommandHelp } from './shared.ts';

const JSON_HELP = {
  description: 'Import todos/projects from JSON into Things.',
  options: [
    { flag: '--file', description: 'Path to JSON file' },
    { flag: '--stdin', description: 'Read JSON from stdin' },
    { flag: '--reveal', description: 'Reveal imported items in Things' },
  ],
  notes: ['Auth token required when JSON contains update operations.'],
  examples: ['things json --file ./plan.json --json', 'cat plan.json | things json --stdin --json'],
} as const;

function jsonRequiresAuth(data: unknown): boolean {
  if (!Array.isArray(data)) {
    return false;
  }
  for (const item of data) {
    if (typeof item !== 'object' || item === null) {
      continue;
    }
    const obj = item as Record<string, unknown>;
    if (obj.type === 'update' || obj.type === 'update-project') {
      return true;
    }
    const attrs = obj.attributes;
    if (typeof attrs === 'object' && attrs !== null && 'id' in attrs && attrs.id !== undefined) {
      return true;
    }
  }
  return false;
}

async function readJsonInput(parsed: ParsedArgs): Promise<string | null> {
  const file = getFlag(parsed.flags, 'file');
  const useStdin = getBooleanFlag(parsed.flags, 'stdin');

  if (file && useStdin) {
    return null;
  }

  if (file) {
    const f = Bun.file(file);
    if (!(await f.exists())) {
      return null;
    }
    return await f.text();
  }

  if (useStdin) {
    const chunks: Buffer[] = [];
    for await (const chunk of Bun.stdin.stream()) {
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks).toString('utf-8');
  }

  return null;
}

export async function runJson(ctx: OutputContext, parsed: ParsedArgs): Promise<number> {
  if (parsed.global.help) {
    printSubcommandHelp(JSON_HELP);
    return 0;
  }

  const raw = await readJsonInput(parsed);
  if (raw === null) {
    printError(ctx, {
      error: 'missing_input',
      message: 'Provide --file <path> or --stdin for json command',
      example: 'things json --file ./plan.json --json',
    });
    return EXIT_USAGE;
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    printError(ctx, {
      error: 'invalid_json',
      message: 'Invalid JSON input',
      example: 'things json --file ./plan.json --json',
    });
    return EXIT_USAGE;
  }

  const extraParams: Record<string, string | boolean> = {};
  const reveal = getBooleanFlag(parsed.flags, 'reveal');
  if (reveal !== undefined) {
    extraParams.reveal = reveal;
  }

  if (jsonRequiresAuth(parsedJson)) {
    const token = await resolveAuthToken(parsed.global.authToken);
    if (!token) {
      printError(ctx, {
        error: 'missing_auth_token',
        message:
          'Auth token required for JSON with update operations. Set via --auth-token, THINGS_AUTH_TOKEN, or things config set-token',
        example: 'things config set-token <token>',
      });
      return EXIT_USAGE;
    }
    extraParams['auth-token'] = token;
  }

  let url: string;
  try {
    const minified = JSON.stringify(parsedJson);
    const params: Record<string, string | boolean> = { data: minified };
    if (extraParams.reveal !== undefined) {
      params.reveal = extraParams.reveal as boolean;
    }
    if (extraParams['auth-token']) {
      params['auth-token'] = extraParams['auth-token'] as string;
    }
    url = buildThingsUrl('json', params);
  } catch (err) {
    printError(ctx, {
      error: 'invalid_json',
      message: err instanceof Error ? err.message : String(err),
    });
    return EXIT_USAGE;
  }

  try {
    const background = reveal !== true;
    const opened = await openThingsUrl(url, { dryRun: parsed.global.dryRun, background });
    printSuccess(ctx, {
      command: 'json',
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
