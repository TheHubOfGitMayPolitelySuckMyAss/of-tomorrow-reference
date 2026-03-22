# T116 — Update parsers and push-sync to accept business-prefixed short_ids

## Attempt 1
**Approach:** Update regex patterns in three files to accept optional business prefix (2-5 uppercase letters + hyphen) before T/D numbers. Add tests for both prefixed and unprefixed ID parsing.

Changes:
1. `src/app/tasks/parse-tasks.ts`: Updated header extraction regex and validation regex to accept `PUB-T001` format
2. `src/app/decisions/parse-decisions.ts`: Updated heading extraction regex and validation regex to accept `PUB-D001` format
3. `src/sync/push.ts`: Updated log filename regex to accept `PUB-T001-slug.md` format
4. Added `src/app/tasks/parse-tasks.test.ts` (7 tests)
5. Added `src/app/decisions/parse-decisions.test.ts` (7 tests)
6. Extended `src/sync/push.test.ts` with parseLogFile tests (7 tests)

All 28 tests pass.

**Result:** Success
