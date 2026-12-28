import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

function loadFindPossibleDuplicates() {
  const coreSrc = fs.readFileSync(path.join(ROOT, 'core.js'), 'utf8');
  const normMatch = coreSrc.match(/^const norm\s*=\s*.+;$/m);
  assert.ok(normMatch, 'core.js must define norm()');
  const v5Src = fs.readFileSync(path.join(ROOT, 'v5-app.js'), 'utf8');
  const start = v5Src.indexOf('function normalizeDupTime(');
  const end = v5Src.indexOf("if(typeof window!=='undefined')window.findPossibleDuplicates=findPossibleDuplicates;");
  assert.ok(start > 0 && end > start, 'v5-app.js must define findPossibleDuplicates');
  const ctx = vm.createContext({window: {}, Set, Map, Math, Number, String, Array, Date});
  vm.runInContext(normMatch[0] + '\n' + v5Src.slice(start, end), ctx);
  return ctx.findPossibleDuplicates;
}

test('findPossibleDuplicates: normalization, ZWNJ, exact vs similar, exceptId, workspace isolation', () => {
  const findPossibleDuplicates = loadFindPossibleDuplicates();
  const tasks = [
    {id: 't1', title: 'بررسی بودجه\u200cی ماهانه', ws: 'ws1', project: 'p1', planned: '2026-12-28', plannedStartMin: 600},
    {id: 't2', title: 'بررسی بودجه ی ماهانه', ws: 'ws2', project: 'p1', planned: '2026-12-28', plannedStartMin: 600},
    {id: 't3', title: 'ارسال قرارداد', ws: 'ws1', project: '', planned: null, plannedStartMin: null},
  ];

  // Exact match with Arabic/Persian chars & ZWNJ difference
  const exact = findPossibleDuplicates(
    {title: 'بررسي بودجه ی ماهانه', workspaceId: 'ws1', projectId: 'p1', date: '2026-12-28', time: '10:00'},
    tasks,
    null
  );
  assert.equal(exact.length, 1);
  assert.equal(exact[0].match, 'exact');
  assert.equal(exact[0].task.id, 't1');

  // Soft/similar match when date differs
  const soft = findPossibleDuplicates(
    {title: 'بررسی بودجه ی ماهانه', workspaceId: 'ws1', projectId: 'p1', date: '2026-12-29', time: '10:00'},
    tasks,
    null
  );
  assert.equal(soft.length, 1);
  assert.equal(soft[0].match, 'similar');

  // exceptId skips self during edit
  const skipped = findPossibleDuplicates(
    {title: 'بررسی بودجه ی ماهانه', workspaceId: 'ws1', projectId: 'p1', date: '2026-12-28', time: '10:00'},
    tasks,
    't1'
  );
  assert.equal(skipped.length, 0);

  // Workspace isolation
  const otherWs = findPossibleDuplicates(
    {title: 'بررسی بودجه ی ماهانه', workspaceId: 'ws3', projectId: 'p1', date: '2026-12-28', time: '10:00'},
    tasks,
    null
  );
  assert.equal(otherWs.length, 0);

  // Visibility filter
  const hidden = findPossibleDuplicates(
    {title: 'ارسال قرارداد', workspaceId: 'ws1', allowedWorkspaceIds: new Set(['ws2'])},
    tasks,
    null
  );
  assert.equal(hidden.length, 0);
});
