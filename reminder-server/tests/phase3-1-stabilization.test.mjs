import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';
import {tehranToday} from '../src/v5.js';

const BOOT_SECRET = 'phase3-1-test-boot-secret-32-chars-min';
const ORIGIN = 'http://localhost:8080';

function startServer(db, envOverrides = {}) {
  const app = createApp({
    db,
    config: loadConfig({APP_ORIGIN: ORIGIN, WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET, ...envOverrides}),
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

async function req(baseUrl, pathName, {method = 'GET', body, cookie, csrf, headers = {}} = {}) {
  const h = {Origin: ORIGIN, ...headers};
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (cookie) h.Cookie = cookie;
  if (csrf) h['X-CSRF-Token'] = csrf;
  const res = await fetch(`${baseUrl}${pathName}`, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return {
    status: res.status,
    data: await res.json().catch(() => ({})),
    setCookie: res.headers.get('set-cookie') || '',
    headers: Object.fromEntries(res.headers.entries()),
  };
}

async function bootstrapAndInvite(srv) {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {displayName: 'OwnerA', deviceName: 'A1', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201);
  // Bootstrap creates only the personal workspace; shared is explicit.
  const shared = await req(srv.baseUrl, '/api/v5/workspaces', {
    method: 'POST', cookie: boot.setCookie.split(';')[0], csrf: boot.data.csrfToken,
    body: {name: 'Shared WS A', color: '#B79CFF'},
  });
  assert.equal(shared.status, 201);
  const A = {
    id: boot.data.user.id,
    wsId: shared.data.workspace.id,
    cookie: boot.setCookie.split(';')[0],
    csrf: boot.data.csrfToken,
  };
  const inv = await req(srv.baseUrl, '/workspace/invitations', {method: 'POST', cookie: A.cookie, csrf: A.csrf, body: {workspaceId: A.wsId}});
  assert.equal(inv.status, 201);
  const red = await req(srv.baseUrl, '/workspace/invitations/redeem', {
    method: 'POST',
    body: {token: inv.data.token, displayName: 'MemberB', deviceName: 'B1'},
  });
  assert.equal(red.status, 201);
  const B = {
    id: red.data.user.id,
    cookie: red.setCookie.split(';')[0],
    csrf: red.data.csrfToken,
  };
  return {A, B};
}

test('Phase 3.1 A1: strict color & ID validation + legacy DB unsafe color sanitization', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db);
  try {
    const {A} = await bootstrapAndInvite(srv);
    // Reject unsafe colors on granular & sync routes
    for (const badColor of ['"><img src=x onerror=alert(1)>', 'red;background:url(x)', '#12345', 'javascript:alert(1)']) {
      assert.equal((await req(srv.baseUrl, '/api/v5/workspaces', {
        method: 'POST', cookie: A.cookie, csrf: A.csrf, body: {name: 'BadColorWS', color: badColor},
      })).status, 400);
      assert.equal((await req(srv.baseUrl, '/api/v5/sync', {
        method: 'POST', cookie: A.cookie, csrf: A.csrf,
        body: {state: {projects: [{id: 'p1', name: 'BadColorProj', ws: 'personal', color: badColor}]}},
      })).status, 400);
    }
    // Reject malformed IDs (including crafted v5: XSS IDs)
    for (const badId of ['v5:" onmouseover="alert(1)', '<script>alert(1)</script>', 'id with space', "id'quote"]) {
      assert.equal((await req(srv.baseUrl, '/api/v5/tasks', {
        method: 'POST', cookie: A.cookie, csrf: A.csrf, body: {id: badId, title: 'T', ws: 'personal'},
      })).status, 400);
      assert.equal((await req(srv.baseUrl, '/api/v5/sync', {
        method: 'POST', cookie: A.cookie, csrf: A.csrf, body: {state: {tasks: [{id: badId, title: 'T', ws: 'personal'}]}},
      })).status, 400);
    }
    // Legacy unsafe color already in SQLite is sanitized to null on projection
    db.prepare('UPDATE workspaces SET color = ? WHERE id = ?').run('"><img src=x onerror=alert(1)>', A.wsId);
    const st = await req(srv.baseUrl, '/api/v5/state', {cookie: A.cookie});
    assert.equal(st.status, 200);
    const ws = st.data.workspaces.find(w => w.id === A.wsId);
    assert.equal(ws.color, null);
  } finally {
    await srv.close();
    db.close();
  }
});

test('Phase 3.1 A3: authorization consistency between granular and /api/v5/sync routes', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db);
  try {
    const {A, B} = await bootstrapAndInvite(srv);
    // Personal workspace team creation rejected on both granular and sync
    assert.equal((await req(srv.baseUrl, '/api/v5/workspaces/personal/teams', {
      method: 'POST', cookie: A.cookie, csrf: A.csrf, body: {name: 'NoPersonalTeam'},
    })).status, 400);
    assert.equal((await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: A.cookie, csrf: A.csrf,
      body: {state: {teams: [{id: 'pt1', name: 'NoPersonalTeam', ws: 'personal'}]}},
    })).status, 400);

    // Owner creates team and project in shared workspace
    const teamRes = await req(srv.baseUrl, `/api/v5/workspaces/${A.wsId}/teams`, {
      method: 'POST', cookie: A.cookie, csrf: A.csrf, body: {name: 'CoreTeam', members: [A.id, B.id]},
    });
    assert.equal(teamRes.status, 201);
    const teamId = teamRes.data.team.id;

    const projSync = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: A.cookie, csrf: A.csrf,
      body: {state: {projects: [{id: 'p-shared-1', name: 'OwnerProj', ws: A.wsId, color: '#7CC7F2'}]}},
    });
    assert.equal(projSync.status, 200);
    const projId = projSync.data.state.projects.find(p => p.name === 'OwnerProj').id;

    // Member B echoing unchanged team & project in full-state sync succeeds (200)
    const bState = (await req(srv.baseUrl, '/api/v5/state', {cookie: B.cookie})).data.state;
    const bEcho = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: B.cookie, csrf: B.csrf, body: {state: bState},
    });
    assert.equal(bEcho.status, 200);

    // Member B attempting to rename owner's team via sync is ignored (200, server name kept)
    const bRenameTeam = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: B.cookie, csrf: B.csrf,
      body: {state: {teams: [{id: teamId, name: 'HijackedTeam', ws: A.wsId}]}},
    });
    assert.equal(bRenameTeam.status, 200);
    assert.equal(bRenameTeam.data.state.workspaces.find(w => w.id === A.wsId).teams[0].name, 'CoreTeam');

    // Member B attempting to alter owner's team members via sync is ignored (200)
    const bEditMembers = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: B.cookie, csrf: B.csrf,
      body: {state: {teams: [{id: teamId, name: 'CoreTeam', ws: A.wsId, members: [B.id]}]}},
    });
    assert.equal(bEditMembers.status, 200);

    // Member B attempting to rename/archive owner's project via sync is ignored (200, server name kept)
    const bRenameProj = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: B.cookie, csrf: B.csrf,
      body: {state: {projects: [{id: projId, name: 'HijackedProj', ws: A.wsId}]}},
    });
    assert.equal(bRenameProj.status, 200);
    assert.equal(bRenameProj.data.state.projects.find(p => p.id === projId).name, 'OwnerProj');
  } finally {
    await srv.close();
    db.close();
  }
});

