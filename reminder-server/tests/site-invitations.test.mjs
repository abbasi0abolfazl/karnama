// Part B: site invitation («دعوت به کارنامه») + account disable.
// Site owner = bootstrap user (migration 013). Redeem creates an
// isolated account; disabling kills sessions and every way back in
// while retaining data; re-enable + recovery code restores access.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';

const BOOT_SECRET = 'site-invite-test-bootstrap-secret-0123456789';
const DAY = 24 * 60 * 60 * 1000;

function startTestServer(db, extraConfig = {}) {
  const app = createApp({
    db,
    config: loadConfig({
      APP_ORIGIN: 'http://localhost:8080',
      WORKSPACE_BOOTSTRAP_SECRET: BOOT_SECRET,
      SSE_HEARTBEAT_MS: '50',
      ...extraConfig,
    }),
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

async function req(baseUrl, pathName, {method = 'GET', body, cookie, csrfToken} = {}) {
  const headers = {Origin: 'http://localhost:8080'};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  const res = await fetch(`${baseUrl}${pathName}`, {
    method, headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return {
    status: res.status,
    data: await res.json().catch(() => ({})),
    setCookie: res.headers.get('set-cookie') || '',
  };
}
const cookieOf = r => r.setCookie.split(';')[0];

async function bootstrap(srv, displayName = 'ابوالفضل') {
  const boot = await req(srv.baseUrl, '/workspace/bootstrap', {
    method: 'POST',
    body: {displayName, deviceName: 'لپ‌تاپ', bootstrapSecret: BOOT_SECRET},
  });
  assert.equal(boot.status, 201, JSON.stringify(boot.data));
  return {
    id: boot.data.user.id, workspaceId: boot.data.workspace.id,
    cookie: cookieOf(boot), csrf: boot.data.csrfToken, boot,
  };
}

async function createSiteInvite(srv, owner) {
  const inv = await req(srv.baseUrl, '/site/invitations', {
    method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
  });
  assert.equal(inv.status, 201, JSON.stringify(inv.data));
  return inv.data;
}

async function joinViaSiteInvite(srv, owner, displayName) {
  const {token} = await createSiteInvite(srv, owner);
  const red = await req(srv.baseUrl, '/site/invitations/redeem', {
    method: 'POST', body: {token, displayName, deviceName: 'گوشی'},
  });
  assert.equal(red.status, 201, JSON.stringify(red.data));
  return {
    id: red.data.user.id, workspaceId: red.data.workspace.id,
    cookie: cookieOf(red), csrf: red.data.csrfToken, redeem: red,
  };
}

async function getState(srv, user) {
  const r = await req(srv.baseUrl, '/api/v5/state', {cookie: user.cookie});
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data.state;
}
async function sync(srv, user, state) {
  const r = await req(srv.baseUrl, '/api/v5/sync', {
    method: 'POST', cookie: user.cookie, csrfToken: user.csrf, body: {state},
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data;
}
async function addTask(srv, user, title, ws) {
  const state = await getState(srv, user);
  state.tasks.push({id: `t-${Math.random().toString(36).slice(2)}`, title, ws, assignee: 'me'});
  const out = await sync(srv, user, state);
  return out.state.tasks.find(t => t.title === title);
}

test('SITE-JOIN: redeem creates isolated account (own personal workspace, no shared membership, mutual invisibility)', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    assert.equal(owner.boot.data.user.isSiteOwner, true, 'bootstrap user is site owner');
    const ownerStatus = await req(srv.baseUrl, '/workspace/status', {cookie: owner.cookie});
    assert.equal(ownerStatus.data.user.isSiteOwner, true);

    // Owner has a shared workspace + private and shared tasks.
    const shared = await req(srv.baseUrl, '/api/v5/workspaces', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {name: 'فضای محرمانهٔ مالک', color: '#B79CFF'},
    });
    assert.equal(shared.status, 201, JSON.stringify(shared.data));
    const sharedWsId = shared.data.workspace.id;
    await addTask(srv, owner, 'کار خصوصی مالک', owner.workspaceId);
    await addTask(srv, owner, 'کار مشترک مالک', sharedWsId);

    // Create + inspect the invitation: 7-day expiry, hashed at rest.
    const before = Date.now();
    const {invitation, token} = await createSiteInvite(srv, owner);
    assert.ok(token && token.length >= 32);
    assert.ok(invitation.expiresAt >= before + 7 * DAY - 5000
      && invitation.expiresAt <= Date.now() + 7 * DAY + 5000,
      `7-day expiry: ${invitation.expiresAt}`);
    const row = db.prepare('SELECT token_hash FROM site_invitations WHERE id = ?')
      .get(invitation.id);
    assert.ok(row.token_hash && row.token_hash !== token && !row.token_hash.includes(token),
      'only the hash is stored');

    const list = await req(srv.baseUrl, '/site/invitations', {cookie: owner.cookie});
    assert.equal(list.status, 200);
    assert.deepEqual(list.data.invitations.map(i => i.id), [invitation.id]);
    assert.equal(list.data.invitations[0].status, 'active');

    // Info reveals inviter/site only — never the owner's workspaces.
    const info = await req(srv.baseUrl, '/site/invitations/info', {
      method: 'POST', body: {token},
    });
    assert.equal(info.status, 200, JSON.stringify(info.data));
    assert.equal(info.data.siteName, 'کارنامه');
    assert.equal(info.data.inviterName, 'ابوالفضل');
    assert.ok(!JSON.stringify(info.data).includes('فضای محرمانهٔ مالک'));

    // Redeem: name only, session issued, own personal workspace.
    const red = await req(srv.baseUrl, '/site/invitations/redeem', {
      method: 'POST', body: {token, displayName: 'سارا', deviceName: 'گوشی سارا'},
    });
    assert.equal(red.status, 201, JSON.stringify(red.data));
    assert.equal(red.data.user.isSiteOwner, false);
    assert.equal(red.data.workspace.kind, 'personal');
    assert.ok(red.setCookie.includes('karnama_session='));
    const sara = {
      id: red.data.user.id, workspaceId: red.data.workspace.id,
      cookie: cookieOf(red), csrf: red.data.csrfToken,
    };
    assert.notEqual(sara.id, owner.id);
    assert.notEqual(sara.workspaceId, owner.workspaceId);
    assert.notEqual(sara.workspaceId, sharedWsId);

    // No membership anywhere except her own personal workspace.
    const memberships = db.prepare(
      'SELECT workspace_id, role, status FROM workspace_memberships WHERE user_id = ?',
    ).all(sara.id);
    assert.deepEqual(memberships.map(m => ({...m})), [{
      workspace_id: sara.workspaceId, role: 'owner', status: 'active',
    }]);
    // Exactly one site owner still.
    assert.equal(
      db.prepare('SELECT COUNT(*) AS n FROM users WHERE is_site_owner = 1').get().n, 1);

    // Her state: only her personal workspace, no projects, no owner data.
    const saraState = await getState(srv, sara);
    assert.equal(saraState.workspaces.length, 1);
    assert.equal(saraState.workspaces[0].id, sara.workspaceId);
    assert.equal(saraState.workspaces[0].shared, false);
    assert.deepEqual(saraState.projects, [], 'no default projects');
    assert.deepEqual(saraState.tasks, []);
    const saraJson = JSON.stringify(saraState);
    assert.ok(!saraJson.includes('کار خصوصی مالک'));
    assert.ok(!saraJson.includes('کار مشترک مالک'));
    assert.ok(!saraJson.includes('فضای محرمانهٔ مالک'));
    const saraStatus = await req(srv.baseUrl, '/workspace/status', {cookie: sara.cookie});
    assert.equal(saraStatus.data.authenticated, true);
    assert.equal(saraStatus.data.user.isSiteOwner, false);

    // And the owner cannot see her workspace/tasks either.
    await addTask(srv, sara, 'کار شخصی سارا', sara.workspaceId);
    const ownerState = await getState(srv, owner);
    assert.ok(!ownerState.workspaces.some(w => w.id === sara.workspaceId));
    assert.ok(!JSON.stringify(ownerState).includes('کار شخصی سارا'));

    // Site user list: both accounts with counts and status.
    const users = await req(srv.baseUrl, '/site/users', {cookie: owner.cookie});
    assert.equal(users.status, 200, JSON.stringify(users.data));
    const byId = Object.fromEntries(users.data.users.map(u => [u.id, u]));
    assert.equal(byId[owner.id].isSiteOwner, true);
    assert.equal(byId[owner.id].status, 'active');
    assert.equal(byId[owner.id].workspaceCount, 2, 'personal + shared');
    assert.equal(byId[sara.id].displayName, 'سارا');
    assert.equal(byId[sara.id].workspaceCount, 1);
    assert.equal(byId[sara.id].status, 'active');
    assert.ok(Math.abs(byId[sara.id].joinedAt - Date.now()) < 60_000);
  } finally {
    await srv.close();
    db.close();
  }
});

test('SITE-INVITE-LIFECYCLE: single-use, revoke, expiry, unknown token — all generic', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);

    // Single-use: second redeem of the same token is rejected.
    const first = await createSiteInvite(srv, owner);
    const ok = await req(srv.baseUrl, '/site/invitations/redeem', {
      method: 'POST', body: {token: first.token, displayName: 'نفر اول'},
    });
    assert.equal(ok.status, 201);
    const again = await req(srv.baseUrl, '/site/invitations/redeem', {
      method: 'POST', body: {token: first.token, displayName: 'نفر دوم'},
    });
    assert.equal(again.status, 400);
    assert.deepEqual(again.data, {error: 'invalid_or_expired_invitation'});
    const infoAfter = await req(srv.baseUrl, '/site/invitations/info', {
      method: 'POST', body: {token: first.token},
    });
    assert.equal(infoAfter.status, 404);
    assert.deepEqual(infoAfter.data, {error: 'invalid_or_expired_invitation'});

    // Revoked: info + redeem rejected, gone from the active list.
    const second = await createSiteInvite(srv, owner);
    const revoke = await req(srv.baseUrl, `/site/invitations/${second.invitation.id}`, {
      method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf,
    });
    assert.equal(revoke.status, 200, JSON.stringify(revoke.data));
    assert.equal((await req(srv.baseUrl, '/site/invitations/info', {
      method: 'POST', body: {token: second.token},
    })).status, 404);
    assert.equal((await req(srv.baseUrl, '/site/invitations/redeem', {
      method: 'POST', body: {token: second.token, displayName: 'رضا'},
    })).status, 400);
    // Revoking again / unknown id -> 404.
    assert.equal((await req(srv.baseUrl, `/site/invitations/${second.invitation.id}`, {
      method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf,
    })).status, 404);
    assert.equal((await req(srv.baseUrl, '/site/invitations/nope', {
      method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf,
    })).status, 404);

    // Expired: same generic rejection.
    const third = await createSiteInvite(srv, owner);
    db.prepare('UPDATE site_invitations SET expires_at = ? WHERE id = ?')
      .run(Date.now() - 1000, third.invitation.id);
    assert.equal((await req(srv.baseUrl, '/site/invitations/info', {
      method: 'POST', body: {token: third.token},
    })).status, 404);
    const expiredRedeem = await req(srv.baseUrl, '/site/invitations/redeem', {
      method: 'POST', body: {token: third.token, displayName: 'رضا'},
    });
    assert.equal(expiredRedeem.status, 400);
    assert.deepEqual(expiredRedeem.data, {error: 'invalid_or_expired_invitation'});

    // Unknown/garbage token: indistinguishable.
    assert.equal((await req(srv.baseUrl, '/site/invitations/info', {
      method: 'POST', body: {token: 'deadbeef'.repeat(6)},
    })).status, 404);
    assert.equal((await req(srv.baseUrl, '/site/invitations/redeem', {
      method: 'POST', body: {token: '', displayName: 'رضا'},
    })).status, 400);

    // Active list is empty now (redeemed/revoked/expired excluded).
    const list = await req(srv.baseUrl, '/site/invitations', {cookie: owner.cookie});
    assert.deepEqual(list.data.invitations, []);

    // Empty display name does not consume a valid invitation.
    const fourth = await createSiteInvite(srv, owner);
    assert.equal((await req(srv.baseUrl, '/site/invitations/redeem', {
      method: 'POST', body: {token: fourth.token, displayName: '  '},
    })).status, 400);
    assert.equal((await req(srv.baseUrl, '/site/invitations/redeem', {
      method: 'POST', body: {token: fourth.token, displayName: 'مریم'},
    })).status, 201);
  } finally {
    await srv.close();
    db.close();
  }
});

test('SITE-QUOTA: at most 20 active site invitations', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    for (let i = 0; i < 20; i++) await createSiteInvite(srv, owner);
    const over = await req(srv.baseUrl, '/site/invitations', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
    });
    assert.equal(over.status, 429);
    assert.deepEqual(over.data, {error: 'too_many_active_invitations'});
    // Revoking one frees a slot.
    const list = await req(srv.baseUrl, '/site/invitations', {cookie: owner.cookie});
    assert.equal(list.data.invitations.length, 20);
    await req(srv.baseUrl, `/site/invitations/${list.data.invitations[0].id}`, {
      method: 'DELETE', cookie: owner.cookie, csrfToken: owner.csrf,
    });
    await createSiteInvite(srv, owner);
  } finally {
    await srv.close();
    db.close();
  }
});

