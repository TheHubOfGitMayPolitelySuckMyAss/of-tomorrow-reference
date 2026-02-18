# Of Tomorrow App Builder


## Notes for Development

### Bootstrap sequence:
1. T001-T012: Database tables, pgvector, entity_history, storage bucket (manual via MCP)
2. T013-T019: Seed data including decisions and tasks as entities
3. T020-T028: Core libraries
4. T029-T032: Sync system + loop + watcher (app-builder becomes self-building)
5. T033-T042: Web UI (built by the app-builder itself)
6. T043-T047: Advanced features

### Key learnings from v1:
- Centralize path resolution EARLY (T023)
- Post-sync commit in watcher prevents sync-state merge conflicts
- Fire-and-forget spawner with worktree counting > process handle tracking
- Log files as sole completion signal
- Bulk creation tools are essential meta-tooling
- Dashboard is the most-visited page
- Generate embeddings on push-sync to keep vectors current
- Dynamic forms from schemas serve double duty: entity creation AND process step input
- Large payloads as markdown files in object storage, not inline JSONB
- Dark theme default — set in scaffolding, not as an afterthought
