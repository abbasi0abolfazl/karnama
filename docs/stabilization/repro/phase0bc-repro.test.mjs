import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

test('SEC-001: POST /ai/parse-task succeeds without Authorization when Origin matches APP_ORIGIN', async () => {
  const workerSrc = fs.readFileSync(path.join(ROOT, 'reminder-server/worker.js'), 'utf8');
  assert.match(workerSrc, /else if \(path === '\/ai\/parse-task'\) \{\s*result = await handleAiParseTask\(request, env\);/);
  assert.doesNotMatch(workerSrc, /handleAiParseTask\(request, env, user\)/);
});

test('SEC-002: calendarSecretSource falls back to hardcoded literal when all 3 env secrets are unset', () => {
  const workerSrc = fs.readFileSync(path.join(ROOT, 'reminder-server/worker.js'), 'utf8');
  const match = workerSrc.match(/function calendarSecretSource\(env\)\s*\{[\s\S]*?\}/);
  assert.ok(match, 'calendarSecretSource should exist');
  const fn = vm.runInNewContext(`(${match[0]})`, { URL });
  assert.equal(fn({}), 'chika-dev-calendar-secret');
  assert.equal(fn({ GOOGLE_CLIENT_SECRET: 'real-secret' }), 'real-secret');
});

test('SEC-003: POST /team/auth allows open registration and has no rate limiting on recoveryCode', () => {
  const workerSrc = fs.readFileSync(path.join(ROOT, 'reminder-server/worker.js'), 'utf8');
  const authFn = workerSrc.match(/async function handleTeamAuth\(request, db\)[\s\S]*?\n\}/);
  assert.ok(authFn, 'handleTeamAuth should exist');
  assert.doesNotMatch(authFn[0], /invite|rateLimit|429/i);
});

test('BUG-001: server.js validSubscription rejects Apple Web Push endpoints', () => {
  const serverSrc = fs.readFileSync(path.join(ROOT, 'reminder-server/server.js'), 'utf8');
  const match = serverSrc.match(/function validSubscription\(subscription\)\s*\{[\s\S]*?\n\}/);
  assert.ok(match, 'validSubscription should exist');
  const fn = vm.runInNewContext(`(${match[0]})`, { URL });
  const appleSub = {
    endpoint: 'https://web.push.apple.com/QBa1234567890',
    keys: { p256dh: 'A'.repeat(87), auth: 'B'.repeat(22) },
  };
  assert.equal(fn(appleSub), false);
});

test('BUG-002: sw.js offline fallback serves index.html for non-navigation GET requests', async () => {
  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const listeners = {};
  const indexHtmlResp = { ok: true, body: 'INDEX_HTML' };
  const sandbox = {
    location: { origin: 'https://example.test' },
    URL,
    Request: class { constructor(url, opts) { this.url = url; this.opts = opts; } },
    caches: {
      open: async () => ({ put: async () => {} }),
      match: async (req) => (req === './index.html' ? indexHtmlResp : undefined),
    },
    fetch: async () => { throw new Error('offline'); },
    self: {
      addEventListener: (ev, fn) => { listeners[ev] = fn; },
      registration: { scope: 'https://example.test/' },
    },
  };
  vm.runInNewContext(swSrc, sandbox);
  let responded;
  listeners.fetch({
    request: { method: 'GET', url: 'https://example.test/api/team/me', mode: 'cors' },
    respondWith: (p) => { responded = p; },
  });
  const result = await responded;
  assert.equal(result, indexHtmlResp, 'Non-navigation offline GET erroneously fell back to index.html');
});

test('DATA-001: POST /team/delegations has no idempotency key, so retries create duplicate rows', () => {
  const workerSrc = fs.readFileSync(path.join(ROOT, 'reminder-server/worker.js'), 'utf8');
  const fn = workerSrc.match(/async function handleDelegationsCollection[\s\S]*?\n\}/);
  assert.ok(fn, 'handleDelegationsCollection should exist');
  assert.doesNotMatch(fn[0], /idempotency|Idempotency-Key/i);
});
