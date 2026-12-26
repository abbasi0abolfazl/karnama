# Karnama MCP account access — isolated implementation review

Scope approved by owner: every workspace the authenticated Karnama user is allowed to access; read tasks/calendar/projects/habits; create/edit/complete tasks; no deletion, account administration, assignment changes, workspace moves or habit mutations.

## Implementation
- Official MCP SDK 1.32.2; Streamable HTTP stateless per authenticated request. OAuth SDK router provides discovery and public-client DCR, authorization codes with S256 PKCE. Exact redirect and resource binding, cookie+CSRF consent, short-lived opaque access tokens (15 minutes), rotating refresh tokens (maximum 30 days), reuse detection, hash-only storage, revoke via /mcp/manage. Account disabling revokes grants; membership is checked by existing V5 permissions at each tool call.
- /mcp, /authorize, /register, /token, /revoke, /.well-known/oauth-authorization-server, /.well-known/oauth-protected-resource/mcp, /mcp/manage. Runtime feature flag KARNAMA_MCP_ENABLED=true; disabled by default. OAuth pages do not enter the service-worker cache. No new control in the main application UI.
- Tools: list_workspaces, list_projects, list_tasks, get_task, list_calendar, list_habits, create_task, update_task, complete_task. Pagination; strict field schemas; SDK auth scope permits read-only connection. No generic REST or SQL tool. Existing V5 domain functions enforce permissions, task history and sync. Create requires idempotency key; edit/complete optionally uses expectedVersion. Recurring-task completion intentionally fails with recurring_task_complete_in_app until server-side recurrence creation is implemented; never silently skips the next occurrence.
- Migration 018 creates additive MCP-specific tables. Production v148 remains unchanged and migration 018 is not applied there.

## Preview (Debian, synthetic account only)
Run `PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH python3 scripts/mcp-preview.py`.
The preview binds only 127.0.0.1:38420 (backend 38421), creates a new temporary SQLite DB, and disables Push, Google and Gemini. It prints a local file containing the one-use demo bootstrap secret. Open /, bootstrap a demo owner, then /mcp/manage. For a local MCP client use Streamable HTTP URL http://127.0.0.1:38420/mcp, public OAuth client (no secret), approve scopes in browser. Do not use a production cookie or token. The endpoint on the public production domain is not enabled yet.

## Validation and release gate
- Node integration: OAuth authorization/code verifier, explicit consent/CSRF, resource binding, separate tokens, SDK client list/call, idempotency, calendar range/deadline, completion, account and workspace isolation, private execution plan privacy, member read-only, read-only scope, refresh reuse and account revoke/disable, SQLite integrity.
- Chromium consent: widths 320/390/1440, keyboard, approve/deny, actual loopback callback and account revoke, zero unexpected console/page/HTTP/request/dialog/rejection. Screenshots in /tmp/karnama-mcp-qa.
- Full previous regression must pass on final code. npm audit (after fix) zero reported vulnerabilities, not a substitute for security review.
- Before publication: owner review consent/management screens, repeat all gates, review OAuth/DCR data retention/rate limits, verify Docker + Nginx + upstream proxy CSP/routing over HTTPS, upgrade cache version, backup/restore migration 018, live OAuth connection with an authorized QA account in ChatGPT. Owner approved deployment after all QA and security gates in the subsequent review; see security-audit.md.
- Actual ChatGPT remote connection not yet verified. Future canonical URL: https://karnama.abolfazlabbasi.com/mcp (only after separate approved deployment). Client should discover OAuth metadata and register with public-client PKCE. ChatGPT workspace custom MCP/plugin access must be available under its own settings/admin policy.
