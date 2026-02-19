# T021 — Create config reader (src/lib/config.ts)

## Attempt 1
**Approach:** Read .oftomorrow/config.json with PROJECT_ROOT env support. Typed interface. Caching. Tests.

**What was done:**
1. Created src/lib/config.ts with ProjectConfig and SupabaseConfig interfaces
2. getConfig() reads and caches .oftomorrow/config.json from project root
3. resolveProjectRoot() uses PROJECT_ROOT env var or cwd
4. resetConfigCache() for testing
5. 3 tests pass: reads config, caches, throws on missing

**Result:** Success
