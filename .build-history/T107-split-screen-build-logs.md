# T107 — Split-screen loop and watcher logs on Build page

## Attempt 1
**Approach:** Replace single terminal with toggle buttons with a side-by-side split layout. Left column (60%): loop log. Right column (40%): watcher log. Each gets its own xterm Terminal instance and SSE stream. Remove toggle buttons and activeLog state. Both always visible.
**Result:** Success

Replaced the single terminal with Loop/Watcher toggle buttons with a side-by-side split layout:
- Left column (60% width): loop log terminal
- Right column (40% width): watcher log terminal
- Each has its own xterm Terminal instance and independent SSE stream connection
- Removed `activeLog` state and the toggle buttons from the status bar
- Both terminals are always visible with independent auto-scroll and jump-to-live buttons
- Each terminal shows a small status indicator dot (green pulsing when running, gray when stopped)
- Reduced font size from 13px to 12px to fit both terminals
- All 213 tests pass, TypeScript compiles cleanly
