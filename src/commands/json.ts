import type { ParsedArgs } from '../cli/parser.ts';
import { getBooleanFlag, getFlag } from '../cli/parser.ts';
import type { OutputContext } from '../cli/output.ts';
import { printError, printSuccess, resolveIdCaptureStatus } from '../cli/output.ts';
import { EXIT_ERROR, EXIT_USAGE } from '../cli/exit-codes.ts';
import { resolveAuthToken } from '../config/store.ts';
import { appendHistoryEntries } from '../config/history.ts';
import { buildThingsUrl } from '../things/url.ts';
import { openThingsUrl } from '../things/open.ts';
import { extractJsonCreateItems } from '../things/create-items.ts';
import { epochSecondsBeforeNow, findThingsDatabasePath, waitForCreatedItems } from '../things/db.ts';
import { printSubcommandHelp } from './shared.ts';
import type { CreatedItemOutput } from '../cli/output.ts';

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

  const createDescriptors = extractJsonCreateItems(parsedJson);
  const sinceEpoch = createDescriptors.length > 0 ? epochSecondsBeforeNow() : 0;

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
    const shouldResolveIds = createDescriptors.length > 0 && !parsed.global.dryRun;
    const [opened] = await Promise.all([
      openThingsUrl(url, { dryRun: parsed.global.dryRun, background }),
      shouldResolveIds ? findThingsDatabasePath() : Promise.resolve(null),
    ]);

    let items: CreatedItemOutput[] | undefined;
    let saved = false;
    let idCapture: ReturnType<typeof resolveIdCaptureStatus>;
    let idCaptureExpected: number | undefined;

    if (shouldResolveIds && opened) {
      items = await waitForCreatedItems(createDescriptors, { sinceEpoch });
      idCapture = resolveIdCaptureStatus(createDescriptors.length, items.length);
      if (idCapture !== undefined) {
        idCaptureExpected = createDescriptors.length;
      }
      if (items.length > 0) {
        await appendHistoryEntries(
          items.map((item) => ({
            id: item.id,
            title: item.title,
            type: item.type,
            command: 'json',
          })),
        );
        saved = true;
      }
    }

    printSuccess(ctx, {
      command: 'json',
      url,
      opened,
      background,
      items,
      saved: saved || undefined,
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
