// Settings redesign: seven sections with status chips, mobile
// list -> section page, desktop side-nav + pane, settings search,
// sensitive actions in «ناحیهٔ حساس». Builders extracted verbatim from
// v5-app.js and exercised with stub state (same pattern as
// site-invite.test.js); wiring asserted at code level.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('v5-app.js', 'utf8');
const html = fs.readFileSync('v5.html', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');

function renderer({user, section = null, query = '', devices = null,
                   notif = 'enabled', gcal = 'connected'} = {}) {
  const start = source.indexOf('function accountRoleLabel()');
  const end = source.indexOf('/* ================= dialogs ================= */');
  assert.ok(start >= 0 && end > start, 'settings block markers present');
  const ctx = vm.createContext({
    CURRENT_USER: user,
    SITE_ADMIN: {
      loading: false, failed: false, stale: false,
      invitations: [{id: 'inv-1', createdAt: Date.now(), expiresAt: Date.now() + 7 * 864e5}],
      users: [
        {id: 'u-owner', displayName: 'ابوالفضل', joinedAt: Date.now(), workspaceCount: 2, isSiteOwner: true, status: 'active'},
        {id: 'u-sara', displayName: 'سارا', joinedAt: Date.now(), workspaceCount: 1, isSiteOwner: false, status: 'active'},
        {id: 'u-reza', displayName: 'رضا', joinedAt: Date.now(), workspaceCount: 3, isSiteOwner: false, status: 'disabled'},
      ],
    },
    DB: {workspaces: [
      {id: 'personal', name: 'شخصی', shared: false},
      {id: 'af', name: 'AF', shared: true, ownerId: 'u-owner', members: [{id: 'u-owner', role: 'owner'}]},
    ]},
    NOTIF: {status: notif, busy: false},
    GCAL: {status: gcal, busy: false},
    DEVICES: {list: devices, loading: false, failed: false, stale: false},
    ui: {settingsSection: section, settingsQuery: query, inviteWs: ''},
    isWsOwnerUI: w => !w.shared || w.ownerId === user.id,
    esc: s => String(s ?? '').replace(/[&<>"']/g,
      c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])),
    faNum: n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]),
    ic: n => '<svg data-ic="' + n + '"></svg>',
    notifRowInnerHTML: () => '<div class="grow"><b>اعلان روی این دستگاه</b></div>' +
      '<button data-action="notif-test">ارسال اعلان آزمایشی</button>' +
      '<button data-action="notif-disable">غیرفعال کردن</button>',
    gcalRowInnerHTML: () => '<div class="grow"><b>تقویم گوگل (اختیاری)</b></div>' +
      '<button data-action="gcal-sync">همگام‌سازی اکنون</button>',
  });
  vm.runInContext(source.slice(start, end) +
    '\nglobalThis.__r = {viewSettings, settingsSections, settingsSearchHits, settingsChipFor};', ctx);
  return ctx.__r;
}

const OWNER = {id: 'u-owner', displayName: 'ابوالفضل عباسی', role: 'owner', isSiteOwner: true};
const REGULAR = {id: 'u-sara', displayName: 'سارا محمدی', role: 'member', isSiteOwner: false};
const DEVICES = [
  {id: 'd1', displayName: 'گوشی', status: 'active', isCurrent: true},
  {id: 'd2', displayName: 'لپ‌تاپ', status: 'active', isCurrent: false},
  {id: 'd3', displayName: 'تبلت قدیمی', status: 'revoked', isCurrent: false},
];

test('settings: seven sections for site owner, six for regular user', () => {
  const owner = renderer({user: OWNER});
  assert.deepEqual([...owner.settingsSections().map(s => s.id)],
    ['account', 'notif', 'devices', 'data', 'google', 'help', 'owner']);
  const regular = renderer({user: REGULAR});
  assert.deepEqual([...regular.settingsSections().map(s => s.id)],
    ['account', 'notif', 'devices', 'data', 'google', 'help']);
  const htmlOut = regular.viewSettings();
  assert.ok(!htmlOut.includes('دعوت و کاربران'), 'owner section hidden for regular user');
  assert.ok(!htmlOut.includes('site-invite-create'), 'no site admin actions for regular user');
});

test('settings: account card on top, group labels, status chips', () => {
  const r = renderer({user: OWNER, devices: DEVICES});
  const out = r.viewSettings();
  assert.ok(out.indexOf('set-account-card') < out.indexOf('set-group-label'),
    'account card atop the list');
  for (const label of ['شما', 'برنامه', 'مالک سایت']) assert.ok(out.includes(label), label);
  for (const title of ['حساب و امنیت', 'اعلان‌ها', 'دستگاه‌ها و دعوت', 'داده‌ها',
                       'تقویم گوگل', 'راهنما', 'دعوت و کاربران']) {
    assert.ok(out.includes(title), title);
  }
  assert.match(out, /data-set-chip="notif"[^>]*>اعلان فعال</);
  assert.match(out, /data-set-chip="google"[^>]*>متصل</);
  assert.match(out, /data-set-chip="devices"[^>]*>۲ دستگاه فعال</);
  assert.match(out, /data-set-chip="owner"[^>]*>۳ کاربر</);
  assert.match(out, /id="settingsSearch"/);
  // Mobile list state: no section open yet.
  assert.ok(!out.includes('set-layout has-section'), 'list state by default');
});

