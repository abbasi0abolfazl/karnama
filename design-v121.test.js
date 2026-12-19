// v121: frozen v5 design implementation guards (tokens, completion control,
// Today rules, tasks search, version). Source-level assertions, no deps.
const assert = require('node:assert/strict');
const fs = require('node:fs');

const css = fs.readFileSync('style.css', 'utf8');
const views = fs.readFileSync('views.js', 'utf8');
const index = fs.readFileSync('index.html', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');

// 1. frozen design tokens
for (const token of [
  '--bg:#0B0C0F', '--surface:#14161B', '--surface-2:#1B1E25', '--border:#262A33',
  '--text:#F2F4EE', '--muted:#A8AFBB', '--accent:#C6F16D', '--on-accent:#16200A',
  '--danger:#FF8A7A', '--text-secondary:12.5px', '--text-caption:12px',
]) assert.ok(css.includes(token), `missing token ${token}`);
assert.ok(!/#b5da32/i.test(css), 'old lime #B5DA32 must be replaced by --accent');
assert.ok(!/#101114/i.test(css), 'old bg #101114 must be replaced by --bg');

// 2. completion control: 44px target, 26px circular ring, focus ring
assert.match(css, /\.box\{--ring:26px;[^}]*width:44px;height:44px/);
assert.match(css, /\.box::before\{[^}]*border-radius:50%/);
assert.match(css, /\.box\.on::before\{[^}]*background:var\(--accent\)/);
assert.match(css, /\.box:focus-visible\{outline:2px solid var\(--accent\)/);

// 3. taskCard toggle carries a Persian aria-label + aria-pressed
const card = views.slice(views.indexOf('function taskCard'), views.indexOf('function spaceInstancesOn'));
assert.ok(card.includes("aria-label=\"${t.done?'بازگرداندن کار':'انجام شد'}: ${esc(t.title)}\""));
assert.ok(card.includes('aria-pressed='));
assert.ok(card.includes('data-act="toggle"'), 'toggle action must stay stable for handlers/tests');

// 4. Today: no study/habits block (study tab itself is untouched)
const today = views.slice(views.indexOf('function todayView'), views.indexOf('function decisionPanel'));
assert.ok(!today.includes('studyToday'), 'todayView must not render studyToday');
assert.ok(fs.readFileSync('study.js', 'utf8').includes('function studyToday'), 'study module stays intact');

// 5. tasks search input + empty state + focus preservation
assert.ok(views.includes('id="task-search"'));
assert.ok(views.includes('placeholder="جست‌وجوی کارها…"'));
assert.ok(views.includes('کاری با این جست‌وجو پیدا نشد.'));
assert.ok(views.includes("e.target.id!=='task-search'"));
assert.ok(views.includes('el.setSelectionRange(pos,pos)'), 'caret must survive re-render');

// 6. desktop layout: persistent rail + 2-column task list
assert.match(css, /@media\(min-width:1024px\)/);
assert.match(css, /#side-menu\{[^}]*width:260px;visibility:visible/);
assert.match(css, /\.list\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);

// 7. version 121 everywhere
assert.ok(index.includes('style.css?v=121') && index.includes('views.js?v=121'));
assert.ok(index.includes('نسخه ۱۲۱'));
assert.ok(sw.includes("const C = 'karnama-v121'"));
assert.ok(!index.includes('?v=120') && !sw.includes('?v=120'));

console.log('design-v121: all assertions passed');
