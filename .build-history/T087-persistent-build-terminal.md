# T087 — Add persistent build terminal with process management

## Attempt 1
**Approach:** Implement persistent build terminal with xterm.js, detached process management, SSE log streaming, and process status bar. Following the implementation plan from the task description:
1. Install @xterm/xterm and @xterm/addon-fit
2. Create src/lib/process-manager.ts for detached process spawning and PID tracking
3. Update build-runner API to use detached processes (POST returns immediately, GET returns status, DELETE kills process)
4. Create SSE stream endpoint for log file tailing
5. Update build-client.tsx with xterm.js terminal, process status bar, and stream connection on mount

**Result:** Success

### Changes Made

**New packages:**
- `@xterm/xterm` — terminal emulator with proper ANSI support and scrollback
- `@xterm/addon-fit` — auto-resize terminal to container dimensions

**New files:**
- `src/lib/process-manager.ts` — Process lifecycle management:
  - `spawnDetached()` — spawns processes as detached with stdout/stderr piped to log files, tracks PIDs in `/tmp/oft-processes.json`
  - `getProcessStatus()` — reads PID file, verifies processes are alive with `process.kill(pid, 0)`, cleans up dead entries
  - `killProcess()` — sends SIGTERM to process group (negative PID), cleans up PID file
  - `readLogChunk()` — reads from byte offset for efficient incremental reads
  - `tailLog()` — polls + fs.watch for streaming new log data

- `src/app/api/build-runner/stream/route.ts` — SSE endpoint:
  - Tails a log file from byte offset 0 for catch-up, then streams new lines every 500ms
  - Validates log file paths (only `/tmp/oft-*.log` allowed)
  - Handles client disconnects cleanly

**Modified files:**
- `src/app/api/build-runner/route.ts` — Completely rewritten:
  - POST now spawns loop as detached process via `spawnDetached()`, returns `{pid, logFile}` immediately (no SSE)
  - Auto-starts watcher if not running when starting a build
  - GET returns status of both loop and watcher processes
  - DELETE accepts `?process=loop|watcher` to kill specific processes
  - POST `?process=watcher` starts watcher independently

- `src/app/build/build-client.tsx` — Major update:
  - Replaced DIV-based terminal with xterm.js Terminal (10k line scrollback, proper ANSI rendering)
  - Added process status bar showing Watcher (running/stopped + start/stop) and Loop (running/stopped + PID)
  - Added log source toggle (Loop Log / Watcher Log) to switch between viewing loop and watcher output
  - On mount, polls `/api/build-runner` every 3s for process status
  - Connects to SSE stream for catch-up + live output from log files
  - Terminal persists across navigation — output comes from log files, not in-memory state
  - Uses ResizeObserver + window resize handler for responsive terminal sizing

- `next.config.ts` — Added `transpilePackages` for xterm packages

**Verification:**
- `npm run build` — passes (all routes compile)
- `npm test` — 204/204 tests pass
- Key behavior: Start a build → navigate away → return → output is preserved (read from log file)