test('settings: each section keeps its existing actions', () => {
  const expect = {
    account: ['recovery-generate', 'logout'],
    notif: ['notif-test', 'notif-disable'],
    devices: ['pair-device', 'invite'],
    data: ['export', 'import', 'trash-open'],
    google: ['gcal-sync', 'gcal-disconnect'],
    help: ['shortcuts'],
    owner: ['site-invite-create', 'site-invite-revoke', 'site-user-disable', 'site-user-enable'],
  };
  for (const [section, actions] of Object.entries(expect)) {
    const out = renderer({user: OWNER, section, devices: DEVICES}).viewSettings();
    assert.ok(out.includes('set-layout has-section'), section + ' opens as a page');
    assert.match(out, /data-action="settings-back"/, section + ' has back button');
    for (const a of actions) {
      assert.ok(out.includes('data-action="' + a + '"'), section + ' keeps ' + a);
    }
  }
  const data = renderer({user: OWNER, section: 'data'}).viewSettings();
  assert.match(data, /id="importFile"/, 'import file input preserved');
  const devices = renderer({user: OWNER, section: 'devices', devices: DEVICES}).viewSettings();
  assert.match(devices, /این دستگاه/);
  assert.match(devices, /data-revoke-device="d2"/, 'revoke wired for other device');
  assert.ok(!devices.includes('data-revoke-device="d1"'), 'no revoke for current device');
});

test('settings: sensitive actions sit in the danger zone of their section', () => {
  const dangerOf = section => {
    const out = renderer({user: OWNER, section, devices: DEVICES}).viewSettings();
    const i = out.indexOf('danger-zone');
    assert.ok(i >= 0, section + ' has a danger zone');
    assert.ok(out.includes('ناحیهٔ حساس'), section + ' danger zone labelled');
    return out.slice(i);
  };
  assert.match(dangerOf('account'), /data-action="logout"/);
  assert.match(dangerOf('devices'), /data-revoke-device="d2"/);
  assert.match(dangerOf('google'), /data-action="gcal-disconnect"/);
  const ownerDanger = dangerOf('owner');
  assert.match(ownerDanger, /data-action="site-user-disable" data-id="u-sara"/);
  assert.ok(!ownerDanger.includes('data-action="site-user-enable"'),
    'enable stays in the users list, not the danger zone');
  // Google danger zone hidden unless connected.
  const off = renderer({user: OWNER, section: 'google', gcal: 'disconnected'}).viewSettings();
  assert.match(off, /id="gcalDanger" hidden/);
});

test('settings search: hits name their section, owner rows gated', () => {
  const r = renderer({user: OWNER, query: 'بازیابی'});
  const hits = r.settingsSearchHits('بازیابی');
  assert.ok(hits.length >= 2, 'recovery code + trash both found');
  const out = r.viewSettings();
  assert.match(out, /نتایج جست‌وجو/);
  assert.match(out, /set-hit-where">حساب و امنیت</);
  assert.match(out, /set-hit-where">داده‌ها</);
  assert.match(out, /data-action="settings-go" data-id="account"/);
  // Arabic-script variants normalize.
  assert.ok(r.settingsSearchHits('كد بازيابي').length >= 1);
  // Regular user never finds owner rows.
  const regular = renderer({user: REGULAR});
  assert.equal(regular.settingsSearchHits('دعوت به کارنما').length, 0);
  const none = renderer({user: OWNER, query: 'چیزناموجود'}).viewSettings();
  assert.match(none, /چیزی پیدا نشد/);
});

test('settings wiring: nav actions, search listener, refresh, reset', () => {
  assert.match(source, /case 'settings-go':ui\.settingsSection=id;ui\.settingsQuery='';render\(\);/);
  assert.match(source, /case 'settings-back':ui\.settingsSection=null;ui\.settingsQuery='';render\(\);/);
  assert.match(source, /case 'settings-search-clear'/);
  assert.match(source, /\$\('#settingsSearch'\)/);
  assert.match(source, /ui\.view==='settings'&&DEVICES\.stale/);
  assert.match(source, /api\('\/workspace\/devices'\)/);
  assert.match(source, /DEVICES\.list=null;DEVICES\.loading=false;DEVICES\.failed=false;DEVICES\.stale=true;/,
    'devices state cleared on session reset');
  assert.match(source, /ui\.settingsSection='google'/, 'Google return lands on Google section');
  assert.match(source, /if\(view==='settings'\)\{ui\.settingsSection=null;ui\.settingsQuery='';\}/);
  assert.match(sw, /karnama-v146-phase2-1-task-centric/);
});

test('settings CSS: desktop two-pane, mobile list/page, no overflow', () => {
  assert.match(html, /\.set-layout\{display:grid;grid-template-columns:300px minmax\(0,1fr\)/);
  assert.match(html, /\.set-pane\{display:flex;flex-direction:column;gap:14px;min-width:0\}/);
  assert.match(html, /@media \(max-width:860px\)\{[\s\S]*?\.set-layout\{display:block\}/);
  assert.match(html, /\.set-layout \.set-pane\{display:none\}/);
  assert.match(html, /\.set-layout\.has-section \.set-nav\{display:none\}/);
  assert.match(html, /\.set-layout\.has-section \.set-pane\{display:flex\}/);
  assert.match(html, /\.set-nav-item\[data-id="account"\]\{display:none\}/,
    'mobile list uses the account card as the account entry');
  assert.match(html, /\.set-back\{display:inline-flex\}/);
  assert.match(html, /html,body\{overflow-x:clip;max-width:100%\}/);
  assert.match(html, /\.set-search\{position:relative;flex:0 1 360px;min-width:0/);
  assert.match(html, /\.danger-zone\{border:1px solid rgba\(255,138,122,\.45\)/);
});
