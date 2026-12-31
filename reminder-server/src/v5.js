// V5 domain API: personal + shared workspaces, teams inside workspaces,
// projects, tasks, private plans, time blocks, habits, state sync.
//
// Contract summary (see tests/phase3-v5.test.mjs for executable examples):
//   GET    /api/v5/state                 V5-prototype-shaped projection
//                                        (also aliased under .state, with
//                                        .version, like the sync response).
//                                        Task reminder is 'HH:MM' (full value
//                                        in reminderAt); habit history is 7
//                                        numbers ending today; weeklyDone
//                                        counts days meeting the daily target;
//                                        assignee 'team' = whole team (team
//                                        members see it as inbox). Reminder
//                                        fields come only from the viewer's
//                                        own private plan, never the shared
//                                        task row. Auto-provisions the
//                                        caller's personal workspace (شخصی)
//                                        on first use, with no default
//                                        projects.
//   POST   /api/v5/sync                  Transactional reconcile of client
//                                        state. Absence never deletes; only
//                                        deleted:{tasks,blocks,habits,projects}
//                                        soft-deletes. Short/edited alias
//                                        fields (done, project, due, ws,
//                                        assignee, block start/end) win over
//                                        stale long twins when present.
//                                        Stale references (revoked assignee,
//                                        deleted team/project) and overlong
//                                        text are sanitized per-entry and
//                                        reported in warnings:[{type,id?,
//                                        message}] instead of failing the
//                                        whole sync; authorization failures
//                                        still fail. Private fields
//                                        (planned/reminder/privateNote/blockId)
//                                        are written to the caller's own
//                                        private_plans row only. baseVersion is
//                                        advisory (last-write-wins reconcile);
//                                        a stale baseVersion whose payload
//                                        overwrites entities modified on the
//                                        server after baseVersion is accepted
//                                        but reported as staleWarning
//                                        {overwrittenCount, overwritten:
//                                        [{type,id,title}], message} plus a
//                                        warnings entry (see syncState).
//                                        version bumps only when something
//                                        actually changed, so retrying the same
//                                        payload is a no-op returning the same
//                                        version. Workspace membership lists in
//                                        the payload never grant access.
//   POST   /api/v5/tasks                 Create (Idempotency-Key deduped via
//                                        idempotency_records).
//   GET    /api/v5/tasks?scope=mine|inbox|delegated|all
//   PATCH  /api/v5/tasks/:id             Creator/workspace-owner: all fields.
//                                        Assignee: done/status, assignmentStatus
//                                        and own private fields only.
//   DELETE /api/v5/tasks/:id             Creator or workspace owner, soft delete.
//   POST   /api/v5/workspaces            New shared workspace (caller is owner).
//   POST   /api/v5/workspaces/:id/teams  Team inside a workspace the caller
//                                        belongs to; members filtered to real
//                                        workspace members.
//   POST   /api/v5/habits                Create own habit.
//   POST   /api/v5/habits/:id/entries    Upsert {date,value} for own habit.
//   GET    /api/v5/reminders/due?window=24h[&at=<iso|epoch>]
//                                        Own reminders in [at-window, at+window].
//                                        personal_reminders (001) is keyed by a
//                                        push-subscription token hash with no
//                                        user mapping, so it cannot hold per-user
//                                        task reminders; reminder_at is stored on
//                                        tasks/private_plans/habits and exposed
//                                        here for the scheduler instead.
//
// Task detail (migration 012): tasks.status is open|in_progress|done
// (باز/در حال انجام/بسته); `done` stays the boolean twin, and a stale
// client sending only done=false never clears in_progress. Subtasks and
// progress reports ride the whole-state sync as state.subtasks /
// state.reports (+ deleted:{subtasks,reports}); a payload without those
// keys leaves them untouched. Both inherit the parent task's visibility:
// personal-task subtasks/reports are owner-only, shared-task ones are
// visible to workspace members. Subtasks are editable by the task
// creator, the workspace owner, or the assignee; reports are append-only,
// deletable by their author, and never trigger push notifications. The
// projection also carries state.taskHistory (system events, newest
// first, capped per task) and per-task subtaskProgress/lastReport.
//
// Privacy: private_plans and habits are only ever projected to their owner.
// Personal-workspace tasks/blocks/projects are only visible to the owner.
// Shared-workspace tasks are visible to workspace members; a member's private
// plan for such a task is invisible to everyone else (including its creator).
// Blocks default to visibility=personal even inside a shared workspace.
//
// IDs: client-generated non-UUID ids (e.g. prototype "t1") are mapped
// deterministically to "v5:<scope>:<clientId>" so retries dedupe and two
// users' local ids never collide. Server projections always carry server ids;
// clients should adopt them. The generic workspace ref "personal" maps to the
// caller's own personal workspace.
//
// Ownership: workspace access = owner_user_id OR active workspace_memberships
// row. Personal and V5-created shared workspaces get no owner membership row
// (see migration 006 note about authenticateSession's LIMIT 1 join).
import {createHash, randomUUID} from 'node:crypto';
import {recordSyncVersion, syncVersionCreatedAt} from './auth.js';
import {parseValidDate} from './team-contract.js';

// Matches nginx client_max_body_size 4m (deploy/nginx.conf): whole-state
// sync payloads for large accounts must not 413 at either layer.
const MAX_BODY_BYTES = 4 * 1_048_576;
const PERSONAL_NAME = 'شخصی';
// Prototype seed project ids (v5-app.js seed state). A stale client cache
// carrying these must never (re)create default projects server-side; a
// user-created project that happens to share a seed name has a different
// id and is unaffected.
const SEED_PROJECT_IDS = new Set(['p-uni', 'p-teach', 'p-research']);
const ASSIGNMENT_STATUSES = ['none', 'pending', 'accepted', 'clarification'];
const TASK_STATUSES = ['open', 'in_progress', 'done', 'canceled'];
function cleanCancelReason(value) {
  if (value === undefined || value === null || typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, 300);
  return trimmed || null;
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX_COLOR_RE = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i;
const SAFE_V5_ID_RE = /^v5:[a-z0-9:_-]+:[A-Za-z0-9._~%-]+$/;
const SAFE_CLIENT_ID_RE = /^[A-Za-z0-9._:-]{1,128}$/;

function safeColor(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : null;
}

class HttpError extends Error {
  constructor(status, error) { super(error); this.status = status; this.error = error; }
}
const bad = (error = 'invalid_request') => new HttpError(400, error);
const forbidden = (error = 'forbidden') => new HttpError(403, error);
const notFound = (error = 'not_found') => new HttpError(404, error);

const has = (obj, key) => obj != null && Object.prototype.hasOwnProperty.call(obj, key);
const nowMs = () => Date.now();
// Alias precedence: the short/edited field is authoritative whenever its
// key is present (even null, which clears); the long twin is only a
// fallback for payloads that send long fields alone (granular API).
const pickAlias = (obj, short, long) => (
  has(obj, short) && obj[short] !== undefined ? obj[short] : obj[long]
);
const hasAlias = (obj, short, long) => (
  (has(obj, short) && obj[short] !== undefined) || (has(obj, long) && obj[long] !== undefined)
);
// Sync tolerance context: {warnings: [], suppress?: boolean}. Granular
// routes pass null and stay strict (400 on invalid references).
function warn(syncCtx, type, id, message) {
  if (!syncCtx || syncCtx.suppress) return;
  const entry = id ? {type, id, message} : {type, message};
  if (!syncCtx.warnings.some(w => w.type === type && w.id === entry.id && w.message === message)) {
    syncCtx.warnings.push(entry);
  }
}

export function tehranToday(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date);
}
function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
function cleanPlanMin(value, error = 'invalid_time') {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 1439) return value;
  if (typeof value === 'string') {
    const norm = value.trim().replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06f0))
      .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660));
    const m = norm.match(/^(\d{1,2}):(\d{2})$/);
    if (!m) throw bad(error);
    const h = Number(m[1]), mm = Number(m[2]);
    if (h < 0 || h > 23 || mm < 0 || mm > 59) throw bad(error);
    return h * 60 + mm;
  }
  throw bad(error);
}
function validatePrivatePlanWindow(planned, plannedEnd, startMin, endMin) {
  if (plannedEnd && !planned) throw bad('planned_date_required');
  if (plannedEnd && planned && plannedEnd < planned) throw bad('invalid_planned_range');
  if (startMin !== null && !planned) throw bad('planned_date_required');
  if (endMin !== null && startMin === null) throw bad('start_time_required');
  if (plannedEnd && planned && plannedEnd > planned && startMin !== null && endMin === null) {
    throw bad('end_time_required_for_range');
  }
  if ((!plannedEnd || plannedEnd === planned) && startMin !== null && endMin !== null && endMin <= startMin) {
    throw bad('invalid_time_range');
  }
}
function cleanDate(value, error = 'invalid_date') {
  if (value === null || value === undefined || value === '') return null;
  if (!isValidDate(value)) throw bad(error);
  return value;
}
function cleanString(value, {max = 500, required = false, error = 'invalid_string', syncCtx = null, warnId = null, label = 'متن'} = {}) {
  if (value === null || value === undefined) {
    if (required) throw bad(error);
    return null;
  }
  if (typeof value !== 'string') throw bad(error);
  const trimmed = value.trim();
  if (required && !trimmed) throw bad(error);
  if (trimmed.length > max) {
    // Whole-state sync must not wedge on one overlong field: truncate so
    // the user's data survives, and tell them via warnings.
    if (!syncCtx) throw bad(error);
    warn(syncCtx, 'truncated', warnId, `${label} بیش از حد طولانی بود و کوتاه شد.`);
    return [...trimmed].slice(0, max).join('');
  }
  return trimmed || null;
}
function cleanTitle(value, error = 'invalid_title', syncCtx = null, warnId = null) {
  return cleanString(value, {max: 500, required: true, error, syncCtx, warnId, label: 'عنوان'});
}
function cleanName(value, error = 'invalid_name', syncCtx = null, warnId = null) {
  return cleanString(value, {max: 120, required: true, error, syncCtx, warnId, label: 'نام'});
}
function cleanColor(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') throw bad('invalid_color');
  const trimmed = value.trim();
  if (!HEX_COLOR_RE.test(trimmed)) throw bad('invalid_color');
  return trimmed;
}
function cleanNumber(value, {min = null, error = 'invalid_number'} = {}) {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || Math.abs(n) > 1e9) throw bad(error);
  if (min !== null && n < min) throw bad(error);
  return n;
}
function cleanWeekdays(value) {
  if (value === null || value === undefined) return null;
  let arr = value;
  if (typeof value === 'string') arr = value.split(',').map(s => s.trim()).filter(Boolean);
  if (!Array.isArray(arr)) throw bad('invalid_weekdays');
  const days = [...new Set(arr.map(Number))];
  if (days.some(d => !Number.isInteger(d) || d < 0 || d > 6)) throw bad('invalid_weekdays');
  return days.sort((a, b) => a - b);
}
function cleanRecurrence(value) {
  if (value === null || value === undefined || value === '' || value === 'none') return null;
  if (typeof value === 'string') return cleanString(value, {max: 64, error: 'invalid_recurrence'});
  if (typeof value === 'object') {
    const json = JSON.stringify(value);
    if (json.length > 500) throw bad('invalid_recurrence');
    return json;
  }
  throw bad('invalid_recurrence');
}
function projectRecurrence(stored) {
  if (!stored) return '';
  if (stored.startsWith('{') || stored.startsWith('[')) {
    try { return JSON.parse(stored); } catch { return stored; }
  }
  return stored;
}
// Minutes since midnight; accepts an integer or "HH:MM".
function cleanMinutes(value, error = 'invalid_time') {
  if (typeof value === 'string' && /^\d{1,2}:\d{2}$/.test(value.trim())) {
    const [h, m] = value.trim().split(':').map(Number);
    if (h > 24 || m > 59 || (h === 24 && m !== 0)) throw bad(error);
    return h * 60 + m;
  }
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 1440) throw bad(error);
  return n;
}
const minutesToTime = min => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

// Normalize a reminder to ISO datetime / 'YYYY-MM-DD' / 'HH:MM' (time-of-day,
// only when no fallback date is known, e.g. habit reminders).
function cleanReminder(value, fallbackDate = null) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' || (typeof value === 'string' && /^\d{10,13}$/.test(value.trim()))) {
    const n = Number(value);
    const ms = n < 1e12 ? n * 1000 : n;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) throw bad('invalid_reminder');
    return d.toISOString();
  }
  if (typeof value !== 'string') throw bad('invalid_reminder');
  // Prototype reminder inputs may carry Persian/Arabic digits (e.g. '۹:۰۰').
  const v = value.trim()
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  if (/^\d{1,2}:\d{2}$/.test(v)) {
    const min = cleanMinutes(v, 'invalid_reminder');
    if (min >= 1440) throw bad('invalid_reminder');
    const time = minutesToTime(min);
    return fallbackDate ? `${fallbackDate}T${time}:00+03:30` : time;
  }
  if (isValidDate(v)) return v;
  const normalized = v.replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}T\d{1,2}:\d{2}(:\d{2})?$/.test(normalized)) {
    const withSec = normalized.length === 16 ? `${normalized}:00` : normalized;
    if (!isValidDate(withSec.slice(0, 10))) throw bad('invalid_reminder');
    cleanMinutes(withSec.slice(11, 16), 'invalid_reminder');
    return `${withSec}+03:30`;
  }
  const parsed = Date.parse(v);
  if (Number.isNaN(parsed)) throw bad('invalid_reminder');
  return new Date(parsed).toISOString();
}
// Epoch ms for a stored reminder, or null for time-of-day reminders.
function reminderToMs(stored) {
  if (!stored) return null;
  if (/^\d{1,2}:\d{2}$/.test(stored)) return null;
  if (isValidDate(stored)) return Date.parse(`${stored}T09:00:00+03:30`);
  const ms = Date.parse(stored);
  return Number.isNaN(ms) ? null : ms;
}
// Prototype shape carries reminder as 'HH:MM'; the full stored value is
// exposed alongside as reminderAt.
function reminderTimeOfDay(stored) {
  if (!stored) return null;
  if (/^\d{1,2}:\d{2}$/.test(stored)) return stored.padStart(5, '0');
  const ms = reminderToMs(stored);
  if (ms === null || isValidDate(stored)) return null;
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(ms));
}
// 'HH:MM' (Persian/Arabic digits allowed) -> normalized 'HH:MM', else null.
function reminderTimeInput(value) {
  if (typeof value !== 'string') return null;
  const v = value.trim()
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  if (!/^\d{1,2}:\d{2}$/.test(v)) return null;
  const min = cleanMinutes(v, 'invalid_reminder');
  if (min >= 1440) throw bad('invalid_reminder');
  return minutesToTime(min);
}
// Tehran calendar date of a stored reminder, or null for time-of-day ones.
function reminderDatePart(stored) {
  if (!stored) return null;
  if (isValidDate(stored)) return stored;
  const ms = reminderToMs(stored);
  return ms === null ? null : tehranToday(new Date(ms));
}
// Same reminder value/instant, regardless of string format.
function sameReminder(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const ma = reminderToMs(a);
  const mb = reminderToMs(b);
  return ma !== null && mb !== null && ma === mb;
}
function cleanId(value, error = 'invalid_id') {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || value.length > 200) throw bad(error);
  if (UUID_RE.test(value) || SAFE_V5_ID_RE.test(value) || SAFE_CLIENT_ID_RE.test(value)) return value;
  throw bad(error);
}
const mapClientId = (scope, clientId) => `v5:${scope}:${encodeURIComponent(clientId)}`;
const isScopedV5Id = (scope, id) => typeof id === 'string' && id.startsWith(`v5:${scope}:`);
function serverIdFor(scope, clientId) {
  if (!clientId) return randomUUID();
  if (UUID_RE.test(clientId)) return clientId;
  // A deterministic v5: id is honored only inside its own scope. A foreign
  // v5: id (e.g. pre-created to squat another user's deterministic id) is
  // remapped into the caller's scope, so it can never occupy or collide
  // with the victim's id.
  if (isScopedV5Id(scope, clientId) && SAFE_V5_ID_RE.test(clientId)) return clientId;
  return mapClientId(scope, clientId);
}

async function readJsonBody(request, ctx) {
  if (ctx?.body !== undefined) return ctx.body ?? {};
  if (request.body && typeof request.body === 'object') return request.body;
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'payload_too_large');
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text) return {};
  try { return JSON.parse(text); } catch { throw bad('invalid_json'); }
}

