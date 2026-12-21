// V5 notifications: assignment inbox pushes + task/habit reminders.
//
// Rules (also stated in Settings UI):
// - Task reminder: exactly at the owner's private-plan reminder_at.
//   Only the plan owner is notified; the payload carries the task title
//   and nothing else private (no notes, no private plan details).
// - Habit reminder: on the habit's selected weekdays (all days when
//   unset) at the habit's reminder time
//   (Asia/Tehran), unless already completed that day. Payload carries
//   the habit name only.
// - Assignment: when a task is created for, or reassigned to, another
//   member (or a team), each new assignee gets one push carrying the
//   workspace name + task title only.
// - Missed while the server was down: sent late within a 2h grace
//   window; older than that, dropped with a log line (never a flood of
//   stale notifications after a long outage).
// - Exactly once: reminder occurrences are claimed in push_sent_log
//   before sending; assignment pushes are queued in
//   notification_outbox inside the assigning transaction and claimed
//   pending -> sending before dispatch. Dead subscriptions (404/410)
//   are cleaned up by the sender (push.js).
import {randomUUID} from 'node:crypto';

export const NOTIFICATION_GRACE_MS = 2 * 60 * 60 * 1000;
const CLAIM_STALE_MS = 10 * 60 * 1000;
const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

const tehranDate = (ms) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date(ms));

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Occurrence instants (epoch ms) of a stored reminder value that fall in
// [fromMs, toMs]. Stored shapes (see v5.js cleanReminder): ISO datetime,
// date-only (09:00 Tehran), or 'HH:MM' time-of-day (daily, Tehran).
export function reminderOccurrences(stored, fromMs, toMs) {
  if (!stored || typeof stored !== 'string') return [];
  if (/^\d{1,2}:\d{2}$/.test(stored)) {
    const time = stored.padStart(5, '0');
    const out = [];
    let date = tehranDate(fromMs);
    const last = tehranDate(toMs);
    for (let i = 0; i < 10 && date <= last; i++) {
      const at = Date.parse(`${date}T${time}:00+03:30`);
      if (at >= fromMs && at <= toMs) out.push(at);
      date = addDays(date, 1);
    }
    return out;
  }
  const at = /^\d{4}-\d{2}-\d{2}$/.test(stored)
    ? Date.parse(`${stored}T09:00:00+03:30`)
    : Date.parse(stored);
  return Number.isFinite(at) && at >= fromMs && at <= toMs ? [at] : [];
}

function hasTable(db, name) {
  return Boolean(db.prepare(
    "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?",
  ).get(name));
}

// Queue assignment pushes for a task that was just created/reassigned.
// Called by the V5 handler inside the same transaction; recipients are
// derived from the stored task row so sync and granular paths agree.
// Returns the queued recipient ids.
export function queueAssignmentNotifications(db, taskId, actorId, now = Date.now()) {
  if (!hasTable(db, 'notification_outbox')) return [];
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
  if (!task || task.deleted_at || task.status === 'done'
    || task.assignment_status !== 'pending') return [];
  let recipients = [];
  if (task.assignee_id) {
    recipients = [task.assignee_id];
  } else if (task.assignee_name === 'team' && task.team_id) {
    recipients = db.prepare(
      'SELECT user_id FROM workspace_team_members WHERE team_id = ?',
    ).all(task.team_id).map(r => r.user_id);
  }
  recipients = [...new Set(recipients)]
    .filter(id => id && id !== actorId && id !== task.creator_id);
  if (!recipients.length) return [];
  const workspace = db.prepare('SELECT name FROM workspaces WHERE id = ?')
    .get(task.workspace_id);
  const payload = {
    type: 'v5-assignment',
    taskId: task.id,
    title: task.title,
    workspaceName: workspace?.name ?? null,
    url: '/#view=tasks&tab=inbox',
  };
  const insert = db.prepare(
    `INSERT INTO notification_outbox (id, user_id, kind, payload_json, status, created_at)
     VALUES (?, ?, 'assignment', ?, 'pending', ?)`,
  );
  for (const userId of recipients) {
    insert.run(randomUUID(), userId, JSON.stringify(payload), now);
  }
  return recipients;
}

