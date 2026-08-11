# things-cli roadmap

Graded plan for finishing v1 and moving to v2 (AppleScript-first). Last updated: 2026-08-11.

**Agent handoff:** see [HANDOFF.md](./HANDOFF.md) for current tree state, uncommitted work, and next steps.

This document separates **need** (blocks reliable agent/human use) from **want** (nice extras). Items below a **3.5/5 average** on the rubric are deferred or rejected.

---

## Rubric

Each candidate item is scored 1–5 on six criteria. **Include in plan if average ≥ 3.5.** Higher is better except **Cost**, where lower effort scores higher.

| Criterion            | Question                                                                     |
| -------------------- | ---------------------------------------------------------------------------- |
| **Necessity**        | Does absence cause failed/silent operations or broken agent workflows?       |
| **Agent ergonomics** | Does it improve `--json` output, exit codes, or predictable automation?      |
| **Scope discipline** | Is it minimal and aligned with “URL scheme + thin CLI” (no framework creep)? |
| **AppleScript path** | Does it move create/read/id capture toward AppleScript (v2 direction)?       |
| **Cost**             | Implementation cost (5 = trivial, 1 = large/risky).                          |
| **Risk**             | Operational risk if shipped (5 = low risk, 1 = fragile/unsupported).         |

---

## Graded backlog

### v1 finish (before v2)

| ID    | Item                                                            |  N  |  A  |  S  | AS  |  C  |  R  | **Avg** | Verdict                              |
| ----- | --------------------------------------------------------------- | :-: | :-: | :-: | :-: | :-: | :-: | :-----: | ------------------------------------ |
| V1-1  | **Things running guard** before dispatch commands               |  5  |  5  |  5  |  4  |  5  |  5  | **4.8** | **Do now**                           |
| V1-2  | **Things installed check** (app/bundle exists) with clear error |  4  |  4  |  5  |  3  |  5  |  5  | **4.3** | **Do now** (same module as V1-1)     |
| V1-3  | **Warn when ID resolution returns empty** on create commands    |  4  |  5  |  5  |  3  |  4  |  4  | **4.2** | **Do now**                           |
| V1-4  | Sync **help / agents / README** with history + DB id behavior   |  3  |  4  |  5  |  2  |  5  |  5  | **4.0** | **Do now**                           |
| V1-5  | **`THINGS_DB` env** documented for tests/power users            |  2  |  3  |  5  |  2  |  5  |  5  | **3.7** | **Do** (docs only)                   |
| V1-6  | Auto-**launch Things** when not running (`--launch` flag)       |  3  |  3  |  4  |  4  |  3  |  3  | **3.3** | **Defer v1.1**                       |
| V1-7  | `things doctor` diagnostic command                              |  3  |  4  |  3  |  2  |  2  |  4  | **3.0** | **Defer** (overlaps V1-1/V1-2)       |
| V1-8  | History search / fuzzy filter                                   |  2  |  2  |  3  |  1  |  3  |  5  | **2.7** | **Reject v1**                        |
| V1-9  | Custom URL scheme helper.app for x-callback                     |  2  |  3  |  2  |  3  |  1  |  2  | **2.2** | **Reject** (AppleScript is the path) |
| V1-10 | Interactive TUI                                                 |  2  |  2  |  2  |  2  |  1  |  3  | **2.0** | **Reject v1** (v2 optional last)     |

### v2 (AppleScript-first)

| ID   | Item                                                          |  N  |  A  |  S  | AS  |  C  |  R  | **Avg** | Verdict                            |
| ---- | ------------------------------------------------------------- | :-: | :-: | :-: | :-: | :-: | :-: | :-----: | ---------------------------------- |
| V2-1 | **`src/things/applescript.ts`** — run osascript, typed errors |  5  |  5  |  5  |  5  |  4  |  4  | **4.7** | **v2 phase 1**                     |
| V2-2 | **`src/things/router.ts`** — pick AS vs URL vs DB fallback    |  5  |  5  |  5  |  5  |  3  |  4  | **4.5** | **v2 phase 1**                     |
| V2-3 | **`add` / `add-project` via AppleScript** (sync id)           |  5  |  5  |  5  |  5  |  3  |  4  | **4.5** | **v2 phase 1**                     |
| V2-4 | **DB poll as fallback only** when AS fails                    |  4  |  5  |  5  |  4  |  4  |  4  | **4.3** | **v2 phase 1**                     |
| V2-5 | **AppleScript read**: inbox/today list, get by id             |  4  |  5  |  4  |  5  |  2  |  3  | **3.8** | **v2 phase 2**                     |
| V2-6 | **`json` create** routed through router (AS + fallback)       |  3  |  4  |  4  |  4  |  2  |  3  | **3.3** | **v2 phase 3**                     |
| V2-7 | **`things list` / `things get`** commands (read layer)        |  4  |  5  |  4  |  5  |  2  |  3  | **3.8** | **v2 phase 2**                     |
| V2-8 | Optional TUI over read layer                                  |  2  |  2  |  2  |  3  |  1  |  3  | **2.2** | **Rejected** (v2 phase 4 canceled) |

**Plan grade: B+ → A- after V1-1–V1-4 ship.** Rubric rejects feature creep (TUI, helper.app, history search) and keeps AppleScript as the strategic id/read path.

---

## Current state (v1 complete, v2 phase 1–3 shipped)

