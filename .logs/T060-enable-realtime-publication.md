# T060 — Enable Supabase real-time publication for core tables

## Attempt 1
**Approach:** Apply migration to add all 9 core tables to the `supabase_realtime` publication. The publication had zero tables registered, which is why real-time subscriptions in 15 UI components weren't firing.

**Result:** Success

### Migration Applied
```sql
ALTER PUBLICATION supabase_realtime ADD TABLE entities;
ALTER PUBLICATION supabase_realtime ADD TABLE edges;
ALTER PUBLICATION supabase_realtime ADD TABLE entity_templates;
ALTER PUBLICATION supabase_realtime ADD TABLE edge_templates;
ALTER PUBLICATION supabase_realtime ADD TABLE processes;
ALTER PUBLICATION supabase_realtime ADD TABLE process_templates;
ALTER PUBLICATION supabase_realtime ADD TABLE stocks_and_flows;
ALTER PUBLICATION supabase_realtime ADD TABLE feedback_loop_templates;
ALTER PUBLICATION supabase_realtime ADD TABLE chat_messages;
```

### Also Created
- D037 decision: "Enable Supabase real-time on core tables"
- D037→T060 constrains edge
