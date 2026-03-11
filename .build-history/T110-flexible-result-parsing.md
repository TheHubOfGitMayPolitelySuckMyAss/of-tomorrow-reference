# T110 — Make result format parsing more flexible and normalize on merge

## Attempt 1
**Approach:** 1) Broaden the regex in log-parser.ts to match Result: without bold markers, with colon outside bold, no space after colon, etc. Add test cases for all variants. 2) In watcher.ts commitWorktreeChanges, normalize non-standard result lines to canonical format before committing.
**Result:** Success

**Changes:**
1. `src/lib/log-parser.ts` — Replaced rigid `**Result:**` regex with a `extractResultValue()` helper that strips all `**` bold markers before matching `Result:`. This handles all format variants: canonical `**Result:** X`, colon outside bold `**Result**: X`, no space `**Result:**X`, no bold `Result: X`, and lowercase `result: X`. Added `normalizeResultLine()` export that rewrites the last result line to canonical format.

2. `src/watcher.ts` — Added `normalizeWorktreeLog()` called at the start of `commitWorktreeChanges()`. Before staging files, it reads the worktree's log file and rewrites any non-standard result line to canonical `**Result:** <value>` format, ensuring consistency in committed logs.

3. `src/lib/log-parser.test.ts` — Added 8 new test cases: 6 for flexible parsing variants and 8 for `normalizeResultLine()` covering canonical passthrough, all format variants, multi-attempt content, whitespace preservation, and no-result content. All 22 tests pass (was 8, now 22).
