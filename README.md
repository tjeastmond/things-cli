# things-cli

A minimal macOS CLI wrapping the [Things 3 URL scheme](https://culturedcode.com/things/support/articles/2803573/). The user-facing command is **`things`** (not `things-cli`).

Built for agents and scripts: every command supports `--json` output, `--dry-run` preview, and copy-paste examples via `--help`.

## Prerequisites

- **macOS** with **Things 3** installed
- **Things 3 must be running** for dispatch commands (`add`, `add-project`, `update`, `update-project`, `show`, `search`, `version`, `json`, `list`, `get`). If Things is quit or not installed, the CLI exits with a structured error (`things_not_running` / `things_not_installed`). `--dry-run` skips this check.
- Enable URL scheme: **Things → Settings → General → Enable Things URLs**
- For `update`, `update-project`, and JSON with update operations: set an auth token via **Settings → General → Manage** (Things URLs section)

## Install

```bash
bun install
bun link          # exposes `things` on your PATH
```

Development:

```bash
bun run dev add "Buy milk" --json
bun run dev help
bun run dev agents
```

Compile standalone binary:

```bash
bun run build     # outputs dist/things
./dist/things add "Test" --dry-run
```

> **Note:** If `which things` points to another tool, check before linking. The repo package name is `things-cli` but the bin name is `things`.

## Auth token

Resolution order: `--auth-token` flag → `THINGS_AUTH_TOKEN` env → `~/.config/things/config.json`

## Environment variables

| Variable            | Purpose                                                                 |
| ------------------- | ----------------------------------------------------------------------- |
| `THINGS_AUTH_TOKEN` | Auth token for update/json operations (overridden by `--auth-token`)    |
| `THINGS_DB`         | Override path to Things `main.sqlite` for ID capture fallback and tests |

By default, ID capture reads the newest `main.sqlite` under `~/Library/Group Containers/JLMPQHK86H.com.culturedcode.ThingsMac/ThingsData-*`. Set `THINGS_DB` to point at a specific database file (for example in tests or when using a non-default Things data directory).

```bash
things config set-token <token>
things config show        # shows whether token is set (never prints value)
```

## Commands

| Command          | Description                             |
| ---------------- | --------------------------------------- |
| `add`            | Add todo(s) (background by default)     |
| `add-project`    | Add a project                           |
| `update`         | Update todo (auth required)             |
| `update-project` | Update project (auth required)          |
| `show`           | Navigate to list or item                |
| `search`         | Open search                             |
| `version`        | Show Things version                     |
| `json`           | Import from JSON file or stdin          |
| `history`        | Review saved created items (title + ID) |
| `list`           | List inbox or today todos (AppleScript) |
| `get`            | Get todo/project by ID (AppleScript)    |
| `config`         | Manage auth token                       |
| `help`           | Command reference                       |
| `agents`         | Full agent onboarding playbook          |

Global flags: `--json`, `--dry-run`, `--help`, `--auth-token`

Add/update/json commands send to Things in the background without foregrounding the app. Pass `--reveal` to open Things and navigate to the created or updated item.

Run `things agents` for the complete agent guide with examples.

### Examples

```bash
things add "Buy milk" --json
things add "Dry cleaning" --when "evening@6pm" --tags "Errand"
things history --json
things list --inbox --json
things get --id <todo-id> --json
things show --id today
things update --id <todo-id> --completed true --completion-date 2026-08-10T18:00:00-04:00 --json
things --dry-run add "Test"
cat plan.json | things json --stdin --json
```

## Capabilities

- **Create** via AppleScript-first (`add`, `add-project`, top-level `json` creates) with URL + SQLite poll fallback
- **Read** via AppleScript (`list --inbox|--today`, `get --id`) — requires Things running
- **Update / navigate** via URL scheme (`update`, `show`, `search`, etc.)

## v1 limitations

- Tag and list names must already exist in Things for URL-scheme creates
- Created item IDs are saved to `~/.config/things/history.json`
- When ID resolution fails or is incomplete on URL fallback, `--json` output includes `"idCapture": "failed"` or `"idCapture": "partial"` (human mode prints `ID capture: no match` or `ID capture: partial (n/m)`)
- Use `things history` to review saved titles and IDs for later `update` / `show`
- Use `things list` / `things get` to read live data from Things when the app is running
- Tag and list names must already exist in Things
- Bulk add limited to ~250 items; ~10s rate limit between bulk operations

## v2 roadmap

- **AppleScript create path** (phase 1): done — synchronous IDs without SQLite poll when AppleScript succeeds
- **Read layer** (phase 2): done — `things list --inbox|--today`, `things get --id`
- **JSON import router** (phase 3): done — top-level `json` creates via AppleScript router; updates stay URL + auth
- **TUI** (phase 4): **canceled** — agent-first `--json` CLI is the interface; no interactive browser planned

## Development

```bash
bun run check       # typecheck + test + format:check
bun test
bun run format
```

Manual smoke test (add runs in background; Things should not come to foreground):

```bash
things add "CLI smoke test" --when today
```

Use `--reveal` when you want Things to open and show the new item.

## License

Private project.
