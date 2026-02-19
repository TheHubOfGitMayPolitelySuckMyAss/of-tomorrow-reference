# T034 — Build Settings page

## Attempt 1
**Approach:** Build a Settings page with server actions for data fetching and a client component for interactive UI. Four card sections: Project Configuration, Company & Project, Supabase Connection, and Sync Health.

**Result:** Success

### Files Created
- `src/app/settings/actions.ts` — Server actions: `getConfigStatus()`, `testConnection()`, `getSyncHealth()`
- `src/app/settings/settings-client.tsx` — Client component with interactive cards
- `src/app/settings/page.tsx` — Server component that fetches initial data and renders client

### Shadcn Components Added
- `card` — For section containers
- `badge` — For status indicators
- `label` — For field labels

### Features Implemented
1. **Project Configuration** — Shows PROJECT_ROOT, config path, valid/invalid status badge
2. **Company & Project** — Displays company_name, company_id, project_name, project_id from config
3. **Supabase Connection** — Test button that pings entity_templates table, shows latency and template count, connected/error badge
4. **Sync Health** — Checks for tasks.md, decisions.md, .logs/ existence; shows entity/template/edge counts from DB; refresh button

### Architecture
- Server component fetches initial config status and sync health on page load
- Client component handles interactive test/refresh via server actions
- All DB access through existing `getSupabaseClient()` from `src/lib/supabase.ts`
- Config read via `getConfig()` from `src/lib/config.ts`
- Path resolution via `src/lib/paths.ts`

### Verification
- `npm run build` — Compiles successfully, no TypeScript errors
- `npm test` — 67/68 tests pass (1 pre-existing failure in embeddings.test.ts unrelated to this task)
