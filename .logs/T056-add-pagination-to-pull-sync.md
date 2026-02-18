# T056 — Add pagination to pull-sync Supabase queries

## Attempt 1
**Approach:** Create a reusable `paginatedQuery` helper in `src/lib/supabase.ts` that fetches in batches of 1000 using `.range(from, to)` until fewer rows than PAGE_SIZE are returned. Apply it to all unbounded queries in pull-sync and supabase.ts helpers.

**Changes:**
1. **`src/lib/supabase.ts`** — Added `paginatedQuery<T>()` helper with `RangeableQuery<T>` interface. Exported `PAGE_SIZE` constant (1000). Applied pagination to:
   - `getEdgesForEntity()` (source, target, and both directions)
   - `listEntityTemplates()`
   - `listEdgeTemplates()`
   - `listAllEdges()`
2. **`src/sync/pull.ts`** — Replaced all 5 unbounded Supabase queries (decisions, tasks, depEdges, servesEdges, constrainsEdges) with `paginatedQuery()` wrapped in `withRetry()`. Removed `|| []` fallbacks since `paginatedQuery` always returns an array.
3. **`src/lib/supabase.test.ts`** — Added 7 tests for `paginatedQuery`: single page, multi-page, empty page stop, empty first page, null data, error propagation, and correct range offset verification.

**Result:** Success

All 170 tests pass (1 pre-existing failure in embeddings.test.ts unrelated to this change). No new TypeScript errors introduced.