test('SITE-AUTHZ: regular users (site-joined and workspace member) get 403 everywhere; unauthenticated 401', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const sara = await joinViaSiteInvite(srv, owner, 'سارا');

    // A workspace-invited member is equally not a site owner.
    const shared = await req(srv.baseUrl, '/api/v5/workspaces', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {name: 'تیم', color: '#B79CFF'},
    });
    const wsInv = await req(srv.baseUrl, '/workspace/invitations', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf,
      body: {workspaceId: shared.data.workspace.id},
    });
    const memberRed = await req(srv.baseUrl, '/workspace/invitations/redeem', {
      method: 'POST', body: {token: wsInv.data.token, displayName: 'عضو تیم'},
    });
    assert.equal(memberRed.status, 201);
    const member = {id: memberRed.data.user.id, cookie: cookieOf(memberRed), csrf: memberRed.data.csrfToken};

    for (const actor of [sara, member]) {
      const attempts = [
        ['POST', '/site/invitations', {}],
        ['GET', '/site/invitations', undefined],
        ['DELETE', '/site/invitations/whatever', undefined],
        ['GET', '/site/users', undefined],
        ['POST', `/site/users/${owner.id}/disable`, {}],
        ['POST', `/site/users/${sara.id}/enable`, {}],
      ];
      for (const [method, pathName, body] of attempts) {
        const r = await req(srv.baseUrl, pathName, {
          method, body, cookie: actor.cookie, csrfToken: actor.csrf,
        });
        assert.equal(r.status, 403, `${method} ${pathName} as regular user`);
        assert.deepEqual(r.data, {error: 'site_owner_required'});
      }
    }

    // Unauthenticated admin access -> 401 (public info/redeem aside).
    assert.equal((await req(srv.baseUrl, '/site/users')).status, 401);
    assert.equal((await req(srv.baseUrl, '/site/invitations', {
      method: 'POST', body: {},
    })).status, 401);

    // Owner without CSRF -> 403 csrf_invalid.
    const noCsrf = await req(srv.baseUrl, '/site/invitations', {
      method: 'POST', cookie: owner.cookie, body: {},
    });
    assert.equal(noCsrf.status, 403);
    assert.deepEqual(noCsrf.data, {error: 'csrf_invalid'});
  } finally {
    await srv.close();
    db.close();
  }
});

