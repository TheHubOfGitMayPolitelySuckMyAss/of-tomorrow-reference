# T020 — Initialize Next.js 15 project with TypeScript + Tailwind + shadcn/ui

## Attempt 1
**Approach:** Scaffold with create-next-app, add shadcn/ui, install extra deps, configure dark theme default.

**What was done:**
1. Scaffolded Next.js 16 (latest) with App Router + TypeScript + Tailwind + src directory
2. Installed: @supabase/supabase-js, ulid, ajv
3. Installed dev: vitest, tsx, @vitejs/plugin-react
4. Initialized shadcn/ui (Tailwind v4, with CSS variables for dark/light theme)
5. Set dark theme as default: `<html className="dark">` in layout.tsx (D032)
6. Updated metadata to "Of Tomorrow Platform"
7. Added vitest.config.ts with @ path alias
8. Added test/test:watch scripts to package.json
9. Merged .gitignore with worktrees/ and .env* entries
10. Type check passes clean

**Result:** Success
