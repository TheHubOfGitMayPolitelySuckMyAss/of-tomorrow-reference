# T070 — Rename project to App Builder and update sidebar header

## Attempt 1
**Approach:** Update the project entity name in the database, update config.json, and refactor the sidebar header to show project/company names from config instead of hardcoded values. Remove section group labels from the sidebar nav.
**Result:** Success

### What was done:
1. **Database** — Project entity (01KHPEJE5B3J682TMQHPMRE4V1) already had name "App Builder" in the database. No update needed.
2. **config.json** — Updated `.oftomorrow/config.json` `project_name` from "Dev Of Tomorrow" to "App Builder".
3. **layout.tsx** — Reads `getConfig()` in the server component and passes `projectName` and `companyName` as props to AppSidebar. Updated page title to "App Builder — Of Tomorrow". Falls back to defaults if config is unavailable.
4. **app-sidebar.tsx** — Accepts `projectName` and `companyName` props. Header now shows project name (line 1) and company name (line 2) dynamically from config. Icon changed from "OT" to "AB". Merged `projectItems` and `toolItems` into a single `navItems` array. Removed `SidebarGroupLabel` — the nav renders as a flat list without "Project" and "Tools" section headings. Removed unused `SidebarGroupLabel` import.
5. **Tests** — All 203 tests pass. No TypeScript errors in modified files (pre-existing push.ts error is unrelated).
