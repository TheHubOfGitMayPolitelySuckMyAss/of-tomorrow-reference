# T079 — Settings: color-code health indicators, consolidate layout

## Attempt 1
**Approach:** Update the Settings page StatusBadge and Test Connection button in settings-client.tsx:
1. Color-code StatusBadge: green (border-green-500/30, bg-green-500/10, text-green-400) for positive states (Valid, Healthy, Found, Connected), destructive variant (red) for negative states (Invalid, Incomplete, Missing, Error). Changed positive variant from "default" to "outline" with green overrides.
2. Consolidated file indicators (tasks.md, decisions.md, .build-history/) from grid-cols-2 to grid-cols-3 so all three appear in a single horizontal row.
3. Added testFeedback state to Test Connection button — shows loading spinner during test, then 3-second green "Connected" or red "Connection Failed" feedback with matching icon and button color styling after completion.

**Result:** Success

All 204 tests pass. Build compiles successfully (only pre-existing push.ts:114 type error unrelated to this task). Single file changed: src/app/settings/settings-client.tsx.
