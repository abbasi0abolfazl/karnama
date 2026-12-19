import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';
import {tehranToday} from '../src/v5.js';

const BOOT_SECRET = 'test-boot-secret-32-characters-minimum';

function startTestServer(db) {
  const app = createApp({
    db,
    config: loadConfig({APP_ORIGIN: 'http://localhost:8080', WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET, SSE_HEARTBEAT_MS: '50'}),
  });
  const server = http.createServer(app);
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      resolve({
        baseUrl: `http://127.0.0.1:${server.address().port}`,
        close: () => new Promise(r => server.close(r)),
      });
    });
  });
}

async function req(baseUrl, pathName, {method = 'GET', body, cookie, csrfToken, headers = {}} = {}) {
  const finalHeaders = {Origin: 'http://localhost:8080', ...headers};
  if (body !== undefined) finalHeaders['Content-Type'] = 'application/json';
  if (cookie) finalHeaders.Cookie = cookie;
  if (csrfToken) finalHeaders['X-CSRF-Token'] = csrfToken;
  const res = await fetch(`${baseUrl}${pathName}`, {
    method,
    headers: finalHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return {status: res.status, data: await res.json().catch(() => ({})), setCookie: res.headers.get('set-cookie') || ''};
}

async function bootstrapOwner(srv, displayName = 'ابوالفضل') {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {displayName, deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201, JSON.stringify(boot.data));
  return {
    id: boot.data.user.id,
    workspaceId: boot.data.workspace.id,
    cookie: boot.setCookie.split(';')[0],
    csrf: boot.data.csrfToken,
  };
}

async function createSharedWorkspace(srv, owner, name = 'فضای مشترک') {
  const created = await req(srv.baseUrl, '/api/v5/workspaces', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
    body: {name, color: '#B79CFF'},
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  owner.sharedWorkspaceId = created.data.workspace.id;
  return owner.sharedWorkspaceId;
}

async function inviteMember(srv, owner, displayName = 'سارا', workspaceId = owner.sharedWorkspaceId) {
  if (!workspaceId) workspaceId = await createSharedWorkspace(srv, owner);
  const inv = await req(srv.baseUrl, '/workspace/invitations', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {workspaceId},
  });
  assert.equal(inv.status, 201, JSON.stringify(inv.data));
  const redeem = await req(srv.baseUrl, '/workspace/invitations/redeem', {
    method: 'POST', body: {token: inv.data.token, displayName, deviceName: 'گوشی'},
  });
  assert.equal(redeem.status, 201, JSON.stringify(redeem.data));
  return {
    id: redeem.data.user.id,
    invitationWorkspaceId: inv.data.invitation.workspaceId,
    cookie: redeem.setCookie.split(';')[0],
    csrf: redeem.data.csrfToken,
  };
}

const addDays = (dateStr, days) => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

test('V5: personal provisioning, sync round-trip, privacy, authz, idempotency, granular ops', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrapOwner(srv);
    // Bootstrap must NOT create a shared workspace: only the personal one.
    const bootState = await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie});
    assert.equal(bootState.data.workspaces.length, 1);
    assert.equal(bootState.data.workspaces[0].shared, false);
    assert.equal(bootState.data.workspaces[0].id, owner.workspaceId);
    // Inviting into the personal workspace is refused.
    assert.equal((await req(srv.baseUrl, '/workspace/invitations', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {workspaceId: owner.workspaceId},
    })).status, 400);
    // The owner explicitly creates the shared workspace.
    const createdWs = await req(srv.baseUrl, '/api/v5/workspaces', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {name: 'فضای مشترک', color: '#B79CFF'},
    });
    assert.equal(createdWs.status, 201, JSON.stringify(createdWs.data));
    const sharedWsId = createdWs.data.workspace.id;
    owner.sharedWorkspaceId = sharedWsId;

    // Unauthenticated + CSRF behaviour mirrors /workspace/* routes.
    assert.equal((await req(srv.baseUrl, '/api/v5/state')).status, 401);
    assert.equal((await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, body: {state: {}},
    })).status, 403);

    // First state fetch auto-provisions the personal workspace only:
    // no default projects are seeded.
    const ownerState0 = await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie});
    assert.equal(ownerState0.status, 200);
    const ownerPersonal = ownerState0.data.workspaces.find(w => !w.shared);
    assert.ok(ownerPersonal, 'personal workspace provisioned');
    assert.equal(ownerPersonal.name, 'شخصی');
    assert.deepEqual(
      ownerState0.data.projects.filter(p => p.ws === ownerPersonal.id), [],
    );
    assert.ok(ownerState0.data.workspaces.some(w => w.id === sharedWsId && w.shared));

    // Invitations target the explicitly created shared workspace.
    const member = await inviteMember(srv, owner);
    assert.equal(member.invitationWorkspaceId, sharedWsId);

    const memberState0 = await req(srv.baseUrl, '/api/v5/state', {cookie: member.cookie});
    assert.equal(memberState0.status, 200);
    const memberPersonal = memberState0.data.workspaces.find(w => !w.shared);
    assert.ok(memberPersonal);
    assert.notEqual(memberPersonal.id, ownerPersonal.id);
    assert.ok(!memberState0.data.workspaces.some(w => w.id === ownerPersonal.id));
    assert.ok(memberState0.data.workspaces.some(w => w.id === sharedWsId));

    // GET /state also carries the {version, state} envelope sync clients use.
    assert.equal(memberState0.data.state.version, memberState0.data.version);
    assert.ok(Array.isArray(memberState0.data.state.tasks));

    // Prototype seed shape (generic 'personal', p-uni projects) must not
    // resurrect default projects; seed entries are skipped with warnings.
    const seedSync = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {
        state: {
          settings: {gcal: false},
          workspaces: [{id: 'personal', name: 'شخصی', color: '#C6F16D', shared: false, members: [{name: 'من', role: 'مالک'}], teams: []}],
          projects: [
            {id: 'p-uni', name: 'دانشگاه', ws: 'personal', color: '#7CC7F2'},
            {id: 'p-teach', name: 'تدریس', ws: 'personal', color: '#F2C46D'},
            {id: 'p-research', name: 'تحقیق', ws: 'personal', color: '#8FE3C0'},
          ],
          tasks: [], blocks: [], habits: [],
        },
      },
    });
    assert.equal(seedSync.status, 200, JSON.stringify(seedSync.data));
    assert.equal(
      seedSync.data.state.projects.filter(p => p.ws === ownerPersonal.id).length, 0,
    );
    assert.equal(
      seedSync.data.warnings.filter(w => w.type === 'seed_project_skipped').length, 3,
    );

    const today = tehranToday();
    const inHours = h => new Date(Date.now() + h * 3_600_000).toISOString();
    const syncPayload = {
      baseVersion: ownerState0.data.version,
      state: {
        workspaces: [
          {id: ownerPersonal.id, name: 'شخصی', shared: false},
          {
            id: sharedWsId, name: 'فضای مشترک', shared: true,
            teams: [{id: 'team1', name: 'تیم پژوهش', members: [owner.id, member.id]}],
          },
        ],
        projects: [{id: 'proj-shared', name: 'پروژه مشترک', ws: sharedWsId, color: '#123456'}],
        tasks: [
          {
            id: 't-personal', title: 'کار شخصی محرمانه', ws: ownerPersonal.id, assignee: 'me',
            project: 'دانشگاه', planned: today, privateNote: 'یادداشت خصوصی الف',
            reminder: inHours(1), blockId: 'block1',
          },
          {
            id: 't-shared', title: 'کار مشترک برای سارا', ws: sharedWsId, teamId: 'team1',
            project: 'proj-shared', assignee: 'سارا', due: '2026-12-21',
            planned: '2026-12-20', privateNote: 'برنامه خصوصی الف', reminder: inHours(2),
          },
        ],
        blocks: [{
          id: 'block1', title: 'بلوک تمرکز', ws: ownerPersonal.id, date: today,
          start: 540, end: 630, tasks: ['t-personal'],
        }],
        habits: [{
          id: 'h1', name: 'مطالعه', type: 'duration', unit: 'دقیقه', target: 30,
          weeklyTarget: 150, value: 20,
          history: [{date: today, value: 20}, {date: addDays(today, -1), value: 10}],
        }],
      },
    };
    const synced = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: syncPayload,
    });
    assert.equal(synced.status, 200, JSON.stringify(synced.data));
    const ownerState = synced.data.state;
    assert.equal(synced.data.version, ownerState.version);
    const personalTask = ownerState.tasks.find(t => t.title === 'کار شخصی محرمانه');
    const sharedTask = ownerState.tasks.find(t => t.title === 'کار مشترک برای سارا');
    assert.ok(personalTask && sharedTask);
    assert.equal(personalTask.assignee, 'me');
    assert.equal(personalTask.privateNote, 'یادداشت خصوصی الف');
    assert.ok(personalTask.blockId);
    assert.match(personalTask.reminder, /^\d{2}:\d{2}$/);
    assert.ok(personalTask.reminderAt.includes('T'));
    assert.equal(sharedTask.assigneeId, member.id);
    assert.equal(sharedTask.delegated, true);
    assert.equal(sharedTask.assignmentStatus, 'pending');
    assert.equal(sharedTask.due, '2026-12-21');
    const block = ownerState.blocks.find(b => b.title === 'بلوک تمرکز');
    assert.deepEqual(block.tasks, [personalTask.id]);
    const habit = ownerState.habits.find(h => h.name === 'مطالعه');
    assert.equal(habit.value, 20);
    assert.equal(habit.weeklyDone, 0); // days meeting the 30-minute daily target
    assert.equal(habit.weeklySum, 30);
    assert.equal(habit.history[6], 20);
    assert.equal(habit.entries.length, 7);
    assert.equal(habit.history.length, 7);
    const sharedWs = ownerState.workspaces.find(w => w.id === sharedWsId);
    assert.equal(sharedWs.teams.length, 1);
    assert.deepEqual(new Set(sharedWs.teams[0].members), new Set([owner.id, member.id]));
    assert.deepEqual(new Set(sharedWs.teams[0].memberNames), new Set(['ابوالفضل', 'سارا']));

    // Idempotent sync retry: same payload, same version, no duplicates.
    const retry = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: syncPayload,
    });
    assert.equal(retry.status, 200);
    assert.equal(retry.data.version, synced.data.version);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tasks WHERE deleted_at IS NULL').get().n, 2);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM habits WHERE deleted_at IS NULL').get().n, 1);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM time_blocks WHERE deleted_at IS NULL').get().n, 1);

    // Privacy: member sees the shared task as inbox, without owner's private
    // plan; owner's personal task/habit/block are invisible.
    const memberState = (await req(srv.baseUrl, '/api/v5/state', {cookie: member.cookie})).data;
    const memberSharedTask = memberState.tasks.find(t => t.id === sharedTask.id);
    assert.ok(memberSharedTask);
    assert.equal(memberSharedTask.inbox, true);
    assert.equal(memberSharedTask.assignee, 'me');
    assert.equal(memberSharedTask.from, 'ابوالفضل');
    assert.equal(memberSharedTask.privateNote, '');
    assert.equal(memberSharedTask.planned, null);
    assert.equal(memberSharedTask.reminder, null);
    assert.ok(!memberState.tasks.some(t => t.id === personalTask.id));
    assert.equal(memberState.habits.length, 0);
    assert.ok(!memberState.blocks.some(b => b.id === block.id));
    assert.ok(memberState.workspaces.find(w => w.id === sharedWsId).teams.length === 1);

    // Member's own private planning on the shared task does not touch owner's.
    const memberSync = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: member.cookie, csrfToken: member.csrf,
      body: {
        state: {
          tasks: [{
            id: sharedTask.id, title: sharedTask.title, ws: sharedWsId, assignee: 'me',
            planned: '2026-12-19', privateNote: 'برنامه سارا', reminder: inHours(3),
          }],
        },
      },
    });
    assert.equal(memberSync.status, 200, JSON.stringify(memberSync.data));
    const memberPlanned = memberSync.data.state.tasks.find(t => t.id === sharedTask.id);
    assert.equal(memberPlanned.privateNote, 'برنامه سارا');
    assert.equal(memberPlanned.planned, '2026-12-19');
    const ownerState2 = (await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie})).data;
    const ownerSharedTask = ownerState2.tasks.find(t => t.id === sharedTask.id);
    assert.equal(ownerSharedTask.privateNote, 'برنامه خصوصی الف');
    assert.equal(ownerSharedTask.planned, '2026-12-20');

    // Unauthorized workspace writes are 403 (task ref and workspace entry).
    assert.equal((await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: member.cookie, csrfToken: member.csrf,
      body: {state: {tasks: [{id: 'evil', title: 'نفوذ', ws: ownerPersonal.id}]}},
    })).status, 403);
    assert.equal((await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: member.cookie, csrfToken: member.csrf,
      body: {state: {workspaces: [{id: ownerPersonal.id, name: 'شخصی', shared: false}]}},
    })).status, 403);

    // Validation: empty title, impossible date, inverted block times -> 400,
    // and the transaction rolls back.
    for (const badState of [
      {tasks: [{id: 'bad1', title: '  ', ws: ownerPersonal.id}]},
      {tasks: [{id: 'bad2', title: 'تاریخ بد', ws: ownerPersonal.id, due: '2026-02-30'}]},
      {blocks: [{id: 'bad3', title: 'بلوک بد', ws: ownerPersonal.id, date: today, start: 600, end: 540}]},
    ]) {
      assert.equal((await req(srv.baseUrl, '/api/v5/sync', {
        method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {state: badState},
      })).status, 400);
    }
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tasks WHERE deleted_at IS NULL').get().n, 2);

    // Granular task create with Idempotency-Key dedupe + conflict.
    const createBody = {
      title: 'کار فوری', ws: sharedWsId, assigneeId: member.id, reminder: inHours(0.5),
    };
    const created = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: createBody,
      headers: {'Idempotency-Key': 'create-urgent-1'},
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const urgentId = created.data.task.id;
    const createdRetry = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: createBody,
      headers: {'Idempotency-Key': 'create-urgent-1'},
    });
    assert.equal(createdRetry.status, 201);
    assert.equal(createdRetry.data.task.id, urgentId);
    assert.equal((await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {...createBody, title: 'عنوان دیگر'},
      headers: {'Idempotency-Key': 'create-urgent-1'},
    })).status, 409);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM tasks WHERE title = 'کار فوری'").get().n, 1);

    // Scopes.
    const inbox = (await req(srv.baseUrl, '/api/v5/tasks?scope=inbox', {cookie: member.cookie})).data;
    assert.ok(inbox.tasks.some(t => t.id === urgentId));
    const delegated = (await req(srv.baseUrl, '/api/v5/tasks?scope=delegated', {cookie: owner.cookie})).data;
    assert.ok(delegated.tasks.some(t => t.id === urgentId));
    const mine = (await req(srv.baseUrl, '/api/v5/tasks?scope=mine', {cookie: member.cookie})).data;
    assert.ok(mine.tasks.some(t => t.id === urgentId));
    assert.equal((await req(srv.baseUrl, '/api/v5/tasks?scope=bogus', {cookie: owner.cookie})).status, 400);

    // Reminders due: reminders are private. Owner sees own reminders
    // (including the one set at granular creation of the urgent task);
    // member sees only her own private reminder on the shared task —
    // never the creator's reminder on the urgent task.
    const ownerDue = (await req(srv.baseUrl, '/api/v5/reminders/due?window=24h', {cookie: owner.cookie})).data;
    assert.ok(ownerDue.reminders.some(r => r.taskId === personalTask.id));
    assert.ok(ownerDue.reminders.some(r => r.taskId === sharedTask.id));
    assert.ok(ownerDue.reminders.some(r => r.taskId === urgentId));
    const memberDue = (await req(srv.baseUrl, '/api/v5/reminders/due?window=24h', {cookie: member.cookie})).data;
    assert.ok(!memberDue.reminders.some(r => r.taskId === urgentId));
    assert.ok(!memberDue.reminders.some(r => r.taskId === personalTask.id));
    const memberSharedReminder = memberDue.reminders.find(r => r.taskId === sharedTask.id);
    assert.ok(memberSharedReminder);
    assert.ok(Math.abs(memberSharedReminder.at - (Date.now() + 3 * 3_600_000)) < 60_000);

    // Assignee can accept + complete, but cannot edit shared fields or delete.
    assert.equal((await req(srv.baseUrl, `/api/v5/tasks/${urgentId}`, {
      method: 'PATCH', cookie: member.cookie, csrfToken: member.csrf, body: {title: 'تغییر عنوان'},
    })).status, 403);
    const accepted = await req(srv.baseUrl, `/api/v5/tasks/${urgentId}`, {
      method: 'PATCH', cookie: member.cookie, csrfToken: member.csrf,
      body: {assignmentStatus: 'accepted'},
    });
    assert.equal(accepted.status, 200);
    assert.equal(accepted.data.task.assignmentStatus, 'accepted');
    const completed = await req(srv.baseUrl, `/api/v5/tasks/${urgentId}`, {
      method: 'PATCH', cookie: member.cookie, csrfToken: member.csrf, body: {done: true},
    });
    assert.equal(completed.status, 200);
    assert.equal(completed.data.task.done, true);
    assert.equal((await req(srv.baseUrl, `/api/v5/tasks/${urgentId}`, {
      method: 'DELETE', cookie: member.cookie, csrfToken: member.csrf,
    })).status, 403);
    assert.equal((await req(srv.baseUrl, `/api/v5/tasks/${urgentId}`, {
      method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf,
    })).status, 200);
    const ownerState3 = (await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie})).data;
    assert.ok(!ownerState3.tasks.some(t => t.id === urgentId));
    assert.equal(
      db.prepare('SELECT deleted_at FROM tasks WHERE id = ?').get(urgentId).deleted_at !== null, true,
    );

    // Granular workspace + team creation; member cannot write into owner's
    // new shared workspace or create teams there.
    const newWs = await req(srv.baseUrl, '/api/v5/workspaces', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {name: 'فضای دوم'},
    });
    assert.equal(newWs.status, 201, JSON.stringify(newWs.data));
    assert.equal(newWs.data.workspace.shared, true);
    assert.equal((await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: member.cookie, csrfToken: member.csrf,
      body: {state: {tasks: [{id: 'evil2', title: 'نفوذ', ws: newWs.data.workspace.id}]}},
    })).status, 403);
    const team = await req(srv.baseUrl, `/api/v5/workspaces/${sharedWsId}/teams`, {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {name: 'تیم دوم', members: [member.id]},
    });
    assert.equal(team.status, 201, JSON.stringify(team.data));
    assert.deepEqual(new Set(team.data.team.members), new Set([owner.id, member.id]));
    assert.equal((await req(srv.baseUrl, `/api/v5/workspaces/${newWs.data.workspace.id}/teams`, {
      method: 'POST', cookie: member.cookie, csrfToken: member.csrf, body: {name: 'تیم نفوذی'},
    })).status, 403);

    // Habit entries: owner upserts; another user's habit looks missing.
    const entry = await req(srv.baseUrl, `/api/v5/habits/${habit.id}/entries`, {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {date: today, value: 25},
    });
    assert.equal(entry.status, 201, JSON.stringify(entry.data));
    assert.equal(entry.data.habit.value, 25);
    assert.equal(entry.data.habit.weeklySum, 35);
    assert.equal((await req(srv.baseUrl, `/api/v5/habits/${habit.id}/entries`, {
      method: 'POST', cookie: member.cookie, csrfToken: member.csrf, body: {date: today, value: 99},
    })).status, 404);
    assert.equal((await req(srv.baseUrl, `/api/v5/habits/${habit.id}/entries`, {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {date: '2026-13-01', value: 1},
    })).status, 400);

    // Whole-team assignment (assignee: 'team'): team members see it as inbox
    // and may complete it; Persian-digit reminder times are accepted.
    const teamTaskSync = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {
        state: {
          tasks: [{
            id: 't-team', title: 'کار کل تیم', ws: sharedWsId, teamId: sharedWs.teams[0].id,
            assignee: 'team', due: '2026-12-22', reminder: '۹:۰۰',
          }],
        },
      },
    });
    assert.equal(teamTaskSync.status, 200, JSON.stringify(teamTaskSync.data));
    const teamTask = teamTaskSync.data.state.tasks.find(t => t.title === 'کار کل تیم');
    assert.equal(teamTask.assignee, 'team');
    assert.equal(teamTask.delegated, true);
    assert.equal(teamTask.reminder, '09:00');
    const memberInbox2 = (await req(srv.baseUrl, '/api/v5/tasks?scope=inbox', {cookie: member.cookie})).data;
    assert.ok(memberInbox2.tasks.some(t => t.id === teamTask.id && t.inbox));
    const teamDone = await req(srv.baseUrl, `/api/v5/tasks/${teamTask.id}`, {
      method: 'PATCH', cookie: member.cookie, csrfToken: member.csrf, body: {done: true},
    });
    assert.equal(teamDone.status, 200, JSON.stringify(teamDone.data));
    assert.equal(teamDone.data.task.done, true);
  } finally {
    await srv.close();
    db.close();
  }
});

