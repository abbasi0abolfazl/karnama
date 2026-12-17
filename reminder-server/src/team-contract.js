function formatDelegation(row) {
  return {
    id: row.id,
    batchId: row.batch_id || null,
    teamId: row.team_id,
    teamName: row.team_name,
    fromUserId: row.from_user_id,
    fromName: row.from_name,
    toUserId: row.to_user_id,
    toName: row.to_name,
    projectId: row.project_id || null,
    projectName: row.project_name || null,
    projectColor: row.project_color || null,
    title: row.title,
    note: row.note || '',
    date: row.date || null,
    time: row.time || null,
    slot: row.slot ?? null,
    priority: row.priority ?? 2,
    status: row.status || 'pending',
    rescheduleDate: row.reschedule_date || null,
    rescheduleTime: row.reschedule_time || null,
    rescheduleNote: row.reschedule_note || null,
    rescheduleAt: row.reschedule_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at || null,
  };
}

const DELEGATION_SELECT = `
  SELECT dt.*, t.name AS team_name, fu.display_name AS from_name, tu.display_name AS to_name
  FROM delegated_tasks dt
  JOIN teams t ON t.id = dt.team_id
  JOIN users fu ON fu.id = dt.from_user_id
  JOIN users tu ON tu.id = dt.to_user_id
`;

function parseValidDate(value) {
  if (value === undefined || value === null) return {ok: true, value: null};
  if (typeof value !== 'string') return {ok: false};
  const trimmed = value.trim();
  if (!trimmed) return {ok: true, value: null};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return {ok: false};
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d) return {ok: false};
  return {ok: true, value: trimmed};
}

function parseValidTime(value) {
  if (value === undefined || value === null) return {ok: true, value: null};
  if (typeof value !== 'string') return {ok: false};
  const trimmed = value.trim();
  if (!trimmed) return {ok: true, value: null};
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(trimmed)) return {ok: false};
  return {ok: true, value: trimmed};
}

function parseValidSlot(value) {
  if (value === undefined || value === null) return {ok: true, value: null};
  if (!Number.isSafeInteger(value) || value < 0 || value > 2) return {ok: false};
  return {ok: true, value};
}

function resolveTeamProject(db, teamId, rawProjectId) {
  if (rawProjectId === undefined) return {ok: true, provided: false};
  if (rawProjectId === null || rawProjectId === '') return {ok: true, provided: true, project: null};
  if (typeof rawProjectId !== 'string' || !rawProjectId.trim()) return {ok: false};
  const project = db.prepare('SELECT id, name, color FROM team_projects WHERE id = ? AND team_id = ?')
    .get(rawProjectId.trim(), teamId);
  if (!project) return {ok: false};
  return {ok: true, provided: true, project};
}

const RECIPIENT_FORBIDDEN_FIELDS = ['title', 'note', 'date', 'time', 'slot', 'priority', 'clearReschedule', 'teamId', 'toUserId', 'projectId'];

function validateSenderPatchFields(db, body, teamId) {
  const sets = [];
  const binds = [];

  if (body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 500) {
      return {ok: false, error: 'invalid_title'};
    }
    sets.push('title = ?');
    binds.push(body.title.trim());
  }
  if (body.note !== undefined) {
    sets.push('note = ?');
    binds.push(typeof body.note === 'string' ? body.note.slice(0, 2000) : '');
  }
  if (body.date !== undefined) {
    const parsedDate = parseValidDate(body.date);
    if (!parsedDate.ok) return {ok: false, error: 'invalid_date'};
    sets.push('date = ?');
    binds.push(parsedDate.value);
  }
  if (body.time !== undefined) {
    const parsedTime = parseValidTime(body.time);
    if (!parsedTime.ok) return {ok: false, error: 'invalid_time'};
    sets.push('time = ?');
    binds.push(parsedTime.value);
  }
  if (body.slot !== undefined) {
    const parsedSlot = parseValidSlot(body.slot);
    if (!parsedSlot.ok) return {ok: false, error: 'invalid_slot'};
    sets.push('slot = ?');
    binds.push(parsedSlot.value);
  }
  if (body.priority !== undefined) {
    if (!Number.isSafeInteger(body.priority) || body.priority < 1 || body.priority > 3) {
      return {ok: false, error: 'invalid_priority'};
    }
    sets.push('priority = ?');
    binds.push(body.priority);
  }
  if (body.projectId !== undefined) {
    const projectRes = resolveTeamProject(db, teamId, body.projectId);
    if (!projectRes.ok) return {ok: false, error: 'invalid_project'};
    sets.push('project_id = ?', 'project_name = ?', 'project_color = ?');
    binds.push(projectRes.project?.id || null, projectRes.project?.name || null, projectRes.project?.color || null);
  }
  if (body.clearReschedule === true) {
    sets.push('reschedule_date = NULL', 'reschedule_time = NULL', 'reschedule_note = NULL', 'reschedule_at = NULL');
  }
  return {ok: true, sets, binds};
}


export {formatDelegation, DELEGATION_SELECT, parseValidDate, parseValidTime, parseValidSlot, resolveTeamProject, validateSenderPatchFields, RECIPIENT_FORBIDDEN_FIELDS};
