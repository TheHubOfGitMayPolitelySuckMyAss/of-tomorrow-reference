# T083 — Fix table layout overflow on Decisions and Tasks list pages

## Attempt 1
**Approach:** Apply the four fixes specified in the task:
1. Add `truncate max-w-0` to Statement TableCell and `max-w-0` to Statement TableHead in decisions-client.tsx
2. Add `truncate max-w-0` to Title TableCell and `max-w-0` to Title TableHead in tasks-client.tsx
3. Add `overflow-hidden` to the content wrapper in layout.tsx
4. Add `min-w-0` to the outer `space-y-4` wrapper div in both client components

**Result:** Success

**Changes:**
1. `src/app/decisions/decisions-client.tsx` — Added `max-w-0` to Statement TableHead, `truncate max-w-0` to Statement TableCell, `min-w-0` to outer wrapper div
2. `src/app/tasks/tasks-client.tsx` — Added `max-w-0` to Title TableHead, `truncate max-w-0` to Title TableCell, `min-w-0` to outer wrapper div
3. `src/app/layout.tsx` — Added `overflow-hidden` to the content wrapper div

The `max-w-0` trick makes the flexible column fill remaining space while `truncate` (which adds `overflow-hidden text-overflow-ellipsis whitespace-nowrap`) clips long text with ellipsis. The `min-w-0` on the outer div prevents flex children from overflowing their container. The `overflow-hidden` on the layout content wrapper acts as a safety net.