test('SITE-DISABLE: sessions die, recovery/pair/invite blocked, data retained, re-enable restores via recovery', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db);
  try {
    const owner = await bootstrap(srv);
    const sara = await joinViaSiteInvite(srv, owner, 'سارا');
    await addTask(srv, sara, 'کار مهم سارا', sara.workspaceId);

    // Sara arms every way back in: recovery code, pairing code, and a
    // workspace invitation she created as owner of her shared workspace.
    const gen = await req(srv.baseUrl, '/auth/recovery-code', {
      method: 'POST', cookie: sara.cookie, csrfToken: sara.csrf, body: {},
    });
    assert.equal(gen.status, 200, JSON.stringify(gen.data));
    const recoveryCode = gen.data.recoveryCode;
    const pair = await req(srv.baseUrl, '/workspace/devices/pair', {
      method: 'POST', cookie: sara.cookie, csrfToken: sara.csrf,
      body: {deviceName: 'دستگاه دوم'},
    });
    assert.equal(pair.status, 201, JSON.stringify(pair.data));
    const pairCode = pair.data.pairing.code;
    const saraShared = await req(srv.baseUrl, '/api/v5/workspaces', {
      method: 'POST', cookie: sara.cookie, csrfToken: sara.csrf,
      body: {name: 'فضای سارا', color: '#8be0a4'},
    });
    assert.equal(saraShared.status, 201, JSON.stringify(saraShared.data));
    const wsInv = await req(srv.baseUrl, '/workspace/invitations', {
      method: 'POST', cookie: sara.cookie, csrfToken: sara.csrf,
      body: {workspaceId: saraShared.data.workspace.id},
    });
    assert.equal(wsInv.status, 201, JSON.stringify(wsInv.data));

    // The site owner cannot be disabled; unknown user 404s.
    const disableOwner = await req(srv.baseUrl, `/site/users/${owner.id}/disable`, {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
    });
    assert.equal(disableOwner.status, 400);
    assert.deepEqual(disableOwner.data, {error: 'cannot_disable_site_owner'});
    assert.equal((await req(srv.baseUrl, '/site/users/nope/disable', {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
    })).status, 404);

    // Disable Sara.
    const dis = await req(srv.baseUrl, `/site/users/${sara.id}/disable`, {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
    });
    assert.equal(dis.status, 200, JSON.stringify(dis.data));
    assert.equal(dis.data.user.status, 'disabled');
    // Idempotent.
    assert.equal((await req(srv.baseUrl, `/site/users/${sara.id}/disable`, {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
    })).status, 200);

    // Existing session is dead immediately.
    const status = await req(srv.baseUrl, '/workspace/status', {cookie: sara.cookie});
    assert.equal(status.data.authenticated, false);
    assert.equal((await req(srv.baseUrl, '/api/v5/state', {cookie: sara.cookie})).status, 401);
    assert.equal(db.prepare(
      'SELECT COUNT(*) AS n FROM auth_sessions WHERE user_id = ? AND revoked_at IS NULL',
    ).get(sara.id).n, 0);

    // Recovery: generic error, indistinguishable from a wrong code.
    const rec = await req(srv.baseUrl, '/auth/recover', {
      method: 'POST', body: {code: recoveryCode, deviceName: 'گوشی تازه'},
    });
    assert.equal(rec.status, 400);
    assert.deepEqual(rec.data, {error: 'invalid_recovery_code'});

    // Pairing code issued before disabling is dead.
    const pairRed = await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
      method: 'POST', body: {code: pairCode, deviceName: 'دستگاه دوم'},
    });
    assert.equal(pairRed.status, 400);
    assert.deepEqual(pairRed.data, {error: 'invalid_or_expired_pairing'});

    // Her outstanding workspace invitation is dead too.
    assert.equal((await req(srv.baseUrl, '/workspace/invitations/info', {
      method: 'POST', body: {token: wsInv.data.token},
    })).status, 404);
    assert.equal((await req(srv.baseUrl, '/workspace/invitations/redeem', {
      method: 'POST', body: {token: wsInv.data.token, displayName: 'مهمان'},
    })).status, 400);

    // Listed as disabled; data retained in the DB.
    const users = await req(srv.baseUrl, '/site/users', {cookie: owner.cookie});
    const saraRow = users.data.users.find(u => u.id === sara.id);
    assert.equal(saraRow.status, 'disabled');
    assert.ok(saraRow.disabledAt > 0);
    assert.equal(saraRow.workspaceCount, 2, 'personal + her shared workspace retained');
    assert.equal(db.prepare(
      "SELECT COUNT(*) AS n FROM tasks WHERE creator_id = ? AND title = 'کار مهم سارا'",
    ).get(sara.id).n, 1);

    // Re-enable: old session/pairing stay dead, recovery code works.
    const en = await req(srv.baseUrl, `/site/users/${sara.id}/enable`, {
      method: 'POST', cookie: owner.cookie, csrfToken: owner.csrf, body: {},
    });
    assert.equal(en.status, 200, JSON.stringify(en.data));
    assert.equal(en.data.user.status, 'active');
    assert.equal(
      (await req(srv.baseUrl, '/workspace/status', {cookie: sara.cookie})).data.authenticated,
      false, 'old session stays revoked after re-enable');
    assert.equal((await req(srv.baseUrl, '/workspace/devices/pair/redeem', {
      method: 'POST', body: {code: pairCode, deviceName: 'دستگاه دوم'},
    })).status, 400, 'pre-disable pairing code stays dead');

    const rec2 = await req(srv.baseUrl, '/auth/recover', {
      method: 'POST', body: {code: recoveryCode, deviceName: 'گوشی تازه'},
    });
    assert.equal(rec2.status, 201, JSON.stringify(rec2.data));
    assert.equal(rec2.data.user.id, sara.id);
    const saraBack = {id: sara.id, cookie: cookieOf(rec2), csrf: rec2.data.csrfToken};
    const state = await getState(srv, saraBack);
    assert.ok(state.tasks.some(t => t.title === 'کار مهم سارا'), 'data retained across disable');
    assert.ok(state.workspaces.some(w => w.id === saraShared.data.workspace.id));

    // Her workspace invitation works again after re-enable.
    assert.equal((await req(srv.baseUrl, '/workspace/invitations/info', {
      method: 'POST', body: {token: wsInv.data.token},
    })).status, 200);
  } finally {
    await srv.close();
    db.close();
  }
});

