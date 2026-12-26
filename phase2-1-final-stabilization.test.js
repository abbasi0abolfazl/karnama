const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, 'v5.html'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, 'v5-app.js'), 'utf8');

test('P1: Today projection uses shared isTodayEligible + taskCoversDate including unassigned shared tasks', () => {
  assert.match(app, /function taskCoversDate\(t,date\)/);
  assert.match(app, /function isTodayEligible\(t\)/);
  assert.match(app, /const inProgress=DB\.tasks\.filter\(t=>isTodayEligible\(t\)&&taskStatusOf\(t\)==='in_progress'\);/);
  assert.match(app, /const todays=DB\.tasks\.filter\(t=>isTodayEligible\(t\)&&taskCoversDate\(t,today\)\);/);
  assert.ok(!app.includes("const todays=DB.tasks.filter(t=>!t.inbox&&t.assignee==='me'"), 'old assignee-only filter removed');
});

test('P2: Habit interactions use silentPending when online with no sync failure', () => {
  assert.match(app, /let lastSaveSilentPending=false;/);
  assert.match(app, /function save\(opts\)/);
  assert.match(app, /onlinePending=lastSaveSilentPending&&/);
  assert.match(app, /showBanner:!onlinePending/);
  const silentCalls = app.match(/save\(\{silentPending:true\}\)/g) || [];
  assert.ok(silentCalls.length >= 5, `expected >=5 silentPending habit calls, got ${silentCalls.length}`);
});

test('P2: Free-gap duration separates label and duration cleanly without colliding middle dot', () => {
  assert.match(app, /<span class="free-gap-label"><b>آزاد<\/b><span class="free-gap-dur" dir="auto">/);
  assert.ok(!app.includes('<b>آزاد</b> · '), 'colliding middle dot removed from free-gap');
  assert.match(html, /\.free-gap-label\{display:inline-flex;align-items:center;gap:8px/);
});

test('P2: Duplicate desktop Calendar header button hidden >=768px while preserved on mobile', () => {
  assert.match(app, /<div class="cal-head-actions"><button type="button" class="btn primary" data-action="new-task-slot"/);
  assert.match(html, /@media\(min-width:768px\)\{[\s\S]*?\.head-actions,\.cal-head-actions\{display:none\}/);
});

test('P1: Weekly calendar chips isolate and preserve full execution times without truncation', () => {
  assert.match(app, /<span class="cal-time" dir="ltr">/);
  assert.match(html, /\.cal-task \.cal-time\{direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums;color:var\(--text\);font-weight:600;white-space:nowrap\}/);
  assert.match(html, /\.day-col \.cal-task \.cm\{[^}]*white-space:normal;overflow:visible;text-overflow:clip\}/);
});

test('P2: Multi-day intervals carry contPrev/contNext flags and communicate continuation', () => {
  assert.match(app, /contPrev:Boolean\(t\.planned&&t\.planned<date\),contNext:Boolean\(t\.plannedEnd&&t\.plannedEnd>date\),multiDay:true/);
  assert.match(app, /ادامه تا روز بعد/);
  assert.match(app, /ادامه از روز قبل/);
});

test('P2: Mobile Now/Next bar wraps cleanly at <=700px without clipping horizontally', () => {
  assert.match(html, /@media\(max-width:700px\)\{\s*\.now-bar\{flex-wrap:wrap;white-space:normal/);
});