export function createV5Handler({db, sseHeartbeatMs = 20000, onAssignment = null, onSync = null,
  syncRateCapacity = 240, syncRateRefillPerSec = 4}) {
  // Per-user token bucket for the HTTP state/sync routes only. MCP
  // writes go through mcpDomain (not this handler) and SSE is a
  // separate long-lived stream, so neither is throttled here. The
  // defaults (240 burst, 4/s refill) sit far above legit multi-device
  // sync bursts: each client edit costs ~2 requests, debounced.
  const syncBuckets = new Map();
  function allowSyncRequest(userId) {
    const capacity = Math.max(1, Number(syncRateCapacity) || 240);
    const refill = Math.max(0.01, Number(syncRateRefillPerSec) || 4);
    const now = Date.now();
    if (syncBuckets.size > 10000) {
      for (const [id, b] of syncBuckets) {
        if (b.tokens + ((now - b.last) / 1000) * refill >= capacity) syncBuckets.delete(id);
      }
    }
    let bucket = syncBuckets.get(userId);
    if (!bucket) { bucket = {tokens: capacity, last: now}; syncBuckets.set(userId, bucket); }
    bucket.tokens = Math.min(capacity, bucket.tokens + ((now - bucket.last) / 1000) * refill);
    bucket.last = now;
    if (bucket.tokens >= 1) { bucket.tokens -= 1; return {ok: true}; }
    return {ok: false, retryAfter: Math.max(1, Math.ceil((1 - bucket.tokens) / refill))};
  }
  // onSync(userId): called after a successful state sync commits (outside
  // the transaction), e.g. to push V5 blocks to Google Calendar. Errors
  // are the caller's problem and never fail the sync response.
  // onAssignment(taskId, actorId): called inside the assigning
  // transaction when a task is created for / reassigned to someone
  // else, so the notification outbox row commits (or rolls back) with
  // the assignment itself. Recipient derivation lives in
  // reminders/v5-notifications.js.
  const get = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);

  // ---- live updates (SSE) -------------------------------------------------
  // Clients hold one EventSource per tab; the server pushes only the new
  // sync version after a committed change, and the client pulls state
  // once. No periodic full-state polling.
  const subscribers = new Map(); // userId -> Set<{res, sessionId, deviceId, cleanup}>
  const pendingNotify = new Set();
  let txDepth = 0;
  function flushNotifications() {
    if (!pendingNotify.size) return;
    const ids = [...pendingNotify];
    pendingNotify.clear();
    for (const id of ids) {
      const set = subscribers.get(id);
      if (!set || !set.size) continue;
      const payload = `event: version\ndata: ${JSON.stringify({version: syncVersion(id)})}\n\n`;
      for (const entry of [...set]) {
        try { entry.res.write(payload); } catch { entry.cleanup(); }
      }
    }
  }
  // External (app.js/auth.js) changes that affect sync state — membership,
  // invitations, device/session revocation — bump versions in their own
  // transaction and then push through here so clients pull immediately
  // instead of waiting for the 60s safety pull. bump:true is for changes
  // made outside a transaction that already bumped (logout).
  function notifyUsers(userIds, {bump = false} = {}) {
    const ids = [...new Set((userIds || []).filter(Boolean))];
    if (!ids.length) return;
    if (bump) bumpVersions(ids);
    else queueNotify(ids);
    flushNotifications();
  }
  // Close live streams whose authorization just ended (logout: that
  // session only; device revoke: that device; member removal: the
  // removed user, who may reconnect if they still hold a membership).
  // Callers notify first so the final version event is delivered before
  // the stream ends; EventSource then reconnects and re-authenticates.
  function closeStreams({userId = null, sessionId = null, deviceId = null} = {}) {
    let closed = 0;
    for (const [id, set] of subscribers) {
      if (userId && id !== userId) continue;
      for (const entry of [...set]) {
        if (sessionId && entry.sessionId !== sessionId) continue;
        if (deviceId && entry.deviceId !== deviceId) continue;
        entry.cleanup();
        try { entry.res.end(); } catch {}
        closed += 1;
      }
    }
    return closed;
  }
  function queueNotify(userIds) {
    for (const id of userIds) pendingNotify.add(id);
    if (txDepth === 0) queueMicrotask(flushNotifications);
  }

  function tx(fn) {
    db.exec('BEGIN IMMEDIATE');
    txDepth += 1;
    try {
      const result = fn();
      db.exec('COMMIT');
      txDepth -= 1;
      flushNotifications();
      return result;
    } catch (err) {
      txDepth -= 1;
      pendingNotify.clear();
      try { db.exec('ROLLBACK'); } catch {}
      throw err;
    }
  }

  // Legacy shared-task reminders: granular create used to store the
  // creator's reminder on the task row, where it leaked to every member.
  // Move any such value into the creator's private plan (only if they have
  // no reminder there yet) and clear the shared row. Idempotent; runs once
  // per handler creation.
  if (get("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'tasks'")
    && get("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'private_plans'")) {
    tx(() => {
      run(
        `INSERT INTO private_plans (task_id, user_id, planned_date, reminder_at, private_note, block_id, updated_at)
         SELECT id, creator_id, NULL, reminder_at, NULL, NULL, ? FROM tasks WHERE reminder_at IS NOT NULL
         ON CONFLICT(task_id, user_id) DO UPDATE SET reminder_at = excluded.reminder_at
         WHERE private_plans.reminder_at IS NULL`,
        nowMs(),
      );
      run('UPDATE tasks SET reminder_at = NULL WHERE reminder_at IS NOT NULL');
    });
  }

  // ---- workspaces / access -------------------------------------------------
  const workspaceById = id => (id ? get('SELECT * FROM workspaces WHERE id = ?', id) : null);
  // Deleted-workspace tombstones (migration 010): a hard-deleted
  // workspace id is permanently dead, so stale sync state cannot
  // resurrect it. Guarded for partial/old DBs without the table.
  let tombstoneTable = null;
  function isDeletedWorkspace(id) {
    if (!id || typeof id !== 'string') return false;
    if (tombstoneTable === null) {
      tombstoneTable = Boolean(get(
        "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'deleted_workspaces'"));
    }
    return tombstoneTable
      && Boolean(get('SELECT 1 AS x FROM deleted_workspaces WHERE id = ?', id));
  }
  function membership(wsId, userId) {
    return get(
      "SELECT * FROM workspace_memberships WHERE workspace_id = ? AND user_id = ? AND status = 'active'",
      wsId, userId,
    );
  }
  const canAccess = (ws, userId) => Boolean(ws) && (ws.owner_user_id === userId || Boolean(membership(ws.id, userId)));
  const isWsOwner = (ws, userId) => Boolean(ws) && (ws.owner_user_id === userId || membership(ws.id, userId)?.role === 'owner');
  function accessibleWorkspaces(userId) {
    return all(
      `SELECT DISTINCT w.* FROM workspaces w
       LEFT JOIN workspace_memberships wm
         ON wm.workspace_id = w.id AND wm.user_id = ? AND wm.status = 'active'
       WHERE w.owner_user_id = ? OR wm.user_id IS NOT NULL
       ORDER BY (w.kind = 'personal') DESC, w.created_at ASC, w.id ASC`,
      userId, userId,
    );
  }
  function membersOf(ws) {
    const rows = all(
      `SELECT u.id, u.display_name AS name, wm.role, wm.joined_at AS joinedAt
       FROM workspace_memberships wm JOIN users u ON u.id = wm.user_id
       WHERE wm.workspace_id = ? AND wm.status = 'active'
       ORDER BY wm.joined_at ASC`,
      ws.id,
    );
    if (!rows.some(r => r.id === ws.owner_user_id)) {
      const owner = get('SELECT id, display_name AS name FROM users WHERE id = ?', ws.owner_user_id);
      if (owner) rows.unshift({...owner, role: 'owner', joinedAt: null});
    }
    return rows;
  }
  const userName = id => (id ? get('SELECT display_name AS name FROM users WHERE id = ?', id)?.name ?? null : null);
  function userNamesMap(ids) {
    const uniq = [...new Set(ids.filter(Boolean))];
    if (!uniq.length) return new Map();
    const ph = uniq.map(() => '?').join(',');
    return new Map(all(`SELECT id, display_name AS name FROM users WHERE id IN (${ph})`, ...uniq).map(r => [r.id, r.name]));
  }
  function projectNamesForWorkspaces(wsIds) {
    if (!wsIds.length) return new Map();
    const ph = wsIds.map(() => '?').join(',');
    return new Map(all(`SELECT id, name FROM projects WHERE workspace_id IN (${ph})`, ...wsIds).map(p => [p.id, p.name]));
  }
  function hasPersonalProvisioned(userId) {
    return Boolean(
      get("SELECT 1 AS x FROM workspaces WHERE owner_user_id = ? AND kind = 'personal'", userId)
      && get('SELECT 1 AS x FROM v5_sync_state WHERE user_id = ?', userId),
    );
  }
  function ensurePersonalIfNeeded(userId) {
    if (!hasPersonalProvisioned(userId)) tx(() => ensurePersonal(userId));
  }

  function ensureSyncState(userId) {
    const now = nowMs();
    const info = run('INSERT OR IGNORE INTO v5_sync_state (user_id, version, updated_at) VALUES (?, 1, ?)', userId, now);
    if (info.changes) recordSyncVersion(db, userId, now);
  }
  const syncVersion = userId => get('SELECT version FROM v5_sync_state WHERE user_id = ?', userId)?.version ?? 1;
  let mcpWriteDepth = 0;
  function mcpWrite(fn) {
    return (...args) => {
      mcpWriteDepth++;
      try { return fn(...args); } finally { mcpWriteDepth--; }
    };
  }
  function bumpVersions(userIds, {fence = false} = {}) {
    const now = nowMs();
    for (const id of userIds) {
      run(
        `INSERT INTO v5_sync_state (user_id, version, updated_at) VALUES (?, 1, ?)
         ON CONFLICT(user_id) DO UPDATE SET version = version + 1, updated_at = excluded.updated_at`,
        id, now,
      );
      recordSyncVersion(db, id, now);
      if (mcpWriteDepth || fence) run('UPDATE v5_sync_state SET last_mcp_version = version WHERE user_id = ?', id);
    }
    queueNotify(userIds);
  }
  // Per-operation change tracking: version bumps only on real change, and
  // shared-workspace changes bump every member's version.
  function newOp(userId) {
    return {userId, changed: false, affected: new Set([userId])};
  }
  function markChanged(op, ws = null) {
    op.changed = true;
    if (ws && ws.kind === 'shared') {
      for (const m of membersOf(ws)) op.affected.add(m.id);
    }
  }
  function finishOp(op) {
    if (op.changed) bumpVersions(op.affected, {fence: op.workspaceMove === true});
  }

  function ensurePersonal(userId) {
    ensureSyncState(userId);
    let ws = get("SELECT * FROM workspaces WHERE owner_user_id = ? AND kind = 'personal'", userId);
    if (ws) return ws;
    const now = nowMs();
    const id = randomUUID();
    run(
      'INSERT INTO workspaces (id, name, owner_user_id, bootstrap_completed, created_at, kind, color) VALUES (?, ?, ?, 0, ?, ?, ?)',
      id, PERSONAL_NAME, userId, now, 'personal', '#8be0a4',
    );
    // No default projects: the user creates their own.
    ws = workspaceById(id);
    return ws;
  }

  // Resolve a workspace reference (id, 'personal', or accessible name).
  // Unknown/inaccessible ids are 403: syncing into a workspace you do not
  // belong to is never silently redirected.
  function resolveWorkspaceRef(ref, user, personal) {
    if (ref === null || ref === undefined || ref === '' || ref === 'personal' || ref === 'me' || ref === 'private') {
      return personal;
    }
    if (typeof ref !== 'string' || ref.length > 200) throw bad('invalid_workspace');
    const byId = workspaceById(ref);
    if (byId) {
      if (!canAccess(byId, user.id)) throw forbidden('unauthorized_workspace');
      return byId;
    }
    const byName = accessibleWorkspaces(user.id).find(w => w.name === ref);
    if (byName) return byName;
    throw forbidden('unauthorized_workspace');
  }

  // ---- generic row update with change detection ----------------------------
  function updateRow(op, table, existing, fields, {ws = null, versioned = true} = {}) {
    const sets = [];
    const binds = [];
    for (const [col, value] of Object.entries(fields)) {
      if (existing[col] !== value) { sets.push(`${col} = ?`); binds.push(value); }
    }
    if (!sets.length) return false;
    if (versioned) sets.push('version = version + 1', 'updated_at = ?'), binds.push(nowMs());
    binds.push(existing.id);
    run(`UPDATE ${table} SET ${sets.join(', ')} WHERE id = ?`, ...binds);
    markChanged(op, ws);
    return true;
  }
  function history(taskId, actorId, event, detail = null) {
    run('INSERT INTO task_history (id, task_id, actor_id, event, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      randomUUID(), taskId, actorId, event, detail, nowMs());
  }
  // Scope new detailed history to the task's workspace at the time of
  // editing. Movement must not disclose former workspace data to its new viewers.
  function taskEditHistory(task, fields, actorId) {
    const workspaceId = fields.workspace_id ?? task.workspace_id;
    if (workspaceId !== task.workspace_id) {
      history(task.id, actorId, 'edited', JSON.stringify({
        workspaceId, changes: [{field: 'workspace'}],
      }));
      return;
    }
    const eligible = ['title','notes','due_date','recurrence','sooner','status','assignment_status','assignee_id','assignee_name','team_id','project_id'];
    const labelValue = (field, value) => {
      if (value == null) return null;
      if (field === 'assignee_id') return userName(value) || null;
      if (field === 'team_id') return get('SELECT name FROM workspace_teams WHERE id = ? AND workspace_id = ?', value, workspaceId)?.name ?? null;
      if (field === 'project_id') return get('SELECT name FROM projects WHERE id = ? AND workspace_id = ?', value, workspaceId)?.name ?? null;
      return value;
    };
    const keys = eligible.filter(k => has(fields,k) && fields[k] !== task[k]);
    // Existing status events remain for compatibility. Add their before/after
    // values in the aggregate entry, including status-only edits.
    if (!keys.length) return;
    const changes = keys.map(field => ({
      field, before: labelValue(field, task[field]), after: labelValue(field, fields[field]),
    }));
    history(task.id, actorId, 'edited', JSON.stringify({workspaceId, changes}));
  }
  // Status transitions keep the legacy completed/reopened events for
  // done-boundary crossings; moves involving in_progress log a 'status'
  // event whose detail is the new status. History is projected to task
  // viewers, so detail never carries private-plan data.
  function statusHistory(taskId, actorId, from, to, cancelReason = null) {
    if (!to || from === to) return;
    if (to === 'done') history(taskId, actorId, 'completed');
    else if ((from === 'done' || from === 'canceled') && to === 'open') history(taskId, actorId, 'reopened');
    else if (to === 'canceled') history(taskId, actorId, 'status', cancelReason ? `canceled: ${cancelReason}` : 'canceled');
    else history(taskId, actorId, 'status', to);
  }
  // Who may change a task's subtasks: its creator, the workspace owner,
  // or the assignee (a team assignee means any team member). Other
  // workspace members see subtasks/reports but cannot edit subtasks.
  function canEditSubtasks(task, ws, userId) {
    return task.creator_id === userId
      || isWsOwner(ws, userId)
      || task.assignee_id === userId
      || (task.assignee_name === 'team' && task.team_id && myTeamIds(userId).has(task.team_id));
  }

  // ---- projection ----------------------------------------------------------
  function taskProjection(row, userId, privatePlan, projectNames, myTeamIdsSet = new Set(), userNames = null, extras = null, visibleTaskIds = null) {
    const creatorName = userNames ? (userNames.get(row.creator_id) ?? null) : userName(row.creator_id);
    const assigneeName = row.assignee_id
      ? (userNames ? (userNames.get(row.assignee_id) ?? null) : userName(row.assignee_id))
      : row.assignee_name;
    const mine = row.assignee_id === userId;
    const teamMine = row.assignee_name === 'team' && row.team_id && myTeamIdsSet.has(row.team_id);
    // Reminders are private planning: only the viewer's own plan counts.
    // The shared task row never carries one (legacy values are migrated
    // to the creator's plan at handler creation).
    const storedReminder = privatePlan?.reminder_at ?? null;
    return {
      id: row.id,
      title: row.title,
      notes: row.notes ?? '',
      ws: row.workspace_id,
      workspaceId: row.workspace_id,
      teamId: row.team_id ?? null,
      project: row.project_id ?? null,
      projectId: row.project_id ?? null,
      projectName: row.project_id ? (projectNames?.get(row.project_id) ?? null) : null,
      assignee: mine ? 'me' : (assigneeName ?? null),
      assigneeId: row.assignee_id ?? null,
      assigneeName: assigneeName ?? null,
      creatorId: row.creator_id,
      creatorName,
      from: row.creator_id === userId ? null : creatorName,
      fromId: row.creator_id,
      inbox: (mine || teamMine) && row.creator_id !== userId && row.assignment_status === 'pending',
      delegated: row.creator_id === userId && Boolean((row.assignee_id && !mine) || row.assignee_name),
      done: row.status === 'done',
      status: row.status,
      cancelReason: row.cancel_reason ?? null,
      canceledAt: row.canceled_at ?? null,
      // «بهتر است زودتر انجام شود»: a task field like status, visible to
      // workspace members; the private plan stays per-user (migration 015).
      sooner: Boolean(row.sooner),
      due: row.due_date ?? null,
      dueDate: row.due_date ?? null,
      planned: privatePlan?.planned_date ?? null,
      plannedEnd: privatePlan?.planned_end_date ?? null,
      plannedStartMin: privatePlan?.planned_start_min ?? null,
      plannedEndMin: privatePlan?.planned_end_min ?? null,
      sourceTaskId: (row.source_task_id && (!visibleTaskIds || visibleTaskIds.has(row.source_task_id)))
        ? row.source_task_id : null,
      reminder: reminderTimeOfDay(storedReminder),
      reminderAt: storedReminder,
      recurrence: projectRecurrence(row.recurrence),
      blockId: privatePlan?.block_id ?? null,
      privateNote: privatePlan?.private_note ?? '',
      assignmentStatus: row.assignment_status,
      // Derived detail extras (read-only twins; sync ignores them):
      // subtask progress counts and the newest visible progress report.
      subtaskProgress: extras?.subtaskProgress ?? {done: 0, total: 0},
      lastReport: extras?.lastReport ?? null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      version: row.version,
    };
  }
  const subtaskProjection = (row, userNames = null) => ({
    id: row.id,
    taskId: row.task_id,
    title: row.title,
    done: Boolean(row.done),
    sortOrder: row.sort_order,
    createdBy: row.created_by,
    createdByName: userNames ? (userNames.get(row.created_by) ?? null) : userName(row.created_by),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
  const reportProjection = (row, userNames = null) => ({
    id: row.id,
    taskId: row.task_id,
    authorId: row.author_id,
    authorName: userNames ? (userNames.get(row.author_id) ?? null) : userName(row.author_id),
    body: row.body,
    createdAt: row.created_at,
  });
  // Subtasks/reports/history for a set of already-authorized task ids.
  // Callers pass only tasks the viewer may see, which is exactly the
  // visibility rule for all three collections (personal = owner-only
  // because only the owner sees the task; shared = workspace members).
  function taskDetailCollections(taskIds, viewerId) {
    if (!taskIds.length) return {subtasks: [], reports: [], taskHistory: [], extras: new Map()};
    const ph = taskIds.map(() => '?').join(',');
    const subtaskRows = all(
      `SELECT * FROM subtasks WHERE task_id IN (${ph}) AND deleted_at IS NULL
       ORDER BY task_id ASC, sort_order ASC, created_at ASC, id ASC`, ...taskIds);
    const reportRows = all(
      `SELECT * FROM task_reports WHERE task_id IN (${ph}) AND deleted_at IS NULL
       ORDER BY created_at DESC, id DESC`, ...taskIds);
    // Newest 200 system events per task: enough for the history tab
    // without letting a long-lived task bloat every state pull.
    const historyRows = all(
      `SELECT id, task_id, actor_id, event, detail, created_at FROM (
         SELECT *, ROW_NUMBER() OVER (
           PARTITION BY task_id ORDER BY created_at DESC, id DESC) AS rn
         FROM task_history WHERE task_id IN (${ph})
           AND (event != 'private_edited' OR actor_id = ?)
           AND (event != 'edited' OR (CASE WHEN json_valid(detail)
                THEN json_extract(detail, '$.workspaceId') END) =
                (SELECT workspace_id FROM tasks WHERE id = task_history.task_id))
       ) WHERE rn <= 200 ORDER BY created_at DESC, id DESC`, ...taskIds, viewerId);
    const names = userNamesMap([
      ...subtaskRows.map(r => r.created_by),
      ...reportRows.map(r => r.author_id),
      ...historyRows.map(r => r.actor_id),
    ]);
    const extras = new Map(taskIds.map(id => [id, {
      subtaskProgress: {done: 0, total: 0}, lastReport: null,
    }]));
    for (const row of subtaskRows) {
      const e = extras.get(row.task_id);
      e.subtaskProgress.total += 1;
      if (row.done) e.subtaskProgress.done += 1;
    }
    for (const row of reportRows) { // newest first: first per task wins
      const e = extras.get(row.task_id);
      if (e && !e.lastReport) e.lastReport = reportProjection(row, names);
    }
    return {
      subtasks: subtaskRows.map(r => subtaskProjection(r, names)),
      reports: reportRows.map(r => reportProjection(r, names)),
      taskHistory: historyRows.map(r => ({
        id: r.id,
        taskId: r.task_id,
        actorId: r.actor_id,
        actorName: r.actor_id ? (names.get(r.actor_id) ?? null) : null,
        event: r.event,
        detail: r.detail,
        createdAt: r.created_at,
      })),
      extras,
    };
  }
  function visibleTaskRows(userId) {
    return all(
      `SELECT t.* FROM tasks t
       JOIN workspaces w ON w.id = t.workspace_id
       LEFT JOIN workspace_memberships wm
         ON wm.workspace_id = w.id AND wm.user_id = ? AND wm.status = 'active'
       WHERE t.deleted_at IS NULL AND (w.owner_user_id = ? OR wm.user_id IS NOT NULL)
       ORDER BY t.created_at ASC, t.id ASC`,
      userId, userId,
    );
  }
  const myTeamIds = userId => new Set(
    all('SELECT team_id FROM workspace_team_members WHERE user_id = ?', userId).map(r => r.team_id),
  );
  function privatePlanMap(userId) {
    return new Map(all('SELECT * FROM private_plans WHERE user_id = ?', userId).map(r => [r.task_id, r]));
  }
  function habitProjection(row, userId, today = tehranToday()) {
    const entries = all(
      'SELECT date, value FROM habit_entries WHERE habit_id = ? AND user_id = ? ORDER BY date ASC',
      row.id, userId,
    );
    const byDate = new Map(entries.map(e => [e.date, e.value]));
    const history = Array.from({length: 7}, (_, i) => {
      const date = addDays(today, i - 6);
      return {date, value: byDate.get(date) ?? 0};
    });
    return {
      id: row.id,
      name: row.name,
      type: row.type,
      unit: row.unit ?? null,
      target: row.target ?? null,
      value: byDate.get(today) ?? 0,
      weeklyTarget: row.weekly_target ?? null,
      // Days in the trailing 7 (including today) meeting the daily target,
      // matching the prototype's weeklyTarget-in-days semantics.
      weeklyDone: history.filter(h => {
        const days = row.weekdays_json ? JSON.parse(row.weekdays_json) : null;
        const dow = (new Date(`${h.date}T00:00:00Z`).getUTCDay() + 1) % 7;
        if (Array.isArray(days) && days.length && !days.includes(dow)) return false;
        return row.target ? h.value >= row.target : h.value > 0;
      }).length,
      weeklySum: history.reduce((sum, h) => sum + h.value, 0),
      monthlyTarget: row.monthly_target ?? null,
      weekdays: row.weekdays_json ? JSON.parse(row.weekdays_json) : null,
      startDate: row.start_date ?? null,
      endDate: row.end_date ?? null,
      reminder: row.reminder_at ?? null,
      archived: Boolean(row.archived),
      sortOrder: row.sort_order ?? 0,
      // Prototype shape: 7 numbers, oldest first, history[6] is today.
      history: history.map(h => h.value),
      entries: history,
    };
  }
  function workspaceProjection(ws, userId) {
    const members = membersOf(ws);
    const memberNames = new Map(members.map(m => [m.id, m.name]));
    const teams = all(
      'SELECT * FROM workspace_teams WHERE workspace_id = ? AND deleted_at IS NULL ORDER BY created_at ASC, id ASC',
      ws.id,
    ).map(team => {
      const memberIds = all('SELECT user_id FROM workspace_team_members WHERE team_id = ? ORDER BY user_id', team.id)
        .map(r => r.user_id)
        .filter(id => memberNames.has(id));
      return {
        id: team.id,
        name: team.name,
        creatorId: team.created_by ?? null,
        members: memberIds,
        memberNames: memberIds.map(id => memberNames.get(id)),
      };
    });
    return {
      id: ws.id,
      name: ws.name,
      kind: ws.kind,
      shared: ws.kind === 'shared',
      color: safeColor(ws.color),
      ownerId: ws.owner_user_id,
      isBase: Boolean(ws.bootstrap_completed),
      members: members.map(m => ({id: m.id, name: m.name, role: m.role, joinedAt: m.joinedAt ?? null})),
      teams,
    };
  }
  function projection(user) {
    const workspaces = accessibleWorkspaces(user.id);
    const wsIds = workspaces.map(w => w.id);
    const placeholders = wsIds.map(() => '?').join(',');
    const projectRows = wsIds.length
      ? all(`SELECT * FROM projects WHERE workspace_id IN (${placeholders}) AND deleted_at IS NULL ORDER BY created_at ASC, id ASC`, ...wsIds)
      : [];
    const projectNames = new Map(projectRows.map(p => [p.id, p.name]));
    const plans = privatePlanMap(user.id);
    const taskRows = visibleTaskRows(user.id);
    const blockRows = all(
      `SELECT b.* FROM time_blocks b
       JOIN workspaces w ON w.id = b.workspace_id
       LEFT JOIN workspace_memberships wm
         ON wm.workspace_id = w.id AND wm.user_id = ? AND wm.status = 'active'
       WHERE b.deleted_at IS NULL
         AND (b.owner_id = ? OR (b.visibility = 'shared' AND (w.owner_user_id = ? OR wm.user_id IS NOT NULL)))
       ORDER BY b.date ASC, b.start_min ASC, b.created_at ASC`,
      user.id, user.id, user.id,
    );
    // A block's task list is the viewer's own private planning: tasks whose
    // private plan (for this viewer) points at the block, plus explicit links
    // on blocks the viewer owns. Other members' planning never shows.
    const visibleTaskIds = new Set(taskRows.map(t => t.id));
    const blockTasks = new Map(blockRows.map(b => [b.id, new Set()]));
    for (const [taskId, plan] of plans) {
      if (plan.block_id && blockTasks.has(plan.block_id) && visibleTaskIds.has(taskId)) {
        blockTasks.get(plan.block_id).add(taskId);
      }
    }
    for (const link of all(
      `SELECT l.task_id, l.block_id FROM task_block_links l
       JOIN time_blocks b ON b.id = l.block_id WHERE b.owner_id = ?`,
      user.id,
    )) {
      if (blockTasks.has(link.block_id) && visibleTaskIds.has(link.task_id)) {
        blockTasks.get(link.block_id).add(link.task_id);
      }
    }
    const today = tehranToday();
    const viewerTeamIds = myTeamIds(user.id);
    const uNames = userNamesMap(taskRows.flatMap(r => [r.creator_id, r.assignee_id]));
    const detail = taskDetailCollections(taskRows.map(r => r.id), user.id);
    return {
      settings: {},
      user: {id: user.id, name: user.display_name ?? user.displayName ?? userName(user.id)},
      version: syncVersion(user.id),
      workspaces: workspaces.map(ws => workspaceProjection(ws, user.id)),
      projects: projectRows.map(p => ({
        id: p.id, name: p.name, ws: p.workspace_id, workspaceId: p.workspace_id,
        color: safeColor(p.color), archived: Boolean(p.archived),
        creatorId: p.created_by ?? null,
      })),
      tasks: taskRows.map(row => taskProjection(
        row, user.id, plans.get(row.id), projectNames, viewerTeamIds, uNames, detail.extras.get(row.id), visibleTaskIds)),
      subtasks: detail.subtasks,
      reports: detail.reports,
      taskHistory: detail.taskHistory,
      dailyNotes: visibleDailyNoteRows(user.id).map(dailyNoteProjection),
      blocks: blockRows.map(b => ({
        id: b.id,
        title: b.title,
        ws: b.workspace_id,
        workspaceId: b.workspace_id,
        project: b.project_id ?? null,
        projectId: b.project_id ?? null,
        date: b.date ?? null,
        start: b.start_min,
        end: b.end_min,
        startMin: b.start_min,
        endMin: b.end_min,
        startTime: minutesToTime(b.start_min),
        endTime: minutesToTime(b.end_min),
        recurrence: projectRecurrence(b.recurrence),
        weekdays: b.weekdays_json ? JSON.parse(b.weekdays_json) : null,
        visibility: b.visibility,
        ownerId: b.owner_id,
        tasks: [...(blockTasks.get(b.id) ?? [])],
      })),
      habits: all(
        'SELECT * FROM habits WHERE user_id = ? AND deleted_at IS NULL ORDER BY sort_order ASC, created_at ASC, id ASC',
        user.id,
      ).map(row => habitProjection(row, user.id, today)),
    };
  }
  function singleTaskProjection(taskId, userId) {
    const row = get('SELECT * FROM tasks WHERE id = ?', taskId);
    if (!row) return null;
    const plan = get('SELECT * FROM private_plans WHERE task_id = ? AND user_id = ?', taskId, userId);
    const projectNames = projectNamesForWorkspaces([row.workspace_id]);
    const uNames = userNamesMap([row.creator_id, row.assignee_id]);
    const detail = taskDetailCollections([row.id], userId);
    const visibleIds = new Set(visibleTaskRows(userId).map(t => t.id));
    return taskProjection(row, userId, plan, projectNames, myTeamIds(userId), uNames, detail.extras.get(row.id), visibleIds);
  }

  // ---- shared input resolution ---------------------------------------------
  // Resolve project ref (id or name) inside a workspace. A bare name that
  // does not exist yet auto-creates the project (prototype state stores
  // project names); an unknown server-style id resolves to null.
  function resolveProject(op, ref, ws, user, {autoCreate = true, syncCtx = null, warnId = null} = {}) {
    if (ref === null || ref === undefined || ref === '') return null;
    if (typeof ref !== 'string' || ref.length > 200) {
      if (!syncCtx) throw bad('invalid_project');
      warn(syncCtx, 'project_missing', warnId, 'پروژهٔ این کار پیدا نشد و از کار جدا شد.');
      return null;
    }
    const candidates = [ref, mapClientId(`project:${ws.id}`, ref)];
    for (const id of candidates) {
      const row = get('SELECT * FROM projects WHERE id = ?', id);
      if (row) {
        if (row.deleted_at) {
          warn(syncCtx, 'project_missing', warnId, 'پروژهٔ این کار حذف شده بود و از کار جدا شد.');
          return null;
        }
        if (row.workspace_id !== ws.id) {
          if (!syncCtx) throw bad('invalid_project');
          warn(syncCtx, 'project_missing', warnId, 'پروژهٔ این کار در فضای دیگری است و از کار جدا شد.');
          return null;
        }
        return row;
      }
    }
    if (SEED_PROJECT_IDS.has(ref)) {
      // Anti-resurrection: a seed id with no server project behind it
      // never auto-creates a default project.
      warn(syncCtx, 'seed_project_skipped', warnId, 'پروژهٔ پیش‌فرض قدیمی دوباره ساخته نشد.');
      return null;
    }
    const byName = get(
      'SELECT * FROM projects WHERE workspace_id = ? AND name = ? AND deleted_at IS NULL ORDER BY archived ASC, created_at ASC',
      ws.id, ref,
    );
    if (byName) return byName;
    if (!autoCreate || UUID_RE.test(ref) || ref.startsWith('v5:')) {
      warn(syncCtx, 'project_missing', warnId, 'پروژهٔ این کار پیدا نشد و از کار جدا شد.');
      return null;
    }
    const now = nowMs();
    const id = mapClientId(`project:${ws.id}`, ref);
    run(
      'INSERT INTO projects (id, workspace_id, name, color, archived, created_by, created_at, updated_at) VALUES (?, ?, ?, NULL, 0, ?, ?, ?)',
      id, ws.id, cleanName(ref, 'invalid_project', syncCtx, warnId), user.id, now, now,
    );
    markChanged(op, ws);
    return get('SELECT * FROM projects WHERE id = ?', id);
  }
  function resolveTeam(ref, ws, {syncCtx = null, warnId = null} = {}) {
    if (ref === null || ref === undefined || ref === '') return null;
    const missing = () => {
      if (!syncCtx) throw bad('invalid_team');
      warn(syncCtx, 'team_missing', warnId, 'تیم این کار پیدا نشد و از کار جدا شد.');
      return null;
    };
    if (typeof ref !== 'string' || ref.length > 200) return missing();
    for (const id of [ref, mapClientId(`team:${ws.id}`, ref)]) {
      const row = get('SELECT * FROM workspace_teams WHERE id = ?', id);
      if (row) {
        if (row.deleted_at || row.workspace_id !== ws.id) return missing();
        return row;
      }
    }
    const byName = get(
      'SELECT * FROM workspace_teams WHERE workspace_id = ? AND name = ? AND deleted_at IS NULL ORDER BY created_at ASC',
      ws.id, ref,
    );
    if (byName) return byName;
    return missing();
  }
  // Returns {assigneeId, assigneeName}. Precedence: assignee ('me' /
  // 'team' / member name / null) wins over stale assigneeId/assigneeName
  // twins whenever present; long fields alone (granular API) still work.
  // Unresolved names in a personal workspace are kept as assignee_name
  // (delegated to someone outside). In sync, a revoked/non-member
  // assignee is sanitized to the creator instead of wedging the sync;
  // granular routes stay strict.
  function resolveAssignee(input, ws, user, existing = null, teamId = null, {syncCtx = null, warnId = null} = {}) {
    const hasShort = has(input, 'assignee') && input.assignee !== undefined;
    const hasId = has(input, 'assigneeId') && input.assigneeId !== undefined;
    const hasLongName = has(input, 'assigneeName') && input.assigneeName !== undefined;
    if (!hasShort && !hasId && !hasLongName) {
      if (existing) return {assigneeId: existing.assignee_id, assigneeName: existing.assignee_name};
      return ws.kind === 'personal'
        ? {assigneeId: user.id, assigneeName: null}
        : {assigneeId: null, assigneeName: null};
    }
    const members = membersOf(ws);
    const sanitize = (type = 'assignee_sanitized', message = null) => {
      if (!syncCtx) throw bad(type === 'assignee_ambiguous' ? 'ambiguous_assignee' : 'invalid_assignee');
      warn(syncCtx, type, warnId, message ||
        'مسئول این کار دیگر عضو این فضا نیست؛ کار به سازنده‌اش برگشت.');
      return {assigneeId: existing?.creator_id ?? user.id, assigneeName: null};
    };
    const ambiguous = () => sanitize('assignee_ambiguous',
      'چند عضو این فضا هم‌نام‌اند و مسئول کار از روی نام قابل تشخیص نیست؛ کار به سازنده‌اش برگشت. مسئول را دوباره انتخاب کنید.');
    if (!hasShort && hasId && (input.assigneeId || !hasLongName || !input.assigneeName)) {
      if (!input.assigneeId) return {assigneeId: null, assigneeName: null};
      const member = members.find(m => m.id === input.assigneeId);
      if (!member) return sanitize();
      return {assigneeId: member.id, assigneeName: null};
    }
    const rawName = hasShort ? input.assignee : input.assigneeName;
    if (rawName !== null && typeof rawName !== 'string') return sanitize();
    if (typeof rawName === 'string' && rawName.trim().length > 120) return sanitize();
    const name = cleanString(rawName, {max: 120, error: 'invalid_assignee'});
    if (!name) return {assigneeId: null, assigneeName: null};
    if (name === 'me') {
      return {assigneeId: user.id, assigneeName: null};
    }
    if (name === (user.display_name ?? user.displayName)) {
      // Own display name means self only when it is unique in the
      // workspace; with a same-name member it is ambiguous, never a guess.
      const sameName = members.filter(m => m.name === name);
      if (sameName.length > 1) return ambiguous();
      return {assigneeId: user.id, assigneeName: null};
    }
    if (name === 'team') {
      // Whole-team assignment requires an actual team; direct member
      // assignment does not.
      if (!teamId) return sanitize();
      return {assigneeId: null, assigneeName: 'team'};
    }
    const matches = members.filter(m => m.name === name);
    if (matches.length > 1) return ambiguous();
    if (matches.length === 1) return {assigneeId: matches[0].id, assigneeName: null};
    if (existing && existing.assignee_name === name && !existing.assignee_id) {
      // Already-stored external assignee name: keep server value.
      return {assigneeId: existing.assignee_id, assigneeName: existing.assignee_name};
    }
    if (ws.kind === 'shared') return sanitize();
    return {assigneeId: null, assigneeName: name};
  }
  function resolveBlockRef(ref, user) {
    if (ref === null || ref === undefined || ref === '') return null;
    if (typeof ref !== 'string' || ref.length > 200) throw bad('invalid_block');
    // Blocks are owner-scoped in id mapping; also try the raw id (shared blocks).
    const row = get('SELECT * FROM time_blocks WHERE id = ? AND deleted_at IS NULL', ref)
      || get('SELECT * FROM time_blocks WHERE id = ? AND deleted_at IS NULL', mapClientId(`block:${user.id}`, ref));
    if (!row) return null;
    const ws = workspaceById(row.workspace_id);
    if (row.owner_id !== user.id && !(row.visibility === 'shared' && canAccess(ws, user.id))) return null;
    return row;
  }
  // Resolve a reminder input against the stored private-plan value.
  // Projection sends reminder 'HH:MM' + reminderAt (full stored value);
  // an untouched round-trip must reproduce the stored value exactly, so
  // a time-of-day that still matches the stored reminder (or a reminderAt
  // matching it) never re-dates. Editing only the time keeps the stored
  // date context (unless planned was changed in the same payload).
  // reminder:null clears, except a date-only reminderAt (whose projected
  // reminder is null) is preserved. reminderAt alone (granular) works.
  function resolveReminderInput(input, existing, planned, plannedChanged, dueDate) {
    const stored = existing?.reminder_at ?? null;
    const hasShort = has(input, 'reminder') && input.reminder !== undefined;
    const hasLong = has(input, 'reminderAt') && input.reminderAt !== undefined;
    if (!hasShort && !hasLong) return stored;
    if (!hasShort) {
      if (!input.reminderAt) return null;
      const cleaned = cleanReminder(input.reminderAt, planned || dueDate || tehranToday());
      if (sameReminder(cleaned, stored)) return stored;
      // Preserve a valid client datetime string verbatim for stability.
      return typeof input.reminderAt === 'string'
        && reminderToMs(input.reminderAt.trim()) === reminderToMs(cleaned)
        ? input.reminderAt.trim() : cleaned;
    }
    if (!input.reminder) {
      if (hasLong && isValidDate(input.reminderAt)) {
        return sameReminder(input.reminderAt, stored) ? stored : input.reminderAt;
      }
      return null;
    }
    const time = reminderTimeInput(input.reminder);
    if (time) {
      // Time-only input whose date context (planned) was edited in the
      // same payload, with no full reminderAt twin: follow the new date.
      if (plannedChanged && planned && reminderDatePart(stored) !== planned
        && (!hasLong || !input.reminderAt || sameReminder(input.reminderAt, stored))) {
        // Planned date moved and the reminder time is untouched (the
        // reminderAt twin, if present, is just the stale stored value):
        // the reminder follows the task to its new day.
        return `${planned}T${time}:00+03:30`;
      }
      if (stored && reminderTimeOfDay(stored) === time
        && (!hasLong || !input.reminderAt || sameReminder(input.reminderAt, stored)
          || reminderTimeOfDay(input.reminderAt) === time)) {
        // Untouched time (reminderAt absent/stale-but-same-time/matching):
        // keep the full stored datetime. A reminderAt carrying a
        // different date with the same time is a date edit, handled below
        // only when it does not match the stored value.
        if (!hasLong || !input.reminderAt || sameReminder(input.reminderAt, stored)) return stored;
      }
      if (hasLong && input.reminderAt && reminderTimeOfDay(input.reminderAt) === time
        && !sameReminder(input.reminderAt, stored)) {
        const cleaned = cleanReminder(input.reminderAt);
        if (sameReminder(cleaned, stored)) return stored;
        return typeof input.reminderAt === 'string'
          && reminderToMs(input.reminderAt.trim()) === reminderToMs(cleaned)
          ? input.reminderAt.trim() : cleaned;
      }
      if (stored && reminderTimeOfDay(stored) === time && !plannedChanged) return stored;
      const dateContext = (plannedChanged && planned) || reminderDatePart(stored)
        || planned || dueDate || tehranToday();
      return `${dateContext}T${time}:00+03:30`;
    }
    const cleaned = cleanReminder(input.reminder, planned || dueDate || tehranToday());
    if (sameReminder(cleaned, stored)) return stored;
    return typeof input.reminder === 'string'
      && reminderToMs(input.reminder.trim()) === reminderToMs(cleaned)
      ? input.reminder.trim() : cleaned;
  }
  // Write the caller's private fields for a task. Only keys present in input
  // are touched; explicit null clears.
  function resolveSourceTaskId(rawRef, taskRow, user, ws, {taskIdByClientRef = null, syncCtx = null} = {}) {
    if (rawRef === null || rawRef === '') return null;
    if (typeof rawRef !== 'string' || rawRef.length > 200) {
      if (!syncCtx) throw bad('invalid_source_task');
      warn(syncCtx, 'source_task_invalid', taskRow.id, 'پیوند به کار مبنا معتبر نبود و نادیده گرفته شد.');
      return taskRow.source_task_id ?? null;
    }
    const mapped = taskIdByClientRef?.get(rawRef);
    const source = mapped
      ? get('SELECT * FROM tasks WHERE id = ?', mapped)
      : findExisting('tasks', rawRef, [`task:${ws.id}`]);
    if (!source || source.deleted_at) {
      if (!syncCtx) throw bad('source_task_not_found');
      warn(syncCtx, 'source_task_missing', taskRow.id, 'کار مبنا پیدا نشد یا حذف شده است.');
      return taskRow.source_task_id ?? null;
    }
    if (source.id === taskRow.id) {
      if (!syncCtx) throw bad('source_task_self');
      warn(syncCtx, 'source_task_self', taskRow.id, 'یک کار نمی‌تواند کار پیروی خودش باشد.');
      return taskRow.source_task_id ?? null;
    }
    if (source.workspace_id !== ws.id) {
      if (!syncCtx) throw bad('source_task_cross_workspace');
      warn(syncCtx, 'source_task_cross_workspace', taskRow.id, 'کار پیرو فقط می‌تواند در همان فضای کاری کار مبنا باشد.');
      return taskRow.source_task_id ?? null;
    }
    const srcWs = workspaceById(source.workspace_id);
    if (!canAccess(srcWs, user.id)) {
      if (!syncCtx) throw forbidden('unauthorized_task');
      return taskRow.source_task_id ?? null;
    }
    // Bounded cycle check (up to 64 hops)
    let cur = source.source_task_id;
    let hops = 0;
    while (cur && hops < 64) {
      if (cur === taskRow.id) {
        if (!syncCtx) throw bad('source_task_cycle');
        warn(syncCtx, 'source_task_cycle', taskRow.id, 'پیوند چرخه‌ای بین کارهای پیرو مجاز نیست.');
        return taskRow.source_task_id ?? null;
      }
      const next = get('SELECT source_task_id FROM tasks WHERE id = ?', cur);
      cur = next?.source_task_id ?? null;
      hops += 1;
    }
    return source.id;
  }
  function writePrivatePlan(op, taskId, input, user, {dueDate = null, syncCtx = null, audit = true} = {}) {
    const keys = [
      'planned', 'plannedDate', 'plannedEnd', 'plannedEndDate',
      'plannedStartMin', 'plannedStart', 'plannedEndMin', 'plannedEndTime',
      'reminder', 'reminderAt', 'privateNote', 'blockId',
    ];
    if (!keys.some(k => has(input, k) && input[k] !== undefined)) return;
    const existing = get('SELECT * FROM private_plans WHERE task_id = ? AND user_id = ?', taskId, user.id);
    const planned = hasAlias(input, 'planned', 'plannedDate')
      ? cleanDate(pickAlias(input, 'planned', 'plannedDate'), 'invalid_planned_date')
      : (existing?.planned_date ?? null);
    let plannedEnd = hasAlias(input, 'plannedEnd', 'plannedEndDate')
      ? cleanDate(pickAlias(input, 'plannedEnd', 'plannedEndDate'), 'invalid_planned_end_date')
      : (existing?.planned_end_date ?? null);
    let startMin = hasAlias(input, 'plannedStartMin', 'plannedStart')
      ? cleanPlanMin(pickAlias(input, 'plannedStartMin', 'plannedStart'), 'invalid_planned_start')
      : (existing?.planned_start_min ?? null);
    let endMin = hasAlias(input, 'plannedEndMin', 'plannedEndTime')
      ? cleanPlanMin(pickAlias(input, 'plannedEndMin', 'plannedEndTime'), 'invalid_planned_end')
      : (existing?.planned_end_min ?? null);
    // Validate the combined execution window atomically.
    try {
      validatePrivatePlanWindow(planned, plannedEnd, startMin, endMin);
    } catch (err) {
      if (!syncCtx || !(err instanceof HttpError)) throw err;
      warn(syncCtx, err.code || 'invalid_plan_window', input.id ?? taskId,
        'بازهٔ تاریخ یا ساعت انجام این کار معتبر نبود و مقدار قبلی حفظ شد.');
      plannedEnd = existing?.planned_end_date ?? null;
      startMin = existing?.planned_start_min ?? null;
      endMin = existing?.planned_end_min ?? null;
    }
    const plannedChanged = hasAlias(input, 'planned', 'plannedDate')
      && planned !== (existing?.planned_date ?? null);
    let reminder;
    try {
      reminder = resolveReminderInput(input, existing, planned, plannedChanged, dueDate);
    } catch (err) {
      if (!syncCtx || !(err instanceof HttpError)) throw err;
      warn(syncCtx, 'invalid_reminder', input.id ?? taskId,
        'یادآور این کار معتبر نبود و مقدار قبلی حفظ شد.');
      reminder = existing?.reminder_at ?? null;
    }
    const privateNote = has(input, 'privateNote')
      ? cleanString(input.privateNote, {
        max: 5000, error: 'invalid_private_note', syncCtx, warnId: input.id ?? taskId, label: 'یادداشت خصوصی',
      })
      : (existing?.private_note ?? null);
    let blockId = existing?.block_id ?? null;
    if (has(input, 'blockId')) {
      try {
        const block = resolveBlockRef(input.blockId, user);
        blockId = block?.id ?? null;
        if (input.blockId && !block) {
          warn(syncCtx, 'block_missing', input.id ?? taskId,
            'بلوک این کار پیدا نشد و پیوندش برداشته شد.');
        }
      } catch (err) {
        if (!syncCtx || !(err instanceof HttpError)) throw err;
        warn(syncCtx, 'block_missing', input.id ?? taskId,
          'بلوک این کار پیدا نشد و پیوندش برداشته شد.');
        blockId = null;
      }
    }
    const now = nowMs();
    if (!existing) {
      if (planned === null && plannedEnd === null && startMin === null && endMin === null
        && reminder === null && privateNote === null && blockId === null) return;
      run(
        `INSERT INTO private_plans (task_id, user_id, planned_date, planned_end_date,
          planned_start_min, planned_end_min, reminder_at, private_note, block_id, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        taskId, user.id, planned, plannedEnd, startMin, endMin, reminder, privateNote, blockId, now,
      );
      markChanged(op);
    } else if (
      existing.planned_date !== planned
      || (existing.planned_end_date ?? null) !== plannedEnd
      || (existing.planned_start_min ?? null) !== startMin
      || (existing.planned_end_min ?? null) !== endMin
      || existing.reminder_at !== reminder
      || existing.private_note !== privateNote
      || existing.block_id !== blockId
    ) {
      run(
        `UPDATE private_plans SET planned_date = ?, planned_end_date = ?, planned_start_min = ?,
          planned_end_min = ?, reminder_at = ?, private_note = ?, block_id = ?, updated_at = ?
         WHERE task_id = ? AND user_id = ?`,
        planned, plannedEnd, startMin, endMin, reminder, privateNote, blockId, now, taskId, user.id,
      );
      markChanged(op);
    }
    const privateFields = {
      planned_date: planned, planned_end_date: plannedEnd,
      planned_start_min: startMin, planned_end_min: endMin,
      reminder_at: reminder, private_note: privateNote, block_id: blockId,
    };
    const privateChanges = Object.keys(privateFields).filter(k => (existing?.[k] ?? null) !== privateFields[k]);
    if (audit && privateChanges.length) history(taskId, user.id, 'private_edited', JSON.stringify(privateChanges));
    // Explicit link rows only for blocks the caller owns; a shared block
    // owned by someone else is referenced solely via the private plan, so
    // the caller's planning stays invisible to the block owner.
    if (has(input, 'blockId')) {
      // task.blockId is authoritative and singular: switching blocks (or
      // unlinking, or moving to a shared block owned by someone else)
      // removes the caller's explicit links to every other own block, so
      // the projection never shows the task under two blocks.
      const block = blockId ? get('SELECT * FROM time_blocks WHERE id = ?', blockId) : null;
      const ownTarget = block && block.owner_id === user.id ? blockId : null;
      const stale = run(
        `DELETE FROM task_block_links WHERE task_id = ?
         AND block_id IN (SELECT id FROM time_blocks WHERE owner_id = ?)
         AND block_id IS NOT ?`,
        taskId, user.id, ownTarget,
      );
      if (stale.changes) markChanged(op);
      if (ownTarget) {
        const before = get('SELECT 1 AS x FROM task_block_links WHERE task_id = ? AND block_id = ?', taskId, blockId);
        run('INSERT OR IGNORE INTO task_block_links (task_id, block_id) VALUES (?, ?)', taskId, blockId);
        if (!before) markChanged(op);
      }
    }
  }

  // ---- entity input normalization ------------------------------------------
  function findExisting(table, clientId, scopes = []) {
    if (!clientId) return null;
    // A moved task retains its original deterministic ID. Its actual
    // workspace (not the historical ID prefix) controls lookup, but only
    // when the caller supplied that exact workspace scope.
    if (table === 'tasks' && clientId.startsWith('v5:task:')) {
      const exact = get('SELECT * FROM tasks WHERE id = ?', clientId);
      if (exact && scopes.includes('task:' + exact.workspace_id)) return exact;
    }
    // Foreign deterministic ids never resolve to the raw row: only the
    // caller's own scoped mapping is considered (see serverIdFor).
    const rawAllowed = !clientId.startsWith('v5:')
      || scopes.some(scope => isScopedV5Id(scope, clientId));
    const candidates = [
      ...(rawAllowed ? [clientId] : []),
      ...scopes.map(scope => mapClientId(scope, clientId)),
    ];
    for (const id of candidates) {
      const row = get(`SELECT * FROM ${table} WHERE id = ?`, id);
      if (row) return row;
    }
    return null;
  }
  // Permanently purged trash ids stay dead: stale sync copies must
  // never resurrect them (migration 014, mirroring deleted_workspaces).
  function isPurgedId(id) {
    return Boolean(id) && Boolean(get('SELECT 1 AS x FROM purged_entities WHERE id = ?', id));
  }
  function normalizeTaskFields(op, input, ws, user, existing = null, {syncCtx = null} = {}) {
    const warnId = input.id ?? existing?.id ?? null;
    const title = has(input, 'title') || !existing
      ? cleanTitle(input.title, 'invalid_title', syncCtx, warnId) : existing.title;
    const notes = has(input, 'notes')
      ? (cleanString(input.notes, {
        max: 10000, error: 'invalid_notes', syncCtx, warnId, label: 'توضیحات',
      }) ?? '')
      : (existing?.notes ?? '');
    let projectId = existing?.project_id ?? null;
    if (hasAlias(input, 'project', 'projectId')) {
      projectId = resolveProject(op, pickAlias(input, 'project', 'projectId'), ws, user,
        {syncCtx, warnId})?.id ?? null;
    }
    let teamId = existing?.team_id ?? null;
    if (hasAlias(input, 'teamId', 'team')) {
      teamId = resolveTeam(pickAlias(input, 'teamId', 'team'), ws, {syncCtx, warnId})?.id ?? null;
    }
    const assignee = resolveAssignee(input, ws, user, existing, teamId, {syncCtx, warnId});
    const dueDate = hasAlias(input, 'due', 'dueDate')
      ? cleanDate(pickAlias(input, 'due', 'dueDate'), 'invalid_due_date')
      : (existing?.due_date ?? null);
    const recurrence = has(input, 'recurrence')
      ? cleanRecurrence(input.recurrence)
      : (existing?.recurrence ?? null);
    // Status (open|in_progress|done|canceled) with the boolean `done` twin.
    // A consistent pair from a current client is taken as-is. A stale
    // client sends only `done`: true completes, false reopens a done
    // task but never clears in_progress or canceled it cannot represent.
    // When the pair contradicts on done-ness, the short edited field wins.
    let status = existing?.status ?? 'open';
    const preserveNonDone = status === 'in_progress' || status === 'canceled';
    const hasDone = has(input, 'done') && input.done !== undefined;
    if (hasDone && typeof input.done !== 'boolean') throw bad('invalid_done');
    if (has(input, 'status') && input.status !== undefined) {
      if (!TASK_STATUSES.includes(input.status)) {
        if (!syncCtx) throw bad('invalid_status');
        warn(syncCtx, 'invalid_status', warnId,
          'وضعیت این کار معتبر نبود و مقدار قبلی حفظ شد.');
        if (hasDone) status = input.done ? 'done' : (preserveNonDone ? status : 'open');
      } else if (hasDone && input.done && input.status !== 'done') {
        status = 'done';
      } else if (hasDone && !input.done && input.status === 'done') {
        status = 'open';
      } else {
        status = input.status;
      }
    } else if (hasDone) {
      status = input.done ? 'done' : (preserveNonDone ? status : 'open');
    }
    const hasCancelReason = hasAlias(input, 'cancelReason', 'cancel_reason');
    let cancelReason = null;
    let canceledAt = null;
    if (status === 'canceled') {
      cancelReason = hasCancelReason
        ? cleanCancelReason(pickAlias(input, 'cancelReason', 'cancel_reason'))
        : (existing?.cancel_reason ?? null);
      canceledAt = existing?.status === 'canceled' && existing?.canceled_at
        ? existing.canceled_at
        : nowMs();
    }
    // Assignment status: a changed assignee resets it (pending for anyone
    // other than the creator/the caller, none for creator/me/unassigned),
    // regardless of a stale client assignmentStatus twin. With an
    // unchanged assignee, only the assignee (or a team member) may move
    // it via sync; the creator's stale copy cannot revert an acceptance.
    const creatorId = existing?.creator_id ?? user.id;
    const identityChanged = !existing
      || assignee.assigneeId !== existing.assignee_id
      || assignee.assigneeName !== existing.assignee_name;
    let assignmentStatus;
    if (identityChanged) {
      assignmentStatus = assignee.assigneeName
        || (assignee.assigneeId && assignee.assigneeId !== creatorId && assignee.assigneeId !== user.id)
        ? 'pending' : 'none';
    } else if (has(input, 'assignmentStatus') && input.assignmentStatus !== undefined) {
      if (!ASSIGNMENT_STATUSES.includes(input.assignmentStatus)) {
        if (!syncCtx) throw bad('invalid_assignment_status');
        warn(syncCtx, 'invalid_assignment_status', warnId,
          'وضعیت واگذاری این کار معتبر نبود و مقدار قبلی حفظ شد.');
        assignmentStatus = existing.assignment_status;
      } else if (syncCtx
        && assignee.assigneeId !== user.id
        && !(assignee.assigneeName === 'team' && teamId && myTeamIds(user.id).has(teamId))) {
        assignmentStatus = existing.assignment_status;
      } else {
        assignmentStatus = input.assignmentStatus;
      }
    } else {
      assignmentStatus = existing.assignment_status;
    }
    // sooner flag: absence (stale client) preserves the stored value;
    // a present non-boolean is invalid, mirroring `archived` on projects.
    let sooner = existing?.sooner ?? 0;
    if (has(input, 'sooner') && input.sooner !== undefined) {
      if (typeof input.sooner !== 'boolean') throw bad('invalid_sooner');
      sooner = input.sooner ? 1 : 0;
    }
    return {
      workspace_id: ws.id,
      project_id: projectId,
      team_id: teamId,
      title,
      notes,
      assignee_id: assignee.assigneeId,
      assignee_name: assignee.assigneeName,
      due_date: dueDate,
      recurrence,
      status,
      cancel_reason: cancelReason,
      canceled_at: canceledAt,
      sooner,
      assignment_status: assignmentStatus,
    };
  }
  function upsertHabitEntry(op, habit, userId, date, value, {skipZeroCreate = false} = {}) {
    if (!isValidDate(date)) throw bad('invalid_entry_date');
    const cleanValue = cleanNumber(value, {min: 0, error: 'invalid_entry_value'});
    if (cleanValue === null) throw bad('invalid_entry_value');
    const existing = get('SELECT * FROM habit_entries WHERE habit_id = ? AND date = ?', habit.id, date);
    const now = nowMs();
    if (!existing) {
      if (skipZeroCreate && cleanValue === 0) return false;
      run(
        'INSERT INTO habit_entries (id, habit_id, user_id, date, value, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        randomUUID(), habit.id, userId, date, cleanValue, now, now,
      );
      markChanged(op);
      return true;
    }
    if (existing.value !== cleanValue) {
      run('UPDATE habit_entries SET value = ?, updated_at = ? WHERE id = ?', cleanValue, now, existing.id);
      markChanged(op);
      return true;
    }
    return false;
  }
  function normalizeHabitFields(input, existing = null, {syncCtx = null} = {}) {
    const pick = (key, col, fallback = null) => (has(input, key) ? input[key] : (existing?.[col] ?? fallback));
    const name = has(input, 'name') || !existing
      ? cleanName(input.name, 'invalid_habit_name', syncCtx, input.id ?? existing?.id ?? null)
      : existing.name;
    const type = cleanString(pick('type', 'type', 'count'), {max: 32, error: 'invalid_habit_type'}) ?? 'count';
    const unit = cleanString(pick('unit', 'unit'), {max: 32, error: 'invalid_habit_unit'});
    const target = cleanNumber(pick('target', 'target'), {min: 0, error: 'invalid_habit_target'});
    const weeklyTarget = cleanNumber(
      has(input, 'weeklyTarget') ? input.weeklyTarget : (existing?.weekly_target ?? null),
      {min: 0, error: 'invalid_habit_target'},
    );
    const monthlyTarget = cleanNumber(
      has(input, 'monthlyTarget') ? input.monthlyTarget : (existing?.monthly_target ?? null),
      {min: 0, error: 'invalid_habit_target'},
    );
    const weekdays = has(input, 'weekdays')
      ? cleanWeekdays(input.weekdays)
      : (existing?.weekdays_json ? JSON.parse(existing.weekdays_json) : null);
    const startDate = has(input, 'startDate') ? cleanDate(input.startDate) : (existing?.start_date ?? null);
    const endDate = has(input, 'endDate') ? cleanDate(input.endDate) : (existing?.end_date ?? null);
    if (startDate && endDate && endDate < startDate) throw bad('invalid_habit_dates');
    let reminder = existing?.reminder_at ?? null;
    if (has(input, 'reminder')) {
      try {
        const cleaned = cleanReminder(input.reminder);
        reminder = sameReminder(cleaned, reminder) ? reminder : cleaned;
      } catch (err) {
        if (!syncCtx || !(err instanceof HttpError)) throw err;
        warn(syncCtx, 'invalid_reminder', input.id ?? existing?.id ?? null,
          'یادآور این عادت معتبر نبود و مقدار قبلی حفظ شد.');
      }
    }
    let archived = existing?.archived ?? 0;
    if (has(input, 'archived')) {
      if (typeof input.archived !== 'boolean') throw bad('invalid_archived');
      archived = input.archived ? 1 : 0;
    }
    const sortOrder = has(input, 'sortOrder')
      ? Math.trunc(cleanNumber(input.sortOrder, {error: 'invalid_sort_order'}) ?? 0)
      : (existing?.sort_order ?? 0);
    return {
      name,
      type,
      unit,
      target,
      sort_order: sortOrder,
      weekly_target: weeklyTarget,
      monthly_target: monthlyTarget,
      weekdays_json: weekdays ? JSON.stringify(weekdays) : null,
      start_date: startDate,
      end_date: endDate,
      reminder_at: reminder,
      archived,
    };
  }
  function upsertTeam(op, ws, input, user, {sync = false, syncCtx = null} = {}) {
    if (!input || typeof input !== 'object') throw bad('invalid_team');
    if (ws.kind === 'personal') throw bad('teams_require_shared_workspace');
    const name = cleanName(input.name, 'invalid_team_name', syncCtx, input.id ?? null);
    const clientId = cleanId(input.id);
    let team = findExisting('workspace_teams', clientId, [`team:${ws.id}`]);
    if (team && team.workspace_id !== ws.id) throw forbidden('unauthorized_workspace');
    const canManageTeam = t => Boolean(t) && (isWsOwner(ws, user.id) || t.created_by === user.id);
    if (team && team.deleted_at) {
      if (!canManageTeam(team)) {
        if (sync) return team; // stale copy of a deleted team: ignore
        throw forbidden('unauthorized_team');
      }
      team = null; // resurrect below under a fresh check
    }
    const now = nowMs();
    let created = false;
    if (!team) {
      const id = serverIdFor(`team:${ws.id}`, clientId);
      const clash = get('SELECT * FROM workspace_teams WHERE id = ?', id);
      if (clash && clash.workspace_id !== ws.id) throw forbidden('unauthorized_workspace');
      if (clash) {
        if (!canManageTeam(clash)) {
          if (sync) return clash;
          throw forbidden('unauthorized_team');
        }
        run('UPDATE workspace_teams SET name = ?, deleted_at = NULL WHERE id = ?', name, id);
        team = get('SELECT * FROM workspace_teams WHERE id = ?', id);
      } else {
        run('INSERT INTO workspace_teams (id, workspace_id, name, created_by, created_at) VALUES (?, ?, ?, ?, ?)',
          id, ws.id, name, user.id, now);
        team = get('SELECT * FROM workspace_teams WHERE id = ?', id);
      }
      created = true;
      markChanged(op, ws);
    } else if (team.name !== name) {
      if (!canManageTeam(team)) {
        if (!sync) throw forbidden('unauthorized_team');
        // stale member copy: keep server name, ignore silently
      } else {
        run('UPDATE workspace_teams SET name = ? WHERE id = ?', name, team.id);
        team = {...team, name};
        markChanged(op, ws);
      }
    }
    // Membership replacement only by workspace owner / team creator (or on
    // creation); other members' sync payloads cannot reshuffle teams.
    // A present members list is authoritative (removals work); the stale
    // memberNames twin is never unioned in. memberNames alone is used
    // only when members is absent.
    const wantsMembers = Array.isArray(input.members) || Array.isArray(input.memberNames);
    if (wantsMembers) {
      const members = membersOf(ws);
      const wanted = new Set();
      const addRef = ref => {
        // ID first, then unique name; an ambiguous name is dropped with a
        // warning rather than guessing which same-name member was meant.
        const byId = members.find(m => m.id === ref);
        if (byId) { wanted.add(byId.id); return; }
        const byName = members.filter(m => m.name === ref);
        if (byName.length === 1) wanted.add(byName[0].id);
        else if (byName.length > 1) warn(syncCtx, 'team_member_ambiguous', team.id,
          'چند عضو این فضا هم‌نام‌اند؛ عضو هم‌نام از تیم حذف شد تا اشتباهی اضافه نشود.');
        else warn(syncCtx, 'team_member_missing', team.id,
          'یکی از اعضای تیم دیگر عضو این فضا نیست و از تیم حذف شد.');
      };
      if (Array.isArray(input.members)) {
        for (const entry of input.members) {
          addRef(typeof entry === 'string' ? entry : (entry?.id ?? entry?.name));
        }
      } else {
        for (const ref of input.memberNames) addRef(ref);
      }
      const current = new Set(all('SELECT user_id FROM workspace_team_members WHERE team_id = ?', team.id).map(r => r.user_id));
      const same = current.size === wanted.size && [...wanted].every(id => current.has(id));
      if (!same) {
        if (!created && !canManageTeam(team)) {
          if (!sync) throw forbidden('unauthorized_team');
          return team; // stale member copy: keep server membership
        }
        run('DELETE FROM workspace_team_members WHERE team_id = ?', team.id);
        for (const id of wanted) {
          run('INSERT INTO workspace_team_members (team_id, user_id) VALUES (?, ?)', team.id, id);
        }
        markChanged(op, ws);
      }
    }
    return team;
  }

  // ---- stale-overwrite detection ---------------------------------------------
  // Snapshot of every entity a sync payload can change, taken before and
  // after reconcile. An entity counts as overwritten when this sync
  // changed/deleted it AND it had been modified on the server after the
  // client's baseVersion became current (entity updated_at vs the
  // v5_sync_version_log timestamp for baseVersion; millisecond
  // resolution, so a change in the same ms as the base bump can be
  // missed). Workspaces/teams carry no updated_at, and baseVersions
  // predating the log have no timestamp: both fall back to counting any
  // change this sync makes, i.e. warning conservatively rather than
  // silently. Private plans report as their task, habit entries as
  // their habit, so the summary names what the user recognizes.
  function snapshotSyncEntities(userId) {
    const snap = new Map();
    const put = (key, type, id, title, updatedAt, row) => {
      const {updated_at, version, deleted_at, ...content} = row;
      snap.set(key, {
        type, id, title: title ?? null, updatedAt: updatedAt ?? null,
        fingerprint: JSON.stringify(content),
      });
    };
    const workspaces = accessibleWorkspaces(userId);
    const wsIds = workspaces.map(w => w.id);
    for (const ws of workspaces) put(`workspace:${ws.id}`, 'workspace', ws.id, ws.name, null, ws);
    if (wsIds.length) {
      const ph = wsIds.map(() => '?').join(',');
      for (const p of all(`SELECT * FROM projects WHERE workspace_id IN (${ph}) AND deleted_at IS NULL`, ...wsIds)) {
        put(`project:${p.id}`, 'project', p.id, p.name, p.updated_at, p);
      }
      const teamRows = all(
        `SELECT * FROM workspace_teams WHERE workspace_id IN (${ph}) AND deleted_at IS NULL`, ...wsIds);
      for (const t of teamRows) {
        const members = all(
          'SELECT user_id FROM workspace_team_members WHERE team_id = ? ORDER BY user_id', t.id,
        ).map(r => r.user_id);
        put(`team:${t.id}`, 'team', t.id, t.name, null, {...t, members});
      }
    }
    const taskRows = visibleTaskRows(userId);
    const taskTitles = new Map(taskRows.map(t => [t.id, t.title]));
    for (const t of taskRows) put(`task:${t.id}`, 'task', t.id, t.title, t.updated_at, t);
    for (const plan of all('SELECT * FROM private_plans WHERE user_id = ?', userId)) {
      put(`plan:${plan.task_id}`, 'task', plan.task_id,
        taskTitles.get(plan.task_id) ?? null, plan.updated_at, plan);
    }
    // Subtasks/reports report as their parent task, like private plans.
    if (taskRows.length) {
      const ph = taskRows.map(() => '?').join(',');
      const taskIds = taskRows.map(t => t.id);
      for (const s of all(
        `SELECT * FROM subtasks WHERE task_id IN (${ph}) AND deleted_at IS NULL`, ...taskIds)) {
        put(`subtask:${s.id}`, 'task', s.task_id,
          taskTitles.get(s.task_id) ?? null, s.updated_at, s);
      }
      for (const r of all(
        `SELECT * FROM task_reports WHERE task_id IN (${ph}) AND deleted_at IS NULL`, ...taskIds)) {
        put(`report:${r.id}`, 'task', r.task_id,
          taskTitles.get(r.task_id) ?? null, r.created_at, r);
      }
    }
    for (const b of all(
      `SELECT b.* FROM time_blocks b
       JOIN workspaces w ON w.id = b.workspace_id
       LEFT JOIN workspace_memberships wm
         ON wm.workspace_id = w.id AND wm.user_id = ? AND wm.status = 'active'
       WHERE b.deleted_at IS NULL
         AND (b.owner_id = ? OR (b.visibility = 'shared' AND (w.owner_user_id = ? OR wm.user_id IS NOT NULL)))`,
      userId, userId, userId,
    )) {
      put(`block:${b.id}`, 'block', b.id, b.title, b.updated_at, b);
    }
    const habitRows = all('SELECT * FROM habits WHERE user_id = ? AND deleted_at IS NULL', userId);
    const habitNames = new Map(habitRows.map(h => [h.id, h.name]));
    for (const h of habitRows) put(`habit:${h.id}`, 'habit', h.id, h.name, h.updated_at, h);
    for (const e of all('SELECT * FROM habit_entries WHERE user_id = ?', userId)) {
      put(`entry:${e.habit_id}:${e.date}`, 'habit', e.habit_id,
        habitNames.get(e.habit_id) ?? null, e.updated_at, e);
    }
    return snap;
  }
  function overwrittenEntities(before, after, baseVersionAt) {
    const byEntity = new Map();
    for (const [key, prev] of before) {
      const next = after.get(key);
      if (next && next.fingerprint === prev.fingerprint) continue;
      const modifiedAfterBase = baseVersionAt === null
        || prev.updatedAt === null
        || prev.updatedAt > baseVersionAt;
      if (!modifiedAfterBase) continue;
      const entityKey = `${prev.type}:${prev.id}`;
      if (!byEntity.has(entityKey)) {
        byEntity.set(entityKey, {type: prev.type, id: prev.id, title: prev.title});
      }
    }
    return [...byEntity.values()];
  }
  const faDigits = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);

  // ---- sync ------------------------------------------------------------------
  function syncState(user, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_sync');
    const state = has(body, 'state') ? body.state : body;
    if (!state || typeof state !== 'object' || Array.isArray(state)) throw bad('invalid_sync_state');
    const rawDeleted = body.deleted ?? state.deleted ?? {};
    if (!rawDeleted || typeof rawDeleted !== 'object' || Array.isArray(rawDeleted)) throw bad('invalid_deleted');
    const deleted = {...rawDeleted};
    // deletedProjects/deletedTasks/... aliases merge into deleted:{...}.
    for (const [alias, key] of [
      ['deletedProjects', 'projects'], ['deletedTasks', 'tasks'],
      ['deletedBlocks', 'blocks'], ['deletedHabits', 'habits'],
      ['deletedSubtasks', 'subtasks'], ['deletedReports', 'reports'],
    ]) {
      const extra = body[alias] ?? state[alias];
      if (extra !== undefined) {
        if (!Array.isArray(extra)) throw bad('invalid_deleted');
        deleted[key] = [...(Array.isArray(deleted[key]) ? deleted[key] : []), ...extra];
      }
    }
    const arrays = {};
    for (const key of ['workspaces', 'projects', 'tasks', 'blocks', 'habits', 'teams']) {
      const value = state[key] ?? [];
      if (!Array.isArray(value) || value.length > 5000) throw bad(`invalid_${key}`);
      arrays[key] = value;
    }
    // Subtasks/reports are optional keys: a stale client that predates
    // them omits both, and absence must never delete or alter the rows
    // (null = key absent, distinct from an explicit empty array).
    for (const key of ['subtasks', 'reports']) {
      const value = state[key];
      if (value === undefined || value === null) { arrays[key] = null; continue; }
      if (!Array.isArray(value) || value.length > 5000) throw bad(`invalid_${key}`);
      arrays[key] = value;
    }
    for (const key of ['tasks', 'blocks', 'habits', 'projects', 'subtasks', 'reports']) {
      const value = deleted[key] ?? [];
      if (!Array.isArray(value) || value.length > 5000 || value.some(v => typeof v !== 'string')) {
        throw bad('invalid_deleted');
      }
    }
    return tx(() => {
      const op = newOp(user.id);
      const syncCtx = {warnings: []};
      const personal = ensurePersonal(user.id);
      const versionBefore = syncVersion(user.id);
      const baseVersion = has(body, 'baseVersion') && Number.isInteger(body.baseVersion) ? body.baseVersion : null;
      const staleBaseVersion = baseVersion !== null && baseVersion > 0 && baseVersion < versionBefore;
      // Opt-in compare-and-swap for delta-aware browsers. Legacy clients
      // retain their documented stale-warning contract during upgrade.
      const lastMcpVersion = get('SELECT last_mcp_version FROM v5_sync_state WHERE user_id = ?', user.id)?.last_mcp_version ?? 0;
      // Even a cached old browser cannot overwrite a newer MCP mutation.
      // A client without a merge base must refresh or preserve its draft.
      if ((body.requireBaseVersion === true && baseVersion !== versionBefore) ||
          (lastMcpVersion > 0 && (baseVersion === null || baseVersion < lastMcpVersion))) {
        throw new HttpError(409, 'sync_base_conflict');
      }
      // Stale-overwrite policy: accept-but-warn, never reject-and-repull.
      // Rejecting a stale sync would wedge the client: its dirty cache
      // retries the same payload forever and pullState refuses to run
      // while dirty, so the offline edits in that payload could never
      // land and there is no merge UI to resolve them with. The server
      // also cannot distinguish "no local edits, payload is the old
      // snapshot" (safe to reject) from "offline edits to exactly the
      // entities that changed on the server" (rejecting loses them).
      // So reconcile stays last-write-wins, the response carries the
      // fresh state the client adopts, and staleWarning names the
      // entities whose newer server changes were overwritten so the
      // user can redo them. Snapshot only when stale: fresh syncs (the
      // overwhelmingly common case) pay nothing.
      const staleSnapshot = staleBaseVersion ? snapshotSyncEntities(user.id) : null;
      const baseVersionAt = staleBaseVersion
        ? syncVersionCreatedAt(db, user.id, baseVersion) : null;
      const wsMap = new Map(); // client ref -> workspace row
      const deletedWsRefs = new Set(); // refs to tombstoned workspaces
      const nestedTeams = [];

      // Workspaces
      for (const entry of arrays.workspaces) {
        if (!entry || typeof entry !== 'object') throw bad('invalid_workspace');
        const clientId = cleanId(entry.id);
        const wantsPersonal = entry.shared === false || entry.kind === 'personal'
          || clientId === 'personal' || clientId === 'me' || clientId === 'private';
        let ws = clientId && (!clientId.startsWith('v5:') || isScopedV5Id(`ws:${user.id}`, clientId))
          ? workspaceById(clientId) : null;
        if (!ws && !wantsPersonal && clientId
          && (isDeletedWorkspace(clientId)
            || isDeletedWorkspace(serverIdFor(`ws:${user.id}`, clientId)))) {
          // Tombstone wins: this workspace was deleted; a stale/dirty
          // client copy must never resurrect it. Dependents referencing
          // it are skipped below via deletedWsRefs/resolveWs.
          deletedWsRefs.add(clientId);
          warn(syncCtx, 'workspace_deleted', clientId,
            'فضای کاری حذف‌شده دوباره ساخته نشد.');
          continue;
        }
        if (ws) {
          if (!canAccess(ws, user.id)) throw forbidden('unauthorized_workspace');
          if (wantsPersonal && ws.id !== personal.id) throw forbidden('unauthorized_workspace');
        } else if (wantsPersonal) {
          ws = personal;
        } else {
          const name = cleanName(entry.name, 'invalid_workspace_name', syncCtx, entry.id ?? null);
          ws = !clientId
            ? accessibleWorkspaces(user.id).find(w => w.kind === 'shared' && w.name === name)
            : null;
          if (!ws) {
            const id = serverIdFor(`ws:${user.id}`, clientId);
            const clash = workspaceById(id);
            if (clash) {
              if (!canAccess(clash, user.id)) throw forbidden('unauthorized_workspace');
              ws = clash;
            } else {
              run(
                'INSERT INTO workspaces (id, name, owner_user_id, bootstrap_completed, created_at, kind, color) VALUES (?, ?, ?, 0, ?, ?, ?)',
                id, name, user.id, nowMs(), 'shared', cleanColor(entry.color),
              );
              ws = workspaceById(id);
              markChanged(op, ws);
            }
          }
        }
        // Rename/recolor: workspace owner only; members' stale copies ignored.
        if (isWsOwner(ws, user.id)) {
          const name = has(entry, 'name') ? cleanName(entry.name, 'invalid_workspace_name', syncCtx, entry.id ?? null) : ws.name;
          const color = has(entry, 'color') ? cleanColor(entry.color) : ws.color;
          if (name !== ws.name || color !== ws.color) {
            run('UPDATE workspaces SET name = ?, color = ? WHERE id = ?', name, color, ws.id);
            ws = workspaceById(ws.id);
            markChanged(op, ws);
          }
        }
        if (clientId) wsMap.set(clientId, ws);
        if (Array.isArray(entry.teams)) {
          for (const team of entry.teams) nestedTeams.push({ws, team});
        } else if (has(entry, 'teams')) {
          throw bad('invalid_teams');
        }
      }
      const resolveWs = ref => {
        if (typeof ref === 'string' && wsMap.has(ref)) return wsMap.get(ref);
        if (typeof ref === 'string' && ref
          && !['personal', 'me', 'private'].includes(ref)
          && (deletedWsRefs.has(ref) || isDeletedWorkspace(ref)
            || isDeletedWorkspace(serverIdFor(`ws:${user.id}`, ref)))) {
          return null; // tombstoned: caller skips the dependent entry
        }
        return resolveWorkspaceRef(ref, user, personal);
      };
      const skipDeletedWs = (entry) => {
        warn(syncCtx, 'workspace_deleted', entry?.id ?? null,
          'مورد مربوط به فضای کاری حذف‌شده نادیده گرفته شد.');
      };

      // Teams (nested + top-level)
      for (const {ws, team} of nestedTeams) upsertTeam(op, ws, team, user, {sync: true, syncCtx});
      for (const team of arrays.teams) {
        if (!team || typeof team !== 'object') throw bad('invalid_team');
        const teamWs = resolveWs(pickAlias(team, 'ws', 'workspaceId'));
        if (!teamWs) { skipDeletedWs(team); continue; }
        upsertTeam(op, teamWs, team, user, {sync: true, syncCtx});
      }

      // Projects
      for (const entry of arrays.projects) {
        if (!entry || typeof entry !== 'object') throw bad('invalid_project');
        const ws = resolveWs(pickAlias(entry, 'ws', 'workspaceId'));
        if (!ws) { skipDeletedWs(entry); continue; }
        const name = cleanName(entry.name, 'invalid_project_name', syncCtx, entry.id ?? null);
        const clientId = cleanId(entry.id);
        let project = findExisting('projects', clientId, [`project:${ws.id}`]);
        if (clientId && SEED_PROJECT_IDS.has(clientId)) {
          // Anti-resurrection: seed entries never create or modify a
          // project. If a same-name/mapped project already exists the
          // seed copy is a duplicate; otherwise it is a stale default.
          const existingSeed = project && !project.deleted_at && project.workspace_id === ws.id
            ? project
            : get(
              'SELECT * FROM projects WHERE workspace_id = ? AND name = ? AND deleted_at IS NULL ORDER BY created_at ASC',
              ws.id, name,
            );
          if (!existingSeed) {
            warn(syncCtx, 'seed_project_skipped', clientId,
              'پروژهٔ پیش‌فرض قدیمی دوباره ساخته نشد.');
          }
          continue;
        }
        if (!project) {
          const byName = get(
            'SELECT * FROM projects WHERE workspace_id = ? AND name = ? AND deleted_at IS NULL ORDER BY archived ASC, created_at ASC',
            ws.id, name,
          );
          if (byName && Boolean(byName.archived) === (entry.archived === true)) {
            project = byName;
          }
        }
        if (project && project.workspace_id !== ws.id) {
          const otherWs = workspaceById(project.workspace_id);
          throw canAccess(otherWs, user.id) ? bad('invalid_project') : forbidden('unauthorized_workspace');
        }
        const fields = {
          name,
          color: has(entry, 'color') ? cleanColor(entry.color) : (project?.color ?? null),
          archived: has(entry, 'archived') ? (entry.archived ? 1 : 0) : (project?.archived ?? 0),
        };
        if (has(entry, 'archived') && typeof entry.archived !== 'boolean') throw bad('invalid_archived');
        if (!project) {
          const now = nowMs();
          const id = serverIdFor(`project:${ws.id}`, clientId);
          if (isPurgedId(id)) continue;
          run(
            'INSERT INTO projects (id, workspace_id, name, color, archived, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            id, ws.id, fields.name, fields.color, fields.archived, user.id, now, now,
          );
          markChanged(op, ws);
        } else {
          const canManageProject = project.created_by === user.id || isWsOwner(ws, user.id);
          const wantsChange = project.name !== fields.name
            || project.color !== fields.color
            || project.archived !== fields.archived;
          if (project.deleted_at) {
            // Tombstone wins: stale sync copies never resurrect soft-deleted projects
            // unless explicit restore: true is passed by an authorized owner/creator.
            if (entry.restore !== true) continue;
            if (!canManageProject) continue;
            run('UPDATE projects SET deleted_at = NULL WHERE id = ?', project.id);
            project = {...project, deleted_at: null};
            markChanged(op, ws);
            updateRow(op, 'projects', project, fields, {ws});
          } else if (wantsChange && canManageProject) {
            updateRow(op, 'projects', project, fields, {ws});
          }
          // Unauthorized/stale project changes in sync are ignored silently
          // (server values win) instead of failing the whole sync.
        }
      }

      // Blocks (before tasks so task blockId can resolve)
      const blockInputs = [];
      for (const entry of arrays.blocks) {
        if (!entry || typeof entry !== 'object') throw bad('invalid_block');
        const ws = resolveWs(pickAlias(entry, 'ws', 'workspaceId'));
        if (!ws) { skipDeletedWs(entry); continue; }
        const title = cleanTitle(entry.title, 'invalid_block_title', syncCtx, entry.id ?? null);
        const clientId = cleanId(entry.id);
        let block = findExisting('time_blocks', clientId, [`block:${user.id}`]);
        if (block && block.owner_id !== user.id) {
          // Shared block owned by someone else: visible, but only its owner
          // edits it. A private block of someone else is never writable.
          if (block.visibility === 'shared' && canAccess(workspaceById(block.workspace_id), user.id)) {
            blockInputs.push({entry, block});
            continue;
          }
          throw forbidden('unauthorized_block');
        }
        const date = has(entry, 'date') ? cleanDate(entry.date, 'invalid_block_date') : (block?.date ?? null);
        // Short/edited start/end win over stale startMin/endMin twins.
        const startRaw = [entry.start, entry.startMin, entry.startTime]
          .find(v => v !== undefined && v !== null && v !== '');
        const endRaw = [entry.end, entry.endMin, entry.endTime]
          .find(v => v !== undefined && v !== null && v !== '');
        const startMin = startRaw !== undefined ? cleanMinutes(startRaw, 'invalid_block_time') : (block?.start_min ?? 9 * 60);
        const endMin = endRaw !== undefined ? cleanMinutes(endRaw, 'invalid_block_time') : (block?.end_min ?? startMin + 60);
        if (endMin <= startMin) throw bad('invalid_block_time');
        let visibility = block?.visibility ?? 'personal';
        if (has(entry, 'visibility')) {
          const v = entry.visibility === 'private' ? 'personal'
            : entry.visibility === 'public' ? 'shared' : entry.visibility;
          if (!['personal', 'shared'].includes(v)) throw bad('invalid_visibility');
          visibility = v;
        }
        // A block can only be shared inside a shared workspace; moving a
        // shared block into the personal workspace makes it personal.
        if (ws.kind !== 'shared') visibility = 'personal';
        let projectId = block?.project_id ?? null;
        if (hasAlias(entry, 'project', 'projectId')) {
          projectId = resolveProject(op, pickAlias(entry, 'project', 'projectId'), ws, user,
            {syncCtx, warnId: entry.id ?? null})?.id ?? null;
        }
        const fields = {
          workspace_id: ws.id,
          project_id: projectId,
          title,
          date,
          start_min: startMin,
          end_min: endMin,
          recurrence: has(entry, 'recurrence') ? cleanRecurrence(entry.recurrence) : (block?.recurrence ?? null),
          weekdays_json: has(entry, 'weekdays')
            ? (cleanWeekdays(entry.weekdays) ? JSON.stringify(cleanWeekdays(entry.weekdays)) : null)
            : (block?.weekdays_json ?? null),
          visibility,
        };
        if (!block) {
          const now = nowMs();
          const id = serverIdFor(`block:${user.id}`, clientId);
          if (isPurgedId(id)) continue;
          run(
            `INSERT INTO time_blocks (id, workspace_id, owner_id, project_id, title, date, start_min, end_min,
             recurrence, weekdays_json, visibility, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            id, fields.workspace_id, user.id, fields.project_id, fields.title, fields.date,
            fields.start_min, fields.end_min, fields.recurrence, fields.weekdays_json,
            fields.visibility, now, now,
          );
          block = get('SELECT * FROM time_blocks WHERE id = ?', id);
          markChanged(op, visibility === 'shared' ? ws : null);
        } else {
          if (block.deleted_at) {
            // Tombstone wins: stale sync copies never resurrect soft-deleted blocks.
            if (entry.restore !== true) continue;
            run('UPDATE time_blocks SET deleted_at = NULL WHERE id = ?', block.id);
            block = {...block, deleted_at: null};
            markChanged(op, visibility === 'shared' ? ws : null);
          }
          updateRow(op, 'time_blocks', block, fields, {ws: visibility === 'shared' ? ws : null});
          block = get('SELECT * FROM time_blocks WHERE id = ?', block.id);
        }
        blockInputs.push({entry, block});
      }

      // Habits (own only)
      for (const entry of arrays.habits) {
        if (!entry || typeof entry !== 'object') throw bad('invalid_habit');
        const clientId = cleanId(entry.id);
        let habit = findExisting('habits', clientId, [`habit:${user.id}`]);
        if (habit && habit.user_id !== user.id) throw forbidden('unauthorized_habit');
        const fields = normalizeHabitFields(entry, habit && !habit.deleted_at ? habit : null, {syncCtx});
        if (!habit) {
          const now = nowMs();
          const id = serverIdFor(`habit:${user.id}`, clientId);
          if (isPurgedId(id)) continue;
          run(
            `INSERT INTO habits (id, user_id, name, type, unit, target, weekly_target, monthly_target,
             weekdays_json, start_date, end_date, reminder_at, archived, sort_order, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            id, user.id, fields.name, fields.type, fields.unit, fields.target, fields.weekly_target,
            fields.monthly_target, fields.weekdays_json, fields.start_date, fields.end_date,
            fields.reminder_at, fields.archived, fields.sort_order, now, now,
          );
          habit = get('SELECT * FROM habits WHERE id = ?', id);
          markChanged(op);
        } else {
          if (habit.deleted_at) {
            // Tombstone wins: stale sync copies never resurrect soft-deleted habits.
            if (entry.restore !== true) continue;
            run('UPDATE habits SET deleted_at = NULL WHERE id = ?', habit.id);
            habit = {...habit, deleted_at: null};
            markChanged(op);
          }
          updateRow(op, 'habits', habit, fields, {});
          habit = get('SELECT * FROM habits WHERE id = ?', habit.id);
        }
        const today = tehranToday();
        // Full dated entry history (export/import fidelity + past-day
        // correction beyond the trailing-7 `history` window). Invalid
        // rows are skipped with a warning, never wedging the sync.
        // Processed BEFORE `history`/`value`: the projection's entries
        // echo can be staler than the client's edited trailing window
        // (e.g. a past day just cleared to 0), and the window must win.
        if (Array.isArray(entry.entries)) {
          if (entry.entries.length > 5000) throw bad('invalid_habit_history');
          for (const item of entry.entries) {
            if (!item || typeof item !== 'object' || !isValidDate(item.date)
              || !Number.isFinite(item.value) || item.value < 0) {
              warn(syncCtx, 'habit_entry_skipped', habit.id,
                'یک ثبت روزانهٔ عادت نامعتبر بود و رد شد.');
              continue;
            }
            upsertHabitEntry(op, habit, user.id, item.date, item.value, {skipZeroCreate: true});
          }
        }
        if (has(entry, 'history') && entry.history !== undefined) {
          if (!Array.isArray(entry.history) || entry.history.length > 366) throw bad('invalid_habit_history');
          entry.history.forEach((item, i) => {
            if (typeof item === 'number') {
              const date = addDays(today, i - (entry.history.length - 1));
              upsertHabitEntry(op, habit, user.id, date, item, {skipZeroCreate: true});
            } else if (item && typeof item === 'object') {
              upsertHabitEntry(op, habit, user.id, item.date, item.value, {skipZeroCreate: true});
            } else {
              throw bad('invalid_habit_history');
            }
          });
        }
        if (has(entry, 'value') && entry.value !== undefined) {
          upsertHabitEntry(op, habit, user.id, today, entry.value, {skipZeroCreate: true});
        }
      }

      // Tasks
      const taskIdByClientRef = new Map();
      const pendingSourceRefs = [];
      // Tasks whose payload entry carries an explicit blockId (including
      // null): that value is authoritative for linking, so the later
      // block.tasks pass must never re-link or move them.
      const explicitBlockTaskIds = new Set();
      for (const entry of arrays.tasks) {
        if (!entry || typeof entry !== 'object') throw bad('invalid_task');
        const ws = resolveWs(pickAlias(entry, 'ws', 'workspaceId'));
        if (!ws) { skipDeletedWs(entry); continue; }
        const clientId = cleanId(entry.id);
        let task = findExisting('tasks', clientId, [`task:${ws.id}`]);
        // Cross-workspace edits by the creator/owner are already supported
        // for UUIDs. Resolve a legacy task's exact ID only with the same
        // authority over its actual source workspace. Never merge two rows.
        if (clientId?.startsWith('v5:task:')) {
          const exact = get('SELECT * FROM tasks WHERE id = ?', clientId);
          const source = exact && workspaceById(exact.workspace_id);
          if (exact && source && canAccess(source, user.id)
              && (exact.creator_id === user.id || isWsOwner(source, user.id))) {
            if (task && task.id !== exact.id) throw new HttpError(409, 'task_identity_conflict');
            task = exact;
          }
        }
        if (task && !canAccess(workspaceById(task.workspace_id), user.id)) {
          throw forbidden('unauthorized_workspace');
        }
        // Tombstone wins before normalization: a stale copy of a deleted
        // task has no side effects and raises no sanitization warnings.
        if (task?.deleted_at && entry.restore !== true) continue;
        // Members who cannot edit shared fields still get sanitization
        // (no wedge), but no warnings for fields that will be ignored.
        const canEditSharedPre = !task || task.creator_id === user.id
          || isWsOwner(workspaceById(task.workspace_id), user.id);
        const taskCtx = canEditSharedPre ? syncCtx : {...syncCtx, suppress: true};
        const fields = normalizeTaskFields(op, entry, ws, user,
          task && !task.deleted_at ? task : null, {syncCtx: taskCtx});
        const isNewTask = !task;
        if (!task) {
          const now = nowMs();
          const id = serverIdFor(`task:${ws.id}`, clientId);
          if (isPurgedId(id)) continue;
          run(
            `INSERT INTO tasks (id, workspace_id, project_id, team_id, title, notes, creator_id,
             assignee_id, assignee_name, due_date, recurrence, status, cancel_reason, canceled_at, sooner, assignment_status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            id, fields.workspace_id, fields.project_id, fields.team_id, fields.title, fields.notes,
            user.id, fields.assignee_id, fields.assignee_name, fields.due_date, fields.recurrence,
            fields.status, fields.cancel_reason, fields.canceled_at, fields.sooner, fields.assignment_status, now, now,
          );
          task = get('SELECT * FROM tasks WHERE id = ?', id);
          history(task.id, user.id, 'created');
          if (onAssignment) onAssignment(task.id, user.id);
          markChanged(op, ws);
        } else {
          const sourceWs = workspaceById(task.workspace_id);
          const canEditShared = task.creator_id === user.id || isWsOwner(sourceWs, user.id);
          const isAssignee = task.assignee_id === user.id
            || (task.assignee_name === 'team' && task.team_id && myTeamIds(user.id).has(task.team_id));
          if (task.deleted_at) {
            // Tombstone wins: stale sync copies never resurrect soft-deleted tasks
            // unless explicit restore: true is passed by an authorized creator/owner.
            if (entry.restore !== true) continue;
            if (!canEditShared) throw forbidden('unauthorized_task');
            run('UPDATE tasks SET deleted_at = NULL WHERE id = ?', task.id);
            task = {...task, deleted_at: null};
            history(task.id, user.id, 'restored');
            markChanged(op, ws);
          }
          if (fields.workspace_id !== task.workspace_id && !canEditShared) {
            throw forbidden('unauthorized_task');
          }
          let applied = {};
          if (canEditShared) applied = fields;
          else if (isAssignee) {
            applied = {
              status: fields.status,
              cancel_reason: fields.cancel_reason,
              canceled_at: fields.canceled_at,
              sooner: fields.sooner,
              assignment_status: fields.assignment_status,
            };
          }
          // Other members: shared fields in their payload are ignored; only
          // their own private plan (below) is written.
          const identityBefore = {
            assignee_id: task.assignee_id, assignee_name: task.assignee_name,
            team_id: task.team_id,
          };
          const changedShared = updateRow(op, 'tasks', task, applied, {ws});
          if (changedShared) {
            taskEditHistory(task, applied, user.id);
            if (sourceWs.id !== ws.id) { markChanged(op, sourceWs); op.workspaceMove = true; }
            if (applied.status && applied.status !== task.status) {
              statusHistory(task.id, user.id, task.status, applied.status, applied.cancel_reason);
            }
            if (applied.assignment_status && applied.assignment_status !== task.assignment_status) {
              history(task.id, user.id, 'assignment_status', applied.assignment_status);
            }
            task = get('SELECT * FROM tasks WHERE id = ?', task.id);
            // Reassignment (incl. to/from a whole team) notifies the new
            // assignee(s); title/due edits for the same assignee do not.
            if (onAssignment && (task.assignee_id !== identityBefore.assignee_id
              || task.assignee_name !== identityBefore.assignee_name
              || task.team_id !== identityBefore.team_id)) {
              onAssignment(task.id, user.id);
            }
          }
        }
        if (clientId) taskIdByClientRef.set(clientId, task.id);
        taskIdByClientRef.set(task.id, task.id);
        if (has(entry, 'blockId') && entry.blockId !== undefined) explicitBlockTaskIds.add(task.id);
        if (hasAlias(entry, 'sourceTaskId', 'source_task_id')) {
          const canSetSource = isNewTask
            || task.creator_id === user.id
            || isWsOwner(workspaceById(task.workspace_id), user.id);
          if (canSetSource) {
            pendingSourceRefs.push({
              taskId: task.id,
              ws,
              rawRef: pickAlias(entry, 'sourceTaskId', 'source_task_id'),
              taskCtx,
            });
          }
        }
        writePrivatePlan(op, task.id, entry, user, {dueDate: fields.due_date, syncCtx, audit: !isNewTask});
      }
      // Second pass for follow-up provenance so same-batch child-before-parent
      // payloads resolve cleanly without losing children.
      for (const item of pendingSourceRefs) {
        const curTask = get('SELECT * FROM tasks WHERE id = ?', item.taskId);
        if (!curTask || curTask.deleted_at) continue;
        const resolvedSourceId = resolveSourceTaskId(
          item.rawRef, curTask, user, item.ws,
          {taskIdByClientRef, syncCtx: item.taskCtx},
        );
        if ((curTask.source_task_id ?? null) !== resolvedSourceId) {
          run('UPDATE tasks SET source_task_id = ?, updated_at = ? WHERE id = ?',
            resolvedSourceId, nowMs(), curTask.id);
          markChanged(op, item.ws);
        }
      }

      // Subtasks + progress reports (task detail). Both inherit the
      // parent task's visibility; absence of the keys (stale client)
      // leaves every row untouched, and absence of an entry inside a
      // present array never deletes — only deleted:{subtasks,reports}
      // soft-deletes, mirroring the other collections.
      const resolveDetailTask = ref => {
        if (typeof ref !== 'string' || !ref) return null;
        const mapped = taskIdByClientRef.get(ref);
        const task = mapped
          ? get('SELECT * FROM tasks WHERE id = ?', mapped)
          : findExisting('tasks', ref, accessibleWorkspaces(user.id).map(w => `task:${w.id}`));
        if (!task || task.deleted_at) return null;
        const ws = workspaceById(task.workspace_id);
        if (!canAccess(ws, user.id)) return null;
        return {task, ws};
      };
      if (arrays.subtasks) {
        for (const entry of arrays.subtasks) {
          if (!entry || typeof entry !== 'object') throw bad('invalid_subtask');
          const resolved = resolveDetailTask(entry.taskId ?? entry.task);
          if (!resolved) {
            warn(syncCtx, 'subtask_task_missing', entry.id ?? null,
              'زیرکاری که کارش پیدا نشد نادیده گرفته شد.');
            continue;
          }
          const {task, ws} = resolved;
          const clientId = cleanId(entry.id);
          let subtask = findExisting('subtasks', clientId, [`subtask:${task.id}`]);
          if (subtask && subtask.task_id !== task.id) {
            // Subtasks never move between tasks; a mismatched copy is
            // stale or foreign and must not touch the real row.
            warn(syncCtx, 'subtask_task_mismatch', entry.id ?? null,
              'زیرکار به کار دیگری تعلق دارد و تغییر نکرد.');
            continue;
          }
          const editable = canEditSubtasks(task, ws, user.id);
          if (subtask?.deleted_at) {
            // Tombstone wins unless an authorized editor restores it.
            if (entry.restore !== true || !editable) continue;
            run('UPDATE subtasks SET deleted_at = NULL WHERE id = ?', subtask.id);
            subtask = {...subtask, deleted_at: null};
            markChanged(op, ws);
          }
          if (!editable) {
            // Read-only member copy: server values win. Warn only when
            // the copy actually tries to change something, so a member
            // syncing the state they were given stays silent.
            const wantsCreate = !subtask;
            const wantsChange = subtask && (
              (has(entry, 'title') && entry.title !== subtask.title)
              || (has(entry, 'done') && Boolean(entry.done) !== Boolean(subtask.done))
              || (has(entry, 'sortOrder') && Number(entry.sortOrder) !== subtask.sort_order));
            if (wantsCreate || wantsChange) {
              warn(syncCtx, 'subtask_read_only', entry.id ?? null,
                'فقط سازندهٔ کار، مالک فضا یا مسئول می‌تواند زیرکارها را تغییر دهد.');
            }
            continue;
          }
          const title = has(entry, 'title') || !subtask
            ? cleanTitle(entry.title, 'invalid_subtask_title', syncCtx, entry.id ?? null)
            : subtask.title;
          let done = subtask ? subtask.done : 0;
          if (has(entry, 'done') && entry.done !== undefined) {
            if (typeof entry.done !== 'boolean') throw bad('invalid_subtask_done');
            done = entry.done ? 1 : 0;
          }
          let sortOrder = subtask?.sort_order ?? null;
          if (has(entry, 'sortOrder') && entry.sortOrder !== undefined && entry.sortOrder !== null) {
            sortOrder = Math.trunc(cleanNumber(entry.sortOrder, {error: 'invalid_sort_order'}) ?? 0);
          }
          if (!subtask) {
            const now = nowMs();
            const id = serverIdFor(`subtask:${task.id}`, clientId);
            const clash = get('SELECT * FROM subtasks WHERE id = ?', id);
            if (clash || isPurgedId(id)) continue; // tombstoned/foreign/purged deterministic id
            if (sortOrder === null) {
              sortOrder = (get(
                'SELECT MAX(sort_order) AS m FROM subtasks WHERE task_id = ? AND deleted_at IS NULL',
                task.id)?.m ?? -1) + 1;
            }
            run(
              `INSERT INTO subtasks (id, task_id, title, done, sort_order, created_by,
               created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              id, task.id, title, done, sortOrder, user.id, now, now,
            );
            history(task.id, user.id, 'subtask_added', title);
            if (done) history(task.id, user.id, 'subtask_done', title);
            markChanged(op, ws);
          } else {
            const changed = updateRow(op, 'subtasks', subtask, {
              title, done, sort_order: sortOrder ?? subtask.sort_order,
            }, {ws});
            if (changed && done !== subtask.done) {
              history(task.id, user.id, done ? 'subtask_done' : 'subtask_reopened', title);
            }
          }
        }
      }
      if (arrays.reports) {
        for (const entry of arrays.reports) {
          if (!entry || typeof entry !== 'object') throw bad('invalid_report');
          const clientId = cleanId(entry.id);
          // Reports are append-only: a known id (alive or tombstoned)
          // is a no-op, whoever syncs it back — members routinely sync
          // the whole state they were given, including others' reports,
          // and a deleted report must never resurrect from a stale copy.
          const known = clientId
            ? get('SELECT * FROM task_reports WHERE id = ?', clientId)
              || get('SELECT * FROM task_reports WHERE id = ?',
                mapClientId(`report:${user.id}`, clientId))
            : null;
          if (known) {
            if (known.deleted_at && entry.restore === true && known.author_id === user.id) {
              const resolved = resolveDetailTask(known.task_id);
              if (resolved) {
                run('UPDATE task_reports SET deleted_at = NULL WHERE id = ?', known.id);
                markChanged(op, resolved.ws);
              }
            }
            continue;
          }
          const resolved = resolveDetailTask(entry.taskId ?? entry.task);
          if (!resolved) {
            warn(syncCtx, 'report_task_missing', entry.id ?? null,
              'گزارشی که کارش پیدا نشد نادیده گرفته شد.');
            continue;
          }
          const {task, ws} = resolved;
          // A new report is always authored by the caller; an unknown
          // id claiming another author is impersonation or a stale copy
          // of a report the caller cannot see — never create it.
          if (entry.authorId && entry.authorId !== user.id) {
            warn(syncCtx, 'report_author_mismatch', entry.id ?? null,
              'گزارش با نویسندهٔ دیگری ثبت نشد.');
            continue;
          }
          const body = cleanString(entry.body, {
            max: 5000, error: 'invalid_report_body', syncCtx,
            warnId: entry.id ?? null, label: 'متن گزارش',
          });
          if (!body) {
            warn(syncCtx, 'report_empty', entry.id ?? null,
              'گزارش خالی ثبت نشد.');
            continue;
          }
          // Offline-created reports keep their client timestamp, clamped
          // so a skewed clock cannot future-date the timeline.
          const now = nowMs();
          const createdAt = Number.isFinite(entry.createdAt) && entry.createdAt > 0
            ? Math.min(Math.trunc(entry.createdAt), now)
            : now;
          const id = serverIdFor(`report:${user.id}`, clientId);
          if (isPurgedId(id) || get('SELECT 1 AS x FROM task_reports WHERE id = ?', id)) continue;
          run(
            'INSERT INTO task_reports (id, task_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)',
            id, task.id, user.id, body, createdAt,
          );
          // No push notification for reports: markChanged only bumps
          // sync versions so other devices live-update via SSE.
          markChanged(op, ws);
        }
      }

      // Block -> task links from block.tasks. task.blockId is the
      // authoritative private-planning field: a task entry carrying an
      // explicit blockId (null = unlinked, another id = switched) always
      // wins over a stale block.tasks list. For tasks without an explicit
      // blockId in this payload, block.tasks is the owner's link editor:
      // listed tasks link here, and tasks the caller had linked to this
      // block but no longer lists are unlinked. Only the caller's own
      // private plan / explicit links are touched, so another member's
      // planning against a shared block is never disturbed.
      for (const {entry, block} of blockInputs) {
        if (!Array.isArray(entry.tasks)) continue;
        if (block.owner_id !== user.id) continue;
        const listed = new Set();
        for (const ref of entry.tasks) {
          if (typeof ref !== 'string') throw bad('invalid_block_tasks');
          const taskId = taskIdByClientRef.get(ref)
            || findExisting('tasks', ref, accessibleWorkspaces(user.id).map(w => `task:${w.id}`))?.id;
          if (!taskId) continue;
          listed.add(taskId);
          if (explicitBlockTaskIds.has(taskId)) continue;
          const task = get('SELECT * FROM tasks WHERE id = ? AND deleted_at IS NULL', taskId);
          if (!task || !canAccess(workspaceById(task.workspace_id), user.id)) continue;
          writePrivatePlan(op, taskId, {blockId: block.id}, user, {dueDate: task.due_date});
        }
        const currentlyLinked = all(
          `SELECT task_id FROM private_plans WHERE user_id = ? AND block_id = ?
           UNION SELECT task_id FROM task_block_links WHERE block_id = ?`,
          user.id, block.id, block.id,
        ).map(r => r.task_id);
        for (const taskId of currentlyLinked) {
          if (listed.has(taskId) || explicitBlockTaskIds.has(taskId)) continue;
          const task = get('SELECT * FROM tasks WHERE id = ? AND deleted_at IS NULL', taskId);
          if (!task) continue;
          writePrivatePlan(op, taskId, {blockId: null}, user, {dueDate: task.due_date});
        }
      }

      // Explicit deletions (soft). Unauthorized or unknown ids are ignored so
      // a stale client cannot fail the whole sync; server ids are preferred
      // because bare client ids can be ambiguous across workspaces.
      const accessible = accessibleWorkspaces(user.id);
      const resolveDeleted = (table, ref, scopes) => {
        const exact = get(`SELECT * FROM ${table} WHERE id = ?`, ref);
        if (exact) return exact;
        for (const scope of scopes) {
          const row = get(`SELECT * FROM ${table} WHERE id = ?`, mapClientId(scope, ref));
          if (row) return row;
        }
        return null;
      };
      // A refused delete of a visible entity is never silent: the
      // client already removed it locally, so warn (existing warnings
      // UI) and the adopted server state brings it back. Unknown,
      // already-deleted, or inaccessible ids stay silent (no leak,
      // idempotent stale-client deletes do not spam).
      const warnDeleteRejected = (id, label) => warn(syncCtx, 'delete_rejected', id,
        `حذف ${label} انجام نشد؛ اجازهٔ حذف آن را ندارید و مورد سر جایش ماند.`);
      for (const ref of deleted.projects ?? []) {
        const project = resolveDeleted('projects', ref, accessible.map(w => `project:${w.id}`));
        if (!project || project.deleted_at) continue;
        const ws = workspaceById(project.workspace_id);
        if (!canAccess(ws, user.id)) continue;
        if (project.created_by !== user.id && !isWsOwner(ws, user.id)) {
          warnDeleteRejected(project.id, `پروژهٔ «${project.name}»`); continue;
        }
        // A project still referenced by live tasks is kept, with a
        // warning, instead of silently unlinking those tasks.
        const referencing = get(
          'SELECT COUNT(*) AS n FROM tasks WHERE project_id = ? AND deleted_at IS NULL', project.id,
        ).n;
        if (referencing > 0) {
          warn(syncCtx, 'project_in_use', project.id,
            'این پروژه هنوز کار دارد و حذف نشد؛ اول کارهایش را جابه‌جا کنید.');
          continue;
        }
        run('UPDATE projects SET deleted_at = ?, version = version + 1, updated_at = ? WHERE id = ?',
          nowMs(), nowMs(), project.id);
        run('UPDATE tasks SET project_id = NULL WHERE project_id = ?', project.id);
        run('UPDATE time_blocks SET project_id = NULL WHERE project_id = ?', project.id);
        markChanged(op, ws);
      }
      for (const ref of deleted.blocks ?? []) {
        const block = resolveDeleted('time_blocks', ref, [`block:${user.id}`]);
        if (!block || block.deleted_at) continue;
        if (block.owner_id !== user.id) {
          const bws = workspaceById(block.workspace_id);
          if (block.visibility === 'shared' && canAccess(bws, user.id)) {
            warnDeleteRejected(block.id, `بلوک «${block.title}»`);
          }
          continue;
        }
        run('UPDATE time_blocks SET deleted_at = ?, version = version + 1, updated_at = ? WHERE id = ?',
          nowMs(), nowMs(), block.id);
        run('UPDATE private_plans SET block_id = NULL WHERE block_id = ?', block.id);
        run('DELETE FROM task_block_links WHERE block_id = ?', block.id);
        markChanged(op, block.visibility === 'shared' ? workspaceById(block.workspace_id) : null);
      }
      for (const ref of deleted.habits ?? []) {
        const habit = resolveDeleted('habits', ref, [`habit:${user.id}`]);
        if (!habit || habit.deleted_at || habit.user_id !== user.id) continue;
        run('UPDATE habits SET deleted_at = ?, version = version + 1, updated_at = ? WHERE id = ?',
          nowMs(), nowMs(), habit.id);
        markChanged(op);
      }
      for (const ref of deleted.tasks ?? []) {
        const task = resolveDeleted('tasks', ref, accessible.map(w => `task:${w.id}`));
        if (!task || task.deleted_at) continue;
        const ws = workspaceById(task.workspace_id);
        if (!canAccess(ws, user.id)) continue;
        if (task.creator_id !== user.id && !isWsOwner(ws, user.id)) {
          warnDeleteRejected(task.id, `کار «${task.title}»`); continue;
        }
        run('UPDATE tasks SET deleted_at = ?, version = version + 1, updated_at = ? WHERE id = ?',
          nowMs(), nowMs(), task.id);
        history(task.id, user.id, 'deleted');
        markChanged(op, ws);
      }
      for (const ref of deleted.subtasks ?? []) {
        const subtask = resolveDeleted('subtasks', ref,
          visibleTaskRows(user.id).map(t => `subtask:${t.id}`));
        if (!subtask || subtask.deleted_at) continue;
        const task = get('SELECT * FROM tasks WHERE id = ?', subtask.task_id);
        if (!task) continue;
        const ws = workspaceById(task.workspace_id);
        if (!canAccess(ws, user.id)) continue;
        if (!canEditSubtasks(task, ws, user.id) && subtask.created_by !== user.id) {
          warnDeleteRejected(subtask.id, `زیرکار «${subtask.title}»`); continue;
        }
        run('UPDATE subtasks SET deleted_at = ?, version = version + 1, updated_at = ? WHERE id = ?',
          nowMs(), nowMs(), subtask.id);
        history(task.id, user.id, 'subtask_deleted', subtask.title);
        markChanged(op, ws);
      }
      for (const ref of deleted.reports ?? []) {
        const report = resolveDeleted('task_reports', ref, [`report:${user.id}`]);
        // Only the author deletes a report — not the workspace owner,
        // not the task creator.
        if (!report || report.deleted_at) continue;
        const task = get('SELECT * FROM tasks WHERE id = ?', report.task_id);
        if (report.author_id !== user.id) {
          const rws = task ? workspaceById(task.workspace_id) : null;
          if (rws && canAccess(rws, user.id)) warnDeleteRejected(report.id, 'گزارش پیشرفت');
          continue;
        }
        const ws = task ? workspaceById(task.workspace_id) : null;
        run('UPDATE task_reports SET deleted_at = ? WHERE id = ?', nowMs(), report.id);
        markChanged(op, ws && canAccess(ws, user.id) ? ws : null);
      }

      let staleWarning = null;
      if (staleSnapshot) {
        const overwritten = overwrittenEntities(
          staleSnapshot, snapshotSyncEntities(user.id), baseVersionAt);
        if (overwritten.length) {
          const titles = overwritten.map(o => o.title).filter(Boolean).slice(0, 3);
          const message = 'نسخهٔ کهنهٔ این دستگاه روی تغییرات تازه‌تر بازنویسی شد ('
            + faDigits(overwritten.length) + ' مورد'
            + (titles.length ? ': ' + titles.map(t => `«${t}»`).join('، ') : '')
            + '). تغییرات تازه‌تر آن موردها از دست رفت؛ در صورت نیاز دوباره اعمالشان کنید.';
          staleWarning = {
            type: 'stale_overwrite',
            baseVersion,
            serverVersion: versionBefore,
            overwrittenCount: overwritten.length,
            overwritten: overwritten.slice(0, 20),
            message,
          };
          // Also a plain warnings entry so older clients, which only
          // render warnings, still tell the user instead of staying silent.
          warn(syncCtx, 'stale_overwrite', null, message);
        }
      }
      finishOp(op);
      const stateOut = projection(user);
      return {
        version: stateOut.version, staleBaseVersion, staleWarning,
        warnings: syncCtx.warnings, state: stateOut,
      };
    });
  }

  // ---- granular endpoints ----------------------------------------------------
  function stableStringify(value) {
    if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
    if (value && typeof value === 'object') {
      return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
    }
    return JSON.stringify(value) ?? 'null';
  }
  function createTask(user, body, idempotencyKey) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_task');
    return tx(() => {
      const op = newOp(user.id);
      const personal = ensurePersonal(user.id);
      let opKey = null;
      let payloadHash = null;
      if (idempotencyKey) {
        if (typeof idempotencyKey !== 'string' || idempotencyKey.length > 128) {
          throw bad('invalid_idempotency_key');
        }
        opKey = `v5:task:${idempotencyKey}`;
        payloadHash = createHash('sha256').update(stableStringify(body)).digest('hex');
        const existing = get(
          'SELECT * FROM idempotency_records WHERE user_id = ? AND op_key = ?', user.id, opKey,
        );
        if (existing) {
          if (existing.payload_hash !== payloadHash) throw new HttpError(409, 'idempotency_conflict');
          return {status: existing.status_code, data: JSON.parse(existing.response_json)};
        }
      }
      const ws = resolveWorkspaceRef(pickAlias(body, 'ws', 'workspaceId'), user, personal);
      const fields = normalizeTaskFields(op, body, ws, user, null);
      // A reminder given at creation is the creator's private reminder:
      // writePrivatePlan below stores it in the creator's plan only,
      // never on the shared task row.
      const clientId = cleanId(body.id);
      const id = serverIdFor(`task:${ws.id}`, clientId);
      const clash = get('SELECT * FROM tasks WHERE id = ?', id);
      if (!clash && isPurgedId(id)) throw new HttpError(409, 'task_purged');
      if (clash) {
        if (!canAccess(workspaceById(clash.workspace_id), user.id)) throw forbidden('unauthorized_workspace');
        throw new HttpError(409, 'task_exists');
      }
      const now = nowMs();
      run(
        `INSERT INTO tasks (id, workspace_id, project_id, team_id, title, notes, creator_id,
         assignee_id, assignee_name, due_date, recurrence, status, cancel_reason, canceled_at, sooner, assignment_status,
         created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id, fields.workspace_id, fields.project_id, fields.team_id, fields.title, fields.notes,
        user.id, fields.assignee_id, fields.assignee_name, fields.due_date,
        fields.recurrence, fields.status, fields.cancel_reason, fields.canceled_at, fields.sooner, fields.assignment_status, now, now,
      );
      history(id, user.id, 'created');
      if (onAssignment) onAssignment(id, user.id);
      markChanged(op, ws);
      writePrivatePlan(op, id, body, user, {dueDate: fields.due_date, audit: false});
      finishOp(op);
      const data = {task: singleTaskProjection(id, user.id), version: syncVersion(user.id)};
      if (opKey) {
        run(
          'INSERT INTO idempotency_records (user_id, op_key, payload_hash, status_code, response_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          user.id, opKey, payloadHash, 201, JSON.stringify(data), new Date().toISOString(),
        );
      }
      return {status: 201, data};
    });
  }
  function loadVisibleTask(taskId, user) {
    const task = get('SELECT * FROM tasks WHERE id = ? AND deleted_at IS NULL', taskId);
    if (!task || !canAccess(workspaceById(task.workspace_id), user.id)) throw notFound('task_not_found');
    return task;
  }
  function patchTask(user, taskId, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_task');
    return tx(() => {
      const op = newOp(user.id);
      ensurePersonal(user.id);
      const task = loadVisibleTask(taskId, user);
      const ws = workspaceById(task.workspace_id);
      const canEditShared = task.creator_id === user.id || isWsOwner(ws, user.id);
      const isAssignee = task.assignee_id === user.id
        || (task.assignee_name === 'team' && task.team_id && myTeamIds(user.id).has(task.team_id));
      if (!canEditShared && !isAssignee) throw forbidden('unauthorized_task');
      let fields;
      let targetWs = ws;
      if (canEditShared) {
        targetWs = hasAlias(body, 'ws', 'workspaceId')
          ? resolveWorkspaceRef(pickAlias(body, 'ws', 'workspaceId'), user, ensurePersonal(user.id))
          : ws;
        fields = normalizeTaskFields(op, body, targetWs, user, task);
      } else {
        const sharedKeys = ['title', 'notes', 'project', 'projectId', 'team', 'teamId',
          'assignee', 'assigneeId', 'assigneeName', 'due', 'dueDate', 'recurrence', 'ws', 'workspaceId',
          'sourceTaskId', 'source_task_id'];
        if (sharedKeys.some(k => has(body, k))) throw forbidden('assignee_read_only');
        fields = {};
        const hasDone = has(body, 'done') && body.done !== undefined;
        if (hasDone && typeof body.done !== 'boolean') throw bad('invalid_done');
        if (has(body, 'status') && body.status !== undefined) {
          if (!TASK_STATUSES.includes(body.status)) throw bad('invalid_status');
          fields.status = hasDone && body.done && body.status !== 'done' ? 'done'
            : hasDone && !body.done && body.status === 'done' ? 'open'
              : body.status;
        } else if (hasDone) {
          fields.status = body.done ? 'done'
            : ((task.status === 'in_progress' || task.status === 'canceled') ? task.status : 'open');
        }
        const nextStatus = fields.status ?? task.status;
        if (nextStatus === 'canceled') {
          if (hasAlias(body, 'cancelReason', 'cancel_reason')) {
            fields.cancel_reason = cleanCancelReason(pickAlias(body, 'cancelReason', 'cancel_reason'));
          }
          if (task.status !== 'canceled' || !task.canceled_at) {
            fields.canceled_at = nowMs();
          }
        } else if (fields.status && fields.status !== 'canceled') {
          fields.cancel_reason = null;
          fields.canceled_at = null;
        }
        if (has(body, 'assignmentStatus')) {
          if (!ASSIGNMENT_STATUSES.includes(body.assignmentStatus)) throw bad('invalid_assignment_status');
          fields.assignment_status = body.assignmentStatus;
        }
        // The assignee may flag urgency («بهتر است زودتر») like status;
        // it is a task field, not private planning.
        if (has(body, 'sooner') && body.sooner !== undefined) {
          if (typeof body.sooner !== 'boolean') throw bad('invalid_sooner');
          fields.sooner = body.sooner ? 1 : 0;
        }
      }
      const changed = updateRow(op, 'tasks', task, fields, {ws: targetWs});
      if (canEditShared && hasAlias(body, 'sourceTaskId', 'source_task_id')) {
        const curTask = get('SELECT * FROM tasks WHERE id = ?', task.id);
        const resolvedSourceId = resolveSourceTaskId(
          pickAlias(body, 'sourceTaskId', 'source_task_id'), curTask, user, targetWs,
        );
        if ((curTask.source_task_id ?? null) !== resolvedSourceId) {
          run('UPDATE tasks SET source_task_id = ?, updated_at = ? WHERE id = ?',
            resolvedSourceId, nowMs(), curTask.id);
          markChanged(op, targetWs);
        }
      }
      if (changed && onAssignment && canEditShared
        && ((fields.assignee_id !== undefined && fields.assignee_id !== task.assignee_id)
          || (fields.assignee_name !== undefined && fields.assignee_name !== task.assignee_name)
          || (fields.team_id !== undefined && fields.team_id !== task.team_id))) {
        onAssignment(task.id, user.id);
      }
      if (changed) {
        taskEditHistory(task, fields, user.id);
        if (targetWs.id !== ws.id) { markChanged(op, ws); op.workspaceMove = true; }
        if (fields.status && fields.status !== task.status) {
          statusHistory(task.id, user.id, task.status, fields.status, fields.cancel_reason);
        }
        if (fields.assignment_status && fields.assignment_status !== task.assignment_status) {
          history(task.id, user.id, 'assignment_status', fields.assignment_status);
        }
      }
      // planned/reminder/privateNote/blockId always land in the caller's own
      // private plan, whoever patches.
      writePrivatePlan(op, task.id, body, user, {dueDate: fields.due_date ?? task.due_date});
      finishOp(op);
      return {task: singleTaskProjection(task.id, user.id), version: syncVersion(user.id)};
    });
  }
  function deleteTask(user, taskId) {
    return tx(() => {
      const op = newOp(user.id);
      ensurePersonal(user.id);
      const task = loadVisibleTask(taskId, user);
      const ws = workspaceById(task.workspace_id);
      if (task.creator_id !== user.id && !isWsOwner(ws, user.id)) throw forbidden('unauthorized_task');
      run('UPDATE tasks SET deleted_at = ?, version = version + 1, updated_at = ? WHERE id = ?',
        nowMs(), nowMs(), task.id);
      history(task.id, user.id, 'deleted');
      markChanged(op, ws);
      finishOp(op);
      return {ok: true, id: task.id, version: syncVersion(user.id)};
    });
  }
  function listTasks(user, scope) {
    if (!['mine', 'inbox', 'delegated', 'all'].includes(scope)) throw bad('invalid_scope');
    ensurePersonalIfNeeded(user.id);
    const plans = privatePlanMap(user.id);
    const wsIds = accessibleWorkspaces(user.id).map(w => w.id);
    const projectNames = projectNamesForWorkspaces(wsIds);
    const rows = visibleTaskRows(user.id);
    const viewerTeamIds = myTeamIds(user.id);
    const uNames = userNamesMap(rows.flatMap(r => [r.creator_id, r.assignee_id]));
    const detail = taskDetailCollections(rows.map(r => r.id), user.id);
    const tasks = rows
      .map(row => taskProjection(row, user.id, plans.get(row.id), projectNames, viewerTeamIds, uNames, detail.extras.get(row.id)))
      .filter(task => {
        if (scope === 'all') return true;
        if (scope === 'inbox') return task.inbox;
        if (scope === 'delegated') return task.delegated;
        return task.assigneeId === user.id || task.inbox
          || (task.assigneeId === null && !task.assigneeName && task.creatorId === user.id);
      });
    return {tasks, version: syncVersion(user.id)};
  }
  function createWorkspace(user, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_workspace');
    const name = cleanName(body.name, 'invalid_workspace_name');
    const color = cleanColor(body.color);
    return tx(() => {
      const op = newOp(user.id);
      ensurePersonal(user.id);
      const clientId = cleanId(body.id);
      const id = serverIdFor(`ws:${user.id}`, clientId);
      if (isDeletedWorkspace(id) || (clientId && isDeletedWorkspace(clientId))) {
        throw new HttpError(409, 'workspace_deleted');
      }
      let ws = workspaceById(id);
      if (ws) {
        if (!canAccess(ws, user.id)) throw forbidden('unauthorized_workspace');
        return {status: 200, data: {workspace: workspaceProjection(ws, user.id), version: syncVersion(user.id)}};
      }
      run(
        'INSERT INTO workspaces (id, name, owner_user_id, bootstrap_completed, created_at, kind, color) VALUES (?, ?, ?, 0, ?, ?, ?)',
        id, name, user.id, nowMs(), 'shared', color,
      );
      ws = workspaceById(id);
      markChanged(op, ws);
      finishOp(op);
      return {status: 201, data: {workspace: workspaceProjection(ws, user.id), version: syncVersion(user.id)}};
    });
  }
  function workspaceBlockers(ws, actorId) {
    const checks = [
      ['tasks', "SELECT 1 FROM tasks WHERE workspace_id = ? AND deleted_at IS NULL LIMIT 1"],
      ['blocks', "SELECT 1 FROM time_blocks WHERE workspace_id = ? AND deleted_at IS NULL LIMIT 1"],
      ['projects', "SELECT 1 FROM projects WHERE workspace_id = ? AND deleted_at IS NULL LIMIT 1"],
      ['teams', "SELECT 1 FROM workspace_teams WHERE workspace_id = ? AND deleted_at IS NULL LIMIT 1"],
    ];
    const blockers = checks.filter(([, sql]) => get(sql, ws.id)).map(([key]) => key);
    if (get("SELECT 1 FROM workspace_memberships WHERE workspace_id = ? AND status = 'active' AND user_id != ? LIMIT 1", ws.id, actorId)) blockers.push('members');
    return blockers;
  }
  function workspaceForManagement(user, id) {
    const ws = workspaceById(id);
    if (!ws || !canAccess(ws, user.id)) throw forbidden('unauthorized_workspace');
    if (!isWsOwner(ws, user.id)) throw forbidden('owner_required');
    return ws;
  }
  function workspaceManagement(user, id) {
    const ws = workspaceForManagement(user,id);
    const protectedReason = ws.kind === 'personal' ? 'personal' : ws.bootstrap_completed ? 'base' : null;
    return {protectedReason, blockers: protectedReason ? [] : workspaceBlockers(ws,user.id)};
  }
  function patchWorkspace(user, id, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_workspace');
    return tx(() => {
      let ws = workspaceForManagement(user,id);
      if (ws.kind === 'personal') throw bad('invalid_workspace');
      const name = has(body,'name') ? cleanName(body.name,'invalid_workspace_name') : ws.name;
      const color = has(body,'color') ? cleanColor(body.color) : ws.color;
      const op = newOp(user.id);
      if (name !== ws.name || color !== ws.color) {
        run('UPDATE workspaces SET name = ?, color = ? WHERE id = ?', name, color, ws.id);
        ws = workspaceById(ws.id);
        markChanged(op,ws);
      }
      finishOp(op);
      return {workspace: workspaceProjection(ws,user.id), version: syncVersion(user.id)};
    });
  }
  function deleteWorkspace(user, workspaceId) {
    return tx(() => {
      const ws = workspaceById(workspaceId);
      if (!ws || !canAccess(ws, user.id)) throw forbidden('unauthorized_workspace');
      if (ws.kind === 'personal') throw bad('personal_workspace_cannot_be_deleted');
      if (ws.bootstrap_completed) throw new HttpError(409, 'bootstrap_workspace_cannot_be_deleted');
      if (!isWsOwner(ws, user.id)) throw forbidden('owner_required');
      if (workspaceBlockers(ws, user.id).length) throw new HttpError(409, 'workspace_not_empty');
      run('DELETE FROM workspace_invitations WHERE workspace_id = ?', ws.id);
      run('DELETE FROM workspace_memberships WHERE workspace_id = ?', ws.id);
      if (isDeletedWorkspace(ws.id) || tombstoneTable) {
        run(
          `INSERT INTO deleted_workspaces (id, owner_user_id, deleted_at) VALUES (?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET deleted_at = excluded.deleted_at`,
          ws.id, ws.owner_user_id, nowMs(),
        );
      }
      run('DELETE FROM workspaces WHERE id = ?', ws.id);
      const op = newOp(user.id); markChanged(op); finishOp(op);
      return {deleted: true, version: syncVersion(user.id)};
    });
  }
  function createTeam(user, workspaceId, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_team');
    return tx(() => {
      const op = newOp(user.id);
      const personal = ensurePersonal(user.id);
      const ws = resolveWorkspaceRef(workspaceId, user, personal);
      if (ws.kind === 'personal') throw bad('teams_require_shared_workspace');
      const members = [...(Array.isArray(body.members) ? body.members : []), user.id];
      const team = upsertTeam(op, ws, {...body, members}, user);
      finishOp(op);
      const projected = workspaceProjection(ws, user.id).teams.find(t => t.id === team.id);
      return {team: projected, version: syncVersion(user.id)};
    });
  }
  function createHabit(user, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_habit');
    return tx(() => {
      const op = newOp(user.id);
      ensurePersonal(user.id);
      const clientId = cleanId(body.id);
      const existing = findExisting('habits', clientId, [`habit:${user.id}`]);
      if (existing && existing.user_id !== user.id) throw forbidden('unauthorized_habit');
      if (existing && !existing.deleted_at) {
        return {status: 200, data: {habit: habitProjection(existing, user.id), version: syncVersion(user.id)}};
      }
      const fields = normalizeHabitFields(body, null);
      const now = nowMs();
      const id = existing?.id ?? serverIdFor(`habit:${user.id}`, clientId);
      if (!existing && isPurgedId(id)) throw new HttpError(409, 'habit_purged');
      if (existing) {
        run('UPDATE habits SET deleted_at = NULL WHERE id = ?', id);
        updateRow(op, 'habits', {...existing, deleted_at: null}, fields, {});
      } else {
        run(
          `INSERT INTO habits (id, user_id, name, type, unit, target, weekly_target, monthly_target,
           weekdays_json, start_date, end_date, reminder_at, archived, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          id, user.id, fields.name, fields.type, fields.unit, fields.target, fields.weekly_target,
          fields.monthly_target, fields.weekdays_json, fields.start_date, fields.end_date,
          fields.reminder_at, fields.archived, fields.sort_order, now, now,
        );
      }
      markChanged(op);
      const habit = get('SELECT * FROM habits WHERE id = ?', id);
      if (has(body, 'value') && body.value !== undefined) {
        upsertHabitEntry(op, habit, user.id, tehranToday(), body.value, {skipZeroCreate: true});
      }
      finishOp(op);
      return {status: 201, data: {habit: habitProjection(habit, user.id), version: syncVersion(user.id)}};
    });
  }
  function addHabitEntry(user, habitId, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_entry');
    return tx(() => {
      const op = newOp(user.id);
      ensurePersonal(user.id);
      const habit = findExisting('habits', habitId, [`habit:${user.id}`]);
      // Another user's habit is indistinguishable from a missing one.
      if (!habit || habit.deleted_at || habit.user_id !== user.id) throw notFound('habit_not_found');
      const date = has(body, 'date') && body.date ? cleanDate(body.date, 'invalid_entry_date') : tehranToday();
      if (!has(body, 'value')) throw bad('invalid_entry_value');
      upsertHabitEntry(op, habit, user.id, date, body.value);
      finishOp(op);
      const entry = get('SELECT date, value FROM habit_entries WHERE habit_id = ? AND date = ?', habit.id, date);
      return {
        entry: {habitId: habit.id, date: entry.date, value: entry.value},
        habit: habitProjection(habit, user.id),
        version: syncVersion(user.id),
      };
    });
  }
  function remindersDue(user, url) {
    const windowRaw = url.searchParams.get('window') ?? '24h';
    const match = /^(\d+(?:\.\d+)?)(m|h|d)?$/.exec(windowRaw.trim());
    if (!match) throw bad('invalid_window');
    const unitMs = {m: 60_000, h: 3_600_000, d: 86_400_000}[match[2] ?? 'm'];
    const windowMs = Number(match[1]) * unitMs;
    if (!(windowMs > 0) || windowMs > 31 * 86_400_000) throw bad('invalid_window');
    const atRaw = url.searchParams.get('at');
    const at = atRaw === null ? nowMs()
      : (/^\d{10,13}$/.test(atRaw) ? Number(atRaw) * (Number(atRaw) < 1e12 ? 1000 : 1) : Date.parse(atRaw));
    if (!Number.isFinite(at)) throw bad('invalid_at');
    const start = at - windowMs;
    const end = at + windowMs;
    const items = new Map();
    const add = item => {
      if (item.at >= start && item.at <= end) items.set(`${item.type}:${item.id}:${item.at}`, item);
    };
    const addStored = (stored, make, dateOk = null) => {
      if (!stored) return;
      const ms = reminderToMs(stored);
      if (ms !== null) { add(make(ms, stored)); return; }
      // Time-of-day reminder (habits): one occurrence per Tehran date in range.
      let date = tehranToday(new Date(start));
      const lastDate = tehranToday(new Date(end));
      for (let i = 0; i < 40 && date <= lastDate; i++) {
        const occurrence = Date.parse(`${date}T${stored}:00+03:30`);
        if (!dateOk || dateOk(date)) add(make(occurrence, new Date(occurrence).toISOString()));
        date = addDays(date, 1);
      }
    };
    const plans = privatePlanMap(user.id);
    for (const row of visibleTaskRows(user.id)) {
      if (row.status === 'done' || row.status === 'canceled') continue;
      const plan = plans.get(row.id);
      // Only the viewer's own private reminder; never the shared row.
      const stored = plan?.reminder_at ?? null;
      addStored(stored, (ms, iso) => ({
        type: 'task', id: row.id, taskId: row.id, title: row.title,
        ws: row.workspace_id, due: row.due_date ?? null,
        planned: plan?.planned_date ?? null, reminderAt: iso, at: ms,
      }));
    }
    for (const habit of all(
      'SELECT * FROM habits WHERE user_id = ? AND deleted_at IS NULL AND archived = 0', user.id,
    )) {
      const days = habit.weekdays_json ? JSON.parse(habit.weekdays_json) : null;
      addStored(habit.reminder_at, (ms, iso) => ({
        type: 'habit', id: habit.id, habitId: habit.id, title: habit.name,
        reminderAt: iso, at: ms,
      }), date => !Array.isArray(days) || !days.length
        || days.includes((new Date(`${date}T00:00:00Z`).getUTCDay() + 1) % 7));
    }
    return {
      reminders: [...items.values()].sort((a, b) => a.at - b.at),
      windowMs,
      from: new Date(start).toISOString(),
      to: new Date(end).toISOString(),
    };
  }

  function streamSessionValid(sessionId) {
    try {
      const row = get(
        `SELECT s.expires_at, s.revoked_at, d.status AS device_status
         FROM auth_sessions s JOIN devices d ON d.id = s.device_id
         WHERE s.id = ?`,
        sessionId,
      );
      return Boolean(row) && !row.revoked_at && row.expires_at > nowMs()
        && row.device_status === 'active';
    } catch {
      return true; // identity tables absent (partial test DBs): do not kill streams
    }
  }

  // ---- trash bin -------------------------------------------------------------
  // Soft-deleted entities stay restorable for 30 days, then are purged
  // opportunistically when the owner lists their trash. Authorization
  // mirrors the sync deletion rules per entity.
  const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
  function trashRows(user) {
    const items = [];
    const wsName = id => workspaceById(id)?.name ?? null;
    for (const r of all('SELECT * FROM tasks WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC')) {
      const ws = workspaceById(r.workspace_id);
      if (!canAccess(ws, user.id)) continue;
      if (r.creator_id !== user.id && !isWsOwner(ws, user.id)) continue;
      items.push({kind: 'tasks', id: r.id, title: r.title, deletedAt: r.deleted_at, workspaceName: wsName(r.workspace_id), row: r});
    }
    for (const r of all('SELECT * FROM time_blocks WHERE deleted_at IS NOT NULL AND owner_id = ? ORDER BY deleted_at DESC', user.id)) {
      items.push({kind: 'blocks', id: r.id, title: r.title, deletedAt: r.deleted_at, workspaceName: wsName(r.workspace_id), row: r});
    }
    for (const r of all('SELECT * FROM habits WHERE deleted_at IS NOT NULL AND user_id = ? ORDER BY deleted_at DESC', user.id)) {
      items.push({kind: 'habits', id: r.id, title: r.name, deletedAt: r.deleted_at, workspaceName: null, row: r});
    }
    for (const r of all('SELECT * FROM projects WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC')) {
      const ws = workspaceById(r.workspace_id);
      if (!canAccess(ws, user.id)) continue;
      if (r.created_by !== user.id && !isWsOwner(ws, user.id)) continue;
      items.push({kind: 'projects', id: r.id, title: r.name, deletedAt: r.deleted_at, workspaceName: wsName(r.workspace_id), row: r});
    }
    for (const r of all('SELECT * FROM subtasks WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC')) {
      const task = get('SELECT * FROM tasks WHERE id = ?', r.task_id);
      if (!task) continue;
      const ws = workspaceById(task.workspace_id);
      if (!canAccess(ws, user.id)) continue;
      if (!canEditSubtasks(task, ws, user.id) && r.created_by !== user.id) continue;
      items.push({kind: 'subtasks', id: r.id, title: r.title, deletedAt: r.deleted_at,
        workspaceName: wsName(task.workspace_id), parentTitle: task.title,
        parentDeleted: Boolean(task.deleted_at), row: r});
    }
    for (const r of all('SELECT * FROM task_reports WHERE deleted_at IS NOT NULL AND author_id = ? ORDER BY deleted_at DESC', user.id)) {
      const task = get('SELECT * FROM tasks WHERE id = ?', r.task_id);
      items.push({kind: 'reports', id: r.id, title: String(r.body).slice(0, 80), deletedAt: r.deleted_at,
        workspaceName: task ? wsName(task.workspace_id) : null,
        parentTitle: task?.title ?? null, parentDeleted: !task || Boolean(task.deleted_at), row: r});
    }
    return items.sort((a, b) => b.deletedAt - a.deletedAt);
  }
  const TRASH_TABLES = {
    tasks: 'tasks', blocks: 'time_blocks', habits: 'habits',
    projects: 'projects', subtasks: 'subtasks', reports: 'task_reports',
  };
  function purgeTrashItem(item) {
    run(`DELETE FROM ${TRASH_TABLES[item.kind]} WHERE id = ?`, item.id);
    run('INSERT OR IGNORE INTO purged_entities (id, kind, purged_at) VALUES (?, ?, ?)',
      item.id, item.kind, nowMs());
  }
  // Restore/purge of a shared-workspace entity changes what every
  // member sees: bump (and SSE-notify) all of them, not only the actor.
  function trashAffectedIds(user, item) {
    const ids = new Set([user.id]);
    const row = item.row || {};
    let ws = null;
    if (item.kind === 'tasks' || item.kind === 'projects') ws = workspaceById(row.workspace_id);
    else if (item.kind === 'blocks' && row.visibility === 'shared') ws = workspaceById(row.workspace_id);
    else if (item.kind === 'subtasks' || item.kind === 'reports') {
      const parent = get('SELECT workspace_id FROM tasks WHERE id = ?', row.task_id);
      if (parent) ws = workspaceById(parent.workspace_id);
    }
    if (ws && ws.kind === 'shared') for (const m of membersOf(ws)) ids.add(m.id);
    return ids;
  }
  function listTrash(user) {
    ensurePersonalIfNeeded(user.id);
    const cutoff = nowMs() - TRASH_RETENTION_MS;
    return tx(() => {
      const items = trashRows(user);
      const alive = [];
      let purged = 0;
      const affected = new Set();
      for (const item of items) {
        if (item.deletedAt < cutoff) {
          for (const id of trashAffectedIds(user, item)) affected.add(id);
          purgeTrashItem(item); purged += 1;
        } else alive.push(item);
      }
      if (purged) bumpVersions([...affected]);
      return {
        retentionDays: 30,
        items: alive.map(({row, ...rest}) => rest),
      };
    });
  }
  function trashAction(user, body, action) {
    const kind = body?.kind;
    const id = body?.id;
    if (!TRASH_TABLES[kind] || typeof id !== 'string') throw bad('invalid_trash_item');
    return tx(() => {
      const item = trashRows(user).find(i => i.kind === kind && i.id === id);
      if (!item) throw new HttpError(404, 'trash_item_not_found');
      const affected = trashAffectedIds(user, item);
      if (action === 'purge') {
        purgeTrashItem(item);
      } else {
        if (item.parentDeleted) throw new HttpError(409, 'parent_deleted');
        const table = TRASH_TABLES[kind];
        const hasVersion = kind !== 'reports';
        run(`UPDATE ${table} SET deleted_at = NULL${hasVersion ? ', version = version + 1, updated_at = ?' : ''} WHERE id = ?`,
          ...(hasVersion ? [nowMs(), id] : [id]));
        if (kind === 'tasks') history(id, user.id, 'restored');
      }
      bumpVersions([...affected]);
      return {ok: true, kind, id, action};
    });
  }

  // ---- export / import -------------------------------------------------------
  // Export is the exporter's own view (projection) plus the FULL habit
  // entry history (projection carries only the trailing 7 days). Private
  // plans in it are the exporter's only, by construction of projection().
  function exportData(user) {
    ensurePersonalIfNeeded(user.id);
    const state = projection(user);
    for (const habit of state.habits) {
      habit.entries = all(
        'SELECT date, value FROM habit_entries WHERE habit_id = ? AND user_id = ? ORDER BY date ASC',
        habit.id, user.id,
      );
    }
    return {
      format: 'karnama-export',
      version: 1,
      exportedAt: new Date(nowMs()).toISOString(),
      exporter: {id: user.id, name: user.display_name ?? user.displayName ?? userName(user.id)},
      state,
    };
  }

  // Import is an honest MERGE with full id remapping: nothing is
  // overwritten or deleted, foreign ids never enter the DB, shared
  // workspaces are recreated as new workspaces owned by the importer
  // (other members are not added), and every skipped/adjusted entity is
  // counted in the returned report. Safe into any account, including the
  // exporter's own (it duplicates rather than wedging sync).
  function importData(user, payload) {
    const data = payload?.format === 'karnama-export' ? payload.state : payload;
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw bad('invalid_import');
    const arr = key => {
      const v = data[key];
      if (v === undefined) return [];
      if (!Array.isArray(v) || v.length > 20000) throw bad('invalid_import');
      return v.filter(x => x && typeof x === 'object');
    };
    const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
    const dateOrNull = v => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
    const tsOrNow = v => (Number.isFinite(v) && v > 0 ? Math.trunc(v) : nowMs());
    const exporterId = payload?.exporter?.id || data.user?.id || null;
    const report = {
      workspaces: 0, teams: 0, projects: 0, tasks: 0, subtasks: 0,
      reports: 0, blocks: 0, habits: 0, habitEntries: 0,
      skipped: {teamMembers: 0, assignees: 0, entities: 0},
    };
    return tx(() => {
      ensurePersonal(user.id);
      const now = nowMs();
      const personal = get(
        "SELECT * FROM workspaces WHERE owner_user_id = ? AND kind = 'personal'", user.id);
      // Workspaces: personal merges into importer's personal; shared are
      // recreated owned by the importer.
      const wsMap = new Map();
      for (const ws of arr('workspaces')) {
        if (!ws.id) continue;
        if (!ws.shared && ws.kind !== 'shared') { wsMap.set(ws.id, personal.id); continue; }
        const id = randomUUID();
        run(
          'INSERT INTO workspaces (id, name, owner_user_id, bootstrap_completed, created_at, kind, color) VALUES (?, ?, ?, 0, ?, ?, ?)',
          id, str(ws.name, 120) || 'فضای واردشده', user.id, now, 'shared',
          typeof ws.color === 'string' && HEX_COLOR_RE.test(ws.color) ? ws.color : null,
        );
        wsMap.set(ws.id, id);
        report.workspaces += 1;
      }
      const mapWs = ref => wsMap.get(ref) || personal.id;
      // Teams (members other than the importer cannot be added).
      const teamMap = new Map();
      for (const ws of arr('workspaces')) {
        for (const team of Array.isArray(ws.teams) ? ws.teams : []) {
          if (!team?.id || !team.name) continue;
          const id = randomUUID();
          run('INSERT INTO workspace_teams (id, workspace_id, name, created_by, created_at) VALUES (?, ?, ?, ?, ?)',
            id, mapWs(ws.id), str(team.name, 120), user.id, now);
          teamMap.set(team.id, id);
          report.teams += 1;
          const memberRefs = Array.isArray(team.members) ? team.members : [];
          let importerInTeam = false;
          for (const ref of memberRefs) {
            if (ref === exporterId || ref === user.id) importerInTeam = true;
            else report.skipped.teamMembers += 1;
          }
          if (importerInTeam) {
            run('INSERT OR IGNORE INTO workspace_team_members (team_id, user_id) VALUES (?, ?)', id, user.id);
          }
        }
      }
      // Projects (archived preserved).
      const projectMap = new Map();
      for (const pr of arr('projects')) {
        if (!pr.id || !pr.name) { report.skipped.entities += 1; continue; }
        const id = randomUUID();
        run(
          'INSERT INTO projects (id, workspace_id, name, color, archived, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          id, mapWs(pr.ws || pr.workspaceId), str(pr.name, 120),
          typeof pr.color === 'string' && HEX_COLOR_RE.test(pr.color) ? pr.color : null,
          pr.archived ? 1 : 0, user.id, now, now,
        );
        projectMap.set(pr.id, id);
        report.projects += 1;
      }
      // Blocks first so private plans can link to them.
      const blockMap = new Map();
      for (const b of arr('blocks')) {
        const start = Number.isFinite(b.start) ? b.start : b.startMin;
        const end = Number.isFinite(b.end) ? b.end : b.endMin;
        if (!b.id || !b.title || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
          report.skipped.entities += 1; continue;
        }
        const id = randomUUID();
        run(
          `INSERT INTO time_blocks (id, workspace_id, owner_id, project_id, title, date,
             start_min, end_min, recurrence, weekdays_json, visibility, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          id, mapWs(b.ws || b.workspaceId), user.id,
          projectMap.get(b.project || b.projectId) || null,
          str(b.title, 500), dateOrNull(b.date),
          Math.max(0, Math.min(1440, Math.trunc(start))),
          Math.max(0, Math.min(1440, Math.trunc(end))),
          cleanRecurrence(b.recurrence || null),
          Array.isArray(b.weekdays) ? JSON.stringify(cleanWeekdays(b.weekdays)) : null,
          b.visibility === 'shared' ? 'shared' : 'personal', now, now,
        );
        blockMap.set(b.id, id);
        report.blocks += 1;
      }
      // Tasks + importer's private plan.
      const taskMap = new Map();
      for (const t of arr('tasks')) {
        if (!t.id || !t.title) { report.skipped.entities += 1; continue; }
        const wsId = mapWs(t.ws || t.workspaceId);
        const teamId = t.teamId ? (teamMap.get(t.teamId) || null) : null;
        let assigneeId = null;
        let assigneeName = null;
        if (t.assignee === 'team' && teamId) assigneeName = 'team';
        else if (t.assignee === 'me' || (exporterId && t.assigneeId === exporterId)) assigneeId = user.id;
        else if (t.assigneeId || (t.assignee && t.assignee !== 'me')) {
          // Someone else's assignment cannot transfer; task lands with
          // the importer and the report says so.
          assigneeId = user.id;
          report.skipped.assignees += 1;
        }
        const status = TASK_STATUSES.includes(t.status)
          ? t.status : (t.done ? 'done' : 'open');
        const cancelReason = status === 'canceled' ? cleanCancelReason(t.cancelReason ?? t.cancel_reason) : null;
        const canceledAt = status === 'canceled' ? tsOrNow(t.canceledAt ?? t.canceled_at) : null;
        const id = randomUUID();
        run(
          `INSERT INTO tasks (id, workspace_id, project_id, team_id, title, notes, creator_id,
             assignee_id, assignee_name, due_date, recurrence, status, cancel_reason, canceled_at, sooner, assignment_status,
             created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'none', ?, ?)`,
          id, wsId, projectMap.get(t.project || t.projectId) || null, teamId,
          str(t.title, 500), str(t.notes, 10000), user.id,
          assigneeId, assigneeName, dateOrNull(t.due || t.dueDate),
          cleanRecurrence(t.recurrence || null), status, cancelReason, canceledAt, t.sooner ? 1 : 0,
          tsOrNow(t.createdAt), now,
        );
        taskMap.set(t.id, id);
        report.tasks += 1;
        const planned = dateOrNull(t.planned);
        const reminder = typeof t.reminderAt === 'string' ? t.reminderAt.slice(0, 64)
          : (typeof t.reminder === 'string' ? t.reminder.slice(0, 64) : null);
        const privateNote = str(t.privateNote, 10000) || null;
        const blockId = t.blockId ? (blockMap.get(t.blockId) || null) : null;
        if (planned || reminder || privateNote || blockId) {
          run(
            `INSERT INTO private_plans (task_id, user_id, planned_date, reminder_at, private_note, block_id, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            id, user.id, planned, reminder, privateNote, blockId, now,
          );
        }
        if (blockId) {
          run('INSERT OR IGNORE INTO task_block_links (task_id, block_id) VALUES (?, ?)', id, blockId);
        }
      }
      for (const s of arr('subtasks')) {
        const taskId = taskMap.get(s.taskId);
        if (!taskId || !s.title) { report.skipped.entities += 1; continue; }
        run(
          `INSERT INTO subtasks (id, task_id, title, done, sort_order, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          randomUUID(), taskId, str(s.title, 500), s.done ? 1 : 0,
          Number.isFinite(s.sortOrder) ? Math.trunc(s.sortOrder) : 0,
          user.id, tsOrNow(s.createdAt), now,
        );
        report.subtasks += 1;
      }
      for (const r of arr('reports')) {
        const taskId = taskMap.get(r.taskId);
        if (!taskId || !r.body) { report.skipped.entities += 1; continue; }
        run(
          'INSERT INTO task_reports (id, task_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)',
          randomUUID(), taskId, user.id, str(r.body, 10000), tsOrNow(r.createdAt),
        );
        report.reports += 1;
      }
      // Habits with FULL entry history, dates preserved exactly.
      for (const h of arr('habits')) {
        if (!h.id || !h.name) { report.skipped.entities += 1; continue; }
        const id = randomUUID();
        run(
          `INSERT INTO habits (id, user_id, name, type, unit, target, weekly_target,
             monthly_target, weekdays_json, start_date, end_date, reminder_at,
             archived, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          id, user.id, str(h.name, 120),
          ['bool', 'qty', 'duration', 'count'].includes(h.type) ? h.type : 'bool',
          str(h.unit, 32) || null,
          Number.isFinite(h.target) ? h.target : null,
          Number.isFinite(h.weeklyTarget) ? h.weeklyTarget : null,
          Number.isFinite(h.monthlyTarget) ? h.monthlyTarget : null,
          Array.isArray(h.weekdays) ? JSON.stringify(cleanWeekdays(h.weekdays)) : null,
          dateOrNull(h.startDate), dateOrNull(h.endDate),
          typeof h.reminder === 'string' ? h.reminder.slice(0, 64) : null,
          h.archived ? 1 : 0,
          Number.isFinite(h.sortOrder) ? Math.trunc(h.sortOrder) : 0,
          now, now,
        );
        report.habits += 1;
        const entries = Array.isArray(h.entries) ? h.entries : [];
        for (const e of entries) {
          const date = dateOrNull(e?.date);
          if (!date || !Number.isFinite(e.value)) continue;
          run(
            `INSERT INTO habit_entries (id, habit_id, user_id, date, value, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(habit_id, date) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
            randomUUID(), id, user.id, date, e.value, now, now,
          );
          report.habitEntries += 1;
        }
      }
      bumpVersions([user.id]);
      return {ok: true, report};
    });
  }

  // ---- router ------------------------------------------------------------------
  // ---- Interstitial Daily Capture (migration 020) --------------------------
  const NOTE_TIME_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  function dailyNoteProjection(row) {
    return {
      id: row.id,
      noteDate: row.note_date,
      entryTime: row.entry_time,
      content: row.content,
      workspaceId: row.workspace_id ?? null,
      projectId: row.project_id ?? null,
      isImportant: Boolean(row.is_important),
      linkedTaskId: row.linked_task_id ?? null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
  function visibleDailyNoteRows(userId, noteDate = null) {
    if (noteDate) {
      return all(
        `SELECT * FROM daily_note_entries
         WHERE user_id = ? AND note_date = ? AND deleted_at IS NULL
         ORDER BY entry_time ASC, created_at ASC, id ASC`,
        userId, noteDate,
      );
    }
    return all(
      `SELECT * FROM daily_note_entries
       WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY note_date ASC, entry_time ASC, created_at ASC, id ASC`,
      userId,
    );
  }
  function resolveDailyNoteScope(user, workspaceIdRaw, projectIdRaw, linkedTaskIdRaw) {
    let wsId = null;
    if (workspaceIdRaw !== undefined && workspaceIdRaw !== null && workspaceIdRaw !== '') {
      if (typeof workspaceIdRaw !== 'string' || workspaceIdRaw.length > 200) throw bad('invalid_workspace');
      const ws = workspaceById(workspaceIdRaw);
      if (!ws || !canAccess(ws, user.id)) throw forbidden('unauthorized_workspace');
      wsId = ws.id;
    }
    let projId = null;
    if (projectIdRaw !== undefined && projectIdRaw !== null && projectIdRaw !== '') {
      if (typeof projectIdRaw !== 'string' || projectIdRaw.length > 200) throw bad('invalid_project');
      const proj = get('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL', projectIdRaw);
      const projWs = proj && workspaceById(proj.workspace_id);
      if (!proj || !projWs || !canAccess(projWs, user.id)) throw forbidden('unauthorized_project');
      if (wsId && proj.workspace_id !== wsId) throw bad('project_workspace_mismatch');
      wsId = wsId || proj.workspace_id;
      projId = proj.id;
    }
    let taskId = null;
    if (linkedTaskIdRaw !== undefined && linkedTaskIdRaw !== null && linkedTaskIdRaw !== '') {
      if (typeof linkedTaskIdRaw !== 'string' || linkedTaskIdRaw.length > 200) throw bad('invalid_task');
      const tk = get('SELECT * FROM tasks WHERE id = ? AND deleted_at IS NULL', linkedTaskIdRaw);
      const tkWs = tk && workspaceById(tk.workspace_id);
      if (!tk || !tkWs || !canAccess(tkWs, user.id)) throw notFound('task_not_found');
      taskId = tk.id;
    }
    return {wsId, projId, taskId};
  }
  function createDailyNote(user, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_daily_note');
    const noteDate = parseValidDate(body.noteDate ?? body.date).value;
    if (!noteDate) throw bad('invalid_date');
    const entryTime = typeof (body.entryTime ?? body.time) === 'string' ? String(body.entryTime ?? body.time).trim() : '';
    if (!NOTE_TIME_RE.test(entryTime)) throw bad('invalid_time');
    const content = typeof body.content === 'string' ? body.content.trim().slice(0, 2000) : '';
    if (!content) throw bad('invalid_content');
    const isImportant = body.isImportant === true || body.isImportant === 1 ? 1 : 0;
    const {wsId, projId, taskId} = resolveDailyNoteScope(user, body.workspaceId, body.projectId, body.linkedTaskId);
    const rawId = typeof body.id === 'string' && UUID_RE.test(body.id) ? body.id : null;
    if (rawId) {
      const existing = get('SELECT * FROM daily_note_entries WHERE id = ?', rawId);
      if (existing) {
        if (existing.user_id !== user.id) throw forbidden('unauthorized_daily_note');
        return {entry: dailyNoteProjection(existing), version: syncVersion(user.id)};
      }
    }
    const id = rawId || randomUUID();
    const now = nowMs();
    run(
      `INSERT INTO daily_note_entries
        (id, user_id, note_date, entry_time, content, workspace_id, project_id, is_important, linked_task_id, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      id, user.id, noteDate, entryTime, content, wsId, projId, isImportant, taskId, now, now,
    );
    bumpVersions([user.id]);
    const row = get('SELECT * FROM daily_note_entries WHERE id = ?', id);
    return {entry: dailyNoteProjection(row), version: syncVersion(user.id)};
  }
  function patchDailyNote(user, noteId, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_daily_note');
    const cur = get('SELECT * FROM daily_note_entries WHERE id = ? AND user_id = ? AND deleted_at IS NULL', noteId, user.id);
    if (!cur) throw notFound('daily_note_not_found');
    let noteDate = cur.note_date;
    if (has(body, 'noteDate') || has(body, 'date')) {
      noteDate = parseValidDate(has(body, 'noteDate') ? body.noteDate : body.date).value;
      if (!noteDate) throw bad('invalid_date');
    }
    let entryTime = cur.entry_time;
    if (has(body, 'entryTime') || has(body, 'time')) {
      const rawT = has(body, 'entryTime') ? body.entryTime : body.time;
      entryTime = typeof rawT === 'string' ? rawT.trim() : '';
      if (!NOTE_TIME_RE.test(entryTime)) throw bad('invalid_time');
    }
    let content = cur.content;
    if (has(body, 'content')) {
      content = typeof body.content === 'string' ? body.content.trim().slice(0, 2000) : '';
      if (!content) throw bad('invalid_content');
    }
    const isImportant = has(body, 'isImportant') ? (body.isImportant ? 1 : 0) : cur.is_important;
    const nextWsRaw = has(body, 'workspaceId') ? body.workspaceId : cur.workspace_id;
    const nextProjRaw = has(body, 'projectId') ? body.projectId : (has(body, 'workspaceId') && body.workspaceId !== cur.workspace_id ? null : cur.project_id);
    const nextTaskRaw = has(body, 'linkedTaskId') ? body.linkedTaskId : cur.linked_task_id;
    const {wsId, projId, taskId} = resolveDailyNoteScope(user, nextWsRaw, nextProjRaw, nextTaskRaw);
    const now = nowMs();
    run(
      `UPDATE daily_note_entries
       SET note_date = ?, entry_time = ?, content = ?, workspace_id = ?, project_id = ?, is_important = ?, linked_task_id = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      noteDate, entryTime, content, wsId, projId, isImportant, taskId, now, noteId, user.id,
    );
    bumpVersions([user.id]);
    const updated = get('SELECT * FROM daily_note_entries WHERE id = ?', noteId);
    return {entry: dailyNoteProjection(updated), version: syncVersion(user.id)};
  }
  function deleteDailyNote(user, noteId) {
    const cur = get('SELECT * FROM daily_note_entries WHERE id = ? AND user_id = ? AND deleted_at IS NULL', noteId, user.id);
    if (!cur) throw notFound('daily_note_not_found');
    const now = nowMs();
    run('UPDATE daily_note_entries SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ?', now, now, noteId, user.id);
    bumpVersions([user.id]);
    return {ok: true, id: noteId, version: syncVersion(user.id)};
  }

  const handler = async (request, response, ctx = {}) => {
    const url = ctx.url ?? new URL(request.url, `http://${request.headers?.host || 'localhost'}`);
    const path = url.pathname;
    if (!path.startsWith('/api/v5/') && path !== '/api/v5') return false;
    const reply = ctx.reply ?? ((status, data = {}) => {
      response.writeHead(status, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'});
      response.end(JSON.stringify(data));
    });
    const user = ctx.user;
    try {
      if (!user?.id) { reply(401, {error: 'unauthorized'}); return true; }
      const method = String(request.method || 'GET').toUpperCase();
      const segments = path.split('/').filter(Boolean).map(s => {
        try { return decodeURIComponent(s); } catch { throw bad('invalid_path'); }
      }); // ['api','v5',...]
      const rest = segments.slice(2);

      if (rest.length === 1 && rest[0] === 'events') {
        if (method !== 'GET') { reply(405, {error: 'method_not_allowed'}); return true; }
        ensurePersonalIfNeeded(user.id);
        let set = subscribers.get(user.id);
        if (!set) { set = new Set(); subscribers.set(user.id, set); }
        if (set.size >= 10) { reply(429, {error: 'too_many_event_streams'}); return true; }
        response.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-store',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        });
        const entry = {
          res: response,
          sessionId: user.session?.sessionId || null,
          deviceId: user.deviceId || null,
          cleanup: () => {},
        };
        set.add(entry);
        // Padding comment flushes intermediate proxy buffers (e.g. a host
        // reverse proxy in front of the docker nginx) so the first event
        // is not held back; named ping events let the client watchdog
        // detect a silently dead stream.
        response.write(`: ${' '.repeat(3072)}\n\n`);
        response.write(`retry: 3000\nevent: version\ndata: ${JSON.stringify({version: syncVersion(user.id)})}\n\n`);
        const heartbeatMs = Math.max(10, Number(sseHeartbeatMs) || 20000);
        const heartbeat = setInterval(() => {
          // Re-validate the session on every heartbeat: a stream must not
          // outlive logout/revocation/expiry even if a close hook was
          // missed (e.g. revocation from another process).
          if (entry.sessionId && !streamSessionValid(entry.sessionId)) {
            entry.cleanup();
            try { response.end(); } catch {}
            return;
          }
          try {
            response.write(`event: ping\ndata: ${JSON.stringify({version: syncVersion(user.id)})}\n\n`);
          } catch { entry.cleanup(); }
        }, heartbeatMs);
        if (heartbeat.unref) heartbeat.unref();
        entry.cleanup = () => { clearInterval(heartbeat); set.delete(entry); };
        request.on('close', entry.cleanup);
        response.on('close', entry.cleanup);
        return true;
      }
      if (rest.length === 1 && rest[0] === 'daily-notes') {
        ensurePersonalIfNeeded(user.id);
        if (method === 'GET') {
          const dateParam = url.searchParams.get('date');
          let rows;
          if (dateParam !== null && dateParam !== '') {
            const vd = parseValidDate(dateParam);
            if (!vd.value) throw bad('invalid_date');
            rows = visibleDailyNoteRows(user.id, vd.value);
          } else {
            rows = visibleDailyNoteRows(user.id);
          }
          reply(200, {entries: rows.map(dailyNoteProjection), version: syncVersion(user.id)});
          return true;
        }
        if (method === 'POST') {
          const body = await readJsonBody(request, ctx);
          reply(201, createDailyNote(user, body));
          return true;
        }
        reply(405, {error: 'method_not_allowed'});
        return true;
      }
      if (rest.length === 2 && rest[0] === 'daily-notes') {
        ensurePersonalIfNeeded(user.id);
        const noteId = rest[1];
        if (method === 'PATCH') {
          const body = await readJsonBody(request, ctx);
          reply(200, patchDailyNote(user, noteId, body));
          return true;
        }
        if (method === 'DELETE') {
          reply(200, deleteDailyNote(user, noteId));
          return true;
        }
        reply(405, {error: 'method_not_allowed'});
        return true;
      }
      if (rest.length === 1 && rest[0] === 'state') {
        if (method !== 'GET') { reply(405, {error: 'method_not_allowed'}); return true; }
        const rlState = allowSyncRequest(user.id);
        if (!rlState.ok) {
          try { response.setHeader('Retry-After', String(rlState.retryAfter)); } catch {}
          reply(429, {error: 'rate_limited', retryAfter: rlState.retryAfter});
          return true;
        }
        ensurePersonalIfNeeded(user.id);
        const since = Number(url.searchParams.get('since'));
        if (Number.isFinite(since) && since > 0 && since === syncVersion(user.id)) {
          reply(200, {version: since, unchanged: true});
          return true;
        }
        const state = projection(user);
        reply(200, {...state, state});
        return true;
      }
      if (rest.length === 1 && rest[0] === 'sync') {
        if (method !== 'POST') { reply(405, {error: 'method_not_allowed'}); return true; }
        const rlSync = allowSyncRequest(user.id);
        if (!rlSync.ok) {
          try { response.setHeader('Retry-After', String(rlSync.retryAfter)); } catch {}
          reply(429, {error: 'rate_limited', retryAfter: rlSync.retryAfter});
          return true;
        }
        reply(200, syncState(user, await readJsonBody(request, ctx)));
        if (onSync) {
          try {
            const pending = onSync(user.id);
            if (pending && typeof pending.catch === 'function') pending.catch(() => {});
          } catch { /* calendar sync must never fail state sync */ }
        }
        return true;
      }
      if (rest.length === 1 && rest[0] === 'trash') {
        if (method === 'GET') { reply(200, listTrash(user)); return true; }
        reply(405, {error: 'method_not_allowed'}); return true;
      }
      if (rest.length === 2 && rest[0] === 'trash' && (rest[1] === 'restore' || rest[1] === 'purge')) {
        if (method !== 'POST') { reply(405, {error: 'method_not_allowed'}); return true; }
        reply(200, trashAction(user, await readJsonBody(request, ctx), rest[1]));
        return true;
      }
      if (rest.length === 1 && rest[0] === 'export') {
        if (method !== 'GET') { reply(405, {error: 'method_not_allowed'}); return true; }
        reply(200, exportData(user));
        return true;
      }
      if (rest.length === 1 && rest[0] === 'import') {
        if (method !== 'POST') { reply(405, {error: 'method_not_allowed'}); return true; }
        reply(200, importData(user, await readJsonBody(request, ctx)));
        return true;
      }
      if (rest[0] === 'tasks' && rest.length === 1) {
        if (method === 'GET') { reply(200, listTasks(user, url.searchParams.get('scope') ?? 'mine')); return true; }
        if (method === 'POST') {
          const result = createTask(user, await readJsonBody(request, ctx), request.headers?.['idempotency-key']);
          reply(result.status, result.data);
          return true;
        }
        reply(405, {error: 'method_not_allowed'});
        return true;
      }
      if (rest[0] === 'tasks' && rest.length === 2) {
        if (method === 'GET') {
          ensurePersonalIfNeeded(user.id);
          const task = loadVisibleTask(rest[1], user);
          const detail = taskDetailCollections([task.id], user.id);
          reply(200, {
            task: singleTaskProjection(task.id, user.id),
            subtasks: detail.subtasks,
            reports: detail.reports,
            taskHistory: detail.taskHistory,
      dailyNotes: visibleDailyNoteRows(user.id).map(dailyNoteProjection),
            version: syncVersion(user.id),
          });
          return true;
        }
        if (method === 'PATCH') {
          reply(200, patchTask(user, rest[1], await readJsonBody(request, ctx)));
          return true;
        }
        if (method === 'DELETE') { reply(200, deleteTask(user, rest[1])); return true; }
        reply(405, {error: 'method_not_allowed'});
        return true;
      }
      if (rest[0] === 'workspaces' && rest.length === 1) {
        if (method !== 'POST') { reply(405, {error: 'method_not_allowed'}); return true; }
        const result = createWorkspace(user, await readJsonBody(request, ctx));
        reply(result.status, result.data);
        return true;
      }
      if (rest[0] === 'workspaces' && rest.length === 2) {
        if (method === 'GET') { reply(200,workspaceManagement(user,rest[1])); return true; }
        if (method === 'PATCH') { reply(200,patchWorkspace(user,rest[1],await readJsonBody(request,ctx))); return true; }
        if (method !== 'DELETE') { reply(405, {error: 'method_not_allowed'}); return true; }
        reply(200, deleteWorkspace(user, rest[1]));
        return true;
      }
      if (rest[0] === 'workspaces' && rest.length === 3 && rest[2] === 'teams') {
        if (method !== 'POST') { reply(405, {error: 'method_not_allowed'}); return true; }
        reply(201, createTeam(user, rest[1], await readJsonBody(request, ctx)));
        return true;
      }
      if (rest[0] === 'habits' && rest.length === 1) {
        if (method !== 'POST') { reply(405, {error: 'method_not_allowed'}); return true; }
        const result = createHabit(user, await readJsonBody(request, ctx));
        reply(result.status, result.data);
        return true;
      }
      if (rest[0] === 'habits' && rest.length === 3 && rest[2] === 'entries') {
        if (method !== 'POST') { reply(405, {error: 'method_not_allowed'}); return true; }
        reply(201, addHabitEntry(user, rest[1], await readJsonBody(request, ctx)));
        return true;
      }
      if (rest[0] === 'reminders' && rest.length === 2 && rest[1] === 'due') {
        if (method !== 'GET') { reply(405, {error: 'method_not_allowed'}); return true; }
        reply(200, remindersDue(user, url));
        return true;
      }
      reply(404, {error: 'not_found'});
      return true;
    } catch (err) {
      if (err instanceof HttpError) {
        reply(err.status, {error: err.error});
      } else {
        console.error('v5 handler error', err);
        reply(500, {error: 'internal'});
      }
      return true;
    }
  };
  // Controls for app.js auth/membership routes (see notifyUsers above).
  handler.notifyUsers = notifyUsers;
  handler.closeStreams = closeStreams;
  function withMcpIdempotency(user, prefix, idempotencyKey, body, runFn) {
    if (typeof idempotencyKey !== 'string' || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      throw bad('invalid_idempotency_key');
    }
    const opKey = `${prefix}:${idempotencyKey}`;
    const payloadHash = createHash('sha256').update(stableStringify(body)).digest('hex');
    const existing = get(
      'SELECT * FROM idempotency_records WHERE user_id = ? AND op_key = ?', user.id, opKey,
    );
    if (existing) {
      if (existing.payload_hash !== payloadHash) throw new HttpError(409, 'idempotency_conflict');
      return {status: existing.status_code, data: JSON.parse(existing.response_json)};
    }
    const result = runFn();
    run(
      'INSERT INTO idempotency_records (user_id, op_key, payload_hash, status_code, response_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      user.id, opKey, payloadHash, result.status, JSON.stringify(result.data), new Date().toISOString(),
    );
    return result;
  }
  function createHabitMcp(user, body, idempotencyKey) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_habit');
    return tx(() => withMcpIdempotency(user, 'mcp:habit', idempotencyKey, body, () => {
      const op = newOp(user.id);
      ensurePersonal(user.id);
      const safeBody = {...body, archived: false};
      const fields = normalizeHabitFields(safeBody, null);
      if (fields.target !== null && fields.target <= 0) throw bad('invalid_habit_target');
      if (fields.weekly_target !== null && (fields.weekly_target < 1 || fields.weekly_target > 7 || !Number.isInteger(fields.weekly_target))) {
        throw bad('invalid_habit_target');
      }
      const now = nowMs();
      const id = serverIdFor(`habit:${user.id}`, null);
      run(
        `INSERT INTO habits (id, user_id, name, type, unit, target, weekly_target, monthly_target,
         weekdays_json, start_date, end_date, reminder_at, archived, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
        id, user.id, fields.name, fields.type, fields.unit, fields.target, fields.weekly_target,
        fields.monthly_target, fields.weekdays_json, fields.start_date, fields.end_date,
        fields.reminder_at, fields.sort_order, now, now,
      );
      markChanged(op);
      const habit = get('SELECT * FROM habits WHERE id = ?', id);
      finishOp(op);
      return {status: 201, data: {habit: habitProjection(habit, user.id), version: syncVersion(user.id)}};
    }));
  }
  function patchHabit(user, habitId, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_habit');
    return tx(() => {
      const op = newOp(user.id);
      ensurePersonal(user.id);
      const habit = findExisting('habits', habitId, [`habit:${user.id}`]);
      if (!habit || habit.deleted_at || habit.user_id !== user.id) throw notFound('habit_not_found');
      if (has(body, 'type') && body.type !== habit.type) throw new HttpError(409, 'habit_type_immutable');
      if (habit.type === 'bool' && has(body, 'target') && body.target !== 1) throw bad('invalid_habit_target');
      if (has(body, 'archived')) throw forbidden('archive_not_allowed');
      const allowed = {};
      for (const k of ['name', 'target', 'unit', 'weeklyTarget', 'weekdays', 'startDate', 'endDate']) {
        if (has(body, k)) allowed[k] = body[k];
      }
      if (!Object.keys(allowed).length) throw bad('empty_update');
      const fields = normalizeHabitFields(allowed, habit);
      if (fields.target !== null && fields.target <= 0) throw bad('invalid_habit_target');
      if (fields.weekly_target !== null && (fields.weekly_target < 1 || fields.weekly_target > 7 || !Number.isInteger(fields.weekly_target))) {
        throw bad('invalid_habit_target');
      }
      updateRow(op, 'habits', habit, fields, {});
      markChanged(op);
      finishOp(op);
      const updated = get('SELECT * FROM habits WHERE id = ?', habit.id);
      return {habit: habitProjection(updated, user.id), version: syncVersion(user.id)};
    });
  }
  function projectProjectionRow(p) {
    return {
      id: p.id, name: p.name, ws: p.workspace_id, workspaceId: p.workspace_id,
      color: safeColor(p.color), archived: Boolean(p.archived),
      creatorId: p.created_by ?? null, version: p.version ?? 1,
    };
  }
  function createProjectMcp(user, body, idempotencyKey) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_project');
    return tx(() => {
      const personal = ensurePersonal(user.id);
      // Authorize the target on every request, including idempotent replays.
      const ws = resolveWorkspaceRef(pickAlias(body, 'workspaceId', 'ws'), user, personal);
      if (!canAccess(ws, user.id)) throw forbidden('unauthorized_workspace');
      return withMcpIdempotency(user, 'mcp:project', idempotencyKey, body, () => {
        const op = newOp(user.id);
        const name = cleanName(body.name, 'invalid_project_name');
        const color = has(body, 'color') && body.color !== null ? cleanColor(body.color) : null;
        const dup = get('SELECT id FROM projects WHERE workspace_id = ? AND name = ? AND deleted_at IS NULL', ws.id, name);
        if (dup) throw new HttpError(409, 'project_exists');
        const id = serverIdFor(`project:${ws.id}`, null);
        const now = nowMs();
        run(
          'INSERT INTO projects (id, workspace_id, name, color, archived, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?)',
          id, ws.id, name, color, user.id, now, now,
        );
        markChanged(op, ws);
        finishOp(op);
        const row = get('SELECT * FROM projects WHERE id = ?', id);
        return {status: 201, data: {project: projectProjectionRow(row), version: syncVersion(user.id)}};
      });
    });
  }
  function patchProject(user, projectId, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_project');
    return tx(() => {
      const op = newOp(user.id);
      ensurePersonal(user.id);
      const project = get('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL', projectId);
      if (!project) throw notFound('project_not_found');
      const ws = workspaceById(project.workspace_id);
      if (!ws || !canAccess(ws, user.id)) throw notFound('project_not_found');
      if (project.created_by !== user.id && !isWsOwner(ws, user.id)) throw forbidden('unauthorized_project');
      if (has(body, 'archived') || has(body, 'workspaceId') || has(body, 'ws')) throw forbidden('project_move_or_archive_not_allowed');
      const fields = {};
      if (has(body, 'name')) fields.name = cleanName(body.name, 'invalid_project_name');
      if (has(body, 'color')) fields.color = body.color === null ? null : cleanColor(body.color);
      if (!Object.keys(fields).length) throw bad('empty_update');
      if (has(fields, 'name') && fields.name !== project.name) {
        const dup = get('SELECT id FROM projects WHERE workspace_id = ? AND name = ? AND deleted_at IS NULL AND id != ?', ws.id, fields.name, project.id);
        if (dup) throw new HttpError(409, 'project_exists');
      }
      updateRow(op, 'projects', project, fields, {ws});
      markChanged(op, ws);
      finishOp(op);
      const updated = get('SELECT * FROM projects WHERE id = ?', project.id);
      return {project: projectProjectionRow(updated), version: syncVersion(user.id)};
    });
  }
  function createWorkspaceMcp(user, body, idempotencyKey) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('invalid_workspace');
    return tx(() => withMcpIdempotency(user, 'mcp:workspace', idempotencyKey, body, () => {
      const op = newOp(user.id);
      ensurePersonal(user.id);
      const name = cleanName(body.name, 'invalid_workspace_name');
      const color = has(body, 'color') && body.color !== null ? cleanColor(body.color) : cleanColor(null);
      const id = serverIdFor(`ws:${user.id}`, null);
      run(
        'INSERT INTO workspaces (id, name, owner_user_id, bootstrap_completed, created_at, kind, color) VALUES (?, ?, ?, 0, ?, ?, ?)',
        id, name, user.id, nowMs(), 'shared', color,
      );
      const ws = workspaceById(id);
      markChanged(op, ws);
      finishOp(op);
      return {status: 201, data: {workspace: workspaceProjection(ws, user.id), version: syncVersion(user.id)}};
    }));
  }
  // MCP uses the same permission checks, private projections, audit history and SSE notifications.
  handler.mcpDomain = Object.freeze({
    projection,
    createTask: mcpWrite(createTask),
    patchTask: mcpWrite(patchTask),
    createHabit: mcpWrite(createHabitMcp),
    patchHabit: mcpWrite(patchHabit),
    createProject: mcpWrite(createProjectMcp),
    patchProject: mcpWrite(patchProject),
    createWorkspace: mcpWrite(createWorkspaceMcp),
    patchWorkspace: mcpWrite(patchWorkspace),
  });
  return handler;
}
