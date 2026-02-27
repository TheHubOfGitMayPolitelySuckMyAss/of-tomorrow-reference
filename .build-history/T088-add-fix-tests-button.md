# T088 — Add Fix Tests button with AI chat modal

## Attempt 1
**Approach:** Implement as specified in the task:
1. Create API route at src/app/api/fix-tests/route.ts that spawns Claude Code sessions to fix failing tests, with SSE streaming and session resume support
2. Create fix-tests-modal.tsx with terminal-style output, chat input, and ANSI stripping for clean display
3. Update tests-client.tsx with Fix Tests button that opens the modal and auto-reruns tests on close

**Result:** Success

**Details:**

### Files Created
- `src/app/api/fix-tests/route.ts` — POST endpoint that spawns `claude` CLI with `--output-format stream-json`, streams output as SSE. Supports new sessions (with failed test context) and session resume (with `--resume <sessionId>`). DELETE endpoint cancels running session. Tracks active session PID for cleanup.
- `src/app/tests/fix-tests-modal.tsx` — Dialog modal (800px wide, 80vh max height) with:
  - Terminal-style output area (black bg, monospace, auto-scroll)
  - ANSI escape code stripping for clean text display
  - SSE stream parsing matching build-client.tsx patterns
  - Chat input with Send button for follow-up messages
  - Status indicator: Starting/Fixing/Done/Error
  - Auto-start on open: collects failed tests from results, POSTs to API
  - Close confirmation when session is running
  - Proper cleanup on abort/close

### Files Modified
- `src/app/tests/tests-client.tsx` — Added `fixModalOpen` state, Fix Tests button (disabled when no failures or tests running), FixTestsModal component. Auto-triggers `rerunTests()` when modal closes to verify fixes.

### Verification
- TypeScript compiles with zero new errors (pre-existing xterm type errors only)
- All 204 tests pass (15 test files)
