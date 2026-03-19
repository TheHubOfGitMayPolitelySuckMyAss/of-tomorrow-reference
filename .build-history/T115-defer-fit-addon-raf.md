# T115 — Defer fitAddon.fit() calls via requestAnimationFrame in connectStream and startBuild

## Attempt 1
**Approach:** Wrap the synchronous fitAddon.fit() call in connectStream with requestAnimationFrame, and add a deferred fit() call in startBuild after clear()/writeln().
**Result:** Success

Two changes in `src/app/build/build-client.tsx`:

1. **connectStream (line 306):** Changed `refs.fitAddon.current?.fit()` to `requestAnimationFrame(() => refs.fitAddon.current?.fit())` — ensures the browser has settled layout after clear()/writeln() before recalculating terminal dimensions.

2. **startBuild (line 342):** Added `requestAnimationFrame(() => loopRefs.fitAddon.current?.fit())` after the clear()/writeln() calls — previously had no fit() call at all, which left the terminal with stale dimensions.

TypeScript compiles cleanly with no errors.
