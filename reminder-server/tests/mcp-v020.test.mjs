import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'node:http';
import { openDatabase } from '../src/db/database.js';
import { loadConfig } from '../src/config.js';
import { createApp } from '../src/app.js';

const b64url = b => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');

async function startFixture() {
  const db = openDatabase(':memory:');
  let app;
  const server = createServer((req, res) => app(req, res));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  const resource = `${base}/mcp`;
  app = createApp({
    db,
    config: loadConfig({
      APP_ORIGIN: base,
      WORKSPACE_BOOTSTRAP_SECRET: 'test-bootstrap-secret-0123456789abcdef',
      KARNAMA_MCP_ENABLED: 'true',
    }),
  });

  const mkUser = (id, name) => {
    const now = Date.now();
    db.prepare('INSERT INTO users (id, display_name, recovery_hash, created_at) VALUES (?, ?, ?, ?)').run(id, name, 'hash-' + id, now);
    const wsId = `ws-${id}`;
    db.prepare("INSERT INTO workspaces (id, name, owner_user_id, bootstrap_completed, created_at, kind, color) VALUES (?, 'شخصی', ?, 1, ?, 'personal', '#C6F16D')").run(wsId, id, now);
    db.prepare("INSERT INTO workspace_memberships (workspace_id, user_id, role, status, joined_at) VALUES (?, ?, 'owner', 'active', ?)").run(wsId, id, now);
    return { id, wsId };
  };

  const mkGrant = (userId, scopes, clientId = 'client-' + crypto.randomUUID()) => {
    const now = Date.now();
    db.prepare('INSERT INTO mcp_clients (id, info_json, created_at) VALUES (?, ?, ?)').run(
      clientId,
      JSON.stringify({ client_id: clientId, redirect_uris: ['http://127.0.0.1:5000/cb'], token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], client_name: 'Test Client' }),
      now,
    );
    const access = 'kmcp_at_' + b64url(crypto.randomBytes(32));
    const refresh = 'kmcp_rt_' + b64url(crypto.randomBytes(32));
    const grantId = crypto.randomUUID();
    db.prepare(
      'INSERT INTO mcp_grants (id, user_id, client_id, scopes, resource, access_hash, refresh_hash, access_expires_at, refresh_expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(grantId, userId, clientId, scopes, resource, sha256(access), sha256(refresh), now + 900_000, now + 86_400_000, now);
    return { grantId, clientId, access, refresh };
  };

  let seq = 0;
  const mcpRpc = async (token, method, params) => {
    const res = await fetch(`${base}/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/event-stream',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++seq, method, params }),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, text };
  };

  const callTool = async (token, name, args = {}) => {
    const r = await mcpRpc(token, 'tools/call', { name, arguments: args });
    assert.equal(r.status, 200, `Expected HTTP 200 for ${name}, got ${r.status}: ${r.text}`);
    const payload = r.json?.result;
    const txt = payload?.content?.[0]?.text || '{}';
    let parsed = payload?.structuredContent;
    if (parsed === undefined) { try { parsed = JSON.parse(txt); } catch { parsed = { error: txt }; } }
    return { isError: Boolean(payload?.isError), data: parsed, raw: payload };
  };

  return {
    base, db, resource, mkUser, mkGrant, mcpRpc, callTool,
    stop: async () => { server.closeAllConnections(); await new Promise(r => server.close(r)); db.close(); },
  };
}

test('MCP v0.2.0: version, tool inventory, strict least-privilege scopes, and zero delete tools', async () => {
  const fx = await startFixture();
  try {
    const u1 = fx.mkUser('u1', 'کاربر تست');
    const gRead = fx.mkGrant(u1.id, 'karnama:read');
    const gTaskWrite = fx.mkGrant(u1.id, 'karnama:read karnama:write');
    const gAll = fx.mkGrant(u1.id, 'karnama:read karnama:write habits:write projects:write workspaces:write');

    // Initialize reports 0.2.0
    const init = await fx.mcpRpc(gAll.access, 'initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'qa', version: '1.0' } });
    assert.equal(init.status, 200);
    assert.equal(init.json.result.serverInfo.version, '0.2.0');

    // Read-only grant exposes strictly 6 read tools
    const readTools = (await fx.mcpRpc(gRead.access, 'tools/list', {})).json.result.tools.map(t => t.name).sort();
    assert.deepEqual(readTools, ['get_task', 'list_calendar', 'list_habits', 'list_projects', 'list_tasks', 'list_workspaces']);

    // Old v0.1.0 task-write grant does NOT auto-escalate to habits/projects/workspaces
    const taskTools = (await fx.mcpRpc(gTaskWrite.access, 'tools/list', {})).json.result.tools.map(t => t.name).sort();
    assert.deepEqual(taskTools, ['complete_task', 'create_task', 'get_task', 'list_calendar', 'list_habits', 'list_projects', 'list_tasks', 'list_workspaces', 'update_task']);

    // Full granular grant exposes 15 tools and ZERO delete tools
    const allToolsObj = (await fx.mcpRpc(gAll.access, 'tools/list', {})).json.result.tools;
    assert.equal(allToolsObj.length, 15);
    for (const t of allToolsObj) {
      assert.ok(!/delete|remove|purge|reset|archive/i.test(t.name), `Forbidden tool exposed: ${t.name}`);
      assert.equal(t.annotations.openWorldHint, false);
    }

    // Refresh token scope escalation is strictly rejected
    const esc = await fetch(`${fx.base}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: gTaskWrite.refresh,
        client_id: gTaskWrite.clientId,
        scope: 'karnama:read habits:write',
        resource: fx.resource,
      }).toString(),
    });
    assert.equal(esc.status, 400);
    assert.equal((await esc.json()).error, 'invalid_scope');
  } finally {
    await fx.stop();
  }
});

