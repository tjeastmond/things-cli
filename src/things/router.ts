import type { ParsedArgs } from '../cli/parser.ts';
import { getFlag } from '../cli/parser.ts';
import type { ThingsParams } from '../things/types.ts';
import { buildThingsUrl, validateParams } from '../things/url.ts';
import { openThingsUrl } from '../things/open.ts';
import { extractCreateItems, type JsonCreateOperation, supportsAppleScriptJsonCreate } from '../things/create-items.ts';
import { epochSecondsBeforeNow, findThingsDatabasePath, waitForCreatedItems } from '../things/db.ts';
import { appendHistoryEntries } from '../config/history.ts';
import {
  printError,
  printSuccess,
  resolveIdCaptureStatus,
  type CreatedItemOutput,
  type OutputContext,
} from '../cli/output.ts';
import { EXIT_ERROR, EXIT_USAGE } from '../cli/exit-codes.ts';
import { createViaAppleScript, supportsAppleScriptCreate } from '../things/applescript.ts';
import { flagsToParams, type CommandDef } from '../commands/shared.ts';

function shouldOpenInBackground(params: ThingsParams): boolean {
  return params.reveal !== true;
}

async function saveCreatedItems(items: CreatedItemOutput[], command: CommandDef['name']): Promise<boolean> {
  if (items.length === 0) {
    return false;
  }
  await appendHistoryEntries(
    items.map((item) => ({
      id: item.id,
      title: item.title,
      type: item.type,
      command,
    })),
  );
  return true;
}

async function runUrlCreateFallback(
  ctx: OutputContext,
  parsed: ParsedArgs,
  def: CommandDef,
  params: ThingsParams,
): Promise<number> {
  const createDescriptors = extractCreateItems(def.name, params);
  const sinceEpoch = createDescriptors.length > 0 ? epochSecondsBeforeNow() : 0;

  let url: string;
  try {
    url = buildThingsUrl(def.name, params);
  } catch (err) {
    printError(ctx, {
      error: 'invalid_param',
      message: err instanceof Error ? err.message : String(err),
      example: def.examples[0],
    });
    return EXIT_USAGE;
  }

  try {
    const background = shouldOpenInBackground(params);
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
      saved = await saveCreatedItems(items, def.name);
    }

    printSuccess(ctx, {
      command: def.name,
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

export async function runCreateCommand(
  ctx: OutputContext,
  parsed: ParsedArgs,
  def: CommandDef,
  extraParams?: ThingsParams,
): Promise<number> {
  for (const required of def.requiredFlags ?? []) {
    if (!getFlag(parsed.flags, required)) {
      printError(ctx, {
        error: 'missing_required_flag',
        message: `--${required} is required for ${def.name}`,
        example: def.examples[0],
      });
      return EXIT_USAGE;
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
    return EXIT_USAGE;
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
    return EXIT_USAGE;
  }

  if (parsed.global.dryRun) {
    printSuccess(ctx, {
      command: def.name,
      url,
      opened: false,
      background: shouldOpenInBackground(params),
    });
    return 0;
  }

  if (supportsAppleScriptCreate(def.name, params)) {
    try {
      const items = await createViaAppleScript(def.name, params);
      const saved = await saveCreatedItems(items, def.name);
      printSuccess(ctx, {
        command: def.name,
        url,
        opened: true,
        background: shouldOpenInBackground(params),
        items,
        saved: saved || undefined,
      });
      return 0;
    } catch {
      // Fall back to URL scheme + SQLite poll.
    }
  }

  return runUrlCreateFallback(ctx, parsed, def, params);
}

export interface JsonCreateRunResult {
  items: CreatedItemOutput[];
  saved: boolean;
  idCapture: ReturnType<typeof resolveIdCaptureStatus>;
  idCaptureExpected: number | undefined;
  opened: boolean;
  url: string;
}

async function runJsonUrlCreateFallback(
  createOps: JsonCreateOperation[],
  reveal?: boolean,
): Promise<JsonCreateRunResult> {
  const createPayload = createOps.map((op) => op.raw);
  const params: ThingsParams = { data: JSON.stringify(createPayload) };
  if (reveal === true) {
    params.reveal = true;
  }

  const createDescriptors = createOps.map((op) => op.descriptor);
  const sinceEpoch = epochSecondsBeforeNow();
  const url = buildThingsUrl('json', params);
  const background = reveal !== true;
  const [opened] = await Promise.all([openThingsUrl(url, { dryRun: false, background }), findThingsDatabasePath()]);

  let items: CreatedItemOutput[] = [];
  let idCapture: ReturnType<typeof resolveIdCaptureStatus>;
  let idCaptureExpected: number | undefined;

  if (opened) {
    items = await waitForCreatedItems(createDescriptors, { sinceEpoch });
    idCapture = resolveIdCaptureStatus(createDescriptors.length, items.length);
    if (idCapture !== undefined) {
      idCaptureExpected = createDescriptors.length;
    }
  }

  const saved = await saveCreatedItems(items, 'json');
  return { items, saved, idCapture, idCaptureExpected, opened, url };
}

export async function runJsonCreates(createOps: JsonCreateOperation[], reveal?: boolean): Promise<JsonCreateRunResult> {
  const createPayload = createOps.map((op) => op.raw);
  const params: ThingsParams = { data: JSON.stringify(createPayload) };
  if (reveal === true) {
    params.reveal = true;
  }
  const url = buildThingsUrl('json', params);

  if (createOps.length === 0) {
    return { items: [], saved: false, idCapture: undefined, idCaptureExpected: undefined, opened: false, url };
  }

  const allSupportAppleScript = createOps.every((op) => supportsAppleScriptJsonCreate(op));
  if (allSupportAppleScript) {
    try {
      const items: CreatedItemOutput[] = [];
      for (const op of createOps) {
        const created = await createViaAppleScript(op.command, op.params);
        items.push(...created);
      }
      const saved = await saveCreatedItems(items, 'json');
      return {
        items,
        saved,
        idCapture: undefined,
        idCaptureExpected: undefined,
        opened: true,
        url,
      };
    } catch {
      // Fall back to URL scheme + SQLite poll.
    }
  }

  return runJsonUrlCreateFallback(createOps, reveal);
}
