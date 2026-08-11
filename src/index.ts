#!/usr/bin/env bun

import { parseArgv } from './cli/parser.ts';
import { printError } from './cli/output.ts';
import { EXIT_PLATFORM, EXIT_USAGE } from './cli/exit-codes.ts';
import { runAdd } from './commands/add.ts';
import { runAddProject } from './commands/add-project.ts';
import { runUpdate } from './commands/update.ts';
import { runUpdateProject } from './commands/update-project.ts';
import { runShow } from './commands/show.ts';
import { runSearch } from './commands/search.ts';
import { runVersion } from './commands/version.ts';
import { runJson } from './commands/json.ts';
import { runConfig } from './commands/config.ts';
import { runHistory } from './commands/history.ts';
import { runList } from './commands/list.ts';
import { runGet } from './commands/get.ts';
import { runHelp, runAgents } from './commands/help.ts';
import { ensureThingsReady } from './things/runtime.ts';

const COMMANDS = [
  'add',
  'add-project',
  'update',
  'update-project',
  'show',
  'search',
  'version',
  'json',
  'history',
  'list',
  'get',
  'config',
  'help',
  'agents',
] as const;

const DISPATCH_COMMANDS = new Set<CommandName>([
  'add',
  'add-project',
  'update',
  'update-project',
  'show',
  'search',
  'version',
  'json',
  'list',
  'get',
]);

type CommandName = (typeof COMMANDS)[number];

function isCommandName(value: string): value is CommandName {
  return (COMMANDS as readonly string[]).includes(value);
}

function ensureMacOS(): boolean {
  if (process.platform !== 'darwin') {
    console.error('things CLI requires macOS. Things 3 URL scheme is only available on macOS.');
    console.error('Install Things 3 on a Mac and enable URL scheme in Settings → General → Things URLs.');
    return false;
  }
  return true;
}

async function main(): Promise<number> {
  if (!ensureMacOS()) {
    return EXIT_PLATFORM;
  }

  const parsed = parseArgv(process.argv.slice(2));
  const ctx = { json: parsed.global.json };

  if (parsed.global.help && !parsed.command) {
    return runHelp();
  }

  const command = parsed.command;

  if (!command) {
    return runHelp();
  }

  if (!isCommandName(command)) {
    printError(ctx, {
      error: 'unknown_command',
      message: `Unknown command: ${command}`,
      example: 'things help',
    });
    return EXIT_USAGE;
  }

  if (DISPATCH_COMMANDS.has(command) && !parsed.global.dryRun) {
    const guardExit = await ensureThingsReady(ctx, { dryRun: parsed.global.dryRun });
    if (guardExit !== null) {
      return guardExit;
    }
  }

  switch (command) {
    case 'add':
      return runAdd(ctx, parsed);
    case 'add-project':
      return runAddProject(ctx, parsed);
    case 'update':
      return runUpdate(ctx, parsed);
    case 'update-project':
      return runUpdateProject(ctx, parsed);
    case 'show':
      return runShow(ctx, parsed);
    case 'search':
      return runSearch(ctx, parsed);
    case 'version':
      return runVersion(ctx, parsed);
    case 'json':
      return runJson(ctx, parsed);
    case 'history':
      return runHistory(ctx, parsed);
    case 'list':
      return runList(ctx, parsed);
    case 'get':
      return runGet(ctx, parsed);
    case 'config':
      return runConfig(ctx, parsed);
    case 'help':
      return runHelp();
    case 'agents':
      return runAgents();
  }
}

const exitCode = await main();
process.exit(exitCode);
