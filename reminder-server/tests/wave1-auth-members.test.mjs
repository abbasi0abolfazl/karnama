import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';

const BOOT_SECRET = 'test-boot-secret-32-characters-minimum';
const DAY = 24 * 60 * 60 * 1000;

function startTestServer(db, extraConfig = {}) {
  const app = createApp({
    db,
    config: loadConfig({APP_ORIGIN: 'http://localhost:8080', WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET, ...extraConfig}),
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

async function bootstrap(srv, displayName) {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {displayName, deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201, JSON.stringify(boot.data));
  return {id: boot.data.user.id, workspaceId: boot.data.workspace.id,
    cookie: boot.setCookie.split(';')[0], csrf: boot.data.csrfToken};
}

async function sharedWs(srv, owner, name = 'فضای مشترک') {
  const created = await req(srv.baseUrl, '/api/v5/workspaces', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
    body: {name, color: '#B79CFF'},
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  return created.data.workspace.id;
}

async function inviteAndRedeem(srv, owner, workspaceId, displayName) {
  const inv = await req(srv.baseUrl, '/workspace/invitations', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {workspaceId},
  });
  assert.equal(inv.status, 201, JSON.stringify(inv.data));
  const red = await req(srv.baseUrl, '/workspace/invitations/redeem', {
    method: 'POST', body: {token: inv.data.token, displayName, deviceName: 'گوشی'},
  });
  assert.equal(red.status, 201, JSON.stringify(red.data));
  return {id: red.data.user.id, cookie: red.setCookie.split(';')[0], csrf: red.data.csrfToken};
}

// --- 1. Sliding session renewal ---------------------------------------------

test('W1-RENEW: past half-life extends expiry + re-issues cookie; before half-life untouched; expired rejected', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv, 'مالک');
    const setExpiry = ms => db.prepare('UPDATE auth_sessions SET expires_at = ? WHERE user_id = ?')
      .run(Date.now() + ms, owner.id);
    const getExpiry = () => db.prepare('SELECT expires_at FROM auth_sessions WHERE user_id = ?')
      .get(owner.id).expires_at;

    // Before half-life (20 days left of 30): no extension, no cookie.
    setExpiry(20 * DAY);
    const before = getExpiry();
    const early = await req(srv.baseUrl, '/workspace/status', {cookie: owner.cookie});
    assert.equal(early.data.authenticated, true);
    assert.equal(early.setCookie, '', 'no cookie re-issue before half-life');
    assert.equal(getExpiry(), before, 'expiry unchanged before half-life');

    // Past half-life (10 days left): extended to ~now+30d, cookie re-issued
    // with login attributes.
    setExpiry(10 * DAY);
    const late = await req(srv.baseUrl, '/workspace/status', {cookie: owner.cookie});
    assert.equal(late.data.authenticated, true);
    assert.ok(late.setCookie.includes('karnama_session='), late.setCookie);
    assert.ok(late.setCookie.includes('HttpOnly'), late.setCookie);
    assert.ok(late.setCookie.includes('SameSite=Lax'), late.setCookie);
    assert.ok(late.setCookie.includes(`Max-Age=${30 * 24 * 60 * 60}`), late.setCookie);
    const extended = getExpiry();
    assert.ok(extended > Date.now() + 29 * DAY, `expiry extended: ${extended}`);

    // Immediately after renewal: back before half-life, no second write.
    const again = await req(srv.baseUrl, '/workspace/status', {cookie: owner.cookie});
    assert.equal(again.setCookie, '');
    assert.equal(getExpiry(), extended);

    // Expired session is still rejected and not renewed.
    setExpiry(-1000);
    const expired = await req(srv.baseUrl, '/workspace/status', {cookie: owner.cookie});
    assert.equal(expired.data.authenticated, false);
    assert.equal(expired.setCookie, '');
    assert.ok(getExpiry() <= Date.now());
  } finally {
    await srv.close();
    db.close();
  }
});

