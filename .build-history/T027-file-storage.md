# T027 — Create file storage helper (src/lib/file-storage.ts)

## Attempt 1
**Approach:** Upload/download to entity-files bucket. Auto-route inline vs file based on 50KB threshold. Per D030.

**What was done:**
1. Created src/lib/file-storage.ts with uploadEntityFile, downloadEntityFile, storeInputOutput, isLargePayload
2. 50KB threshold for inline vs file storage
3. File references as {type:"file", url, mime_type}
4. 3 tests passing

**Result:** Success
