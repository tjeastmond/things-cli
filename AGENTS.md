# Agent guide — things-cli

Concise instructions for coding agents working in this repo. See [README.md](README.md) for user-facing docs.

## Rebuild & link workflow (critical)

Whenever you rebuild or change the CLI:

1. **Build** — After code changes, run `bun run build` to compile to `dist/things`.
2. **Link** — Run `bun link` if the `things` command on PATH needs to be set up or refreshed.

- `bun link` only needs to run **once per machine/setup**. After the first successful link, subsequent rebuilds only need `bun run build` — the linked bin points at the project.

1. **Verify** — Run `bun run check` before considering work done (typecheck + test + format:check).

## Project context

- macOS-only CLI wrapping the Things 3 URL scheme
- User-facing command: `things` (bin name); repo: **things-cli**
- Stack: Bun, TypeScript, chalk (help/agents styling only)
- Key paths:
  - `src/index.ts` — entry
  - `src/things/url.ts` — URL builder
  - `src/commands/` — command implementations

## Reference

- [Things URL scheme](https://culturedcode.com/things/support/articles/2803573/) — official docs for add, update, show, search, json commands, parameters, auth tokens, etc.

## Conventions

- 2-space indent, 120 char line width (Prettier enforced)
- Run `bun run format` after edits
- No inline imports
- [Conventional Commits](https://www.conventionalcommits.org/); no AI attribution in commits
- Track bugs in `.agents/issues.md`

## Learned User Preferences

- Keep v1 minimal: only Things URL scheme commands, minimal dependencies, no commander/yargs
- Agent-first CLI: non-interactive flags; use `--json` for machine output; styled help only for `help`/`agents`
- Terminal-safe colors in help output (ANSI named or 256-color; no hex/truecolor)
- Help/agents must print once and exit immediately; no interactive TUI session
- Help UI: Title Case section headers; Global Flags column-aligned like Commands; muted gray for flags and examples
- Help output must start and end with a newline; subcommand `--help` uses the same styling as main help
- `things add` uses a positional title (e.g. `things add "Buy milk"`), not `--title`
- Add/update/json commands dispatch to Things in the background (`open -g`); use `--reveal` to foreground and navigate to the item
- Defer TUI and AppleScript read layer to v2; v1 stays URL-scheme-only

## Learned Workspace Facts

- v1 cannot list or read todos; URL scheme is write/navigate only
- Auth token stored at `~/.config/things/config.json`; resolved via `--auth-token` → `THINGS_AUTH_TOKEN` → config file
- Help theme headers use `chalk.blueBright` (light baby blue, bold) in `src/ui/theme.ts`
- Shared help formatters: `src/ui/help.ts`; newline normalization in `src/cli/help-output.ts`
- Compile uses `scripts/build.ts` with `bun build --compile`
- Operational commands use plain JSON/text output so agents never parse styled help
