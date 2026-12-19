import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {loadConfig} from '../src/config.js';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';

function startTestServer(dbPath) {
  // Legacy /team/* is opt-in since wave 2.6; this suite exercises it.
  const config = loadConfig({APP_ORIGIN: 'http://127.0.0.1:8080', DB_PATH: dbPath, LEGACY_TEAM_ENABLED: 'true'});
  const db = openDatabase(dbPath);
  const app = createApp({db, config});
  const server = createServer((req, res) => app(req, res));
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const {port} = server.address();
      const base = `http://127.0.0.1:${port}`;
      const api = async (p, opts = {}) => {
        const headers = {'Origin': 'http://127.0.0.1:8080', 'Content-Type': 'application/json', ...(opts.headers || {})};
        if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
        const res = await fetch(`${base}${p}`, {
          method: opts.method || 'GET',
          headers,
          body: opts.body ? JSON.stringify(opts.body) : undefined,
        });
        return {status: res.status, data: await res.json().catch(() => ({}))};
      };
      resolve({server, db, api, close: () => new Promise(r => { db.close(); server.close(r); })});
    });
  });
}

test('Self-host Node 24 + SQLite: health, auth, concurrent idempotent delegations, and restart persistence', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'karnama-sh-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  let srv = await startTestServer(dbPath);

  try {
    assert.equal((await srv.api('/health')).status, 200);
    assert.equal((await srv.api('/ready')).status, 200);
    assert.equal((await srv.api('/key')).status, 503);

    const u1 = await srv.api('/team/auth', {method: 'POST', body: {displayName: 'علی'}});
    assert.equal(u1.status, 201);
    const u2 = await srv.api('/team/auth', {method: 'POST', body: {displayName: 'سارا'}});
    assert.equal(u2.status, 201);

    assert.equal((await srv.api('/ai/parse-task', {method: 'POST', body: {text: 'تست'}})).status, 401);
    assert.equal((await srv.api('/ai/parse-task', {method: 'POST', token: u1.data.token, body: {text: 'تست'}})).status, 503);
    const calStatus = await srv.api('/calendar/status', {token: u1.data.token});
    assert.equal(calStatus.data.configured, false);
    assert.equal(calStatus.data.connected, false);

    const team = await srv.api('/team/teams', {method: 'POST', token: u1.data.token, body: {name: 'تیم فنی'}});
    assert.equal(team.status, 201);
    await srv.api('/team/join', {method: 'POST', token: u2.data.token, body: {inviteCode: team.data.team.inviteCode}});

    // Concurrent idempotent delegation retries
    const opKey = 'op-12345';
    const payload = {teamId: team.data.team.id, toUserId: u2.data.user.id, title: 'بررسی سرور'};
    const [r1, r2] = await Promise.all([
      srv.api('/team/delegations', {method: 'POST', token: u1.data.token, headers: {'Idempotency-Key': opKey}, body: payload}),
      srv.api('/team/delegations', {method: 'POST', token: u1.data.token, headers: {'Idempotency-Key': opKey}, body: payload}),
    ]);
    assert.equal(r1.status, 201);
    assert.equal(r2.status, 201);
    assert.equal(r1.data.delegation.id, r2.data.delegation.id);

    const conflict = await srv.api('/team/delegations', {
      method: 'POST',
      token: u1.data.token,
      headers: {'Idempotency-Key': opKey},
      body: {...payload, title: 'متن متفاوت'},
    });
    assert.equal(conflict.status, 409);

    // Personal reminder persistence across restart
    const devCred = '12345678-1234-1234-1234-12345678901212345678-1234-1234-1234-123456789012';
    const due = Date.now() + 600_000;
    const putRes = await srv.api('/schedule', {
      method: 'PUT',
      token: devCred,
      body: {
        subscription: {endpoint: 'https://web.push.apple.com/QBa123456', keys: {p256dh: 'A'.repeat(87), auth: 'B'.repeat(22)}},
        times: [due],
      },
    });
    assert.equal(putRes.status, 200);
    await srv.close();

    srv = await startTestServer(dbPath);
    const getRes = await srv.api('/schedule', {token: devCred});
    assert.equal(getRes.status, 200);
    assert.equal(getRes.data.schedule[0].due, due);
  } finally {
    await srv.close();
    fs.rmSync(tmpDir, {recursive: true, force: true});
  }
});
