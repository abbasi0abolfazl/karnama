import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {openDatabase} from '../src/db/database.js';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config.js';
import {bootstrapOwner} from '../src/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

function loadLocalParser() {
  const src = fs.readFileSync(path.join(ROOT, 'v5-app.js'), 'utf8');
  const start = src.indexOf('const DR_CATS=');
  const end = src.indexOf("if(typeof window!=='undefined')window.parseDailyReportLocal=parseDailyReportLocal;");
  assert.ok(start > 0 && end > start, 'v5-app.js must define parseDailyReportLocal');
  const ctx = vm.createContext({Set, Map, Math, Number, String, Array, Date, Object, RegExp});
  vm.runInContext(src.slice(start, end), ctx);
  return ctx.parseDailyReportLocal;
}

function makeServer({geminiApiKey = 'test-key', fetchImpl = null} = {}) {
  const db = openDatabase(':memory:');
  const config = loadConfig({APP_ORIGIN: 'http://127.0.0.1', GEMINI_API_KEY: geminiApiKey});
  const app = createApp({
    db,
    config,
    fetchImpl: fetchImpl || (async () => ({
      ok: true,
      json: async () => ({candidates: [{content: {parts: [{text: JSON.stringify({transcript: 't', items: []})}]}}]}),
    })),
  });
  const server = http.createServer(app);
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const base = `http://127.0.0.1:${server.address().port}`;
      const acct = bootstrapOwner(db, {
        displayName: 'Owner',
        deviceName: 'Test',
        bootstrapSecret: 'dr-secret-012345678901234567890123',
        providedSecret: 'dr-secret-012345678901234567890123',
      });
      const headers = {
        'Content-Type': 'application/json',
        Origin: 'http://127.0.0.1',
        Authorization: `Bearer ${acct.sessionToken}`,
        'X-CSRF-Token': acct.csrfToken,
      };
      const req = async (method, urlPath, body, hdrs = headers) => {
        const res = await fetch(base + urlPath, {
          method,
          headers: hdrs,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        return {status: res.status, data: await res.json().catch(() => null)};
      };
      resolve({db, headers, req, close: () => new Promise(r => server.close(r))});
    });
  });
}

test('parseDailyReportLocal: deterministic Persian duration and category parsing', () => {
  const parse = loadLocalParser();
  const r = parse('یک ساعت و نیم جلسه بررسی بودجه، 30 دقیقه پیگیری مشتری، استراحت و قهوه');
  assert.equal(r.items.length, 3);
  assert.equal(r.items[0].category, 'meetings');
  assert.equal(r.items[0].units, 6);
  assert.equal(r.items[1].category, 'followup');
  assert.equal(r.items[1].units, 2);
  assert.equal(r.items[2].category, 'break');
  assert.equal(r.items[2].units, 1);

  const range = parse('از ساعت ۹ تا ۱۰:۳۰ کدنویسی سرور');
  assert.equal(range.items.length, 1);
  assert.equal(range.items[0].category, 'execution');
  assert.equal(range.items[0].units, 6);

  const empty = parse('   ');
  assert.equal(empty.transcript, '');
  assert.equal(empty.items.length, 0);
});

test('POST /ai/daily-report: auth 401, missing key 503, MIME 400, size 413', async () => {
  const env = await makeServer({geminiApiKey: ''});
  try {
    assert.equal((await env.req('POST', '/ai/daily-report', {text: 'سلام'}, {'Content-Type': 'application/json'})).status, 401);
    const r503 = await env.req('POST', '/ai/daily-report', {text: 'سلام'});
    assert.equal(r503.status, 503);
    assert.equal(r503.data.error, 'ai_not_configured');
  } finally {
    await env.close();
  }

  const env2 = await makeServer({geminiApiKey: 'test-key'});
  try {
    assert.equal((await env2.req('POST', '/ai/daily-report', {})).status, 400);
    assert.equal((await env2.req('POST', '/ai/daily-report', {audioBase64: 'AAAA', mimeType: 'video/mp4'})).status, 400);
    assert.equal((await env2.req('POST', '/ai/daily-report', {audioBase64: 'A'.repeat(5_600_004), mimeType: 'audio/webm'})).status, 413);
  } finally {
    await env2.close();
  }
});

test('POST /ai/daily-report: valid extraction, fallback category, unit clamping, rate limit, zero tasks created', async () => {
  let mode = 'ok';
  const env = await makeServer({
    fetchImpl: async () => {
      if (mode === 'bad') {
        return {ok: true, json: async () => ({candidates: [{content: {parts: [{text: 'not-json'}]}}]})};
      }
      return {
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  transcript: 'یک ساعت جلسه محصول و اصلاح باگ سرور',
                  items: [
                    {title: 'جلسه محصول', category: 'invalid-cat', units: 4},
                    {title: 'اصلاح باگ سرور', category: 'execution', units: 500},
                    {title: 'پیگیری ایمیل', category: 'followup', units: -2},
                    {title: '', category: 'other', units: 1},
                  ],
                }),
              }],
            },
          }],
        }),
      };
    },
  });
  try {
    const beforeTasks = env.db.prepare('SELECT COUNT(*) AS c FROM tasks').get().c;
    const res = await env.req('POST', '/ai/daily-report', {
      text: 'یک ساعت جلسه محصول و اصلاح باگ سرور',
      date: '2026-12-27',
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.ok, true);
    assert.equal(res.data.items.length, 3);
    assert.equal(res.data.items[0].category, 'meetings'); // inferred fallback
    assert.equal(res.data.items[0].units, 4);
    assert.equal(res.data.items[1].units, 96); // clamped max
    assert.equal(res.data.items[2].units, 1);  // clamped min

    // Valid audio input
    const audioRes = await env.req('POST', '/ai/daily-report', {
      audioBase64: Buffer.from('sample-audio').toString('base64'),
      mimeType: 'audio/x-m4a',
      date: '2026-12-27',
    });
    assert.equal(audioRes.status, 200);
    assert.equal(audioRes.data.ok, true);

    // Malformed AI output -> 502
    mode = 'bad';
    assert.equal((await env.req('POST', '/ai/daily-report', {text: 'test'})).status, 502);

    // Zero tasks auto-created
    assert.equal(env.db.prepare('SELECT COUNT(*) AS c FROM tasks').get().c, beforeTasks);

    // Rate limit 429
    mode = 'ok';
    let last = 200;
    for (let i = 0; i < 20; i++) {
      last = (await env.req('POST', '/ai/daily-report', {text: 'n' + i})).status;
      if (last === 429) break;
    }
    assert.equal(last, 429);
  } finally {
    await env.close();
  }
});
