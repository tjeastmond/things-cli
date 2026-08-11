# Known issues / deferred work

- [ ] `zipCreateItemsWithIds` and `extractJsonCreateItems` are test-only helpers; production uses `extractJsonCreateOperations` directly — consider inlining in tests or documenting as public test utilities
- [ ] AppleScript read layer only supports inbox/today lists; no `--anytime` or custom list reads
- [ ] Bulk JSON create via URL fallback can miss IDs when titles collide within the poll window (inherent SQLite title-matching limitation)
- [ ] `THINGS_DB` override accepts any path without validation — intentional for tests/power users; document trust boundary
- [ ] V1-6 auto-launch Things (`--launch`) deferred per PLAN rubric
