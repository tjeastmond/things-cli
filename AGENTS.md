# Agent guide — things-cli

Concise instructions for coding agents working in this repo. See [README.md](README.md) for user-facing docs.

## Rebuild & link workflow (critical)

Whenever you rebuild or change the CLI:

1. **Verify** — Run `bun run check` before considering work done (typecheck + test + format:check).
2. **Build** — Always run `bun run build` as the final step to compile to `dist/things`.
3. **Link** — Run `bun link` only if the `things` command on PATH needs to be set up or refreshed.

- `bun link` only needs to run **once per machine/setup**. After the first successful link, subsequent rebuilds only need `bun run build` — the linked bin points at the project.
- Do not finish a coding task without running `bun run build` when source files changed.

## Project context

- macOS-only CLI wrapping the Things 3 URL scheme
- User-facing command: `things` (bin name); repo: **things-cli**
- Stack: Bun, TypeScript, chalk (help/agents styling only)
- Key paths:
  - `src/index.ts` — entry
  - `src/things/url.ts` — URL builder
  - `src/things/runtime.ts` — Things installed/running guard (dispatch commands)
  - `src/things/applescript.ts` — AppleScript create + read (add/add-project, list, get)
  - `src/things/router.ts` — AS-first create router with URL + DB fallback
  - `src/things/db.ts` — read-only Things DB lookup for created IDs (fallback)
  - `src/config/history.ts` — local created-item history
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
- Help command names use terminal-safe yellow (`chalk.yellowBright` via `theme.primary`) in help views
- TUI canceled (v2 phase 4 rejected per PLAN rubric); create uses AppleScript-first with URL fallback

## Learned Workspace Facts

- URL scheme alone cannot list/read; use `things list --inbox|--today` and `things get --id` (AppleScript, Things must be running)
- Dispatch commands require Things 3 installed and running; guard skips on `--dry-run` and for local-only commands (`config`, `history`, `help`, `agents`)
- `add` / `add-project` / top-level `json` creates use AppleScript first (`src/things/applescript.ts`); URL + SQLite poll is fallback only
- Created item IDs from AppleScript are synchronous; fallback path polls local Things SQLite after add/add-project/json
- `THINGS_DB` env overrides the SQLite path for ID capture fallback (`resolveThingsDbPathFromEnv()` in `src/things/db.ts`); tests use `setThingsDbPathOverride()`
- When ID resolution fails or is partial, success JSON includes `idCapture: "failed" | "partial"` (human: `ID capture: no match` or `ID capture: partial (n/m)`)
- Use `things history` / `things history --id <id> --json` to review saved title + ID pairs from `~/.config/things/history.json` for later `update` / `show`
- `--creation-date` and `--completion-date` (ISO8601) supported on add, add-project, update, and update-project
- Auth token stored at `~/.config/things/config.json`; resolved via `--auth-token` → `THINGS_AUTH_TOKEN` → config file
- v2 phase 1: AppleScript create for add/add-project; v2 phase 2: `list` / `get` read commands; v2 phase 3: `json` top-level creates via router; update/show/search stay URL scheme; `PLAN.md` tracks v2 phases
- Help styling: bold baby-blue headers (`chalk.blueBright`), yellow command names, muted gray flags/examples; formatters in `src/ui/help.ts`, newline normalization in `src/cli/help-output.ts`
- Compile uses `scripts/build.ts` with `bun build --compile`
- Operational commands use plain JSON/text output so agents never parse styled help
