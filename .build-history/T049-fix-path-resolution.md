# T049 — Fix path resolution for submodule install

## Attempt 1
**Approach:** Fix resolveProjectRoot() in paths.ts to walk up the directory tree and find the outermost .oftomorrow/config.json (critical for submodule installs where cwd is /dev but config is in parent). Remove duplicate resolveProjectRoot() from config.ts — import from paths.ts instead. Add devToolRoot() helper (always cwd) distinct from projectPath() (outermost config ancestor). Update the build API route to use devToolRoot for locating loop.ts. Add tests including macOS /var → /private/var realpathSync edge case.

**Changes:**
- `src/lib/paths.ts` — Rewrote resolveProjectRoot() to walk up from cwd (via realpathSync for macOS /var symlinks) finding the outermost .oftomorrow/config.json ancestor. Added devToolRoot() that always returns cwd for locating dev tool files like loop.ts.
- `src/lib/config.ts` — Removed duplicate resolveProjectRoot() function, now imports from paths.ts. Eliminates the duplication the task called out.
- `src/app/api/build-runner/route.ts` — Now imports devToolRoot and resolveProjectRoot from paths.ts. Uses devToolRoot() for locating loop.ts (dev tool file) and resolveProjectRoot() for the PROJECT_ROOT env var passed to the child process.
- `src/lib/paths.test.ts` — Rewrote with 16 tests covering: PROJECT_ROOT env override, relative path resolution, directory tree walking finding outermost config, submodule directory detection, fallback to cwd, macOS /var → /private/var realpathSync edge case, realpathSync failure graceful fallback, multiple ancestors with configs, devToolRoot independence from PROJECT_ROOT, and all path helper functions.

**Result:** Success

All 101 tests pass (16 new paths tests + 85 existing). The 1 pre-existing failure in embeddings.test.ts is unrelated (also fails on main with 3 failures).
