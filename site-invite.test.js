// Part B client: site invitation («دعوت به کارنامه») settings section
// (site owner only) + dedicated #join= landing. The section renderer is
// extracted verbatim from v5-app.js and exercised with stub state;
// page wiring is asserted at code level (same pattern as
// task-detail.test.js).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('v5-app.js', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');

function sectionRenderer(currentUser, siteAdmin) {
  const start = source.indexOf('function accountRoleLabel()');
  const end = source.indexOf('function viewSettings()');
  assert.ok(start >= 0 && end > start, 'site admin section markers present');
  const ctx = vm.createContext({
    CURRENT_USER: currentUser,
    SITE_ADMIN: siteAdmin,
    esc: s => String(s ?? '').replace(/[&<>"']/g,
      c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])),
    faNum: n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]),
    ic: () => '<svg></svg>',
    DB: {workspaces: []},
    NOTIF: {status: 'permission'}, GCAL: {status: 'disconnected', busy: false},
    DEVICES: {list: null},
    ui: {settingsSection: null, settingsQuery: ''},
  });
  vm.runInContext(source.slice(start, end)
    + '\nglobalThis.__render = {accountRoleLabel, siteAdminSectionHTML};', ctx);
  return ctx.__render;
}

const OWNER = {id: 'u-owner', displayName: 'ابوالفضل', role: 'owner', isSiteOwner: true};
const LOADED = {
  loading: false, failed: false, stale: false,
  invitations: [{id: 'inv-1', createdAt: Date.now(), expiresAt: Date.now() + 7 * 864e5}],
  users: [
    {id: 'u-owner', displayName: 'ابوالفضل', joinedAt: Date.now(), workspaceCount: 2, isSiteOwner: true, status: 'active'},
    {id: 'u-sara', displayName: 'سارا', joinedAt: Date.now(), workspaceCount: 1, isSiteOwner: false, status: 'active'},
    {id: 'u-reza', displayName: 'رضا', joinedAt: Date.now(), workspaceCount: 3, isSiteOwner: false, status: 'disabled'},
  ],
};

test('site admin section: only the site owner sees it', () => {
  const regular = sectionRenderer(
    {id: 'u-sara', displayName: 'سارا', role: 'owner', isSiteOwner: false}, LOADED);
  assert.equal(regular.siteAdminSectionHTML(), '',
    'regular account (even a workspace owner) gets no section');
  const anon = sectionRenderer(null, LOADED);
  assert.equal(anon.siteAdminSectionHTML(), '');
  const owner = sectionRenderer(OWNER, LOADED);
  assert.match(owner.siteAdminSectionHTML(), /دعوت به کارنامه/);
});

test('site admin section: invites, users, disable/enable wiring', () => {
  const {siteAdminSectionHTML, accountRoleLabel} = sectionRenderer(OWNER, LOADED);
  const html = siteAdminSectionHTML();
  assert.match(html, /ساخت لینک دعوت/);
  assert.match(html, /data-action="site-invite-create"/);
  assert.match(html, /دعوت‌های فعال/);
  assert.match(html, /data-action="site-invite-revoke" data-id="inv-1"/);
  assert.match(html, /کاربران کارنامه/);
  assert.match(html, /سارا/);
  assert.match(html, /۱ فضای کاری/);
  assert.match(html, /وضعیت: فعال/);
  assert.match(html, /وضعیت: غیرفعال/);
  assert.match(html, /data-action="site-user-disable" data-id="u-sara"/);
  assert.match(html, /data-action="site-user-enable" data-id="u-reza"/);
  assert.ok(!html.includes('data-action="site-user-disable" data-id="u-owner"'),
    'no disable button for the site owner');
  assert.match(html, /مالک سایت/);
  assert.equal(accountRoleLabel(), 'ابوالفضل · مالک سایت');
});

test('site admin section: loading and failure states', () => {
  const loading = sectionRenderer(OWNER,
    {invitations: null, users: null, loading: true, failed: false, stale: true});
  assert.match(loading.siteAdminSectionHTML(), /در حال دریافت/);
  const failed = sectionRenderer(OWNER,
    {invitations: null, users: null, loading: false, failed: true, stale: false});
  assert.match(failed.siteAdminSectionHTML(), /ناموفق بود/);
  assert.match(failed.siteAdminSectionHTML(), /data-action="site-admin-refresh"/);
});

test('site admin wiring: endpoints, refresh-on-settings, session reset', () => {
  assert.match(source, /api\('\/site\/invitations',\{method:'POST',body:'\{\}'\}\)/);
  assert.match(source, /api\('\/site\/invitations'\)/);
  assert.match(source, /api\('\/site\/users'\)/);
  assert.match(source, /'\/site\/invitations\/'\+encodeURIComponent\(id\),\{method:'DELETE'\}/);
  assert.ok(source.includes(
    "'/site/users/'+encodeURIComponent(id)+'/'+(disabled?'disable':'enable')"));
  assert.match(source,
    /ui\.view==='settings'&&CURRENT_USER\?\.isSiteOwner&&SITE_ADMIN\.stale/);
  assert.match(source, /SITE_ADMIN\.invitations=null;SITE_ADMIN\.users=null/,
    'admin state cleared on logout/session reset');
  assert.match(source, /case 'site-invite-create':createSiteInvite\(\);break;/);
  assert.match(source, /case 'site-user-disable':toggleSiteUser\(id,true/);
  assert.match(source, /case 'site-user-enable':toggleSiteUser\(id,false/);
  // Owner section is one of the settings sections (site owner only).
  assert.match(source, /owner:siteAdminSectionHTML/);
  assert.match(source, /s\.id!=='owner'\|\|CURRENT_USER\?\.isSiteOwner/);
});

test('join landing: #join= fragment, name-only form, info + redeem endpoints', () => {
  assert.match(source, /function joinLink\(token\)\{return location\.origin\+'\/#join='\+encodeURIComponent\(token\);\}/);
  assert.match(source, /join:h\.get\('join'\)\|\|q\.get\('join'\)\|\|''/,
    'fragment-first join param, like invite/pair');
  const start = source.indexOf("if(bootstrapped&&landing.join){");
  const end = source.indexOf('}else if(bootstrapped&&landing.invite){');
  assert.ok(start >= 0 && end > start, 'dedicated join branch before workspace invite');
  const branch = source.slice(start, end);
  assert.match(branch, /mountAuth\(authJoinHTML\(landing\.join\)\)/);
  assert.match(source, /به کارنامه دعوت شده‌اید/);
  assert.match(source, /name="joinToken"/);
  assert.match(source, /نام نمایشی شما/);
  assert.match(source, /ساخت حساب و ورود/);
  assert.ok(!branch.includes('bootstrapSecret'), 'no bootstrap secret on join landing');
  assert.ok(!branch.includes('pairCode'), 'no pairing field on join landing');
  assert.match(source, /api\('\/site\/invitations\/info',\{method:'POST',body:JSON\.stringify\(\{token:landing\.join\}\)\}\)/);
  assert.match(source, /api\('\/site\/invitations\/redeem',\{method:'POST',body:JSON\.stringify\(\{token:String\(fd\.get\('joinToken'\)/);
  assert.match(source, /kind==='join'/);
  assert.match(source, /ساخت حساب ناموفق بود/);
});

test('service worker: cache bumped and /site/ treated as API', () => {
  assert.match(sw, /karnama-v137-compact-task-picker/);
  assert.match(sw, /p\.startsWith\('\/site\/'\)/);
});