async function dispatchOutbox(db, sender, now, logger) {
  // A crash between claim and send must not wedge a row in 'sending'.
  db.prepare(
    "UPDATE notification_outbox SET status = 'pending', claimed_at = NULL WHERE status = 'sending' AND claimed_at < ?",
  ).run(now - CLAIM_STALE_MS);
  const rows = db.prepare(
    "SELECT * FROM notification_outbox WHERE status = 'pending' ORDER BY created_at LIMIT 200",
  ).all();
  for (const row of rows) {
    if (now - row.created_at > NOTIFICATION_GRACE_MS) {
      const dropped = db.prepare(
        "UPDATE notification_outbox SET status = 'dropped', last_error = 'expired_grace' WHERE id = ? AND status = 'pending'",
      ).run(row.id);
      if (dropped.changes) {
        logger.warn(`[karnama] dropped stale assignment notification ${row.id} `
          + `(queued ${new Date(row.created_at).toISOString()}, older than the 2h grace window)`);
      }
      continue;
    }
    if (!sender.configured) continue; // stays pending; warning is loud elsewhere
    const claim = db.prepare(
      "UPDATE notification_outbox SET status = 'sending', claimed_at = ?, attempts = attempts + 1 WHERE id = ? AND status = 'pending'",
    ).run(now, row.id);
    if (!claim.changes) continue;
    let payload;
    try { payload = JSON.parse(row.payload_json); } catch { payload = null; }
    if (!payload) {
      db.prepare("UPDATE notification_outbox SET status = 'dropped', last_error = 'invalid_payload' WHERE id = ?")
        .run(row.id);
      continue;
    }
    const res = await sender.sendToUser(row.user_id, payload, {options: {TTL: 7200}});
    if (res.sent > 0) {
      db.prepare("UPDATE notification_outbox SET status = 'sent', sent_at = ?, last_error = NULL WHERE id = ?")
        .run(now, row.id);
    } else if (res.devices > 0 && res.gone === res.devices) {
      // Every subscription is dead and has been cleaned up; retrying
      // cannot help until the user re-enables notifications.
      db.prepare("UPDATE notification_outbox SET status = 'dropped', last_error = 'subscription_gone' WHERE id = ?")
        .run(row.id);
      logger.warn(`[karnama] assignment notification ${row.id} dropped: all subscriptions gone (404/410)`);
    } else {
      // No subscription yet, or transient failures: back to pending and
      // retry on later ticks until the grace window expires.
      db.prepare("UPDATE notification_outbox SET status = 'pending', claimed_at = NULL, last_error = ? WHERE id = ?")
        .run(res.devices === 0 ? 'no_subscription' : res.errors.join(',') || 'send_failed', row.id);
    }
  }
}

async function dispatchReminder(db, sender, now, logger, {dedupKey, userId, kind, at, payload}) {
  if (now - at > NOTIFICATION_GRACE_MS) {
    const dropped = db.prepare(
      `INSERT OR IGNORE INTO push_sent_log (dedup_key, user_id, kind, scheduled_at, status, created_at)
       VALUES (?, ?, ?, ?, 'dropped', ?)`,
    ).run(dedupKey, userId, kind, at, now);
    if (dropped.changes) {
      logger.warn(`[karnama] dropped stale ${kind} reminder for user ${userId} `
        + `(scheduled ${new Date(at).toISOString()}, older than the 2h grace window)`);
    }
    return;
  }
  if (!sender.configured) return; // may still send late once configured
  const claim = db.prepare(
    `INSERT OR IGNORE INTO push_sent_log (dedup_key, user_id, kind, scheduled_at, status, created_at)
     VALUES (?, ?, ?, ?, 'claimed', ?)`,
  ).run(dedupKey, userId, kind, at, now);
  if (!claim.changes) return; // already sent/claimed: exactly once
  const res = await sender.sendToUser(userId, payload, {options: {TTL: 7200}});
  if (res.sent > 0) {
    db.prepare("UPDATE push_sent_log SET status = 'sent', sent_at = ? WHERE dedup_key = ?")
      .run(now, dedupKey);
  } else if (res.devices > 0 && res.gone === res.devices) {
    db.prepare("UPDATE push_sent_log SET status = 'dropped' WHERE dedup_key = ?").run(dedupKey);
    logger.warn(`[karnama] ${kind} reminder for user ${userId} dropped: all subscriptions gone (404/410)`);
  } else {
    // No subscription yet or transient failure: release the claim so a
    // later tick (still inside the grace window) can retry.
    db.prepare("DELETE FROM push_sent_log WHERE dedup_key = ? AND status = 'claimed'").run(dedupKey);
  }
}

