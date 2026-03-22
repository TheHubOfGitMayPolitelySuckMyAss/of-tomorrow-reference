# T118 — Update build history and logs display to handle prefixed short_ids

## Attempt 1
**Approach:** Update regex patterns across two files (build/actions.ts, api/logs/route.ts) to accept optional business prefix (e.g., PUB-T001) in .build-history filenames and log content titles. Also fix sort function in route.ts that used `slice(1)` which would break for prefixed IDs.
**Result:** Success

Changes made:
1. `src/app/build/actions.ts` line 33: title regex now accepts optional `[A-Z]{2,5}-` prefix
2. `src/app/build/actions.ts` line 77: filename regex now accepts optional prefix
3. `src/app/api/logs/route.ts` line 33: title regex now accepts optional prefix
4. `src/app/api/logs/route.ts` line 84: filename regex now accepts optional prefix
5. `src/app/api/logs/route.ts` lines 96-99: sort function now extracts T-number via regex match instead of `slice(1)`, correctly handling prefixed IDs

All 250 tests pass.