test('V5: sync deletions are explicit, soft, and authorized', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrapOwner(srv);
    const member = await inviteMember(srv, owner);
    const state0 = (await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie})).data;
    const personal = state0.workspaces.find(w => !w.shared);
    const synced = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {
        state: {
          tasks: [
            {id: 'keep', title: 'بماند', ws: personal.id, assignee: 'me'},
            {id: 'drop', title: 'حذف شود', ws: personal.id, assignee: 'me'},
            {id: 'shared-drop', title: 'مشترک حذف', ws: owner.sharedWorkspaceId, assignee: 'سارا'},
          ],
          habits: [{id: 'h-drop', name: 'عادت حذف', type: 'check', target: 1}],
        },
      },
    });
    assert.equal(synced.status, 200, JSON.stringify(synced.data));
    const dropId = synced.data.state.tasks.find(t => t.title === 'حذف شود').id;
    const sharedDropId = synced.data.state.tasks.find(t => t.title === 'مشترک حذف').id;
    const habitId = synced.data.state.habits[0].id;

    // Absence from a later sync payload never deletes.
    const partial = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {state: {tasks: [{id: 'keep', title: 'بماند', ws: personal.id, assignee: 'me'}]}},
    });
    assert.equal(partial.data.state.tasks.length, 3);

    // Assignee cannot delete the creator's shared task via sync.
    await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: member.cookie, csrfToken: member.csrf,
      body: {state: {}, deleted: {tasks: [sharedDropId]}},
    });
    assert.equal(db.prepare('SELECT deleted_at FROM tasks WHERE id = ?').get(sharedDropId).deleted_at, null);

    const deleted = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {state: {}, deleted: {tasks: [dropId, sharedDropId], habits: [habitId]}},
    });
    assert.equal(deleted.status, 200);
    assert.deepEqual(deleted.data.state.tasks.map(t => t.title), ['بماند']);
    assert.equal(deleted.data.state.habits.length, 0);
    assert.ok(db.prepare('SELECT deleted_at FROM tasks WHERE id = ?').get(dropId).deleted_at);
    assert.ok(db.prepare("SELECT 1 AS x FROM task_history WHERE task_id = ? AND event = 'deleted'").get(dropId));
  } finally {
    await srv.close();
    db.close();
  }
});

