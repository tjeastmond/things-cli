import { theme } from './theme.ts';

export const GLOBAL_FLAGS = [
  { name: '--json', desc: 'Machine-readable JSON output' },
  { name: '--dry-run', desc: 'Print URL without opening Things' },
  { name: '--help', desc: 'Show command help' },
  { name: '--auth-token', desc: 'Override stored auth token' },
] as const;

export interface HelpOption {
  flag: string;
  description: string;
}

export interface HelpSubcommand {
  name: string;
  description: string;
}

export interface SubcommandHelpProps {
  description: string;
  options?: readonly HelpOption[];
  subcommands?: readonly HelpSubcommand[];
  notes?: readonly string[];
  examples: readonly string[];
  includeGlobalFlags?: boolean;
}

function section(title: string, lines: string[]): string {
  return [theme.heading(title), ...lines].join('\n');
}

function commandRow(name: string, desc: string): string {
  return `${theme.primary(name.padEnd(18))}${desc}`;
}

function flagRow(name: string, desc: string): string {
  return `${theme.muted(name.padEnd(18))}${desc}`;
}

function example(text: string): string {
  return theme.muted(` ${text}`);
}

function textLine(text: string): string {
  return ` ${text}`;
}

export function formatGlobalHelp(mode: 'help' | 'agents'): string {
  if (mode === 'help') {
    return [
      section(
        'Global Flags',
        GLOBAL_FLAGS.map((flag) => flagRow(flag.name, flag.desc)),
      ),
      section('Commands', [
        commandRow('add', 'Add todo(s)'),
        commandRow('add-project', 'Add a project'),
        commandRow('update', 'Update todo (auth required)'),
        commandRow('update-project', 'Update project (auth required)'),
        commandRow('show', 'Navigate to list or item'),
        commandRow('search', 'Open search'),
        commandRow('version', 'Show Things version'),
        commandRow('json', 'Import from JSON file/stdin'),
        commandRow('history', 'Review saved created items (title + ID)'),
        commandRow('list', 'List inbox or today todos (AppleScript)'),
        commandRow('get', 'Get todo/project by ID (AppleScript)'),
        commandRow('config', 'Manage auth token'),
        commandRow('agents', 'Agent onboarding guide'),
      ]),
      section('Examples', [
        example('things add "Buy milk" --json'),
        example('things history --json'),
        example('things list --inbox --json'),
        example('things get --id <id> --json'),
        example('things show --id today'),
        example('things --dry-run add "Test"'),
        example('things add --help'),
      ]),
    ].join('\n\n');
  }

  return [
    section('Prerequisites', [
      textLine('• macOS with Things 3 installed'),
      textLine('• Things 3 must be running for dispatch commands (add, update, show, search, json, list, get, etc.)'),
      textLine('• Enable URL scheme: Things → Settings → General → Things URLs'),
      textLine('• Auth token for update/json-with-updates: Settings → General → Manage'),
      textLine('• Store token: things config set-token <token>'),
    ]),
    section('Read Layer', [
      textLine('List or fetch todos/projects from Things via AppleScript (Things must be running):'),
      example('things list --inbox --json'),
      example('things list --today --json'),
      example('things get --id <id> --json'),
      textLine('Use list/get to verify creates and chain updates without Copy Link.'),
    ]),
    section('Limitations', [
      textLine('URL scheme alone cannot list or read todos; list/get use AppleScript.'),
      textLine('add / add-project / json creates try AppleScript first for sync IDs; URL + DB poll is fallback.'),
      textLine('Use things history to review saved title + ID pairs.'),
    ]),
    section('JSON Output', [
      textLine('Always pass --json for machine parsing:'),
      example('things add "Task" --json'),
      theme.muted(
        ' Success: {"ok":true,"command":"add","url":"...","opened":true,"background":true,"items":[{"id":"...","title":"Task","type":"todo"}],"saved":true}',
      ),
      textLine('opened = dispatched to Things; background = Things stays in background (open -g on URL fallback).'),
      textLine(
        'items = created IDs (AppleScript when supported, else SQLite poll); saved = ~/.config/things/history.json.',
      ),
      textLine(
        'idCapture = "failed" or "partial" only on URL fallback when DB poll misses (duplicate title? slow sync?).',
      ),
      textLine('Use --reveal to navigate to the created item in Things (foreground).'),
    ]),
    section('Saved History', [
      textLine('Created todos and projects are saved locally with title + ID.'),
      example('things history'),
      example('things history --id <id> --json'),
      textLine('Use saved IDs with things update --id <id> or things show --id <id>.'),
    ]),
    section('Commands With --json Examples', [
      example('things add "Buy milk" --when today --json'),
      example('things add-project --title "Vacation" --json'),
      example('things update --id <id> --completed true --json'),
      example('things list --inbox --json'),
      example('things get --id <id> --json'),
      example('things show --id inbox --json'),
      example('things search --query "milk" --json'),
      example('things json --file plan.json --json'),
      example('cat plan.json | things json --stdin --json'),
    ]),
    section('Dry Run', [textLine('Preview URLs without opening Things:'), example('things --dry-run add "Test"')]),
    section('Exit Codes', [
      textLine('0 — success'),
      textLine('1 — runtime error'),
      textLine('2 — usage / validation error'),
      textLine('3 — unsupported platform (non-macOS)'),
    ]),
    section('Bulk Add Limits', [
      textLine('Things limits bulk add to ~250 items per request.'),
      textLine('Rate limit: ~10 seconds between bulk operations.'),
    ]),
    section('Date Params', [
      textLine('--creation-date / --completion-date: ISO8601 format'),
      example('2026-03-10T14:30:00Z'),
      example('2026-03-10T14:30:00-04:00'),
      textLine('completion-date ignored unless --completed or --canceled'),
    ]),
  ].join('\n\n');
}

export function formatSubcommandHelp(def: SubcommandHelpProps): string {
  const parts: string[] = [def.description];

  if (def.includeGlobalFlags !== false) {
    parts.push(
      section(
        'Global Flags',
        GLOBAL_FLAGS.map((flag) => flagRow(flag.name, flag.desc)),
      ),
    );
  }

  if (def.options && def.options.length > 0) {
    parts.push(
      section(
        'Options',
        def.options.map((option) => flagRow(option.flag, option.description)),
      ),
    );
  }

  if (def.subcommands && def.subcommands.length > 0) {
    parts.push(
      section(
        'Subcommands',
        def.subcommands.map((subcommand) => commandRow(subcommand.name, subcommand.description)),
      ),
    );
  }

  if (def.notes && def.notes.length > 0) {
    parts.push(
      section(
        'Notes',
        def.notes.map((note) => textLine(note)),
      ),
    );
  }

  parts.push(
    section(
      'Examples',
      def.examples.map((item) => example(item)),
    ),
  );

  return parts.join('\n\n');
}
