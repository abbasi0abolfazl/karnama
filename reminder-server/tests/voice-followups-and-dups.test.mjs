import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';
import {bootstrapOwner, createSiteInvitation, redeemSiteInvitation} from '../src/auth.js';
import {
  reportDigits,
  parseReportNumber,
  scanAllDurationSpans,
  minutesToQuarterUnits,
  inferReportCategory,
} from '../src/report-helpers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

function loadFindPossibleDuplicates() {
  const coreSrc = fs.readFileSync(path.join(ROOT, 'core.js'), 'utf8');
  const normMatch = coreSrc.match(/^const norm\s*=\s*.+;$/m);
  assert.ok(normMatch, 'core.js must define norm()');
  const v5Src = fs.readFileSync(path.join(ROOT, 'v5-app.js'), 'utf8');
  const start = v5Src.indexOf('function normalizeDupTime(');
  const end = v5Src.indexOf('window.findPossibleDuplicates=findPossibleDuplicates;');
  assert.ok(start > 0 && end > start, 'v5-app.js must define findPossibleDuplicates');
  const ctx = vm.createContext({window: {}, Set, Map, Math, Number, String, Array, Date});
  vm.runInContext(normMatch[0] + '\n' + v5Src.slice(start, end + 52), ctx);
  return ctx.window.findPossibleDuplicates;
}

function makeTestServer({geminiApiKey = 'test-gemini-key', fetchImpl = null} = {}) {
  const db = openDatabase(':memory:');
  const config = loadConfig({
    APP_ORIGIN: 'http://127.0.0.1',
    GEMINI_API_KEY: geminiApiKey,
  });
  const mockFetch = fetchImpl || (async () => ({
    ok: true,
    json: async () => ({
      candidates: [{content: {parts: [{text: JSON.stringify({transcript: 'متن تست'})}]}}],
    }),
  }));
  const app = createApp({db, config, fetchImpl: mockFetch});
  const server = http.createServer(app);
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const base = `http://127.0.0.1:${addr.port}`;
      let firstUser = null;
      const makeUser = (name = 'User A') => {
        let acct;
        if (!firstUser) {
          acct = bootstrapOwner(db, {displayName: name, deviceName: 'Test Browser', bootstrapSecret: 'test-secret-012345678901234567890123', providedSecret: 'test-secret-012345678901234567890123'});
          firstUser = acct.user;
        } else {
          const inv = createSiteInvitation(db, {actorUserId: firstUser.id});
          acct = redeemSiteInvitation(db, {token: inv.token, displayName: name, deviceName: 'Test Browser'});
        }
        return {
          userId: acct.user.id,
          wsId: acct.workspace.id,
          headers: {
            'Content-Type': 'application/json',
            Origin: 'http://127.0.0.1',
            Authorization: `Bearer ${acct.sessionToken}`,
            'X-CSRF-Token': acct.csrfToken,
          },
        };
      };
      const req = async (method, urlPath, body, headers = {}) => {
        const res = await fetch(base + urlPath, {
          method,
          headers,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        const data = await res.json().catch(() => null);
        return {status: res.status, data};
      };
      resolve({db, server, base, makeUser, req, close: () => new Promise(r => server.close(r))});
    });
  });
}

test('pure report helpers: digits, numbers, quarter units, duration spans, categories', () => {
  assert.equal(reportDigits('۱۲۳٤٥'), '12345');
  assert.equal(parseReportNumber('پانزده'), 15);
  assert.equal(parseReportNumber('بیست و پنج'), 25);
  assert.equal(parseReportNumber('۱.۵'), 1.5);
  assert.equal(Number.isNaN(parseReportNumber('')), true);

  assert.equal(minutesToQuarterUnits(15), 1);
  assert.equal(minutesToQuarterUnits(45), 3);
  assert.equal(minutesToQuarterUnits(0), 1);

  assert.equal(inferReportCategory('جلسه بررسی بودجه'), 'meetings');
  assert.equal(inferReportCategory('تماس با مشتری'), 'followup');
  assert.equal(inferReportCategory('استراحت و قهوه'), 'break');
  assert.equal(inferReportCategory('اصلاح باگ سرور'), 'execution');
  assert.equal(inferReportCategory('مورد متفرقه'), 'other');

  const s1 = scanAllDurationSpans('از ساعت ۹ تا ۱۰:۳۰ جلسه داشتیم');
  assert.equal(s1.length, 1);
  assert.equal(s1[0].units, 6);

  const s2 = scanAllDurationSpans('یک ساعت و نیم کدنویسی و 30 دقیقه پیگیری');
  assert.equal(s2.length, 2);
  assert.equal(s2[0].units, 6);
  assert.equal(s2[1].units, 2);
});