// --- 1. Recovery code --------------------------------------------------------

test('W1-RECOVERY: generate -> redeem creates working session; regenerate invalidates old; wrong code generic', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv, 'مالک');

    // Unauthenticated generate -> 401; missing CSRF -> 403.
    assert.equal((await req(srv.baseUrl, '/auth/recovery-code', {method: 'POST', body: {}})).status, 401);
    assert.equal((await req(srv.baseUrl, '/auth/recovery-code',
      {method: 'POST', cookie: owner.cookie, body: {}})).status, 403);

    const gen = await req(srv.baseUrl, '/auth/recovery-code',
      {method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {}});
    assert.equal(gen.status, 200, JSON.stringify(gen.data));
    const code = gen.data.recoveryCode;
    assert.match(code, /^[0-9A-Z]{4}(-[0-9A-Z]{4}){4}$/);
    // Hashed at rest, never stored in plain text.
    const row = db.prepare('SELECT recovery_code_hash FROM users WHERE id = ?').get(owner.id);
    assert.ok(row.recovery_code_hash && !row.recovery_code_hash.includes(code.replaceAll('-', '')));

    // Wrong/unknown code: generic 400, no enumeration.
    const wrong = await req(srv.baseUrl, '/auth/recover',
      {method: 'POST', body: {code: 'AAAA-AAAA-AAAA-AAAA-AAAA'}});
    assert.equal(wrong.status, 400);
    assert.deepEqual(wrong.data, {error: 'invalid_recovery_code'});
    const garbage = await req(srv.baseUrl, '/auth/recover',
      {method: 'POST', body: {code: 'نه کد'}});
    assert.equal(garbage.status, 400);
    assert.deepEqual(garbage.data, {error: 'invalid_recovery_code'});

    // Redeem with sloppy formatting (lowercase, spaces) -> new device+session.
    const sloppy = code.toLowerCase().replaceAll('-', ' ');
    const rec = await req(srv.baseUrl, '/auth/recover',
      {method: 'POST', body: {code: sloppy, deviceName: 'گوشی جدید'}});
    assert.equal(rec.status, 201, JSON.stringify(rec.data));
    assert.equal(rec.data.user.id, owner.id);
    assert.equal(rec.data.user.displayName, 'مالک');
    assert.equal(rec.data.device.displayName, 'گوشی جدید');
    assert.ok(rec.data.csrfToken);
    const recCookie = rec.setCookie.split(';')[0];
    const status = await req(srv.baseUrl, '/workspace/status', {cookie: recCookie});
    assert.equal(status.data.authenticated, true);
    assert.equal(status.data.user.id, owner.id);

    // Code remains valid until regenerated (documented behavior).
    const rec2 = await req(srv.baseUrl, '/auth/recover', {method: 'POST', body: {code}});
    assert.equal(rec2.status, 201);

    // Regenerate invalidates the old code; the new one works.
    const gen2 = await req(srv.baseUrl, '/auth/recovery-code',
      {method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {}});
    assert.equal(gen2.status, 200);
    assert.notEqual(gen2.data.recoveryCode, code);
    const oldRedeem = await req(srv.baseUrl, '/auth/recover', {method: 'POST', body: {code}});
    assert.equal(oldRedeem.status, 400);
    assert.deepEqual(oldRedeem.data, {error: 'invalid_recovery_code'});
    const newRedeem = await req(srv.baseUrl, '/auth/recover',
      {method: 'POST', body: {code: gen2.data.recoveryCode}});
    assert.equal(newRedeem.status, 201);

    // Audit events recorded.
    const events = db.prepare(
      "SELECT event_type FROM security_audit_log WHERE event_type LIKE 'recovery_code_%' ORDER BY created_at, rowid"
    ).all().map(r => r.event_type);
    assert.ok(events.includes('recovery_code_generated'));
    assert.ok(events.includes('recovery_code_redeemed'));
  } finally {
    await srv.close();
    db.close();
  }
});