test('V5: state survives a restart (file DB reopen)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karnama-v5-restart-'));
  const dbPath = path.join(dir, 'karnama.db');
  let db = openDatabase(dbPath);
  let srv = await startTestServer(db);
  let owner;
  try {
    owner = await bootstrapOwner(srv);
    const state0 = (await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie})).data;
    const personal = state0.workspaces.find(w => !w.shared);
    const synced = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {
        state: {
          tasks: [{id: 'persist', title: 'کار ماندگار', ws: personal.id, assignee: 'me', privateNote: 'خصوصی'}],
          habits: [{id: 'h-persist', name: 'ورزش', type: 'check', target: 1, value: 1}],
        },
      },
    });
    assert.equal(synced.status, 200, JSON.stringify(synced.data));
  } finally {
    await srv.close();
    db.close();
  }
  db = openDatabase(dbPath);
  srv = await startTestServer(db);
  try {
    const state = (await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie})).data;
    const task = state.tasks.find(t => t.title === 'کار ماندگار');
    assert.ok(task);
    assert.equal(task.privateNote, 'خصوصی');
    assert.equal(state.habits.find(h => h.name === 'ورزش')?.value, 1);
    assert.ok(state.workspaces.some(w => !w.shared && w.name === 'شخصی'));
  } finally {
    await srv.close();
    db.close();
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('V5: migration 006 applies on a pre-V5 (005) database and preserves data', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karnama-v5-migration-'));
  const dbPath = path.join(dir, 'karnama.db');
  const oldMigrations = path.join(dir, 'migrations');
  fs.mkdirSync(oldMigrations);
  const realMigrations = path.resolve(import.meta.dirname, '../migrations');
  for (const file of fs.readdirSync(realMigrations).filter(f => f < '006')) {
    fs.copyFileSync(path.join(realMigrations, file), path.join(oldMigrations, file));
  }
  let db = openDatabase(dbPath, oldMigrations);
  db.prepare('INSERT INTO users (id, display_name, recovery_hash, created_at) VALUES (?, ?, ?, ?)')
    .run('user-1', 'کاربر قدیمی', 'hash', '2026-12-01');
  db.prepare('INSERT INTO workspaces (id, name, owner_user_id, bootstrap_completed, created_at) VALUES (?, ?, ?, 1, ?)')
    .run('ws-1', 'فضای قدیمی', 'user-1', 1);
  db.prepare("INSERT INTO workspace_memberships (workspace_id, user_id, role, status, joined_at) VALUES (?, ?, 'owner', 'active', ?)")
    .run('ws-1', 'user-1', 1);
  db.close();

  db = openDatabase(dbPath); // applies 006
  try {
    const ws = db.prepare('SELECT * FROM workspaces WHERE id = ?').get('ws-1');
    assert.equal(ws.name, 'فضای قدیمی');
    assert.equal(ws.kind, 'shared');
    for (const table of [
      'workspace_teams', 'workspace_team_members', 'projects', 'tasks', 'task_history',
      'private_plans', 'time_blocks', 'task_block_links', 'habits', 'habit_entries',
      'v5_sync_state', 'idempotency_records',
    ]) {
      assert.ok(
        db.prepare("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = ?").get(table),
        `table ${table} exists`,
      );
    }
    const taskFks = db.prepare('PRAGMA foreign_key_list(tasks)').all().map(r => r.table);
    for (const target of ['workspaces', 'projects', 'workspace_teams', 'users']) {
      assert.ok(taskFks.includes(target), `tasks FK -> ${target}`);
    }
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    // Reopening is a no-op (migration recorded once).
    assert.equal(
      db.prepare("SELECT COUNT(*) AS n FROM schema_migrations WHERE version = '006_v5_domain.sql'").get().n, 1,
    );
  } finally {
    db.close();
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('V5: owner can delete an empty shared workspace, never the personal one', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrapOwner(srv);
    const sharedId = await createSharedWorkspace(srv, owner, 'موقت');
    const del = await req(srv.baseUrl, `/api/v5/workspaces/${sharedId}`, {
      method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf,
    });
    assert.equal(del.status, 200, JSON.stringify(del.data));
    const state = (await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie})).data;
    assert.equal(state.workspaces.length, 1);
    assert.equal(state.workspaces[0].shared, false);
    const delPersonal = await req(srv.baseUrl, `/api/v5/workspaces/${owner.workspaceId}`, {
      method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf,
    });
    assert.equal(delPersonal.status, 400);
  } finally {
    await srv.close();
    db.close();
  }
});