test('findPossibleDuplicates: normalization, ZWNJ, exact vs similar, exceptId, workspace isolation', () => {
  const findPossibleDuplicates = loadFindPossibleDuplicates();
  const tasks = [
    {id: 't1', title: 'بررسی بودجه\u200cی ماهانه', ws: 'ws1', project: 'p1', planned: '2026-12-28', plannedStartMin: 600},
    {id: 't2', title: 'بررسی بودجه ی ماهانه', ws: 'ws2', project: 'p1', planned: '2026-12-28', plannedStartMin: 600},
    {id: 't3', title: 'ارسال قرارداد', ws: 'ws1', project: '', planned: null, plannedStartMin: null},
  ];

  // Exact match with Arabic/Persian chars & ZWNJ difference
  const exact = findPossibleDuplicates(
    {title: 'بررسي بودجه ی ماهانه', workspaceId: 'ws1', projectId: 'p1', date: '2026-12-28', time: '10:00'},
    tasks,
    null
  );
  assert.equal(exact.length, 1);
  assert.equal(exact[0].match, 'exact');
  assert.equal(exact[0].task.id, 't1');

  // Soft/similar match when date differs
  const soft = findPossibleDuplicates(
    {title: 'بررسی بودجه ی ماهانه', workspaceId: 'ws1', projectId: 'p1', date: '2026-12-29', time: '10:00'},
    tasks,
    null
  );
  assert.equal(soft.length, 1);
  assert.equal(soft[0].match, 'similar');

  // exceptId skips self during edit
  const skipped = findPossibleDuplicates(
    {title: 'بررسی بودجه ی ماهانه', workspaceId: 'ws1', projectId: 'p1', date: '2026-12-28', time: '10:00'},
    tasks,
    't1'
  );
  assert.equal(skipped.length, 0);

  // Workspace isolation
  const otherWs = findPossibleDuplicates(
    {title: 'بررسی بودجه ی ماهانه', workspaceId: 'ws3', projectId: 'p1', date: '2026-12-28', time: '10:00'},
    tasks,
    null
  );
  assert.equal(otherWs.length, 0);

  // Visibility filter
  const hidden = findPossibleDuplicates(
    {title: 'ارسال قرارداد', workspaceId: 'ws1', allowedWorkspaceIds: new Set(['ws2'])},
    tasks,
    null
  );
  assert.equal(hidden.length, 0);
});

test('/ai/transcribe-task: auth, missing key, MIME allowlist, base64, size, valid modes', async () => {
  const validB64 = Buffer.from('fake-audio-payload').toString('base64');

  // Missing key -> 503
  {
    const env = await makeTestServer({geminiApiKey: ''});
    try {
      const u = env.makeUser();
      const unauth = await env.req('POST', '/ai/transcribe-task', {audioBase64: validB64, mimeType: 'audio/webm'});
      assert.equal(unauth.status, 401);
      const r503 = await env.req('POST', '/ai/transcribe-task', {audioBase64: validB64, mimeType: 'audio/webm'}, u.headers);
      assert.equal(r503.status, 503);
      assert.equal(r503.data.error, 'ai_not_configured');
    } finally {
      await env.close();
    }
  }

  // Valid, invalid MIME, invalid base64, oversized, malformed JSON
  let modeReply = 'transcript';
  const env = await makeTestServer({
    fetchImpl: async () => {
      if (modeReply === 'malformed') {
        return {ok: true, json: async () => ({candidates: [{content: {parts: [{text: '{bad json'}]}}]})};
      }
      if (modeReply === 'transcript') {
        return {ok: true, json: async () => ({candidates: [{content: {parts: [{text: JSON.stringify({transcript: 'سلام فردا جلسه داریم'})}]}}]})};
      }
      return {
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  transcript: 'فردا ساعت ۱۴:۳۰ جلسه با تیم فنی',
                  title: 'جلسه با تیم فنی',
                  note: 'بررسی برنامه',
                  date: '2026-12-28',
                  time: '25:99', // invalid -> must be sanitized to null
                }),
              }],
            },
          }],
        }),
      };
    },
  });
  try {
    const u = env.makeUser();

    const badMime = await env.req('POST', '/ai/transcribe-task', {audioBase64: validB64, mimeType: 'video/mp4'}, u.headers);
    assert.equal(badMime.status, 400);
    assert.equal(badMime.data.error, 'unsupported_audio_mime');

    const badB64 = await env.req('POST', '/ai/transcribe-task', {audioBase64: 'not*base64!', mimeType: 'audio/webm'}, u.headers);
    assert.equal(badB64.status, 400);

    const tooLarge = await env.req('POST', '/ai/transcribe-task', {audioBase64: 'A'.repeat(5_600_004), mimeType: 'audio/webm'}, u.headers);
    assert.equal(tooLarge.status, 413);

    // transcript mode with audio/x-m4a normalization
    modeReply = 'transcript';
    const tr = await env.req('POST', '/ai/transcribe-task', {audioBase64: validB64, mimeType: 'audio/x-m4a', mode: 'transcript'}, u.headers);
    assert.equal(tr.status, 200);
    assert.equal(tr.data.ok, true);
    assert.equal(tr.data.transcript, 'سلام فردا جلسه داریم');

    // task mode with strict time sanitization
    modeReply = 'task';
    const tk = await env.req('POST', '/ai/transcribe-task', {audioBase64: validB64, mimeType: 'audio/webm;codecs=opus', mode: 'task', today: '2026-12-27'}, u.headers);
    assert.equal(tk.status, 200);
    assert.equal(tk.data.ok, true);
    assert.equal(tk.data.title, 'جلسه با تیم فنی');
    assert.equal(tk.data.date, '2026-12-28');
    assert.equal(tk.data.time, null);

    // malformed JSON -> 502
    modeReply = 'malformed';
    const mf = await env.req('POST', '/ai/transcribe-task', {audioBase64: validB64, mimeType: 'audio/wav'}, u.headers);
    assert.equal(mf.status, 502);
  } finally {
    await env.close();
  }
});

