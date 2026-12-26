const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, 'v5.html'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, 'v5-app.js'), 'utf8');
const sw = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');

test('desktop duplicate header actions removed while sidebar quick actions preserved', () => {
  assert.match(app, /side-quick/);
  assert.match(app, /data-action="new-task"/);
  assert.match(app, /data-action="voice-new"/);
  const headActionCalls = app.match(/headActions\(\)/g) || [];
  assert.equal(headActionCalls.length, 1, 'only function definition remains; no duplicate calls in viewToday/viewTasks');
  assert.match(html, /@media\(min-width:768px\)\{[\s\S]*?\.head-actions,\.cal-head-actions\{display:none\}/);
});

test('desktop space utilization expands content, task list, and calendar day width inside >=768px media query', () => {
  assert.match(html, /@media\(min-width:768px\)\{[\s\S]*?\.content\{max-width:1680px;width:100%/);
  assert.match(html, /@media\(min-width:768px\)\{[\s\S]*?\.list-card\{[^}]*max-width:none;width:100%/);
  assert.match(html, /@media\(min-width:768px\)\{[\s\S]*?\.cal-day-card\{max-width:none;width:100%\}/);
  assert.match(html, /@media\(min-width:1024px\)\{\s*\.today-grid\{grid-template-columns:minmax\(380px,1\.08fr\) minmax\(0,\.92fr\)/);
});

test('today timeline empty state preserves meaningful time axis and free task slots', () => {
  assert.match(app, /agenda-empty-axis/);
  assert.match(app, /agenda-empty-note/);
  assert.match(app, /\[8\*60,12\*60\]/);
  assert.match(app, /\[20\*60,22\*60\]/);
  assert.ok(!app.includes("emptyState('برای این روز کار زمان‌بندی‌شده‌ای نیست'"), 'blank empty state replaced by time axis');
});

test('completed scheduled tasks remain visible on timeline when showDone is enabled and muted', () => {
  assert.match(app, /function taskIntervalOn\(t,date,opts\)\{\s*const includeDone=Boolean\(opts&&opts\.includeDone\);/);
  assert.match(app, /function scheduledTasksOn\(date,opts\)\{\s*const includeDone=Boolean\(opts&&opts\.includeDone\);/);
  assert.match(app, /const allTimed=scheduledTasksOn\(date,\{includeDone:true\}\);/);
  assert.match(app, /const iv=taskIntervalOn\(t,date,\{includeDone:true\}\);/);
  assert.match(app, /const showConf=!t\.done&&conf\.has\(t\.id\);/);
  assert.match(html, /\.block-card\.is-done\{opacity:\.62;border-style:dashed/);
  assert.match(html, /\.block-card\.is-done \.bt\{text-decoration:line-through/);
});

test('dead legacy blockId projection removed from taskMeta and SW bumped to v148', () => {
  assert.ok(!app.includes('t.blockId&&blockById(t.blockId)'), 'dead legacy blockId badge removed');
  assert.match(sw, /karnama-v149-mcp-account-access/);
});
