-- Legacy snapshot writes cannot overwrite changes made by MCP.
ALTER TABLE v5_sync_state ADD COLUMN last_mcp_version INTEGER NOT NULL DEFAULT 0;