- URL scheme commands: add, add-project, update, update-project, show, search, version, json
- **Runtime guard**: Things 3 must be installed and running for dispatch commands (V1-1/V1-2)
- **AppleScript create** (v2 phase 1): `add` / `add-project` try AppleScript first; URL + SQLite poll on failure or unsupported flags
- **AppleScript read** (v2 phase 2): `list --inbox|--today`, `get --id` via AppleScript
- **JSON create router** (v2 phase 3): top-level `json` creates try AppleScript first; URL + SQLite poll fallback; updates stay URL + auth
- Background dispatch (`open -g`) for URL fallback; `--reveal` for foreground
- Local history: `~/.config/things/history.json` (title + id)
- ID capture fallback: read-only SQLite poll when AppleScript unavailable (no x-callback; avoids browser)
- **idCapture feedback**: JSON `idCapture: failed|partial` when fallback poll misses (V1-3)
- `things history` for review
- Auth token: flag → env → config file
- `THINGS_DB` env documented for tests/power users (V1-5)

---

## v1 completion scope

Goal: **reliable, agent-safe dispatch** — complete (see v2 phase 1 for create path).

### V1-1 + V1-2: Runtime guard (`src/things/runtime.ts`)

**Behavior**

- Before any command that talks to Things, verify:
  1. Things 3.app is installed (default `/Applications/Things3.app` or bundle id `com.culturedcode.ThingsMac`)
  2. Things 3 process is running (`Things3`)
- Skip when `--dry-run` (no dispatch).
- Skip for local-only commands: `config`, `history`, `help`, `agents`.
- On failure: structured `--json` error, exit `1`, human-readable fix hint.

**Commands gated**

`add`, `add-project`, `update`, `update-project`, `show`, `search`, `version`, `json`

**Implementation notes**

- Prefer `pgrep -x Things3` for running check (fast, no Automation permission).
- App installed: `access()` on default path or `mdfind`/`osascript` fallback.
- Single entry: `ensureThingsReady(ctx, { dryRun })` called from `src/index.ts` before dispatch switch.

### V1-3: ID resolution feedback

When create commands dispatch successfully but `items` is empty after poll:

- Add `"idCapture": "failed"` or `"warning"` field in JSON (non-breaking).
- Human mode: one line: `ID capture: no match (Things running? duplicate title?)`.

### V1-4: Docs pass

- README, AGENTS.md, `things agents` — runtime guard, history, DB fallback, v2 direction.

---

## v2 architecture (AppleScript-first)

```text
src/index.ts
  └── commands/*
        └── things/router.ts
              ├── applescript.ts   ← create + read (primary)
              ├── url.ts + open.ts ← update, show, search, version
              └── db.ts            ← fallback id + bulk read
```

### Phase 1 — Create path (priority)

1. `applescript.ts`: `runAppleScript()`, `createTodo()`, `createProject()` → `{ id, title }`
2. `router.ts`: `runCreateCommand()` tries AS first, falls back to URL + DB poll
3. Wire `add`, `add-project` through router
4. Tests: mock `osascript` stdout; integration optional on macOS CI skip

**Success criteria**

- `things add "X" --json` returns id without SQLite poll when Things is running
- Fallback still works if AS fails (permissions, unsupported flag)
- Latency ≤ current v1 typical (~150ms) or better

### Phase 2 — Read path

1. AppleScript: list inbox/today, get todo/project by id
2. New commands: `things list --inbox --json`, `things get --id <id> --json`
3. Enables agents to verify creates and chain updates without Copy Link

### Phase 3 — JSON import

- Route top-level creates through router; updates stay URL + auth

### Phase 4 — Optional TUI (canceled)

- **Rejected** per rubric (V2-8 avg 2.2); not planned. Agent-first `--json` CLI is the interface.

---

## Explicit non-goals

- No HTTP x-callback (opens browser on macOS)
- No helper.app unless AppleScript + DB prove insufficient
- No commander/yargs/extra dependencies
- No writing to Things SQLite
- No GitHub push from agent work until user review

---

## Work assignments

| Agent | Scope                                   | Status   |
| ----- | --------------------------------------- | -------- |
| A     | Runtime module + tests + index gate     | **Done** |
| B     | idCapture feedback + docs               | **Done** |
| C     | AppleScript create + router (V2-1–V2-4) | **Done** |
| D     | Read layer list/get (V2-5, V2-7)        | **Done** |
| E     | JSON create router (V2-6)               | **Done** |

v2 roadmap complete for planned phases. V2-8 (TUI) **canceled** — no further v2 work unless user requests.

---

## Verification checklist (each milestone)

```bash
bun run check
bun run build
things add "Plan smoke" --json          # Things running → success + id
# quit Things
things add "Should fail" --json         # → things_not_running error
things add "Dry" --dry-run              # → skips guard, no open
```

---

## Decision log

| Date       | Decision                      | Rationale                                             |
| ---------- | ----------------------------- | ----------------------------------------------------- |
| 2026-08-10 | SQLite poll for v1 ids        | x-callback opens browser; AS deferred to v2           |
| 2026-08-10 | AppleScript primary in v2     | Sync id, official create path, enables read layer     |
| 2026-08-10 | Runtime guard in v1           | Silent no-ops when Things quit; prerequisite for AS   |
| 2026-08-10 | Reject TUI/helper.app for now | Rubric avg &lt; 3.5; not needed for agent MVP         |
| 2026-08-11 | v2 phase 1 shipped            | AS create for add/add-project; URL+DB fallback only   |
| 2026-08-11 | Cancel v2 phase 4 (TUI)       | User skip; rubric avg 2.2; agent-first CLI sufficient |