test('SITE-RATE-LIMIT: public info/redeem are rate-limited like workspace invites', async () => {
  const db = openDatabase(':memory:');
  const srv = await startTestServer(db, {INVITE_RATE_LIMIT: '3'});
  try {
    const owner = await bootstrap(srv);
    const {token} = await createSiteInvite(srv, owner);
    for (let i = 0; i < 3; i++) {
      assert.equal((await req(srv.baseUrl, '/site/invitations/info', {
        method: 'POST', body: {token},
      })).status, 200);
    }
    const limited = await req(srv.baseUrl, '/site/invitations/info', {
      method: 'POST', body: {token},
    });
    assert.equal(limited.status, 429);
    assert.deepEqual(limited.data, {error: 'rate_limited'});
  } finally {
    await srv.close();
    db.close();
  }
});

test('SITE-NGINX: /site/* (and /auth/* recovery) are proxied to the backend', () => {
  const conf = fs.readFileSync(
    path.resolve(import.meta.dirname, '../../deploy/nginx.conf'), 'utf8');
  // Without these alternatives the site-invite endpoints (and the
  // recovery-code login a re-enabled account needs) 404 at nginx.
  assert.match(conf, /\^\/\(ai\|team\|calendar\|workspace\|api\|site\|auth\)\(\/\|\$\)/);
});

