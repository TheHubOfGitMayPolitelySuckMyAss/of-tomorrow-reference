# T089 — Trigger test rerun when fix-tests modal status becomes done

## Attempt 1
**Approach:** Add an `onDone` callback prop to `FixTestsModal`. When the status transitions to "done", call `onDone()`. In `tests-client.tsx`, pass `onDone={rerunTests}` to auto-rerun tests when the AI session completes, keeping the existing rerun-on-close as a fallback.
**Result:** Success

### Changes
1. `src/app/tests/fix-tests-modal.tsx`:
   - Added `onDone?: () => void` to `FixTestsModalProps` interface
   - Destructured `onDone` in the component
   - Added `useEffect` that calls `onDone?.()` when `status` becomes `"done"`

2. `src/app/tests/tests-client.tsx`:
   - Passed `onDone={rerunTests}` to `<FixTestsModal>`
   - Kept existing rerun-on-close in `onOpenChange` as a fallback

All 204 tests pass.