test('Phase 3.1 C1: incoming assignment lifecycle (pending -> accepted / clarification) persists across sync', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db);
  try {
    const {A, B} = await bootstrapAndInvite(srv);
    const t1 = (await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: A.cookie, csrf: A.csrf,
      body: {title: 'Accept Task', ws: A.wsId, assigneeId: B.id, due: '2026-12-25'},
    })).data.task;
    const t2 = (await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: A.cookie, csrf: A.csrf,
      body: {title: 'Clarify Task', ws: A.wsId, assigneeId: B.id, due: '2026-12-26'},
    })).data.task;

    // Initially both are in B's inbox
    const bInbox0 = (await req(srv.baseUrl, '/api/v5/tasks?scope=inbox', {cookie: B.cookie})).data.tasks;
    assert.equal(bInbox0.length, 2);

    // B accepts t1 and requests clarification on t2 via sync (as V5 frontend does)
    const bSync = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: B.cookie, csrf: B.csrf,
      body: {
        state: {
          tasks: [
            {id: t1.id, title: t1.title, ws: A.wsId, assignee: 'me', assignmentStatus: 'accepted', planned: tehranToday()},
            {id: t2.id, title: t2.title, ws: A.wsId, assignee: 'me', assignmentStatus: 'clarification'},
          ],
        },
      },
    });
    assert.equal(bSync.status, 200);
    const bT1 = bSync.data.state.tasks.find(t => t.id === t1.id);
    const bT2 = bSync.data.state.tasks.find(t => t.id === t2.id);
    assert.equal(bT1.assignmentStatus, 'accepted');
    assert.equal(bT1.inbox, false);
    assert.equal(bT2.assignmentStatus, 'clarification');
    assert.equal(bT2.inbox, false);

    // B's inbox is now empty, but t1 remains in scope=mine
    assert.equal((await req(srv.baseUrl, '/api/v5/tasks?scope=inbox', {cookie: B.cookie})).data.tasks.length, 0);
    assert.ok((await req(srv.baseUrl, '/api/v5/tasks?scope=mine', {cookie: B.cookie})).data.tasks.some(t => t.id === t1.id));

    // A sees updated statuses and history, and neither task was deleted
    const aState = (await req(srv.baseUrl, '/api/v5/state', {cookie: A.cookie})).data.state;
    assert.equal(aState.tasks.find(t => t.id === t1.id).assignmentStatus, 'accepted');
    assert.equal(aState.tasks.find(t => t.id === t2.id).assignmentStatus, 'clarification');
    assert.ok(db.prepare("SELECT 1 FROM task_history WHERE task_id = ? AND event = 'assignment_status' AND detail = 'clarification'").get(t2.id));
  } finally {
    await srv.close();
    db.close();
  }
});

