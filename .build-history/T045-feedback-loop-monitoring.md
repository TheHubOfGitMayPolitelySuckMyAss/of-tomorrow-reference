# T045 — Build feedback loop monitoring page

## Attempt 1
**Approach:** Build a feedback loop monitoring page following existing UI patterns (stocks-and-flows page pattern: server component → actions → client component). The page shows active feedback loop templates with evaluations from loop_evaluation entities, action distribution, confidence trends, LLM reasoning display, and declining confidence flags. Referenced D010 for feedback loop design constraints.

**Result:** Success

### Files Created
- `src/app/feedback-loops/actions.ts` — Server actions: `fetchFeedbackLoopsPageData()`, `fetchLoopDetail()`, `getSupabaseConfig()`. Fetches feedback_loop_templates and loop_evaluation entities, computes confidence trends, action distributions, and declining confidence detection.
- `src/app/feedback-loops/page.tsx` — Server component wrapper with error fallback.
- `src/app/feedback-loops/feedback-loops-client.tsx` — Client component (~530 lines) with:
  - Summary cards: Active Loops, Total Evaluations, Avg Confidence, Declining count
  - Declining confidence warning banner
  - Loop cards with confidence sparklines, action distribution bars, latest evaluation info
  - Click-through detail view with:
    - Confidence trend time-series chart (SVG) with min_confidence threshold line
    - Action distribution stacked bar with legend
    - Loop configuration display (evaluation criteria, observation trigger, available actions, data sources)
    - Recent evaluations list with LLM reasoning display, confidence badges, escalation flags
  - Real-time Supabase subscription for entity updates

### Files Modified
- `src/components/app-sidebar.tsx` — Added "Loops" nav item at `/feedback-loops` with RefreshCw icon, positioned after "Stocks" and before "Build".

### Design Decisions
- Followed stocks-and-flows pattern exactly: server page → actions → client with real-time subscriptions
- Confidence displayed as percentages (0-100%) with color coding: amber for below-threshold values
- Declining confidence detection: compares average of last 5 evaluations vs previous 5, flags if >5% decline
- Action distribution shown as stacked horizontal bar (same pattern as StatusBar on dashboard)
- SVG-based charts (sparklines + time-series) matching existing patterns — no external charting library
- Loop_evaluation entities matched to templates by loop_template_id or loop_template_name attributes

### Verification
- TypeScript: 0 errors in new/modified files (pre-existing errors in graph page from missing @xyflow/react dependency)
- Tests: 73/74 passing (pre-existing failure in embeddings.test.ts unrelated to changes)
- Build: Pre-existing failure from graph page's @xyflow/react not installed in worktree
