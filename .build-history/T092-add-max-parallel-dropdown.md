# T092 — Add max parallel dropdown to Build page

## Attempt 1
**Approach:** Add a compact Select dropdown next to the "Run All Eligible" button in build-client.tsx. Options 1-9, default 5. Disabled when building. Include maxParallel in POST body only for mode "all".
**Result:** Success

Changes in `src/app/build/build-client.tsx`:
1. Added `maxParallel` state with default value 5 (line 51)
2. Added compact Select dropdown (w-14) between "Run Next Task" and "Run All Eligible" buttons (lines 462-477). Disabled when `processStatus.loop.running`.
3. Updated `startBuild` to include `maxParallel` in POST body only when `mode === "all"` (lines 234-236)
4. Added `maxParallel` to `startBuild` useCallback dependency array (line 302)

No new imports needed — Select components were already imported. TypeScript compiles clean.