test('Phase 3.1 B2 & C3: staleBaseVersion reporting and multiple shared workspaces isolation', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db);
  try {
    const {A, B} = await bootstrapAndInvite(srv);
    const wsB = (await req(srv.baseUrl, '/api/v5/workspaces', {
      method: 'POST', cookie: A.cookie, csrf: A.csrf, body: {name: 'Shared WS B', color: '#7CC7F2'},
    })).data.workspace;
    const s0 = (await req(srv.baseUrl, '/api/v5/state', {cookie: A.cookie})).data;
    const v0 = s0.version;
    // Create task in WS B to advance server version
    await req(srv.baseUrl, '/api/v5/tasks', {
      method: 'POST', cookie: A.cookie, csrf: A.csrf, body: {title: 'WS B Task', ws: wsB.id},
    });
    // Sync with stale baseVersion=v0 -> reports staleBaseVersion: true and preserves WS B Task
    const staleRes = await req(srv.baseUrl, '/api/v5/sync', {
      method: 'POST', cookie: A.cookie, csrf: A.csrf,
      body: {baseVersion: v0, state: {tasks: [{id: 'new-a', title: 'WS A Task', ws: A.wsId}]}},
    });
    assert.equal(staleRes.status, 200);
    assert.equal(staleRes.data.staleBaseVersion, true);
    assert.ok(staleRes.data.state.tasks.some(t => t.title === 'WS B Task'));
    assert.ok(staleRes.data.state.tasks.some(t => t.title === 'WS A Task'));
    // Member B sees WS A Task, never sees WS B Task
    const bState = (await req(srv.baseUrl, '/api/v5/state', {cookie: B.cookie})).data.state;
    assert.ok(bState.tasks.some(t => t.title === 'WS A Task'));
    assert.ok(!bState.tasks.some(t => t.title === 'WS B Task'));
  } finally {
    await srv.close();
    db.close();
  }
});

test('Phase 3.1 E1: auth rate limiting on bootstrap & invite redeem resists spoofed X-Forwarded-For', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db, {BOOTSTRAP_RATE_LIMIT: '5', INVITE_RATE_LIMIT: '5', TRUST_PROXY: 'false'});
  try {
    let boot429 = false;
    for (let i = 0; i < 8; i++) {
      const r = await req(srv.baseUrl, '/workspace/bootstrap', {
        method: 'POST',
        headers: {'X-Forwarded-For': `198.51.100.${i + 1}`},
        body: {displayName: 'Attacker', bootstrapSecret: 'wrong-secret'},
      });
      if (r.status === 429) {
        boot429 = true;
        assert.ok(Number(r.headers['retry-after']) >= 1);
        break;
      }
    }
    assert.equal(boot429, true, 'Expected 429 on /workspace/bootstrap despite spoofed XFF');

    let inv429 = false;
    for (let i = 0; i < 8; i++) {
      const r = await req(srv.baseUrl, '/workspace/invitations/redeem', {
        method: 'POST',
        headers: {'X-Forwarded-For': `203.0.113.${i + 1}`},
        body: {token: 'invalid-token', displayName: 'Attacker'},
      });
      if (r.status === 429) {
        inv429 = true;
        assert.ok(Number(r.headers['retry-after']) >= 1);
        break;
      }
    }
    assert.equal(inv429, true, 'Expected 429 on /workspace/invitations/redeem despite spoofed XFF');
  } finally {
    await srv.close();
    db.close();
  }
});

test('Phase 3.1 E1-proxy: TRUST_PROXY=true uses rightmost non-proxy IP / X-Real-IP and resists leftmost XFF spoofing', async () => {
  const db = openDatabase(':memory:');
  const srv = await startServer(db, {BOOTSTRAP_RATE_LIMIT: '4', TRUST_PROXY: 'true'});
  try {
    let boot429 = false;
    for (let i = 0; i < 6; i++) {
      const r = await req(srv.baseUrl, '/workspace/bootstrap', {
        method: 'POST',
        headers: {
          'X-Forwarded-For': `198.51.100.${i + 1}, 203.0.113.42`,
          'X-Real-IP': '203.0.113.42',
        },
        body: {displayName: 'Attacker', bootstrapSecret: 'wrong-secret'},
      });
      if (r.status === 429) {
        boot429 = true;
        break;
      }
    }
    assert.equal(boot429, true, 'Expected 429 when TRUST_PROXY=true even with rotating leftmost spoofed XFF');
  } finally {
    await srv.close();
    db.close();
  }
});
