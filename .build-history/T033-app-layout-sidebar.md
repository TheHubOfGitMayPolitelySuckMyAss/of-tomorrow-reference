# T033 — Build app layout with sidebar navigation

## Attempt 1
**Approach:** Use shadcn/ui sidebar component to build a collapsible sidebar layout with navigation items for Dashboard, Entities, Processes, Graph, Logs, Chat, and Settings. Dark theme default (already configured). Active route highlighting via `usePathname()`. Collapsible on mobile. Update root layout to wrap all pages in the sidebar provider.

**Result:** Success

**Details:**
- Installed shadcn/ui sidebar component (plus button, sheet, input, skeleton, separator, tooltip dependencies)
- Created `src/components/app-sidebar.tsx` — client component with 7 nav items (Dashboard, Entities, Processes, Graph, Logs, Chat, Settings), each with lucide-react icons, active route highlighting via `usePathname()`, tooltip support when collapsed
- Updated `src/app/layout.tsx` — wraps all pages in `SidebarProvider` > `AppSidebar` + `SidebarInset` with a header containing the sidebar toggle trigger
- Created placeholder pages at `/dashboard`, `/entities`, `/processes`, `/graph`, `/logs`, `/chat`, `/settings`
- Root `/` redirects to `/dashboard` via Next.js `redirect()`
- Sidebar collapses to icon-only mode on desktop (keyboard shortcut Cmd+B), uses sheet overlay on mobile
- Dark theme default preserved (`<html className="dark">`)
- Build passes, all pre-existing tests unaffected (1 pre-existing failure in embeddings.test.ts due to missing config.json in worktree)
