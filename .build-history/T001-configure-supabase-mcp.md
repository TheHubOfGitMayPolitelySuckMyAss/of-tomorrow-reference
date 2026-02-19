# T001 — Configure Supabase MCP server in Claude Code

## Attempt 1
**Approach:** Add Supabase MCP server to Claude Code project MCP config (.mcp.json). Create .oftomorrow/config.json with project credentials. Verify connection with list_tables.

**What was done:**
1. Created `.oftomorrow/config.json` with:
   - company_id: `01KHPEJBDJSFK1Z6F4X1EBC10Q` (Of Tomorrow)
   - project_id: `01KHPEJE5B3J682TMQHPMRE4V1` (App Builder)
   - Supabase URL, publishable key, and secret key
2. Created `.mcp.json` with Supabase MCP server config using access token auth
3. Added `.oftomorrow/config.json` and `.mcp.json` to `.gitignore` (contain secrets)
4. Verified `@supabase/mcp-server-supabase` package installs and runs

**Pending:** Restart Claude Code to activate the MCP server, then verify with `list_tables`.

**Result:** Success
