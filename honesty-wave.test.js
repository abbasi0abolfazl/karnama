// Honesty wave (section analysis): UI gates mirror server authz,
// recovery-code format, assignee limited form, device/invite honesty,
// weekly carry-over, habit off-day, block recurrence/link, now-bar
// refresh, join/pair while logged in, local-save failure, conflict
// pre-check. Wiring asserted at code level (same pattern as
// declutter/settings tests); pure helpers exercised via extraction.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('v5-app.js', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');

test('honesty: recovery code format matches server (20 chars, no KRN-)', () => {
  assert.match(source, /placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"/);
  assert.ok(!source.includes('KRN-'), 'no invented KRN- prefix anywhere in v5 UI');
  assert.match(source, /کد ۲۰ نویسه است/);
});

test('honesty: row actions gated by real permission', () => {
  assert.match(source, /function canToggleTaskUI\(t\)/);
  assert.match(source, /const can=canToggleTaskUI\(t\)/);
  assert.match(source, /canToggleTaskUI\(t\)\?'<button type="button" data-action="edit-task"/);
  assert.match(source, /disabled title="فقط سازنده، مالک فضا یا مسئول/);
  assert.match(source, /isTaskCreatorOrOwner\(t\)\?'<button type="button" data-action="delete-task"/);
  assert.match(source, /if\(!canToggleTaskUI\(t\)\)\{toast/);
  assert.match(source, /if\(!isTaskCreatorOrOwner\(DB\.tasks\[idx\]\)\)\{toast/);
});

test('honesty: project/team/workspace buttons reflect authz', () => {
  assert.match(source, /function canManageProjectUI\(p\)/);
  assert.match(source, /function canManageTeamUI\(w,team\)/);
  assert.match(source, /canManageProjectUI\(p\)\?'<div class="proj-actions">/);
  assert.match(source, /const owned=room.shared&&isWsOwnerUI\(room\)/);
  assert.match(source, /ui.roomDetail==='members'.{0,40}owned\?'<div class="room-bar">/);
  assert.match(source, /candidates\.length&&canManageTeamUI\(room,team\)/);
});

test('honesty: assignee gets limited form, never false save', () => {
  assert.match(source, /function openAssigneeTaskForm\(t\)/);
  assert.match(source, /else if\(isTaskAssignee\(t\)\)openAssigneeTaskForm\(t\)/);
  assert.match(source, /وضعیت و برنامهٔ خصوصی شما ذخیره شد/);
  const form = source.slice(source.indexOf('function openAssigneeTaskForm'),
    source.indexOf('function openTaskForm'));
  assert.ok(!form.includes('tf-title'), 'no shared title field for assignee');
  assert.ok(form.includes('at-planned') && form.includes('at-status'));
});

test('honesty: settings device labels, invite workspace select, confirms', () => {
  assert.match(source, /d\.status==='active'\?'فعال':'لغوشده'/);
  assert.match(source, /filter\(d=>d\.status==='active'\)\.length/);
  assert.match(source, /data-invite-ws/);
  assert.match(source, /createInvite\(ui\.inviteWs\|\|undefined\)/);
  assert.ok(!source.includes("esc(shared[0].name)"), 'invite not pinned to first workspace');
  assert.match(source, /case 'logout':\{if\(confirm\(/);
  assert.match(source, /case 'gcal-disconnect':\{if\(confirm\(/);
  assert.match(source, /data-revoke-device/);
  assert.match(source, /این لینک دعوت لغو شود/);
});

test('honesty: weekly carry-over lands next week; habit off-day blocked', () => {
  assert.match(source, /Math\.max\(offOf\(t\.due\)\+7,7\)/);
  assert.match(source, /off\?'disabled title="روز برنامهٔ این عادت نیست/);
  assert.match(source, /if\(!habitDueOn\(h,isoAddDays\(dstr\(0\),i-6\)\)\)/);
});

test('honesty: block recurrence needs weekday; done-task links kept', () => {
  assert.match(source, /==='سفارشی'&&!days\.length/);
  assert.match(source, /DB\.tasks\.filter\(t=>!t\.done\|\|linked\.has\(t\.id\)\|\|t\.blockId===b\.id\)/);
});

test('honesty: now bar refreshes; join/pair logged-in not silent', () => {
  assert.match(source, /Now\/next bar must age with the clock/);
  assert.match(source, /لینک دعوت به کارنامه برای ساخت حساب تازه است و مصرف نشد/);
  assert.match(source, /لینک جفت‌سازی برای دستگاه تازه است و مصرف نشد/);
  assert.match(source, /همهٔ سررسیدها در کارها/);
});

test('sync protection: local-save failure surfaced; conflict pre-check', () => {
  assert.match(source, /function noteLocalSaveFailure\(errCode\)/);
  assert.match(source, /ذخیره روی این دستگاه ناموفق بود/);
  assert.match(source, /function persistLocalSnapshot\(/);
  assert.match(source, /function renderSyncNotice\(/);
  assert.match(source, /if\(!LOCAL_SAVE_FAILED&&!LOCAL_CACHE_CORRUPT\)/);
  assert.match(source, /Conflict pre-check/);
  assert.match(source, /conflictWarnedVersion/);
  // stale reminderAt twin no longer travels in sync payload
  assert.match(source, /strip\(t,\[[^\]]*'reminderAt'\]\)/);
});

test('reminder follows date helper moves the instant', () => {
  const start = source.indexOf('function moveTaskReminderTo');
  const end = source.indexOf('function shiftReminderDate');
  const ctx = vm.createContext({});
  vm.runInContext(source.slice(start, end) + '\nglobalThis.__m = moveTaskReminderTo;', ctx);
  const t = {reminder: '09:00', reminderAt: '2026-12-20T09:00:00+03:30'};
  ctx.__m(t, '2026-12-27');
  assert.equal(t.reminderAt, '2026-12-27T09:00:00+03:30');
  const bare = {reminder: null, reminderAt: null};
  ctx.__m(bare, '2026-12-27');
  assert.equal(bare.reminderAt, null);
});

test('owner settings: backup indicator + recovery issue wiring', () => {
  assert.match(source, /بکاپ روزانهٔ خودکار/);
  assert.match(source, /api\('\/site\/backup-status'\)/);
  assert.match(source, /data-action="site-user-recovery"/);
  assert.match(source, /کد بازیابی: '.*hasRecoveryCode/);
  assert.match(sw, /karnama-v141-phase1-multitab/);
});
