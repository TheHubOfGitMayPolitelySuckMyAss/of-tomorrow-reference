# T022 — Create ULID helper (src/lib/ulid.ts)

## Attempt 1
**Approach:** Thin wrapper around ulid package. generateId() function. Tests.

**What was done:**
1. Created src/lib/ulid.ts — generateId() using ulid package
2. 3 tests: 26-char output, uniqueness (100 IDs), time-sortable

**Result:** Success
