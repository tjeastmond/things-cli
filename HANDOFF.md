# Agent handoff — things-cli

**Read this first, then [PLAN.md](./PLAN.md).**  
Last updated: 2026-08-11.

---

## Mission

**v1 is complete.** **v2 phase 1 (AppleScript-first create) is done.** Next priority: **v2 phase 2 (read layer)** — `things list`, `things get` via AppleScript.

Strategic direction: hybrid CLI — AppleScript for create + read (sync IDs), URL scheme for update/navigate, SQLite poll as fallback only.

---

## Do not do (unless user asks)

- **Do not push to GitHub** — user wants to review uncommitted work first.
- **Do not commit** unless the user explicitly asks.
- No HTTP x-callback, helper.app, TUI, commander/yargs, or writing to Things SQLite (see PLAN non-goals).
- No AI attribution in commits.

---

## Uncommitted work (review before commit)

Large feature batch is **local only** (not on `main` remote as of handoff):

| Area                            | Files                                                                                                                                                          |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| History + ID capture            | `src/config/history.ts`, `src/commands/history.ts`, `src/things/create-items.ts`, `src/things/db.ts`, `tests/history.test.ts`, `tests/db.test.ts`              |
| Runtime guard                   | `src/things/runtime.ts`, `tests/runtime.test.ts`, `src/index.ts`                                                                                               |
| idCapture feedback              | `src/cli/output.ts`, `src/commands/shared.ts`, `src/commands/json.ts`                                                                                          |
| v2 phase 1 (AppleScript create) | `src/things/applescript.ts`, `src/things/router.ts`, `tests/applescript.test.ts`, `tests/router.test.ts`, `src/commands/add.ts`, `src/commands/add-project.ts` |
| Docs                            | `PLAN.md`, `README.md`, `AGENTS.md`, `src/ui/help.ts`, `HANDOFF.md`                                                                                            |
| Hook state                      | `.cursor/hooks/state/*` (usually exclude from commits)                                                                                                         |

Verify before commit:

```bash
bun run check    # typecheck + 79 tests + format
bun run build    # required after any src change — compiles dist/things
```

Suggested smoke tests (Things must be running for first two):

```bash
things add "Handoff smoke" --json     # → sync id via AppleScript (no idCapture)
things history --json
# quit Things
things add "Should fail" --json       # → things_not_running
things add "Dry" --dry-run            # → skips guard
```

---

## What's shipped in the working tree

### Commands

`add`, `add-project`, `update`, `update-project`, `show`, `search`, `version`, `json`, `history`, `config`, `help`, `agents`

### v1 features (complete — PLAN V1-1 through V1-5)

1. **Runtime guard** (`src/things/runtime.ts`) — dispatch commands require Things 3 installed + running; skips `--dry-run` and local commands (`config`, `history`, `help`, `agents`). Errors: `things_not_installed`, `things_not_running`.
2. **History** — `~/.config/things/history.json`; `things history [--id] [--limit] [--json]`.
3. **idCapture feedback** — JSON `"idCapture": "failed" | "partial"` when fallback poll misses; human lines in stdout.
4. **`THINGS_DB` env** — documented in README + AGENTS.md; overrides SQLite path for fallback ID capture.

### v2 phase 1 (complete — PLAN V2-1 through V2-4)

1. **AppleScript create** (`src/things/applescript.ts`) — `runAppleScript()`, `createTodo()`, `createProject()`; injectable executor for tests.
2. **Create router** (`src/things/router.ts`) — `runCreateCommand()` tries AppleScript first, falls back to URL + SQLite poll.
3. **Wired** — `add` and `add-project` use router; update/show/search/json stay on URL path.
4. **Supported AS flags** — title, notes, tags, when (today/someday/anytime), list, area, completed/canceled, reveal. Unsupported flags (bulk titles, checklist-items, deadlines, dates, nested to-dos, etc.) route to URL fallback.

### Architecture today