test('013 migration: backfills bootstrap owner, exactly one site owner, upgrades populated DB', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karnama-013-'));
  const oldMigrations = path.join(dir, 'migrations');
  fs.mkdirSync(oldMigrations);
  const srcDir = path.resolve(import.meta.dirname, '../migrations');
  for (const f of fs.readdirSync(srcDir).filter(f => f.endsWith('.sql') && f < '013')) {
    fs.copyFileSync(path.join(srcDir, f), path.join(oldMigrations, f));
  }
  const dbPath = path.join(dir, 'karnama.db');
  const now = Date.now();
  let db = openDatabase(dbPath, oldMigrations);
  // Production shape: bootstrap owner + personal bootstrap workspace,
  // a shared workspace, and an invited member with their own personal
  // workspace provisioned later.
  db.prepare(`INSERT INTO users (id, display_name, recovery_hash, created_at)
    VALUES ('owner-1', 'ابوالفضل', 'x', ?), ('member-1', 'سارا', 'y', ?)`)
    .run(now, now + 1000);
  db.prepare(`INSERT INTO workspaces
    (id, name, owner_user_id, bootstrap_completed, created_at, kind, color)
    VALUES ('ws-personal-owner', 'شخصی', 'owner-1', 1, ?, 'personal', '#C6F16D'),
           ('ws-shared', 'تیم', 'owner-1', 0, ?, 'shared', '#B79CFF'),
           ('ws-personal-member', 'شخصی', 'member-1', 0, ?, 'personal', '#8be0a4')`)
    .run(now, now + 500, now + 2000);
  db.prepare(`INSERT INTO workspace_memberships
    (workspace_id, user_id, role, status, joined_at)
    VALUES ('ws-personal-owner', 'owner-1', 'owner', 'active', ?),
           ('ws-shared', 'member-1', 'member', 'active', ?)`)
    .run(now, now + 1000);
  db.close();

  db = openDatabase(dbPath); // full migrations, incl. 013
  try {
    const owners = db.prepare(
      'SELECT id FROM users WHERE is_site_owner = 1').all();
    assert.deepEqual(owners.map(o => ({...o})), [{id: 'owner-1'}],
      'bootstrap workspace owner backfilled');
    assert.equal(
      db.prepare("SELECT disabled_at FROM users WHERE id = 'member-1'").get().disabled_at,
      null);
    assert.ok(db.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'site_invitations'",
    ).get(), 'site_invitations table created');
    // The schema itself forbids a second site owner.
    assert.throws(
      () => db.prepare("UPDATE users SET is_site_owner = 1 WHERE id = 'member-1'").run(),
      /UNIQUE constraint failed/);
  } finally {
    db.close();
  }

  // Fallback: original bootstrap workspace gone (pre-personal installs);
  // the earliest personal workspace owner is the site owner.
  const dbPath2 = path.join(dir, 'karnama2.db');
  db = openDatabase(dbPath2, oldMigrations);
  db.prepare(`INSERT INTO users (id, display_name, recovery_hash, created_at)
    VALUES ('owner-2', 'ابوالفضل', 'x', ?), ('member-2', 'سارا', 'y', ?)`)
    .run(now, now + 1000);
  db.prepare(`INSERT INTO workspaces
    (id, name, owner_user_id, bootstrap_completed, created_at, kind, color)
    VALUES ('ws-p2', 'شخصی', 'owner-2', 0, ?, 'personal', '#C6F16D'),
           ('ws-p3', 'شخصی', 'member-2', 0, ?, 'personal', '#8be0a4')`)
    .run(now, now + 5000);
  db.close();
  db = openDatabase(dbPath2);
  try {
    assert.deepEqual(
      db.prepare('SELECT id FROM users WHERE is_site_owner = 1').all().map(o => ({...o})),
      [{id: 'owner-2'}]);
  } finally {
    db.close();
  }

  // Fresh empty DB: no site owner until bootstrap creates one.
  const fresh = openDatabase(':memory:');
  try {
    assert.equal(
      fresh.prepare('SELECT COUNT(*) AS n FROM users WHERE is_site_owner = 1').get().n, 0);
  } finally {
    fresh.close();
  }
  fs.rmSync(dir, {recursive: true, force: true});
});
