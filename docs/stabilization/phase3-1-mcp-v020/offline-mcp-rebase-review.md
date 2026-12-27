# Offline + MCP acceptance review (v150)
- Base a692f2accdc38cac16e84f60630776f406cf918d, private/phase3-1-mcp-v020; uncommitted.
- Repro: an offline browser creates a task, an MCP writer edits a habit, then full snapshot replay overwrites the habit. Fixed by retaining acknowledged base in the atomic snapshot and replaying only local changes against a newer server projection. A strict transactional compare-and-swap closes the GET/POST race.
- Migration 019 adds last_mcp_version to v5_sync_state. MCP domain mutations mark the affected users' versions in the same transaction; old snapshot clients cannot overwrite a newer MCP change with a stale or missing base. Legacy stale warning behavior remains for non-MCP writes.
- Same-field conflict, remote deletion conflict, and stale dirty cache lacking a merge base fail closed and preserve the local draft. No automated conflict-resolution UI was added; manual recovery is still a limitation. Older unguarded clients may see a 409 after an MCP write and should upgrade without clearing dirty storage.
- Node 24 isolated npm ci: 324/324, zero failed/skipped.
- Dedicated real OAuth & MCP + 2-tab browser test: passed, zero unexpected browser errors; stale and missing base rejected, offline task exactly once and concurrent habit update preserved.
- Full browser suites and 5 standalone M8 repetitions running on the exact candidate in /tmp/karnama-v150-fence.UeFzEg, results in qa-browser-logs/results.txt.
- Do not commit/push/deploy or import user habits/workspaces until all final gates pass, including migration backup/restore rehearsal and security review. Production untouched. No previous tasks moved.

## Follow-up M8 recovery
The first full v150 candidate passed 17/18 browser suites plus dedicated MCP, but the full offline suite and 3 of 5 independent M8 repetitions timed out at the memory-only draft recovery step. The preceding (pre-rebase) candidate also intermittently timed out there. No publication was performed.
- Added bounded local-only retry for memory-only drafts, with epoch/account guard and cancellation upon durable compaction or session reset. No network or peer sync lock is required for local recovery.
- Retry button now accurately reflects an active retry and does not initiate a network sync while offline.
- New focused browser regression mcp-offline-m8-recovery.test.py proves automatic recovery without clicking Retry, offline reload of both tabs and exact-once SQLite sync. Full existing regression remains unchanged.
- Fresh isolated candidate /tmp/karnama-v150-recovery.GOdcgo. Node 324/324. All browser suites and five independent full offline/M8 repetitions were restarted; see qa-browser-logs/results.txt, qa-browser-logs/m8-results.txt and m8-focused.log. Gate remains BLOCKED until final results.

## Focused pass, full-suite UI instability
Recovery candidate passed focused M8 5/5 (without Retry), Node 324/324, 18 other browser suites and backup. In two complete offline runs, the M8 task visibility check timed out because the navigation button was repeatedly detached while local recovery was active. The guarded publication script stopped without commit/push.
- Follow-up source change skips full view rebuilds for storage metadata-only notifications and unsuccessful recovery with no data change. Sync banner updates independently.
- Fresh candidate /tmp/karnama-v150-ui-stable.KXqAJV, Node/full offline first, no publish until comprehensive regressions pass on this exact source.
- SSH prod via configured jump host closed connection twice; deployment/import blocked separately.

## Follow-up task detail / route recovery (2026-12-27)
- Reproduced on isolated SQLite + Chrome: clicking a newly created follow-up before its first sync ACK retained the old client ID in the route although the server remapped it. The detail subsequently said the task did not exist.
- New client entity UUIDs are accepted unchanged by the server, including offline replay. Legacy route aliases resolve only an unambiguous canonical task in the already authorized projection; the route is replaced with the canonical ID. Valid task/calendar routes survive cold boot; invite/pair tokens and unexpected query parameters remain stripped.
- Real browser regression creates two follow-ups, delays sync acknowledgement, opens the first child before ACK, verifies the canonical route, reloads and verifies visible detail. Passed with zero unexpected browser errors.
- Existing SEC4/5 regression now executes the actual landing parser, checking preservation of safe route fragments and immediate stripping of invite/pair tokens.
- Existing Google Calendar test had an intermittent failure: it ignored the documented 409 calendar_sync_in_progress while the automatic hook was still active. Test now retries only that specific response and requires a successful explicit sync before asserting exact external event counts and deletion (no runtime Google change).
- Full Node 24 final candidate 324/324 and backup script PASS. Exact QA copy: /tmp/karnama-v150-final.JxQkdh. Browser batch logs and five full offline repetitions: logs/browser-summary.log and logs/offline-summary.log. No release before all gates.
- Production SSH read-only health check restored; production remains at baseline until gates pass. No previous tasks moved.
