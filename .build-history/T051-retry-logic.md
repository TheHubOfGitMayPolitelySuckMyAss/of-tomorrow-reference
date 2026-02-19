# T051 — Add retry logic with exponential backoff for Supabase calls

## Attempt 1
**Approach:** Create src/lib/retry.ts with withRetry() wrapper using exponential backoff (100ms base, 3 retries). Only retry on network errors (ECONNREFUSED, ECONNRESET, ETIMEDOUT, ENOTFOUND, EAI_AGAIN, fetch failed). Wrap all Supabase calls in pull-sync and push-sync with withRetry(). Reference old app-builder src/lib/retry.ts for proven implementation. Export for testing, add unit tests.

**Result:** Success

### Changes
- **Created `src/lib/retry.ts`**: `withRetry<T>()` generic wrapper with configurable `RetryOptions` (maxAttempts=3, baseDelayMs=100, maxDelayMs=5000). `isRetryableError()` checks for ECONNREFUSED, ECONNRESET, ETIMEDOUT, ENOTFOUND, EAI_AGAIN, and "fetch failed". Application errors (auth, validation, duplicate key) throw immediately without retry.
- **Created `src/lib/retry.test.ts`**: 16 tests covering isRetryableError (network errors, application errors, non-Error values), withRetry (first success, retry-then-succeed, no-retry on app errors, exhaust all retries, onRetry callback, maxDelayMs cap, exponential backoff timing).
- **Updated `src/sync/pull.ts`**: Wrapped all 5 Supabase queries (decisions, tasks, depEdges, servesEdges, constrainsEdges) with withRetry(). Added retry logging via onRetry callback.
- **Updated `src/sync/push.ts`**: Wrapped both Supabase queries (status check and status update) with withRetry(). Added retry logging via onRetry callback.

### Test Results
- 16/16 retry tests pass
- 117/118 total tests pass (1 pre-existing failure in embeddings.test.ts due to missing config.json in worktree — tracked by T055)
