# Independent acceptance review — BLOCKED

No commit, push, merge, or production deployment occurred.

## Reproduced and fixed
- The project creation idempotency cache returned a cached response after a member lost workspace access. Authorization now runs inside the transaction before cache lookup. Synthetic runtime regression included.
- Updating a boolean habit could set target to 8 despite create validation requiring 1. Domain patch now rejects invalid target. Synthetic runtime regression included.
- Independent npm ci --offline on a writable copy succeeded (108 packages); Node 24.24.0 323/323 passed.
- OAuth browser test now requests and verifies all three new write scopes, consent display, issued grant, and management/revocation UI. Passed at 320/390/1440.

## Release blocker: independent MCP mutation overwritten by stale browser state
New mcp-v020-sync.test.py uses real OAuth, real transport, temporary SQLite and two Chromium tabs. All six create/update tools appeared in both tabs without reload. Then: browser context offline; create unrelated task; MCP renames duration habit and changes target from 60 to 90; restore network; task persists once but habit returns to old name and target 60. Assertion observed (1, ('QA habit revised', 60.0)). This fails the local-first multi-writer acceptance contract. Do not weaken assertion. Inspect syncState stale baseVersion handling and client mutation/delta tracking. Existing warning-only stale overwrite handling does not preserve both independent changes. Protect actual concurrent same-entity edits as well. Rerun full suite and five M8 checks on the corrected candidate.

## Evidence
- /tmp/karnama-v020-qa.WidPmj/independent-security.log (before corrections)
- /tmp/karnama-v020-final-qa.0JMieT/mcp-targeted.log
- /tmp/karnama-v020-final-qa.0JMieT/node.log
- /tmp/karnama-v020-final-qa.0JMieT/oauth-v020.log
- /tmp/karnama-v020-final-qa.0JMieT/mcp-v020-sync-final.log
- /tmp/karnama-v020-final-qa.0JMieT/mcp-v020-sync-offline.log
- /tmp/karnama-v020-final-qa.0JMieT/qa-browser-logs/results.txt (batch running, PID 522790)

Production account was audited read-only through the existing MCP client. No entities were created, edited, moved, or deleted. Do not store account content in the repository.