async function dispatchReminders(db, sender, now, logger) {
  // Release claims orphaned by a crash mid-send.
  db.prepare("DELETE FROM push_sent_log WHERE status = 'claimed' AND created_at < ?")
    .run(now - CLAIM_STALE_MS);
  // Look slightly past the grace window so stale occurrences get a
  // dropped-log entry instead of vanishing silently; the window start
  // is bounded so a long-dead reminder is only reported once (the
  // dropped row dedupes later ticks while it is in range, and it ages
  // out of range after that).
  const from = now - NOTIFICATION_GRACE_MS - 24 * 60 * 60 * 1000;
  const tasks = db.prepare(
    `SELECT p.user_id AS user_id, p.reminder_at AS reminder_at, p.updated_at AS plan_updated_at,
            t.id AS task_id, t.title AS title
     FROM private_plans p JOIN tasks t ON t.id = p.task_id
     WHERE p.reminder_at IS NOT NULL AND t.deleted_at IS NULL AND t.status != 'done'`,
  ).all();
  for (const row of tasks) {
    for (const at of reminderOccurrences(row.reminder_at, from, now)) {
      // Occurrence before the plan was last written (reminder set in
      // the past): never a live reminder, so no send and no drop log.
      // A reminder that was live and missed during downtime has
      // plan_updated_at <= at and gets the grace/drop treatment.
      if (at < (row.plan_updated_at || 0)) continue;
      await dispatchReminder(db, sender, now, logger, {
        dedupKey: `task:${row.task_id}:${row.user_id}:${at}`,
        userId: row.user_id,
        kind: 'task',
        at,
        payload: {
          type: 'v5-reminder', kind: 'task', taskId: row.task_id,
          title: row.title, url: '/#view=today',
        },
      });
    }
  }
  const habits = db.prepare(
    `SELECT id, user_id, name, reminder_at, target, weekdays_json, start_date, end_date, created_at
     FROM habits WHERE reminder_at IS NOT NULL AND deleted_at IS NULL AND archived = 0`,
  ).all();
  for (const habit of habits) {
    for (const at of reminderOccurrences(habit.reminder_at, from, now)) {
      // Daily time already passed on creation day: first fire is tomorrow.
      if (at < (habit.created_at || 0)) continue;
      const date = tehranDate(at);
      if (habit.start_date && date < habit.start_date) continue;
      if (habit.end_date && date > habit.end_date) continue;
      // Weekdays are Saturday-first (0=شنبه); empty/null means every day.
      try {
        const days = habit.weekdays_json ? JSON.parse(habit.weekdays_json) : null;
        const dow = (new Date(`${date}T00:00:00Z`).getUTCDay() + 1) % 7;
        if (Array.isArray(days) && days.length && !days.includes(dow)) continue;
      } catch { /* malformed weekdays: remind as before */ }
      // Already done that day: no nag. (No claim is written, so
      // un-completing inside the grace window still reminds.)
      const entry = db.prepare(
        'SELECT value FROM habit_entries WHERE habit_id = ? AND date = ?',
      ).get(habit.id, date);
      const done = entry && (habit.target ? entry.value >= habit.target : entry.value > 0);
      if (done) continue;
      await dispatchReminder(db, sender, now, logger, {
        dedupKey: `habit:${habit.id}:${habit.user_id}:${at}`,
        userId: habit.user_id,
        kind: 'habit',
        at,
        payload: {
          type: 'v5-reminder', kind: 'habit', habitId: habit.id,
          title: habit.name, url: '/#view=habits',
        },
      });
    }
  }
}

// One scheduler tick for V5 notifications. Safe to call repeatedly and
// after restarts: all state lives in notification_outbox/push_sent_log.
export async function dispatchV5Notifications(db, {sender, clock = Date.now, logger = console} = {}) {
  if (!sender || !hasTable(db, 'notification_outbox') || !hasTable(db, 'push_sent_log')) return;
  const now = clock();
  sender.warnPartialOnce?.();
  await dispatchOutbox(db, sender, now, logger);
  await dispatchReminders(db, sender, now, logger);
  db.prepare('DELETE FROM push_sent_log WHERE created_at < ?').run(now - RETENTION_MS);
  db.prepare("DELETE FROM notification_outbox WHERE status IN ('sent', 'dropped') AND created_at < ?")
    .run(now - RETENTION_MS);
}
