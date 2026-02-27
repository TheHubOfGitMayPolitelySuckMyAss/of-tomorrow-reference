# T091 — Add click-to-filter on test summary cards

## Attempt 1
**Approach:** Add filter state and onClick/active props to SummaryCard in tests-client.tsx. Wire Total, Passed, and Failed cards to filter test file results by status. Duration card remains non-clickable. Active card gets a ring highlight.
**Result:** Success

Changes in `src/app/tests/tests-client.tsx`:
1. Added `filter` state: `useState<"all" | "passed" | "failed">("all")`
2. Added `onClick` and `active` optional props to `SummaryCard` component
3. Wired Total (`setFilter("all")`), Passed (`setFilter("passed")`), and Failed (`setFilter("failed")`) cards with click handlers; Duration card has no onClick
4. SummaryCard shows `cursor-pointer` and `hover:bg-accent/50` when clickable, and `ring-2 ring-primary border-primary` when active
5. Filtered `testFiles` before rendering: `filter === "all" ? results.testFiles : results.testFiles.filter(f => f.status === filter)`
6. Added empty state message when filter yields no matching files ("No {filter} test files to display.")

TypeScript compiles cleanly. All 204 tests pass.
