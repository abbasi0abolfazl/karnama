const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, 'v5-app.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, 'v5.html'), 'utf8');
const sw = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');

test('declutter: educational subtitles and obvious labels removed', () => {
  for (const gone of ['عادت‌ها همیشه خصوصی‌اند', 'شخصی · خصوصی</span>',
    'مرز حریم خصوصی', 'td-chev', 'now-card', 'تقویم یکپارچه</button>']) {
    assert.ok(!app.includes(gone), `removed: ${gone}`);
  }
  assert.match(app, /now-bar/);
  assert.match(app, /privacyNoteHTML/);
  assert.match(app, /privacy-note-seen/);
  assert.match(app, /hideWs:true/);
});

test('declutter: logo replaces the letter tile everywhere', () => {
  assert.ok(!html.includes('>ک<'), 'no letter tile in shell');
  assert.ok(!app.includes('>ک<'), 'no letter tile in auth');
  assert.match(html, /<img class="mark" src="\/logo-karnama\.png" alt="لوگوی کارنامه"/);
  assert.match(app, /<img class="auth-mark" src="\/logo-karnama\.png" alt="لوگوی کارنامه"/);
  assert.ok(sw.includes("'./logo-karnama.png'"), 'logo precached');
  assert.ok(sw.includes("'/logo-karnama.png'"), 'logo public asset');
});

test('declutter: touch targets and mobile density', () => {
  assert.match(html, /\.row-actions button\{width:44px;height:44px\}/);
  assert.match(html, /\.td-check\{width:44px;height:44px/);
  assert.match(html, /\.day-col\.is-empty\{flex-direction:row/);
  assert.match(html, /body\[data-view="today"\] \.content/);
  assert.match(app, /document\.body\.dataset\.view=ui\.view/);
  assert.match(html, /\.task-meta\{flex-wrap:wrap;overflow:visible/);
});

test('declutter desktop: functional sidebar, breakpoint, hover actions, shortcuts', () => {
  assert.match(app, /side-quick/);
  assert.match(app, /data-action="room-go"/);
  assert.match(app, /<span class="nav-sec">فضاهای کاری<\/span>/);
  assert.ok(!app.includes("sec:'فضاها'"), 'misleading nav grouping removed');
  assert.match(html, /@media \(max-width:1023px\)\{\.today-grid\{grid-template-columns:1fr\}\}/);
  assert.match(html, /@media \(hover:hover\) and \(min-width:701px\)/);
  assert.match(html, /\.dialog\.dialog-wide\{width:min\(780px,100%\)\}/);
  assert.match(app, /e\.key==='n'/);
  assert.match(app, /showShortcuts/);
  assert.match(app, /title="ویرایش"/);
  assert.ok(!html.includes('نمای شخصی، خانهٔ شماست'), 'sidebar slogan removed');
  assert.match(sw, /karnama-v132-private/);
});

test('sidebar: workspace list replaces the redundant فضای کاری nav entry', () => {
  const side = app.slice(app.indexOf("$('#sideNav')"), app.indexOf("$('#bottomNav')"));
  // No second «فضای کاری» row under the list: only review/settings follow it,
  // so the workspace view highlights exactly one row (the room itself).
  assert.ok(!side.includes('NAV.slice(5)'), 'workspace nav entry not rendered in sidebar');
  assert.match(side, /NAV\.filter\(n=>\['review','settings'\]\.includes\(n\.id\)\)/);
  assert.match(app, /const active=activeView==='workspace'&&ui\.room===w\.id;/);
  // Workspace creation stays reachable from the list header.
  assert.match(side, /class="nav-sec-add" data-action="new-workspace" aria-label="فضای جدید"/);
  assert.match(side, /<span>فضای جدید<\/span>/);
  // Tablet rail: label hidden, icon-only 44px add button.
  assert.match(html, /\.nav-sec-add\{width:44px;justify-content:center;padding:0\}/);
  assert.match(html, /\.nav-sec-add span\{display:none\}/);
  // Mobile has no sidebar list, so «بیشتر» keeps the فضای کاری entry.
  assert.match(app, /\['workspace','فضای کاری','room'\]/);
});

test('overflow: habit strip and meta cannot expand/clip the page', () => {
  // 7x44px fixed days expanded the mobile layout viewport (page shifted,
  // bottom nav clipped); columns must shrink via minmax(0,1fr).
  assert.match(html, /\.hist\{display:grid;grid-template-columns:repeat\(7,minmax\(0,1fr\)\)/);
  assert.match(html, /\.hist \.d\{min-width:0;min-height:44px/);
  assert.ok(!html.includes('.hist .d{min-width:44px'), 'fixed-width habit days removed');
  assert.match(html, /html,body\{overflow-x:clip;max-width:100%\}/);
  assert.match(html, /\.bottomnav button\{min-width:0\}/);
  // Meta items wrap; nowrap+hidden clipped them off the RTL edge.
  assert.ok(!html.includes('.task-meta{flex-wrap:nowrap'), 'meta clipping removed');
});

test('block reserve: shared default on ws switch, visible after save', () => {
  assert.match(app, /if\(shared&&!existing&&!visTouched&&visSel\)visSel\.value='shared'/);
  assert.match(app, /ui\.calVisible\[blk\.ws\]=true/);
  assert.match(app, /ui\.calWeekOffset=Math\.floor\(\(off\+dowIdx\(BASE\)\)\/7\)/);
  assert.match(app, /بلوک زمانی برای '\+dateLabel\(blk\.date\)\+' رزرو شد/);
});