test('W1-RECOVERY-RATE: redeem attempts eventually 429', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db, {INVITE_RATE_LIMIT: '3'});
  try {
    let last;
    for (let i = 0; i < 5; i++) {
      last = await req(srv.baseUrl, '/auth/recover',
        {method: 'POST', body: {code: 'AAAA-AAAA-AAAA-AAAA-AAAA'}});
    }
    assert.equal(last.status, 429, JSON.stringify(last.data));
  } finally {
    await srv.close();
    db.close();
  }
});

test('W1-RECOVERY-LOCKOUT: member removed from only workspace recovers into a working session', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv, 'مالک');
    const wsId = await sharedWs(srv, owner);
    const member = await inviteAndRedeem(srv, owner, wsId, 'عضو');
    const gen = await req(srv.baseUrl, '/auth/recovery-code',
      {method: 'POST', cookie: member.cookie, csrfToken: member.csrf, body: {}});
    assert.equal(gen.status, 200);

    const del = await req(srv.baseUrl, `/workspace/members?workspaceId=${wsId}&userId=${member.id}`,
      {method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf});
    assert.equal(del.status, 200, JSON.stringify(del.data));
    // No active membership left: old session no longer authenticates.
    assert.equal((await req(srv.baseUrl, '/workspace/status', {cookie: member.cookie})).data.authenticated, false);

    const rec = await req(srv.baseUrl, '/auth/recover',
      {method: 'POST', body: {code: gen.data.recoveryCode}});
    assert.equal(rec.status, 201, JSON.stringify(rec.data));
    const recCookie = rec.setCookie.split(';')[0];
    const status = await req(srv.baseUrl, '/workspace/status', {cookie: recCookie});
    assert.equal(status.data.authenticated, true);
    assert.equal(status.data.user.id, member.id);
    // Recovered into their own personal workspace, not the shared one.
    const state = await req(srv.baseUrl, '/api/v5/state', {cookie: recCookie});
    assert.equal(state.status, 200, JSON.stringify(state.data));
    assert.ok(!state.data.state.workspaces.some(w => w.id === wsId));
  } finally {
    await srv.close();
    db.close();
  }
});

// --- 5. Member management ----------------------------------------------------

test('W1-MEMBERS-LIST: per-workspace members only; non-member 403; missing param 400', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv, 'مالک');
    const wsA = await sharedWs(srv, owner, 'فضای الف');
    const wsB = await sharedWs(srv, owner, 'فضای ب');
    const memberA = await inviteAndRedeem(srv, owner, wsA, 'عضو الف');
    const memberB = await inviteAndRedeem(srv, owner, wsB, 'عضو ب');

    const listA = await req(srv.baseUrl, `/workspace/members?workspaceId=${wsA}`, {cookie: owner.cookie});
    assert.equal(listA.status, 200, JSON.stringify(listA.data));
    assert.deepEqual(new Set(listA.data.members.map(m => m.userId)), new Set([owner.id, memberA.id]));
    const ownerEntry = listA.data.members.find(m => m.userId === owner.id);
    assert.equal(ownerEntry.isOwner, true);
    assert.equal(ownerEntry.role, 'owner');
    assert.equal(ownerEntry.displayName, 'مالک');
    assert.equal(typeof ownerEntry.joinedAt, 'number');
    const memberEntry = listA.data.members.find(m => m.userId === memberA.id);
    assert.equal(memberEntry.isOwner, false);
    assert.equal(memberEntry.role, 'member');

    // A plain member may list their own workspace.
    const asMember = await req(srv.baseUrl, `/workspace/members?workspaceId=${wsA}`, {cookie: memberA.cookie});
    assert.equal(asMember.status, 200);
    assert.deepEqual(new Set(asMember.data.members.map(m => m.userId)), new Set([owner.id, memberA.id]));

    // Workspace B list does not leak A's member and vice versa.
    const listB = await req(srv.baseUrl, `/workspace/members?workspaceId=${wsB}`, {cookie: owner.cookie});
    assert.deepEqual(new Set(listB.data.members.map(m => m.userId)), new Set([owner.id, memberB.id]));

    // Non-member -> 403; unknown workspace -> 403; missing param -> 400.
    assert.equal((await req(srv.baseUrl, `/workspace/members?workspaceId=${wsA}`,
      {cookie: memberB.cookie})).status, 403);
    assert.equal((await req(srv.baseUrl, `/workspace/members?workspaceId=${randomUUID()}`,
      {cookie: owner.cookie})).status, 403);
    assert.equal((await req(srv.baseUrl, '/workspace/members', {cookie: owner.cookie})).status, 400);
  } finally {
    await srv.close();
    db.close();
  }
});

