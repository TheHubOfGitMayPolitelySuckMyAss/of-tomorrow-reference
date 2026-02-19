# T044 — Build stocks and flows dashboard

## Attempt 1
**Approach:** Build a stocks and flows dashboard page at /stocks following existing patterns (server page + client component + actions). Features:
- Stock levels as cards with SVG sparklines showing last 20 observations
- Flow breakdowns (inflow/outflow) displayed per observation in detail view
- Normal range highlighting (green band on sparklines/charts, amber text for out-of-range values)
- Notes section showing annotates-edge-connected note entities
- Time-series drill-down with larger SVG chart, observations table, and flow details
- Real-time subscription for live updates
- Sidebar navigation entry with BarChart3 icon

**Result:** Success

### Files created:
- `src/app/stocks/actions.ts` — Server actions: fetchStocksPageData, fetchStockDetail, fetchStockNotes
- `src/app/stocks/stocks-client.tsx` — Client component with overview grid (sparkline cards) and detail drill-down (time-series chart, observations table, notes)
- `src/app/stocks/page.tsx` — Server page component with error fallback

### Files modified:
- `src/components/app-sidebar.tsx` — Added "Stocks" nav item with BarChart3 icon between Graph and Build

### Details:
- **Overview page**: Summary cards (tracked stocks, total observations, out-of-range count) + stock cards grid with sparklines, level change indicators, and normal range info
- **Stock cards**: Show latest level, unit, change %, observation count, last updated time, and a sparkline with optional normal range band
- **Drill-down view**: Click any card → full time-series SVG chart with normal range band and out-of-range point highlighting, observations table with flows breakdown, period info, source type, and notes section
- **Sparklines**: Pure SVG, no external charting library. Support normal range highlighting as green band
- **Time-series chart**: Larger SVG with Y-axis ticks, X-axis labels, gridlines, normal range band, dashed boundary lines, and amber dots for out-of-range values
- **Flows**: Parsed from JSONB, displayed with inflow (green ↗) / outflow (red ↘) indicators
- **Notes**: Fetched via annotates edges from entity, displayed with name, content preview, and relative time
- **Real-time**: Supabase channel subscription on stocks_and_flows table changes
- **No new dependencies**: All visualization is pure SVG
- TypeScript passes with no new errors. All 73 existing tests still pass (1 pre-existing failure unrelated to this work).