```text
src/index.ts
  ├── ensureThingsReady()     # dispatch gate
  └── commands/*
        ├── add.ts / add-project.ts → router.ts
        │     ├── applescript.ts   ← primary create (sync id)
        │     └── url.ts + db.ts   ← fallback (URL open + poll)
        ├── shared.ts         # runThingsCommand → URL (non-create)
        ├── json.ts           # custom JSON import (URL + DB poll today)
        └── history.ts        # read local history only
```

Key modules:

- `src/things/applescript.ts` — AppleScript create path
- `src/things/router.ts` — AS-first create router
- `src/things/url.ts` + `open.ts` — URL build + `open -g`
- `src/things/db.ts` — `findThingsDatabasePath()`, `waitForCreatedItems()`; `THINGS_DB` env override
- `src/things/runtime.ts` — install/running checks
- `src/config/store.ts` — auth token; `src/config/history.ts` — created-item log

---

## PLAN.md status vs reality

| ID         | Item                                      | Status                           |
| ---------- | ----------------------------------------- | -------------------------------- |
| V1-1–V1-5  | Runtime guard, idCapture, docs, THINGS_DB | **Done**                         |
| V1-6–V1-10 | launch, doctor, TUI, etc.                 | **Deferred/rejected** per rubric |
| V2-1–V2-4  | AppleScript + router + wired add          | **Done**                         |
| V2-5–V2-7  | Read layer (`list`, `get`)                | **Next — phase 2**               |
| V2-6       | Route `json` creates through router       | **Phase 3**                      |
| V2-8       | Optional TUI                              | **Phase 4 / optional**           |

---

## Your next tasks (ordered)

### 1. v2 phase 2 — Read path (main work)

Follow PLAN.md § "Phase 2 — Read path":

1. AppleScript: list inbox/today, get todo/project by id
2. New commands: `things list --inbox --json`, `things get --id <id> --json`
3. Tests with mocked `osascript` output

### 2. v2 phase 3 — JSON import router

- Route top-level creates in `json` command through `router.ts`; updates stay URL + auth

### 3. User review

- Ask user if they want a commit/PR for the uncommitted batch (one PR vs split)
- OK to push after their review?

---

## Conventions (non-negotiable)

- Read [AGENTS.md](./AGENTS.md) — rebuild workflow: `bun run check` then **`bun run build`** always.
- Agent-first: `--json` for machine output; styled help only for `help`/`agents`.
- `things add "Title"` — positional title, not `--title`.
- 2-space indent, Prettier, no inline imports, conventional commits.
- Track bugs in `.agents/issues.md` (create if missing).

---

## Decisions already made (don't re-litigate)

| Decision                             | Why                                            |
| ------------------------------------ | ---------------------------------------------- |
| SQLite poll for v1 IDs               | HTTP x-callback opens browser on macOS         |
| AppleScript primary in v2            | Sync id; official create; enables read layer   |
| Runtime guard in v1                  | Silent failures when Things quit               |
| Reject TUI / helper.app              | PLAN rubric &lt; 3.5; not needed for agent MVP |
| URL scheme stays for update/navigate | AppleScript doesn't replace entire URL surface |
| Partial AS flag coverage in phase 1  | Unsupported flags fall back to URL + poll      |

---

## Canvas reference

Architecture diagram lives at (Cursor canvas, optional):

`/Users/tjeastmond/.cursor/projects/Users-tjeastmond-Projects-things-cli/canvases/things-cli-v2-architecture.canvas.tsx`

---

## Contact points in repo

| Doc                        | Purpose                           |
| -------------------------- | --------------------------------- |
| [PLAN.md](./PLAN.md)       | Rubric-graded backlog + phases    |
| [AGENTS.md](./AGENTS.md)   | Agent conventions + learned facts |
| [README.md](./README.md)   | User-facing docs                  |
| [HANDOFF.md](./HANDOFF.md) | This file                         |
