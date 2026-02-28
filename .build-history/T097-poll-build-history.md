# T097 — Poll build history and auto-refresh on build completion

## Attempt 1
**Approach:** Verify the existing implementation from Phase 10 bulk commit (94508d2) satisfies all task requirements: useEffect polling at 10s/30s intervals, prev loop.running ref tracking, immediate refresh on loop stop, and RotateCcw removal.

**Result:** Success

All requirements already implemented in build-client.tsx (lines 339-354):

1. **useEffect polling fetchBuildHistory()** — `refreshLogs()` callback wraps `fetchBuildHistory()` and updates state (lines 330-337). Auto-poll useEffect at lines 341-354 calls it on an interval.

2. **10s running, 30s idle** — `const interval = isRunning ? 10_000 : 30_000` at line 344. `isRunning` checks both `processStatus.loop.running` and `processStatus.watcher.running`.

3. **Track prev loop.running in ref** — `const prevLoopRunningRef = useRef(false)` at line 340. Updated each render at line 350.

4. **refreshLogs() on true→false** — Lines 347-349: `if (prevLoopRunningRef.current && !processStatus.loop.running) { refreshLogs(); }` triggers immediate refresh when loop transitions from running to stopped.

5. **Remove RotateCcw button and import** — RotateCcw is not imported or used in build-client.tsx. Manual refresh button removed. (Still exists in tests-client.tsx which is out of scope.)

TypeScript compilation passes with no errors in build-client.tsx.
