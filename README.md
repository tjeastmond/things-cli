# things-cli

A minimal macOS CLI wrapping the [Things 3 URL scheme](https://culturedcode.com/things/support/articles/2803573/). The user-facing command is **`things`** (not `things-cli`).

Built for agents and scripts: every command supports `--json` output, `--dry-run` preview, and copy-paste examples via `--help`.

## Prerequisites

- **macOS** with **Things 3** installed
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

```bash
things config set-token <token>
things config show        # shows whether token is set (never prints value)
```

## Commands

| Command          | Description                         |
| ---------------- | ----------------------------------- |
| `add`            | Add todo(s) (background by default) |
| `add-project`    | Add a project                       |
| `update`         | Update todo (auth required)         |
| `update-project` | Update project (auth required)      |
| `show`           | Navigate to list or item            |
| `search`         | Open search                         |
| `version`        | Show Things version                 |
| `json`           | Import from JSON file or stdin      |
| `config`         | Manage auth token                   |
| `help`           | Command reference                   |
| `agents`         | Full agent onboarding playbook      |

Global flags: `--json`, `--dry-run`, `--help`, `--auth-token`

Add/update/json commands send to Things in the background without foregrounding the app. Pass `--reveal` to open Things and navigate to the created or updated item.

Run `things agents` for the complete agent guide with examples.

### Examples

```bash
things add "Buy milk" --json
things add "Dry cleaning" --when "evening@6pm" --tags "Errand"
things show --id today
things update --id <todo-id> --completed true --completion-date 2026-08-10T18:00:00-04:00 --json
things --dry-run add "Test"
cat plan.json | things json --stdin --json
```

## v1 limitations

- **Cannot list or read todos** — the URL scheme is write/navigate only
- Obtain todo/project IDs via **Share → Copy Link** in Things
- Tag and list names must already exist in Things
- Bulk add limited to ~250 items; ~10s rate limit between bulk operations

## v2 roadmap

- **Read layer**: AppleScript bridge to list Today/Inbox, search, get by ID
- **TUI**: optional interactive browser when no flags; `--json` bypasses TUI for agents
- **Optional**: x-callback-url to return created todo IDs in `--json` output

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
