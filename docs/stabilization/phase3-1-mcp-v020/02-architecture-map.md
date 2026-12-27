# Architecture Map — Karnama MCP v0.2.0

`ChatGPT / MCP Client`
-> **OAuth 2.1 + PKCE (S256) + DCR** (`/register`, `/authorize`, `/mcp/consent`, `/token`, `/revoke`, `/mcp/manage`)
-> **Stateless Streamable HTTP** (`/mcp`, per-request `StreamableHTTPServerTransport`, rate-limited, origin-checked)
-> **`createKarnamaMcpServer(domain, user, scopes, { audit, grantId })`** (`reminder-server/src/mcp-tools.js`, `version: 0.2.0`)
-> **Canonical `v5.js` `handler.mcpDomain`** (shared validation, SQLite `BEGIN IMMEDIATE` transactions, `idempotency_records`, `markChanged()` SSE invalidation & sync-version bump, zero duplicated business logic).
