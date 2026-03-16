# T111 — Fix terminal viewport only filling ~15% of container on initial start

## Attempt 1
**Approach:** Two fixes in build-client.tsx: (1) Add fitAddon.fit() after clear() in connectStream() so xterm recalculates viewport dimensions. (2) In initTerminalPanel(), await a requestAnimationFrame before calling fitAddon.fit() so the flexbox layout has settled.
**Result:** Success

Two fixes applied to `src/app/build/build-client.tsx`:
1. **initTerminalPanel()** (line 122): Added `await new Promise(resolve => requestAnimationFrame(resolve))` before `fitAddon.fit()` so the flexbox layout settles before xterm calculates viewport dimensions.
2. **connectStream()** (line 304): Added `refs.fitAddon.current?.fit()` after `clear()` and header `writeln` so xterm recalculates its viewport when a stream connects.

TypeScript compilation passes with no errors.
