# T090 — Reposition status badge in fix-tests modal

## Attempt 1
**Approach:** Move the StatusBadge out of the DialogTitle flex row (where ml-auto pushes it under the close X button) and place it in its own row between the DialogHeader and the terminal output area. Remove ml-auto from all StatusBadge variants since it no longer needs to push right within a flex row.
**Result:** Success

Changes in `src/app/tests/fix-tests-modal.tsx`:
- Removed `<StatusBadge status={status} />` from the `DialogTitle` flex row
- Added a new `<div>` containing `<StatusBadge>` between the `DialogHeader` and the terminal output area
- Removed `ml-auto` from all 5 StatusBadge variant `<span>` elements since the badge is no longer positioned within a flex row

The status badge now sits in its own row above the black terminal area, clearly visible and not overlapping with the dialog close X button. TypeScript compiles cleanly, all 204 tests pass.