test('/ai/extract-followups: auth, rate limit, unauthorized sourceTaskId, sanitized output, zero auto-create', async () => {
  const env = await makeTestServer({
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                transcript: 'در جلسه تصمیم شد نسخه جدید منتشر شود.',
                decisions: ['انتشار نسخه جدید روز دوشنبه', ''],
                candidates: [
                  {title: 'ارسال صورت‌جلسه', note: 'برای تیم محصول', date: '2026-12-28', time: '09:30', category: 'followup'},
                  {title: 'جلسه هم‌ترازی', note: '', date: 'invalid-date', time: '99:00', category: 'invalid-cat'},
                  {title: '', note: 'dropped'},
                ],
              }),
            }],
          },
        }],
      }),
    }),
  });
  try {
    const alice = env.makeUser('Alice');
    const bob = env.makeUser('Bob');
    const now = new Date().toISOString();
    const bobTaskId = randomUUID();
    env.db.prepare(
      'INSERT INTO tasks (id, workspace_id, title, creator_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(bobTaskId, bob.wsId, 'Bob Secret Task', bob.userId, now, now);
    const aliceTaskId = randomUUID();
    env.db.prepare(
      'INSERT INTO tasks (id, workspace_id, title, creator_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(aliceTaskId, alice.wsId, 'Alice Meeting', alice.userId, now, now);

    // Unauthorized sourceTaskId -> 404 without title leak
    const unauthSrc = await env.req('POST', '/ai/extract-followups', {sourceTaskId: bobTaskId, text: 'test note'}, alice.headers);
    assert.equal(unauthSrc.status, 404);
    assert.equal(JSON.stringify(unauthSrc.data).includes('Bob Secret Task'), false);

    // Missing both text and audio -> 400
    const missing = await env.req('POST', '/ai/extract-followups', {sourceTaskId: aliceTaskId}, alice.headers);
    assert.equal(missing.status, 400);

    // Valid extraction
    const beforeCount = env.db.prepare('SELECT COUNT(*) AS c FROM tasks').get().c;
    const okRes = await env.req('POST', '/ai/extract-followups', {
      sourceTaskId: aliceTaskId,
      text: 'در جلسه تصمیم شد نسخه جدید منتشر شود.',
      today: '2026-12-27',
    }, alice.headers);
    assert.equal(okRes.status, 200);
    assert.equal(okRes.data.ok, true);
    assert.deepEqual(okRes.data.decisions, ['انتشار نسخه جدید روز دوشنبه']);
    assert.equal(okRes.data.candidates.length, 2);
    assert.equal(okRes.data.candidates[0].date, '2026-12-28');
    assert.equal(okRes.data.candidates[0].time, '09:30');
    assert.equal(okRes.data.candidates[0].category, 'followup');
    assert.equal(okRes.data.candidates[1].date, null);
    assert.equal(okRes.data.candidates[1].time, null);
    assert.equal(okRes.data.candidates[1].category, 'meetings'); // inferred by inferReportCategory

    // Zero auto-created tasks
    const afterCount = env.db.prepare('SELECT COUNT(*) AS c FROM tasks').get().c;
    assert.equal(afterCount, beforeCount);

    // Rate limit 429 after 20 requests
    let lastStatus = 200;
    for (let i = 0; i < 20; i++) {
      const r = await env.req('POST', '/ai/extract-followups', {text: 'note ' + i}, alice.headers);
      lastStatus = r.status;
      if (lastStatus === 429) break;
    }
    assert.equal(lastStatus, 429);
  } finally {
    await env.close();
  }
});