test('W1-MEMBERS-REMOVE: owner removes from one workspace only, with cleanup; guards hold', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv, 'مالک');
    const wsA = await sharedWs(srv, owner, 'فضای الف');
    const wsB = await sharedWs(srv, owner, 'فضای ب');
    const member = await inviteAndRedeem(srv, owner, wsA, 'عضو');
    // No API joins an existing user to a second workspace; seed the row
    // directly to prove removal is scoped to one workspace.
    db.prepare(
      "INSERT INTO workspace_memberships (workspace_id, user_id, role, status, joined_at) VALUES (?, ?, 'member', 'active', ?)"
    ).run(wsB, member.id, Date.now());

    // Seed teams, tasks and private plans in both workspaces.
    const now = Date.now();
    const teamA = randomUUID(), teamB = randomUUID();
    for (const [teamId, wsId] of [[teamA, wsA], [teamB, wsB]]) {
      db.prepare('INSERT INTO workspace_teams (id, workspace_id, name, created_by, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(teamId, wsId, 'تیم', owner.id, now);
      db.prepare('INSERT INTO workspace_team_members (team_id, user_id) VALUES (?, ?)').run(teamId, member.id);
    }
    const taskA = randomUUID(), taskB = randomUUID();
    for (const [taskId, wsId] of [[taskA, wsA], [taskB, wsB]]) {
      db.prepare(
        `INSERT INTO tasks (id, workspace_id, title, creator_id, assignee_id, assignee_name, assignment_status, created_at, updated_at)
         VALUES (?, ?, 'کار واگذارشده', ?, ?, 'عضو', 'pending', ?, ?)`
      ).run(taskId, wsId, owner.id, member.id, now, now);
      db.prepare(
        'INSERT INTO private_plans (task_id, user_id, planned_date, updated_at) VALUES (?, ?, ?, ?)'
      ).run(taskId, member.id, '2026-12-25', now);
    }
    // Ensure sync-state rows exist so version bumps are observable.
    await req(srv.baseUrl, '/api/v5/state', {cookie: owner.cookie});
    await req(srv.baseUrl, '/api/v5/state', {cookie: member.cookie});
    const versionOf = id => db.prepare('SELECT version FROM v5_sync_state WHERE user_id = ?').get(id)?.version ?? 0;
    const ownerVersionBefore = versionOf(owner.id);
    const memberVersionBefore = versionOf(member.id);

    const removeUrl = (wsId, userId) => `/workspace/members?workspaceId=${wsId}&userId=${userId}`;
    // Non-owner cannot remove anyone (including the owner).
    assert.equal((await req(srv.baseUrl, removeUrl(wsA, owner.id),
      {method: 'DELETE', cookie: member.cookie, csrfToken: member.csrf})).status, 403);
    // Owner cannot remove self / the workspace owner.
    assert.equal((await req(srv.baseUrl, removeUrl(wsA, owner.id),
      {method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf})).status, 400);
    // Missing params -> 400; unknown member -> 404.
    assert.equal((await req(srv.baseUrl, `/workspace/members?workspaceId=${wsA}`,
      {method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf})).status, 400);
    assert.equal((await req(srv.baseUrl, removeUrl(wsA, randomUUID()),
      {method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf})).status, 404);
    // CSRF required.
    assert.equal((await req(srv.baseUrl, removeUrl(wsA, member.id),
      {method: 'DELETE', cookie: owner.cookie})).status, 403);

    const del = await req(srv.baseUrl, removeUrl(wsA, member.id),
      {method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf});
    assert.equal(del.status, 200, JSON.stringify(del.data));

    // Membership gone in A only; B intact.
    const membership = wsId => db.prepare(
      'SELECT status FROM workspace_memberships WHERE workspace_id = ? AND user_id = ?'
    ).get(wsId, member.id)?.status;
    assert.equal(membership(wsA), 'revoked');
    assert.equal(membership(wsB), 'active');

    // Team rows: A gone, B intact.
    const teamRows = teamId => db.prepare(
      'SELECT COUNT(*) AS n FROM workspace_team_members WHERE team_id = ? AND user_id = ?'
    ).get(teamId, member.id).n;
    assert.equal(teamRows(teamA), 0);
    assert.equal(teamRows(teamB), 1);

    // Task in A reverted to creator; task in B untouched.
    const tA = db.prepare('SELECT assignee_id, assignee_name, assignment_status FROM tasks WHERE id = ?').get(taskA);
    assert.equal(tA.assignee_id, owner.id);
    assert.equal(tA.assignee_name, null);
    assert.equal(tA.assignment_status, 'none');
    const tB = db.prepare('SELECT assignee_id, assignment_status FROM tasks WHERE id = ?').get(taskB);
    assert.equal(tB.assignee_id, member.id);
    assert.equal(tB.assignment_status, 'pending');

    // Private plans: A gone, B intact.
    const plans = taskId => db.prepare(
      'SELECT COUNT(*) AS n FROM private_plans WHERE task_id = ? AND user_id = ?'
    ).get(taskId, member.id).n;
    assert.equal(plans(taskA), 0);
    assert.equal(plans(taskB), 1);

    // Sessions/devices NOT revoked; member still authenticated via B.
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM auth_sessions WHERE user_id = ? AND revoked_at IS NOT NULL')
      .get(member.id).n, 0);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM devices WHERE user_id = ? AND status != 'active'")
      .get(member.id).n, 0);
    assert.equal((await req(srv.baseUrl, '/workspace/status', {cookie: member.cookie})).data.authenticated, true);

    // Removed user loses access to A (members + state), keeps B.
    assert.equal((await req(srv.baseUrl, `/workspace/members?workspaceId=${wsA}`,
      {cookie: member.cookie})).status, 403);
    const memberState = await req(srv.baseUrl, '/api/v5/state', {cookie: member.cookie});
    assert.equal(memberState.status, 200, JSON.stringify(memberState.data));
    const visibleWs = memberState.data.state.workspaces.map(w => w.id);
    assert.ok(!visibleWs.includes(wsA), 'workspace A no longer visible');
    assert.ok(visibleWs.includes(wsB), 'workspace B still visible');

    // Owner's member list for A no longer contains the removed user.
    const listA = await req(srv.baseUrl, `/workspace/members?workspaceId=${wsA}`, {cookie: owner.cookie});
    assert.deepEqual(listA.data.members.map(m => m.userId), [owner.id]);

    // Audit + sync version bumps for remaining members and removed user.
    assert.ok(db.prepare(
      "SELECT 1 FROM security_audit_log WHERE event_type = 'member_removed' AND workspace_id = ? AND target_id = ?"
    ).get(wsA, member.id));
    assert.ok(versionOf(owner.id) > ownerVersionBefore, 'owner version bumped');
    assert.ok(versionOf(member.id) > memberVersionBefore, 'removed user version bumped');

    // Removing again -> 404.
    assert.equal((await req(srv.baseUrl, removeUrl(wsA, member.id),
      {method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf})).status, 404);
  } finally {
    await srv.close();
    db.close();
  }
});
