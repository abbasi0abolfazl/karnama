// Login redesign: full-page auth screens. Builders are extracted verbatim
// from v5-app.js and exercised with stub helpers; wiring asserted at code
// level (same pattern as site-invite.test.js / task-detail.test.js).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('v5-app.js', 'utf8');
const html = fs.readFileSync('v5.html', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');

function builders() {
  const start = source.indexOf('/* == auth screen builders (pure, tested) == */');
  const end = source.indexOf('/* == end auth screen builders == */');
  assert.ok(start >= 0 && end > start, 'auth builder markers present');
  const ctx = vm.createContext({
    ic: n => `<svg data-icon="${n}"></svg>`,
    esc: s => String(s ?? '').replace(/[&<>\"']/g,
      c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])),
  });
  vm.runInContext(source.slice(start, end)
    + '\nglobalThis.__b = {authBrandHTML, authLoginHTML, authInviteHTML,'
    + ' authJoinHTML, authPairHTML, authRecoveryHTML, authBootstrapHTML};', ctx);
  return ctx.__b;
}

test('brand shell: wordmark, tagline, cabin list on every screen', () => {
  const b = builders();
  for (const screen of [b.authLoginHTML(), b.authInviteHTML('t'), b.authJoinHTML('t'),
    b.authPairHTML('ABCD'), b.authRecoveryHTML(), b.authBootstrapHTML()]) {
    assert.match(screen, /کارنما/);
    assert.match(screen, /کابین شخصی شما/);
    assert.match(screen, /auth-brand/);
    assert.match(screen, /auth-card/);
  }
});

test('login: pairing code is the default method, only its fields show', () => {
  const login = builders().authLoginHTML();
  assert.match(login, /خوش برگشتید/);
  assert.match(login, /data-auth-method="pair" aria-selected="true"/);
  assert.match(login, /data-auth-method="invite" aria-selected="false"/);
  assert.match(login, /id="authForm" data-auth-kind="login-pair"/);
  assert.match(login, /id="authFormInvite" data-auth-kind="login-invite" novalidate hidden/);
  // Pairing form asks for no display name (server only reads the code).
  const pairForm = login.slice(login.indexOf('data-auth-kind="login-pair"'),
    login.indexOf('data-auth-kind="login-invite"'));
  assert.ok(!pairForm.includes('displayName'), 'no name field on pairing login');
  assert.match(pairForm, /name="pairCode"/);
  assert.match(pairForm, /authPairCount/);
  // Invite method: name + masked token with eye toggle.
  assert.match(login, /name="displayName"/);
  assert.match(login, /id="authInviteToken" name="token" type="password"/);
  assert.match(login, /data-auth-eye="authInviteToken"/);
  assert.match(login, /data-action="auth-recovery"/);
});

test('invite and join landings: name only, checking state, hidden token', () => {
  const b = builders();
  const invite = b.authInviteHTML('tok<1>');
  assert.match(invite, /دعوت به فضای کاری/);
  assert.match(invite, /در حال بررسی دعوت/);
  assert.match(invite, /name="token" value="tok&lt;1&gt;"/, 'token escaped');
  assert.match(invite, /id="authForm" data-auth-kind="invite" novalidate hidden/);
  assert.equal((invite.match(/<input/g) || []).length, 2, 'hidden token + name only');
  const join = b.authJoinHTML('join-tok');
  assert.match(join, /به کارنما دعوت شده‌اید/);
  assert.match(join, /name="joinToken" value="join-tok"/);
  assert.match(join, /ساخت حساب و ورود/);
  assert.equal((join.match(/<input/g) || []).length, 2, 'hidden token + name only');
});

test('pair landing: confirm only, no display-name field, cancel path', () => {
  const pair = builders().authPairHTML('ABCD-EFGH-IJKL');
  assert.match(pair, /افزودن این دستگاه/);
  assert.match(pair, /name="pairCode" value="ABCD-EFGH-IJKL"/);
  assert.ok(!pair.includes('displayName'), 'no name field on pairing confirm');
  assert.ok(!pair.includes('type="text"'), 'no text input at all');
  assert.match(pair, /data-action="auth-cancel-landing"/);
});

test('recovery: masked grouped code, eye toggle, back link', () => {
  const recovery = builders().authRecoveryHTML();
  assert.match(recovery, /بازیابی حساب/);
  assert.match(recovery, /id="authRecoveryCode" name="code" type="password"/);
  assert.match(recovery, /placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"/);
  assert.match(recovery, /data-auth-eye="authRecoveryCode"/);
  assert.match(recovery, /data-action="auth-back"/);
});

test('wiring: full-page mount, inert app, method/eye/code handlers', () => {
  assert.match(html, /id="authWrap" hidden/);
  assert.match(html, /\.auth-wrap\{position:fixed;inset:0;z-index:115/);
  assert.match(source, /function mountAuth\(html\)/);
  assert.match(source, /setAttribute\('inert',''\)/);
  assert.match(source, /function unmountAuth\(\)/);
  assert.match(source, /data-auth-method/);
  assert.match(source, /data-auth-eye/);
  assert.match(source, /authPairCount/);
  assert.match(source, /setAuthLoading\(form,true\)/);
  assert.match(source, /data-loading=/);
  // Auth no longer renders into the dialog.
  const showAuth = source.slice(source.indexOf('function showAuth('),
    source.indexOf('/* Notification deep links:'));
  assert.ok(!showAuth.includes('openDialog'), 'showAuth does not use the modal');
  assert.match(showAuth, /mountAuth\(authLoginHTML\(\)\)/);
  assert.match(showAuth, /mountAuth\(authInviteHTML\(landing\.invite\)\)/);
  assert.match(showAuth, /mountAuth\(authJoinHTML\(landing\.join\)\)/);
  assert.match(showAuth, /mountAuth\(authPairHTML\(landing\.pair\)\)/);
  // Endpoints unchanged.
  for (const ep of ['/workspace/bootstrap', '/site/invitations/redeem',
    '/workspace/devices/pair/redeem', '/auth/recover',
    '/workspace/invitations/redeem', '/workspace/invitations/info',
    '/site/invitations/info']) {
    assert.ok(source.includes(ep), ep + ' still called');
  }
  assert.match(sw, /karnama-v146-phase2-1-task-centric/);
});