test('MCP v0.2.0: habit create/update, 5 archetypes, history preservation, immutability, idempotency', async () => {
  const fx = await startFixture();
  try {
    const u1 = fx.mkUser('u1', 'Owner');
    const g = fx.mkGrant(u1.id, 'karnama:read habits:write');

    const archetypes = [
      { name: 'مطالعه عمیق روزانه', type: 'duration', target: 120, unit: 'دقیقه', weeklyTarget: 7, idempotencyKey: 'hab-key-001' },
      { name: 'بیدار شدن زود (۵:۳۰)', type: 'bool', target: 1, weeklyTarget: 7, idempotencyKey: 'hab-key-002' },
      { name: 'نوشتن ژورنال', type: 'bool', target: 1, weeklyTarget: 7, idempotencyKey: 'hab-key-003' },
      { name: 'نوشیدن آب کافی', type: 'count', target: 8, unit: 'لیوان', weeklyTarget: 7, idempotencyKey: 'hab-key-004' },
      { name: 'مرور کد و تمرین الگوریتم', type: 'duration', target: 60, unit: 'دقیقه', weeklyTarget: 5, idempotencyKey: 'hab-key-005' },
    ];
    const createdIds = [];
    for (const a of archetypes) {
      const r = await fx.callTool(g.access, 'create_habit', a);
      assert.equal(r.isError, false, JSON.stringify(r.data));
      assert.equal(r.data.habit.name, a.name);
      assert.equal(r.data.habit.type, a.type);
      assert.equal(r.data.habit.target, a.target);
      assert.equal(r.data.habit.weekdays, null, 'weekdays must NOT be inferred from weeklyTarget');
      createdIds.push(r.data.habit.id);
    }

    // Idempotent retry returns exact same ID
    const retry = await fx.callTool(g.access, 'create_habit', archetypes[0]);
    assert.equal(retry.isError, false);
    assert.equal(retry.data.habit.id, createdIds[0]);

    // Same idempotencyKey with different payload -> CONFLICT
    const conflict = await fx.callTool(g.access, 'create_habit', { ...archetypes[0], target: 90 });
    assert.equal(conflict.isError, true);
    assert.equal(conflict.data.category, 'CONFLICT');

    // Add a historical habit entry, then update habit metadata -> history MUST remain preserved
    const ts = Date.now();
    fx.db.prepare('INSERT INTO habit_entries (habit_id, user_id, date, value, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(createdIds[3], u1.id, '2026-12-25', 7, ts, ts);
    const upd = await fx.callTool(g.access, 'update_habit', { habitId: createdIds[3], target: 10, name: 'نوشیدن آب کافی (به‌روز)' });
    assert.equal(upd.isError, false);
    assert.equal(upd.data.habit.target, 10);
    const entry = fx.db.prepare('SELECT value FROM habit_entries WHERE habit_id = ? AND date = ?').get(createdIds[3], '2026-12-25');
    assert.equal(entry.value, 7, 'habit history must be preserved on update');

    // Forbidden fields (type/archived/deletedAt) rejected by strict schema
    const badType = await fx.callTool(g.access, 'update_habit', { habitId: createdIds[3], type: 'duration' });
    assert.equal(badType.isError, true);
    const badDel = await fx.callTool(g.access, 'update_habit', { habitId: createdIds[3], deletedAt: 123 });
    assert.equal(badDel.isError, true);
  } finally {
    await fx.stop();
  }
});

test('MCP v0.2.0: project & workspace create/update, BOLA/IDOR isolation, mass-assignment, revocation, SQLite integrity', async () => {
  const fx = await startFixture();
  try {
    const u1 = fx.mkUser('u1', 'User A');
    const u2 = fx.mkUser('u2', 'User B');
    const gA = fx.mkGrant(u1.id, 'karnama:read karnama:write projects:write workspaces:write');
    const gB = fx.mkGrant(u2.id, 'karnama:read karnama:write projects:write workspaces:write');

    // Create workspace (owner assigned server-side)
    const wsRes = await fx.callTool(gA.access, 'create_workspace', { name: 'پروژه‌های مشترک A', color: '#7CC7F2', idempotencyKey: 'ws-key-001' });
    assert.equal(wsRes.isError, false);
    const wsId = wsRes.data.workspace.id;
    assert.equal(wsRes.data.workspace.shared, true);

    // Reject mass assignment on create_workspace
    const massWs = await fx.callTool(gA.access, 'create_workspace', { name: 'Hack', ownerId: u2.id, idempotencyKey: 'ws-key-002' });
    assert.equal(massWs.isError, true);

    // Rename workspace works for owner, forbidden for User B
    const wsUpd = await fx.callTool(gA.access, 'update_workspace', { workspaceId: wsId, name: 'فضای مشترک جدید A' });
    assert.equal(wsUpd.isError, false);
    assert.equal(wsUpd.data.workspace.name, 'فضای مشترک جدید A');

    const bolaWs = await fx.callTool(gB.access, 'update_workspace', { workspaceId: wsId, name: 'Hijack' });
    assert.equal(bolaWs.isError, true);
    assert.equal(fx.db.prepare('SELECT name FROM workspaces WHERE id = ?').get(wsId).name, 'فضای مشترک جدید A');

    // Create & update project, preserve attached task
    const pRes = await fx.callTool(gA.access, 'create_project', { workspaceId: wsId, name: 'StoreMesh', color: '#B79CFF', idempotencyKey: 'proj-key-001' });
    assert.equal(pRes.isError, false);
    const projId = pRes.data.project.id;

    const taskRes = await fx.callTool(gA.access, 'create_task', { workspaceId: wsId, projectId: projId, title: 'Task attached to project', idempotencyKey: 'task-proj-001' });
    assert.equal(taskRes.isError, false);

    const pUpd = await fx.callTool(gA.access, 'update_project', { projectId: projId, name: 'StoreMesh v2' });
    assert.equal(pUpd.isError, false);
    assert.equal(pUpd.data.project.id, projId);
    assert.equal(fx.db.prepare('SELECT project_id FROM tasks WHERE id = ?').get(taskRes.data.task.id).project_id, projId);

    // User B cannot create or update project in User A's workspace
    assert.equal((await fx.callTool(gB.access, 'create_project', { workspaceId: wsId, name: 'Evil', idempotencyKey: 'proj-evil-001' })).isError, true);
    assert.equal((await fx.callTool(gB.access, 'update_project', { projectId: projId, name: 'Evil' })).isError, true);

    // Reject moving project or archiving project
    assert.equal((await fx.callTool(gA.access, 'update_project', { projectId: projId, workspaceId: u1.wsId })).isError, true);
    assert.equal((await fx.callTool(gA.access, 'update_project', { projectId: projId, archived: true })).isError, true);

    // Revoking grant immediately rejects subsequent calls with HTTP 401
    fx.db.prepare('UPDATE mcp_grants SET revoked_at = ? WHERE id = ?').run(Date.now(), gA.grantId);
    const rev = await fx.mcpRpc(gA.access, 'tools/list', {});
    assert.equal(rev.status, 401);

    // SQLite integrity checks
    assert.equal(fx.db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.equal(fx.db.prepare('PRAGMA foreign_key_check').all().length, 0);
  } finally {
    await fx.stop();
  }
});

test('Independent security: project replay rejected after membership revocation', async () => {
  const fx = await startFixture();
  try {
    const a=fx.mkUser('replay-a','Owner'), b=fx.mkUser('replay-b','Member');
    const ga=fx.mkGrant(a.id,'karnama:read workspaces:write'), gb=fx.mkGrant(b.id,'karnama:read projects:write');
    const r=await fx.callTool(ga.access,'create_workspace',{name:'QA shared',idempotencyKey:'qa-replay-ws'});
    assert.equal(r.isError,false);
    const id=r.data.workspace.id;
    fx.db.prepare("INSERT INTO workspace_memberships (workspace_id,user_id,role,status,joined_at) VALUES (?,?,'member','active',?)").run(id,b.id,Date.now());
    const args={workspaceId:id,name:'QA project',idempotencyKey:'qa-replay-project'};
    assert.equal((await fx.callTool(gb.access,'create_project',args)).isError,false);
    fx.db.prepare('DELETE FROM workspace_memberships WHERE workspace_id=? AND user_id=?').run(id,b.id);
    assert.equal((await fx.callTool(gb.access,'create_project',{...args,idempotencyKey:'qa-new-project'})).isError,true);
    const replay=await fx.callTool(gb.access,'create_project',args);
    assert.equal(replay.isError,true,'Revoked member must not receive cached project response');
  } finally {await fx.stop();}
});
test('Independent validation: bool habit target remains 1 after update', async () => {
  const fx = await startFixture();
  try {
    const a=fx.mkUser('bool-a','Owner');
    const g=fx.mkGrant(a.id,'karnama:read habits:write');
    const r=await fx.callTool(g.access,'create_habit',{name:'QA bool',type:'bool',target:1,idempotencyKey:'qa-bool-001'});
    assert.equal(r.isError,false);
    const patch=await fx.callTool(g.access,'update_habit',{habitId:r.data.habit.id,target:8});
    assert.equal(patch.isError,true,'Boolean habit target must remain one');
  } finally {await fx.stop();}
});
