# Karnama V5 Synchronization Contract (Phase 3.1)

## 1. Identity-Scoped Local Persistence
- Browser `localStorage` is strictly partitioned by `origin + userId`:
  - `karnama-v5:<origin>:<userId>:state` — cached V5 state snapshot
  - `karnama-v5:<origin>:<userId>:dirty` — `'1'` while unacknowledged local mutations exist
  - `karnama-v5:<origin>:<userId>:deleted` — durable pending deletion tombstones `{tasks:[], blocks:[], habits:[], projects:[]}`
  - `karnama-v5:<origin>:<userId>:version` — last acknowledged server sync version
- Unscoped global cache keys are prohibited.
- On logout, in-memory state is wiped immediately, in-flight sync fetches are aborted, `authEpoch` increments so any delayed network responses are discarded, and pending offline mutations remain safely isolated under the departing user's own scoped key until that user signs in again.

## 2. Explicit Durable Deletion Propagation
- Absence of an entity from `POST /api/v5/sync` `state` **never** deletes server records.
- Every UI deletion (task, time block, habit, project) records the entity ID in `PENDING_DELETED.<kind>` and persists it to `localStorage` before scheduling sync.
- `POST /api/v5/sync` sends `{baseVersion, state, deleted: sentDeleted}`.
- Pending deletion IDs are removed from `PENDING_DELETED` **only** after the server acknowledges the exact `sentDeleted` batch with HTTP `200`. Failed, offline, or aborted requests preserve `PENDING_DELETED` across reloads and reconnects.
- Undo before acknowledgement removes the ID from `PENDING_DELETED` and restores the item locally; undo after acknowledgement re-inserts the item so the next sync restores it.

## 3. Concurrent Local Mutation Safety & Conflict Policy
- Every local mutation increments a monotonic `localChangeSeq`.
- Before sending `POST /api/v5/sync`, the client snapshots `sentSeq = localChangeSeq`, `sentEpoch = authEpoch`, `sentDeleted`, and `sentState`.
- When HTTP `200` arrives:
  - If `sentEpoch !== authEpoch`, the response is discarded.
  - `SYNC_VERSION` is updated and `sentDeleted` is subtracted from `PENDING_DELETED`.
  - If `localChangeSeq === sentSeq` and no new `PENDING_DELETED` exist, the client adopts `data.state` and clears `dirty`.
  - If `localChangeSeq > sentSeq` (user edited locally while sync was in flight), the client **does not** overwrite `DB` or clear `dirty`; it immediately schedules a follow-up sync to push the newer mutations.
- **Stale `baseVersion`:** The server reconciles transactionally (last-write-wins per authorized entity, never touching unauthorized shared fields or other users' private plans) and returns `staleBaseVersion: true` when `0 < baseVersion < versionBefore`. Version bumps only when an actual change occurred, making identical retries idempotent no-ops.
- **Delete vs. Update (Tombstone Wins):** Once an entity (`tasks`, `time_blocks`, `habits`, `projects`) is soft-deleted (`deleted_at IS NOT NULL`), stale sync updates from other devices are ignored and **never** resurrect the deleted record. Explicit `restore: true` (sent only by intentional Undo from an authorized creator/owner) is required to clear `deleted_at`.
- **Known Limitations:** `POST /api/v5/sync` uses deterministic entity-level last-write-wins for concurrent edits to the same shared entity (granular `PATCH /api/v5/tasks/:id` provides field-level partial updates without clobbering untouched fields). There is no interactive merge UI; `staleBaseVersion: true` is returned for visibility.

## 4. Ingress Validation
- Colors must match `/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i` (`400 invalid_color`); projections also sanitize any legacy DB color values to `null`.
- Identifiers must be valid UUIDs, safe `v5:<scope>:<encoded>` IDs (`/^[A-Za-z0-9._~%-]+$/`), or safe temporary client IDs (`/^[A-Za-z0-9._:-]{1,128}$/`). Malformed IDs are rejected with `400 invalid_id`.