test('V5: bootstrap state survives flag loss; bootstrap workspace cannot be deleted', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrapOwner(srv);
    const sharedId = await createSharedWorkspace(srv, owner, 'اولیه');
    // Simulate a pre-personal-bootstrap install: flag on the shared ws.
    db.prepare('UPDATE workspaces SET bootstrap_completed = 1 WHERE id = ?').run(sharedId);
    db.prepare('UPDATE workspaces SET bootstrap_completed = 0 WHERE id = ?').run(owner.workspaceId);
    const del = await req(srv.baseUrl, `/api/v5/workspaces/${sharedId}`, {
      method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf,
    });
    assert.equal(del.status, 409);
    // Even if the flag row vanished, existing users keep bootstrap closed.
    db.prepare('UPDATE workspaces SET bootstrap_completed = 0').run();
    const status = await req(srv.baseUrl, '/workspace/status', {cookie: owner.cookie});
    assert.equal(status.data.bootstrapped, true);
    const again = await req(srv.baseUrl, '/workspace/bootstrap', {
      method: 'POST',
      body: {displayName: 'دوم', bootstrapSecret: BOOT_SECRET},
    });
    assert.equal(again.status, 409);
  } finally {
    await srv.close();
    db.close();
  }
});

test('V5: state version check for live polling (since=)', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrapOwner(srv);
    const first = await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie});
    assert.equal(first.status, 200);
    const v = first.data.version;
    assert.ok(v > 0);
    const same = await req(srv.baseUrl, `/api/v5/state?since=${v}`, {cookie: owner.cookie});
    assert.equal(same.data.unchanged, true);
    assert.equal(same.data.state, undefined);
    const created = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {title: 'کار زنده', ws: 'personal'},
    });
    assert.equal(created.status, 201);
    const changed = await req(srv.baseUrl, `/api/v5/state?since=${v}`, {cookie: owner.cookie});
    assert.notEqual(changed.data.unchanged, true);
    assert.ok(changed.data.state.tasks.some(t => t.title === 'کار زنده'));
    assert.ok(changed.data.version > v);
  } finally {
    await srv.close();
    db.close();
  }
});

test('V5: SSE pushes new version after a committed change', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  const ac = new AbortController();
  try {
    const owner = await bootstrapOwner(srv);
    const res = await fetch(`${srv.baseUrl}/api/v5/events`, {
      headers: {Cookie: owner.cookie, Origin: 'http://localhost:8080'},
      signal: ac.signal,
    });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/event-stream/);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    const readUntil = async (needle) => {
      const deadline = Date.now() + 5000;
      while (!buf.includes(needle) && Date.now() < deadline) {
        const {value, done} = await reader.read();
        if (done) break;
        buf += decoder.decode(value, {stream: true});
      }
      return buf;
    };
    await readUntil('event: version');
    assert.ok(buf.length > 3000, 'initial padding comment flushes proxy buffers');
    const initial = Number(/"version":(\d+)/.exec(buf)[1]);
    await readUntil('event: ping');
    buf = '';
    const created = await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {title: 'رویداد زنده', ws: 'personal'},
    });
    assert.equal(created.status, 201);
    await readUntil('event: version');
    const pushed = Number(/"version":(\d+)/.exec(buf)[1]);
    assert.ok(pushed > initial, `pushed ${pushed} > initial ${initial}`);
  } finally {
    ac.abort();
    await srv.close();
    db.close();
  }
});
