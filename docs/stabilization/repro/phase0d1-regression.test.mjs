import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

test('SEC-002 regression: calendarSecretSource throws when no secret is configured', () => {
  const workerSrc = fs.readFileSync(path.join(ROOT, 'reminder-server/worker.js'), 'utf8');
  const match = workerSrc.match(/function calendarSecretSource\(env\)\s*\{[\s\S]*?\n\}/);
  assert.ok(match);
  const fn = vm.runInNewContext(`(${match[0]})`);
  assert.throws(() => fn({}), /calendar_secret_missing/);
  assert.equal(fn({ CALENDAR_ENCRYPTION_KEY: 'k1' }), 'k1');
});

test('BUG-002/SEC-004 regression: sw.js restricts index.html fallback to navigate and bypasses API requests', async () => {
  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const listeners = {};
  const cachePuts = [];
  const indexHtmlResp = { ok: true, body: 'INDEX_HTML' };
  const sandbox = {
    location: { origin: 'https://example.test' },
    URL,
    Response: { error: () => ({ type: 'error' }) },
    Request: class { constructor(url, opts) { this.url = url; this.opts = opts; } },
    caches: {
      open: async () => ({ put: async (k) => cachePuts.push(k) }),
      match: async (req) => (req === './index.html' ? indexHtmlResp : undefined),
    },
    fetch: async () => { throw new Error('offline'); },
    self: {
      addEventListener: (ev, fn) => { listeners[ev] = fn; },
      registration: { scope: 'https://example.test/' },
    },
  };
  vm.runInNewContext(swSrc, sandbox);

  let apiResponded = false;
  listeners.fetch({
    request: { method: 'GET', url: 'https://example.test/api/team/me', mode: 'cors', headers: new Headers() },
    respondWith: () => { apiResponded = true; },
  });
  assert.equal(apiResponded, false, 'API request must bypass SW fetch handler');

  let nonNavResult;
  listeners.fetch({
    request: { method: 'GET', url: 'https://example.test/missing.js', mode: 'no-cors', headers: new Headers() },
    respondWith: (p) => { nonNavResult = p; },
  });
  assert.equal((await nonNavResult).type, 'error', 'Non-navigation offline GET must not return index.html');

  let navResult;
  listeners.fetch({
    request: { method: 'GET', url: 'https://example.test/', mode: 'navigate', headers: new Headers() },
    respondWith: (p) => { navResult = p; },
  });
  assert.equal(await navResult, indexHtmlResp, 'Offline navigation must still return index.html');
});

test('ARCH-001 regression: resolveKarnamaApiBase respects config and defaults to same-origin on self-hosted hosts', () => {
  const coreSrc = fs.readFileSync(path.join(ROOT, 'core.js'), 'utf8');
  const match = coreSrc.match(/function resolveKarnamaApiBase\(\)\{[\s\S]*?\n\}/);
  assert.ok(match);

  const selfHosted = vm.runInNewContext(`(${match[0]})`, {
    globalThis: { location: { hostname: 'tasks.my-domain.local' } },
    URL,
  });
  assert.equal(selfHosted(), '');

  const configured = vm.runInNewContext(`(${match[0]})`, {
    globalThis: { KARNAMA_CONFIG: { apiBase: 'https://api.my-domain.local/' }, location: { hostname: 'tasks.my-domain.local' } },
    URL,
  });
  assert.equal(configured(), 'https://api.my-domain.local');

  const invalid = vm.runInNewContext(`(${match[0]})`, {
    globalThis: { KARNAMA_CONFIG: { apiBase: 'javascript:alert(1)' }, location: { hostname: 'tasks.my-domain.local' } },
    URL,
  });
  assert.equal(invalid(), '');
});
