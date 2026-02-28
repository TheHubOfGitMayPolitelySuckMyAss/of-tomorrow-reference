# T098 — Consolidate build controls into button group

## Attempt 1
**Approach:** Update build-client.tsx to consolidate the Run Build Loop button, mode Select, and max parallel Select into a visually connected button group. Change the running state behavior from hiding controls to disabling them. Remove any Zap import if present.
**Result:** Success

Changes to `src/app/build/build-client.tsx`:
- Replaced ternary (show Stop OR controls) with both visible: Stop button renders conditionally alongside the always-visible control group
- Wrapped Run Build Loop button + mode Select + max parallel Select in a `flex items-center` container with no gap, creating a connected button group
- Applied connected border-radius: button gets `rounded-r-none`, mode select gets `rounded-none` or `rounded-l-none` depending on whether max parallel is visible, max parallel select gets `rounded-l-none`
- Used `border-l-0` on selects to eliminate double borders between group items
- Added `disabled={processStatus.loop.running}` to all three controls instead of hiding them
- Confirmed no Zap import exists (already removed)
- All 204 tests pass, TypeScript compiles clean
