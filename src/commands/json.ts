import type { ParsedArgs } from '../cli/parser.ts';
import { getBooleanFlag, getFlag } from '../cli/parser.ts';
import type { OutputContext } from '../cli/output.ts';
import { printError, printSuccess, type CreatedItemOutput } from '../cli/output.ts';
import { EXIT_ERROR, EXIT_USAGE } from '../cli/exit-codes.ts';
import { resolveAuthToken } from '../config/store.ts';
import { buildThingsUrl } from '../things/url.ts';
import { openThingsUrl } from '../things/open.ts';
import { extractJsonCreateOperations, extractJsonUpdateOperations } from '../things/create-items.ts';
import { runJsonCreates } from '../things/router.ts';
import { printSubcommandHelp } from './shared.ts';

const JSON_HELP = {
  description: 'Import todos/projects from JSON into Things.',
  options: [
    { flag: '--file', description: 'Path to JSON file' },
    { flag: '--stdin', description: 'Read JSON from stdin' },
    { flag: '--reveal', description: 'Reveal imported items in Things' },
  ],
  notes: [
    'Top-level create operations try AppleScript first; URL + DB poll is fallback.',
    'Auth token required when JSON contains update operations.',
  ],
  examples: ['things json --file ./plan.json --json', 'cat plan.json | things json --stdin --json'],
} as const;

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

function buildJsonUrl(data: unknown, options: { reveal?: boolean; authToken?: string }): string {
  const params: Record<string, string | boolean> = { data: JSON.stringify(data) };
  if (options.reveal === true) {
    params.reveal = true;
  }
  if (options.authToken) {
    params['auth-token'] = options.authToken;
  }
  return buildThingsUrl('json', params);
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

  const reveal = getBooleanFlag(parsed.flags, 'reveal');
  const createOps = extractJsonCreateOperations(parsedJson, reveal);
  const updateOps = extractJsonUpdateOperations(parsedJson);

  let authToken: string | undefined;
  if (updateOps.length > 0) {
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
    authToken = token;
  }

  let url: string;
  try {
    url = buildJsonUrl(parsedJson, { reveal, authToken });
  } catch (err) {
    printError(ctx, {
      error: 'invalid_json',
      message: err instanceof Error ? err.message : String(err),
    });
    return EXIT_USAGE;
  }

  const background = reveal !== true;

  if (parsed.global.dryRun) {
    printSuccess(ctx, {
      command: 'json',
      url,
      opened: false,
      background,
    });
    return 0;
  }

  try {
    let items: CreatedItemOutput[] | undefined;
    let saved: boolean | undefined;
    let idCapture: 'failed' | 'partial' | undefined;
    let idCaptureExpected: number | undefined;
    let opened = false;

    if (createOps.length > 0) {
      const createResult = await runJsonCreates(createOps, reveal);
      items = createResult.items.length > 0 ? createResult.items : undefined;
      saved = createResult.saved || undefined;
      idCapture = createResult.idCapture;
      idCaptureExpected = createResult.idCaptureExpected;
      opened = createResult.opened;
    }

    if (updateOps.length > 0) {
      const updateUrl = buildJsonUrl(updateOps, { reveal, authToken });
      const updateOpened = await openThingsUrl(updateUrl, { dryRun: false, background });
      opened = opened || updateOpened;
    }

    printSuccess(ctx, {
      command: 'json',
      url,
      opened,
      background,
      items,
      saved,
      idCapture,
      idCaptureExpected,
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
