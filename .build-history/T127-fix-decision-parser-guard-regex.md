# T127 — Fix decision parser guard regex to catch ID-only headings without trailing text

## Attempt 1
**Approach:** Change the guard regex in parse-decisions.ts line 81 from `/^(?:[A-Z]+-)?D\d+\s/` to `/^(?:[A-Z]+-)?D\d+(\s|$)/` to match the task parser behavior at parse-tasks.ts line 57, so that `### D001` (no em-dash or trailing text) is properly caught by the guard.
**Result:** Success

Changed `/^(?:[A-Z]+-)?D\d+\s/` to `/^(?:[A-Z]+-)?D\d+(\s|$)/` in `src/app/decisions/parse-decisions.ts` line 81.

Added two test cases to `src/app/decisions/parse-decisions.test.ts`:
- "skips ID-only heading without trailing text (e.g. ### D001)"
- "skips prefixed ID-only heading without trailing text (e.g. ### PUB-D001)"

All 13 tests pass.
