import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';

export const READ = 'karnama:read';
export const WRITE = 'karnama:write';
export const HABITS_WRITE = 'habits:write';
export const PROJECTS_WRITE = 'projects:write';
export const WORKSPACES_WRITE = 'workspaces:write';
export const ALL_SCOPES = Object.freeze([READ, WRITE, HABITS_WRITE, PROJECTS_WRITE, WORKSPACES_WRITE]);

const id = z.string().min(1).max(200);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+'T00:00:00Z');return !isNaN(+d)&&d.toISOString().slice(0,10)===v;});
const min = z.number().int().min(0).max(1439);
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const status = z.enum(['open','in_progress','done','canceled']);
const habitType = z.enum(['bool','count','duration']);
const weekdaysSchema = z.array(z.number().int().min(0).max(6)).min(1).max(7).refine(arr=>new Set(arr).size===arr.length,'weekdays must be unique');
const idempotencyKey = z.string().min(8).max(100);
const optional = schema=>schema.nullable().optional();

const editable = {
  title:z.string().trim().min(1).max(500).optional(),
  notes:z.string().max(10000).optional(),
  projectId:optional(id), dueDate:optional(date), plannedDate:optional(date),
  plannedEndDate:optional(date), plannedStartMin:optional(min), plannedEndMin:optional(min),
  reminderAt:optional(z.string().max(100)), status:status.optional(),
};
const page = {offset:z.number().int().min(0).max(100000).default(0),limit:z.number().int().min(1).max(100).default(30)};
const selectTask=t=>Object.fromEntries(['id','title','notes','workspaceId','projectId','projectName','creatorName','assigneeName','status','cancelReason','canceledAt','done','dueDate','planned','plannedEnd','plannedStartMin','plannedEndMin','reminderAt','sourceTaskId','recurrence','privateNote','version','updatedAt'].map(k=>[k,t[k]??null]));
const selectHabit=h=>Object.fromEntries(['id','name','type','unit','target','value','weeklyTarget','weeklyDone','weekdays','startDate','endDate','archived','history'].map(k=>[k,h[k]??null]));
const selectProject=p=>({id:p.id,name:p.name,workspaceId:p.workspaceId,color:p.color??null,archived:Boolean(p.archived),version:p.version??1});
const selectWorkspace=w=>({id:w.id,name:w.name,kind:w.kind,shared:Boolean(w.shared),color:w.color??null});
const listPage=(rows,{offset=0,limit=30})=>({items:rows.slice(offset,offset+limit),total:rows.length,nextOffset:offset+limit<rows.length?offset+limit:null});
const fail=message=>{throw new Error(message);};

function errorCategoryOf(code){
  if(['unauthorized','unauthenticated'].includes(code))return 'UNAUTHENTICATED';
  if(['insufficient_scope'].includes(code))return 'INSUFFICIENT_SCOPE';
  if(['unauthorized_workspace','unauthorized_project','unauthorized_habit','unauthorized_task','owner_required','archive_not_allowed','project_move_or_archive_not_allowed','forbidden'].includes(code))return 'FORBIDDEN';
  if(['task_not_found','habit_not_found','project_not_found','workspace_not_found','project_not_found_or_archived','not_found'].includes(code))return 'NOT_FOUND';
  if(['version_conflict','idempotency_conflict','project_exists','workspace_deleted','habit_type_immutable','recurring_task_complete_in_app','task_exists','conflict'].includes(code))return 'CONFLICT';
  if(['rate_limited'].includes(code))return 'RATE_LIMITED';
  if(/^(invalid_|empty_update|create_task_requires_open_status)/.test(code))return 'VALIDATION_ERROR';
  return 'INTERNAL_ERROR';
}

