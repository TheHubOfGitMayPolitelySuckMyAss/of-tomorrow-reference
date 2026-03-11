# T108 — Change default max parallel from 5 to 1

## Attempt 1
**Approach:** Change DEFAULT_MAX_PARALLEL in loop.ts and default useState in build-client.tsx from 5 to 1.
**Result:** Success

Changed two files:
- `src/loop.ts:12` — `DEFAULT_MAX_PARALLEL = 5` → `DEFAULT_MAX_PARALLEL = 1`
- `src/app/build/build-client.tsx:61` — `useState<number>(5)` → `useState<number>(1)`

All 213 tests pass.
