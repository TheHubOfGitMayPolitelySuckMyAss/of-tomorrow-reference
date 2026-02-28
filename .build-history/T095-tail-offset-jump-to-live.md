# T095 — Implement tail offset and jump-to-live button

## Attempt 1
**Approach:** Verify all T095 requirements against existing codebase, since the features may have been built as part of prior tasks (T093/T094).

**Result:** Success

All features specified in T095 are already implemented and working:

1. **route.ts: logSizes in GET using getLogFileSize()** — `src/app/api/build-runner/route.ts:102-105` returns `logSizes: { loop: getLogFileSize(loopLogPath), watcher: getLogFileSize(watcherLogPath) }`.

2. **build-client.tsx: Store logSizes from poll** — `ProcessStatus` interface (line 39) includes `logSizes?: { loop: number; watcher: number }`, populated by the status poll useEffect.

3. **SSE useEffect: startOffset = max(0, totalSize-100000)** — `TAIL_BYTES = 100_000` constant (line 42), applied at lines 188-189: `const startOffset = Math.max(0, totalSize - TAIL_BYTES)`.

4. **Reduce scrollback to 2000** — Terminal initialized with `scrollback: 2000` (line 85).

5. **Track isAtBottom via terminal.onScroll (use ref)** — `isAtBottomRef` ref (line 63) updated in `terminal.onScroll` callback (lines 104-109), synced to `isAtBottom` state (line 56).

6. **Only auto-scroll if at bottom** — SSE data handler checks `isAtBottomRef.current` before calling `scrollToBottom()` (lines 220-222).

7. **Floating Jump to Live pill button** — Rendered at lines 590-602 with `absolute bottom-8 right-8` positioning, `rounded-full` pill shape, conditional on `!isAtBottom`.

All 204 tests pass across 15 test files. No changes needed.