export function createKarnamaMcpServer(domain,user,scopes,opts={}){
  const server=new McpServer({name:'Karnama',version:'0.2.0'});
  const audit=typeof opts.audit==='function'?opts.audit:null;
  const grantId=opts.grantId??null;
  const snapshot=()=>domain.projection(user);
  const getTask=(state,taskId)=>state.tasks.find(t=>t.id===taskId)||fail('task_not_found');
  const projectCheck=(state,workspaceId,projectId)=>{
    if(!state.workspaces.some(w=>w.id===workspaceId))fail('workspace_not_found');
    if(projectId!=null&&!state.projects.some(p=>p.id===projectId&&p.workspaceId===workspaceId&&!p.archived))fail('project_not_found_or_archived');
  };
  function tool(name,description,schema,requiredScope,meta,fn){
    if(!scopes.includes(requiredScope))return;
    const isRead=Boolean(meta.readOnlyHint);
    const scheme={type:'oauth2',scopes:[requiredScope]};
    server.registerTool(name,{
      title:meta.title||name,
      description,
      inputSchema:z.object(schema).strict(),
      annotations:{
        readOnlyHint:isRead,
        destructiveHint:Boolean(meta.destructiveHint),
        openWorldHint:false,
        idempotentHint:Boolean(meta.idempotentHint),
      },
      _meta:{securitySchemes:[scheme]},
    },async args=>{
      const corrId=randomUUID();
      try{
        const result=await fn(args);
        if(audit)audit({corrId,actorId:user.id,grantId,tool:name,outcome:'ok',entityType:meta.entityType||null,entityId:result?.task?.id||result?.habit?.id||result?.project?.id||result?.workspace?.id||null});
        return {content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result};
      }catch(e){
        const rawCode=typeof e?.error==='string'?e.error:typeof e?.code==='string'?e.code:typeof e?.message==='string'&&/^[a-z0-9_]+$/.test(e.message)?e.message:'operation_failed';
        const code=/^[a-z0-9_]+$/.test(rawCode)?rawCode:'internal_error';
        const category=errorCategoryOf(code);
        if(audit)audit({corrId,actorId:user.id,grantId,tool:name,outcome:'error',error:code,category});
        return {isError:true,content:[{type:'text',text:JSON.stringify({error:code,category})}]};
      }
    });
  }

  // ---- Existing MCP v0.1.0 tools (preserved backward-compatible) ----
  tool('list_workspaces','List workspaces accessible to the signed-in user.',page,READ,{title:'List Workspaces',readOnlyHint:true,destructiveHint:false,idempotentHint:true},a=>listPage(snapshot().workspaces.map(selectWorkspace),a));
  tool('list_projects','List projects in the user’s accessible workspaces.',{workspaceId:id.optional(),...page},READ,{title:'List Projects',readOnlyHint:true,destructiveHint:false,idempotentHint:true},a=>listPage(snapshot().projects.filter(p=>!a.workspaceId||p.workspaceId===a.workspaceId).map(selectProject),a));
  tool('list_tasks','List/search accessible tasks. Filter by workspace, status or title/notes query. Date fields are ISO calendar dates; times are minutes after midnight.',{workspaceId:id.optional(),status:status.optional(),query:z.string().max(200).optional(),...page},READ,{title:'List Tasks',readOnlyHint:true,destructiveHint:false,idempotentHint:true},a=>listPage(snapshot().tasks.filter(t=>(!a.workspaceId||t.workspaceId===a.workspaceId)&&(!a.status||t.status===a.status)&&(!a.query||(t.title+' '+t.notes).toLocaleLowerCase().includes(a.query.toLocaleLowerCase()))).map(selectTask),a));
  tool('get_task','Read one visible task and its subtasks.',{taskId:id},READ,{title:'Get Task',readOnlyHint:true,destructiveHint:false,idempotentHint:true},a=>{const s=snapshot();return {task:selectTask(getTask(s,a.taskId)),subtasks:s.subtasks.filter(t=>t.taskId===a.taskId).map(t=>({id:t.id,title:t.title,done:t.done}))};});
  tool('list_calendar','Read planned execution dates/ranges and independent deadlines in a date interval. Shows only the viewer’s private plan and authorized tasks; no legacy time blocks.',{from:date,to:date,includeCompleted:z.boolean().default(false),workspaceId:id.optional(),...page},READ,{title:'List Calendar',readOnlyHint:true,destructiveHint:false,idempotentHint:true},a=>{
    if(a.to<a.from)fail('invalid_date_range');
    const rows=snapshot().tasks.filter(t=>(!a.workspaceId||t.workspaceId===a.workspaceId)&&(a.includeCompleted||!t.done)).map(t=>({...selectTask(t),executionInRange:!!t.planned&&t.planned<=a.to&&(t.plannedEnd||t.planned)>=a.from,deadlineInRange:!!t.dueDate&&t.dueDate>=a.from&&t.dueDate<=a.to})).filter(t=>t.executionInRange||t.deadlineInRange);
    return listPage(rows,a);
  });
  tool('list_habits','Read the signed-in user’s habits and their recent progress.',page,READ,{title:'List Habits',readOnlyHint:true,destructiveHint:false,idempotentHint:true},a=>listPage(snapshot().habits.map(selectHabit),a));

  tool('create_task','Create a task in an accessible workspace. Date, deadline, execution interval and reminder are optional. Reuse the same idempotencyKey when retrying.',{...editable,title:editable.title.unwrap(),workspaceId:id,idempotencyKey},WRITE,{title:'Create Task',readOnlyHint:false,destructiveHint:false,idempotentHint:true,entityType:'task'},a=>{
    const {idempotencyKey:ik,...body}=a;
    if(body.status==='done'||body.status==='canceled')fail('create_task_requires_open_status');
    projectCheck(snapshot(),body.workspaceId,body.projectId);
    const result=domain.createTask(user,body,'mcp:'+ik);
    return {task:selectTask(result.data.task)};
  });
  tool('update_task','Edit allowed fields of a visible task, using existing Karnama permissions. Pass only changed fields. No deletion, workspace move or assignment changes. Use complete_task for completion. Status may be open, in_progress, or canceled (with optional cancelReason).',{taskId:id,expectedVersion:z.number().int().optional(),...editable,status:z.enum(['open','in_progress','canceled']).optional(),cancelReason:z.string().max(300).nullable().optional()},WRITE,{title:'Update Task',readOnlyHint:false,destructiveHint:true,idempotentHint:true,entityType:'task'},a=>{
    const {taskId,expectedVersion,...body}=a;const state=snapshot();const t=getTask(state,taskId);
    if(expectedVersion!==undefined&&t.version!==expectedVersion)fail('version_conflict');
    if(!Object.keys(body).length)fail('empty_update');
    const nextStatus=body.status!==undefined?body.status:t.status;
    if(body.cancelReason!==undefined&&body.cancelReason!==null&&nextStatus!=='canceled')fail('invalid_cancel_reason');
    if('projectId'in body)projectCheck(state,t.workspaceId,body.projectId);
    return {task:selectTask(domain.patchTask(user,taskId,body).task)};
  });
  tool('complete_task','Mark a visible non-recurring task done. Repeated completion is safe. Recurring completion is deliberately blocked until server-side recurrence parity is available.',{taskId:id,expectedVersion:z.number().int().optional()},WRITE,{title:'Complete Task',readOnlyHint:false,destructiveHint:false,idempotentHint:true,entityType:'task'},a=>{
    const t=getTask(snapshot(),a.taskId);
    if(t.done)return {task:selectTask(t),alreadyCompleted:true};
    if(a.expectedVersion!==undefined&&t.version!==a.expectedVersion)fail('version_conflict');
    if(t.recurrence&&t.recurrence!=='')fail('recurring_task_complete_in_app');
    return {task:selectTask(domain.patchTask(user,t.id,{status:'done'}).task)};
  });

  // ---- New MCP v0.2.0 tools (granular least-privilege scopes, strictly no-delete) ----
  tool('create_habit','Create a new habit owned by the signed-in user (bool, count, or duration). Does not log daily entries or infer weekdays from weeklyTarget.',{
    name:z.string().trim().min(1).max(200),
    type:habitType,
    target:z.number().finite().positive().max(100000),
    unit:optional(z.string().trim().min(1).max(32)),
    weeklyTarget:z.number().int().min(1).max(7).optional(),
    weekdays:weekdaysSchema.optional(),
    startDate:optional(date),
    endDate:optional(date),
    idempotencyKey,
  },HABITS_WRITE,{title:'Create Habit',readOnlyHint:false,destructiveHint:false,idempotentHint:true,entityType:'habit'},a=>{
    const {idempotencyKey:ik,...body}=a;
    if(body.type==='bool'&&body.target!==1)fail('invalid_habit_target');
    if(body.startDate&&body.endDate&&body.endDate<body.startDate)fail('invalid_habit_dates');
    const result=domain.createHabit(user,body,ik);
    return {habit:selectHabit(result.data.habit)};
  });
  tool('update_habit','Update metadata of an existing habit owned by the signed-in user. Preserves all history; cannot change type, archive, reset, or delete.',{
    habitId:id,
    name:z.string().trim().min(1).max(200).optional(),
    target:z.number().finite().positive().max(100000).optional(),
    unit:optional(z.string().trim().min(1).max(32)),
    weeklyTarget:z.number().int().min(1).max(7).nullable().optional(),
    weekdays:weekdaysSchema.nullable().optional(),
    startDate:optional(date),
    endDate:optional(date),
  },HABITS_WRITE,{title:'Update Habit',readOnlyHint:false,destructiveHint:true,idempotentHint:true,entityType:'habit'},a=>{
    const {habitId,...body}=a;
    if(!Object.keys(body).length)fail('empty_update');
    return {habit:selectHabit(domain.patchHabit(user,habitId,body).habit)};
  });
  tool('create_project','Create a project in an authorized workspace. Reuse idempotencyKey when retrying.',{
    workspaceId:id,
    name:z.string().trim().min(1).max(200),
    color:optional(hexColor),
    idempotencyKey,
  },PROJECTS_WRITE,{title:'Create Project',readOnlyHint:false,destructiveHint:false,idempotentHint:true,entityType:'project'},a=>{
    const {idempotencyKey:ik,...body}=a;
    const result=domain.createProject(user,body,ik);
    return {project:selectProject(result.data.project)};
  });
  tool('update_project','Rename or recolor an existing authorized project. Preserves ID and all tasks; cannot move workspace, archive, or delete.',{
    projectId:id,
    name:z.string().trim().min(1).max(200).optional(),
    color:optional(hexColor),
  },PROJECTS_WRITE,{title:'Update Project',readOnlyHint:false,destructiveHint:true,idempotentHint:true,entityType:'project'},a=>{
    const {projectId,...body}=a;
    if(!Object.keys(body).length)fail('empty_update');
    return {project:selectProject(domain.patchProject(user,projectId,body).project)};
  });
  tool('create_workspace','Create a new workspace owned by the signed-in user. Does not invite members or grant privileges over existing workspaces.',{
    name:z.string().trim().min(1).max(200),
    color:optional(hexColor),
    idempotencyKey,
  },WORKSPACES_WRITE,{title:'Create Workspace',readOnlyHint:false,destructiveHint:false,idempotentHint:true,entityType:'workspace'},a=>{
    const {idempotencyKey:ik,...body}=a;
    const result=domain.createWorkspace(user,body,ik);
    return {workspace:selectWorkspace(result.data.workspace)};
  });
  tool('update_workspace','Update safe metadata (name or color) of a non-personal workspace owned by the signed-in user. Cannot change owner, members, roles, invites, visibility, or delete.',{
    workspaceId:id,
    name:z.string().trim().min(1).max(200).optional(),
    color:optional(hexColor),
  },WORKSPACES_WRITE,{title:'Update Workspace',readOnlyHint:false,destructiveHint:true,idempotentHint:true,entityType:'workspace'},a=>{
    const {workspaceId,...body}=a;
    if(!Object.keys(body).length)fail('empty_update');
    return {workspace:selectWorkspace(domain.patchWorkspace(user,workspaceId,body).workspace)};
  });

  return server;
}
