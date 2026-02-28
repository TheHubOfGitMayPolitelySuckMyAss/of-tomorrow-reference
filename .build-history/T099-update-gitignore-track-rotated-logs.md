# T099 — Update .build-history/logs/.gitignore to track rotated logs

## Attempt 1
**Approach:** Change .build-history/logs/.gitignore from ignore-all (`*` / `!.gitignore`) to only ignore active logs (loop.log, watcher.log) and runtime PID state (processes.json). Rotated logs (`*-{epoch}.log`) will then be picked up by `git add .build-history/` in the watcher commitSyncState and copyLogToMain functions.
**Result:** Success

Changed `.build-history/logs/.gitignore` from:
```
*
!.gitignore
```

To:
```
# Active logs — written by running processes, would cause merge conflicts
loop.log
watcher.log

# Ephemeral PID state
processes.json
```

Verified with test files that:
- `loop.log`, `watcher.log`, `processes.json` are ignored by git
- Rotated logs like `loop-1709136000000.log` and `watcher-1709136000000.log` are tracked by git
- `.gitignore` itself remains tracked
