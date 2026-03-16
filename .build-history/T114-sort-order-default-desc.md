# T114 — Change default sort order to short_id descending on Tasks and Decisions pages

## Attempt 1
**Approach:** Reverse the sort comparators in tasks-client.tsx and decisions-client.tsx so higher short_id numbers appear first (DESC order).
**Result:** Success

### Changes
- `src/app/tasks/tasks-client.tsx` line 157-163: Changed sort from `aNum - bNum` to `bNum - aNum` (ascending → descending)
- `src/app/decisions/decisions-client.tsx` line 104-110: Changed sort from `aNum - bNum` to `bNum - aNum` (ascending → descending)

Newest tasks/decisions now appear on page 1, consistent with D058.
