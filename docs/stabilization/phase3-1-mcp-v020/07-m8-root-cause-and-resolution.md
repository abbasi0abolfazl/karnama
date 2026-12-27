# M8 Root-Cause Analysis & Resolution — Karnama v150

- **QA Candidate:** `/tmp/karnama-v150-qa-F7l50F`
- **v5-app.js SHA-256:** `5a199e21a120892389b77a7a6ac89d50d1a5f40e22a2cc9261f6c7c5d8d45a7f`
- **Service Worker Cache:** `karnama-v150-mcp-offline-rebase`

## Root Cause (Demonstrated by Live Chronological `M8T` Trace)
1. **Stale-overwrite race across Chromium renderer `localStorage` caches:**
   - Tab A created `M8-خرابی` with `:mutation:*`, `:snapshot`, and `:state` faulted (draft held in `LOCAL_DRAFTS`).
   - Tab B created `M8-سالم`, wrote `raw:100015` (`applied: []`, `dirty: true`), firing `storage` event on Tab A.
   - At `t=98620`, Tab A recovered and committed `raw:100797` (`tasks: ["M8-خرابی", "M8-سالم"]`, `applied: ["7ab791db..."]`), then read back `100797` and compacted `LOCAL_DRAFTS` to `[]`.
   - At `t=98623` (3ms later), Tab B's `syncNowLocked()` entered `reconcile_enter` (`raw: 100015`), read stale `100015` from Chromium's renderer cache despite zero pending drafts, and performed a **redundant** `writeLocalSnapshot(100015)`, silently overwriting Tab A's `100797` and erasing `M8-خرابی`!
2. **Premature in-memory durability bookkeeping in `reconcileLocalSnapshot()` / `compactLocalDrafts()`:**
   - `reconcileLocalSnapshot()` previously advanced `LOCAL_RAW` and `LOCAL_SAFE_SEQ` before `writeLocalSnapshot()` durably persisted pending drafts.
   - `compactLocalDrafts()` previously cleared `LOCAL_DRAFTS` from in-memory `LOCAL_APPLIED` instead of verifying `envelope.applied` from the persisted snapshot on disk.

## Minimal Fix (`v5-app.js`)
1. `reconcileLocalSnapshot(uid)`: never advance `LOCAL_SAFE_SEQ` or `LOCAL_RAW` while unpersisted drafts remain (`diskPending.length || LOCAL_DRAFTS.length`).
2. `compactLocalDrafts(uid)`: read back `snapshotEnvelope(lsGet(uid, 'snapshot'))?.applied` and only drop drafts actually persisted on disk.
3. `snapshotAlreadyMatches(uid, dirtyFlag, verVal)`: prevent redundant rewrites of identical already-dirty snapshots with zero pending drafts in `syncNowLocked()` and the `storage` event listener.

## Verification Results (`/tmp/karnama-v150-qa-F7l50F`)
- `NODE`: **324/324 PASS** (`0` fail, `0` skipped, `18.88s`)
- `FOCUSED_M8`: **20/20 PASS** (`4/4` runs × `5` iterations, `3m45s`)
- `FULL_OFFLINE`: **5/5 PASS** (`66/66` checks per run: `181s, 190s, 186s, 188s, 190s`)
- `BROWSER_SUITES`: **18/18 PASS** (`0` failures)
- `BACKUP_SCHEDULED`: **PASS**
- `PROTOTYPES`: **OK** (`SHA256SUMS` exact match)
- `git diff --check`: **OK**
