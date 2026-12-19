import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {loadConfig} from '../src/config.js';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';

test('Phase 1.1: full API surface, CORS/same-origin, mocked Gemini, push, and backup/restore', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'karnama-p11-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const backupPath = path.join(tmpDir, 'backup.sqlite');
  // Legacy /team/* is opt-in since wave 2.6; this suite exercises it.
  const config = loadConfig({APP_ORIGIN: 'http://127.0.0.1:8080', DB_PATH: dbPath, GEMINI_API_KEY: 'gm-test', LEGACY_TEAM_ENABLED: 'true'});
  const db = openDatabase(dbPath);
  const app = createApp({
    db,
    config,
    fetchImpl: async () => new Response(JSON.stringify({
      candidates: [{content: {parts: [{text: JSON.stringify({title: 'جلسه', note: '', date: '2026-12-16', time: '10:00', includeSelf: false})}]}}],
    }), {status: 200, headers: {'Content-Type': 'application/json'}}),
  });
  const server = createServer((req, res) => app(req, res));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  let stopped=false;
  try {
    // 1. Same-origin without Origin header works; untrusted Origin rejected
    assert.equal((await fetch(`${base}/health`)).status, 200);
    assert.equal((await fetch(`${base}/team/me`, {headers: {Origin: 'https://evil.example'}})).status, 403);

    // 2. Auth + Team + Lead + Project + Delegation + Push + AI
    const u1 = await (await fetch(`${base}/team/auth`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({displayName: 'علی'})})).json();
    const u2 = await (await fetch(`${base}/team/auth`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({displayName: 'سارا'})})).json();
    const t = await (await fetch(`${base}/team/teams`, {method: 'POST', headers: {Authorization: `Bearer ${u1.token}`, 'Content-Type': 'application/json'}, body: JSON.stringify({name: 'تیم'})})).json();

    assert.equal((await fetch(`${base}/team/invite/${t.team.inviteCode}`)).status, 200);
    await fetch(`${base}/team/join`, {method: 'POST', headers: {Authorization: `Bearer ${u2.token}`, 'Content-Type': 'application/json'}, body: JSON.stringify({inviteCode: t.team.inviteCode})});
    assert.equal((await fetch(`${base}/team/teams/${t.team.id}/members/${u1.user.id}`, {method: 'PATCH', headers: {Authorization: `Bearer ${u1.token}`, 'Content-Type': 'application/json'}, body: JSON.stringify({isLead: true})})).status, 200);

    const proj = await (await fetch(`${base}/team/teams/${t.team.id}/projects`, {method: 'POST', headers: {Authorization: `Bearer ${u1.token}`, 'Content-Type': 'application/json'}, body: JSON.stringify({name: 'پروژه'})})).json();
    assert.equal((await fetch(`${base}/team/teams/${t.team.id}/projects/${proj.project.id}`, {method: 'PATCH', headers: {Authorization: `Bearer ${u1.token}`, 'Content-Type': 'application/json'}, body: JSON.stringify({name: 'پروژه ۲'})})).status, 200);

    const del = await (await fetch(`${base}/team/delegations`, {method: 'POST', headers: {Authorization: `Bearer ${u1.token}`, 'Content-Type': 'application/json'}, body: JSON.stringify({teamId: t.team.id, toUserId: u2.user.id, title: 'کار ۱'})})).json();
    assert.equal((await fetch(`${base}/team/delegations/${del.delegation.id}`, {method: 'PATCH', headers: {Authorization: `Bearer ${u2.token}`, 'Content-Type': 'application/json'}, body: JSON.stringify({status: 'done'})})).status, 200);
    assert.equal((await fetch(`${base}/team/me`, {headers: {Authorization: `Bearer ${u1.token}`}})).status, 200);

    const ai = await (await fetch(`${base}/ai/parse-task`, {method: 'POST', headers: {Authorization: `Bearer ${u1.token}`, 'Content-Type': 'application/json'}, body: JSON.stringify({text: 'فردا ساعت ۱۰ جلسه'})})).json();
    assert.equal(ai.ok, true);
    assert.equal(ai.title, 'جلسه');

    assert.equal((await fetch(`${base}/team/push`, {method: 'POST', headers: {Authorization: `Bearer ${u1.token}`, 'Content-Type': 'application/json'}, body: JSON.stringify({subscription: {endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: {p256dh: 'A'.repeat(87), auth: 'B'.repeat(22)}}})})).status, 200);
    assert.equal((await fetch(`${base}/team/push`, {method: 'DELETE', headers: {Authorization: `Bearer ${u1.token}`, 'Content-Type': 'application/json'}, body: JSON.stringify({})})).status, 200);

    // 3. Backup & Restore
    execFileSync(path.resolve(import.meta.dirname, '../../scripts/backup.sh'), [dbPath, backupPath]);
    assert.ok(fs.existsSync(backupPath));
    assert.throws(()=>execFileSync(path.resolve(import.meta.dirname, '../../scripts/restore.sh'), [backupPath, dbPath],{stdio:'pipe'}));
    await new Promise(r => server.close(r));
    db.close(); stopped=true;
    execFileSync(path.resolve(import.meta.dirname, '../../scripts/restore.sh'), [backupPath, dbPath]);
    const restored=openDatabase(dbPath);
    try { assert.equal(restored.prepare('SELECT COUNT(*) AS n FROM users').get().n,2);
      assert.equal(restored.prepare('SELECT status FROM delegated_tasks').get().status,'done');
      assert.equal(restored.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    } finally {restored.close();}
  } finally {
    if(!stopped){ await new Promise(r=>server.close(r));db.close(); }
    fs.rmSync(tmpDir, {recursive: true, force: true});
  }
});
