# Threat Model & Security Audit Report — Karnama MCP v0.2.0

## Threats Mitigated & Verified
- **Privilege Escalation / Auto-Expansion:** Existing `karnama:write` grants strictly remain task-only; refresh-token scope escalation returns HTTP `400 invalid_scope` (tested in `mcp-v020.test.mjs`).
- **BOLA / IDOR Across Accounts:** User B cannot create/update projects or rename workspaces owned by User A; DB state verified unchanged.
- **Mass Assignment & Prototype Pollution:** Every tool uses `z.object(...).strict()`; forbidden fields (`ownerId`, `userId`, `role`, `members`, `archived`, `deletedAt`, `type` on `update_habit`) are rejected before domain execution.
- **Strict No-Delete Policy:** Zero delete/remove/purge/reset/archive tools registered; verified via runtime `tools/list`.
- **Idempotency & Concurrency:** Reused `idempotency_records` inside atomic `BEGIN IMMEDIATE` transaction (`mcp:habit:*`, `mcp:project:*`, `mcp:workspace:*`). Same key + different payload returns `CONFLICT` (`idempotency_conflict`).
- **Nested Transaction Defect Found & Fixed During Testing:** `createWorkspaceMcp` initially called `createWorkspace` inside an outer `tx()`; fixed to use a single transaction and added sanitization so raw `ERR_SQLITE_ERROR` never leaks to MCP clients.
- **Sanitized Audit Logs:** Structured JSON logs emit only `corrId`, `actorId`, `grantId`, `tool`, `outcome`, `entityType`, `entityId`, `error`, `category` — zero tokens, cookies, or private text.
- **Security Findings by Severity:** `0` Critical, `0` High, `0` Medium, `0` Low unresolved.
