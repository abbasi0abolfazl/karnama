import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {z} from 'zod';

export const READ = 'karnama:read';
export const WRITE = 'karnama:write';
const id = z.string().min(1).max(200);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+'T00:00:00Z');return !isNaN(+d)&&d.toISOString().slice(0,10)===v;});
const min = z.number().int().min(0).max(1439);
const status = z.enum(['open','in_progress','done']);
const optional = schema=>schema.nullable().optional();
const editable = {
  title:z.string().trim().min(1).max(500).optional(),
  notes:z.string().max(10000).optional(),
  projectId:optional(id), dueDate:optional(date), plannedDate:optional(date),
  plannedEndDate:optional(date), plannedStartMin:optional(min), plannedEndMin:optional(min),
  reminderAt:optional(z.string().max(100)), status:status.optional(),
};
const page = {offset:z.number().int().min(0).max(100000).default(0),limit:z.number().int().min(1).max(100).default(30)};
const selectTask=t=>Object.fromEntries(['id','title','notes','workspaceId','projectId','projectName','creatorName','assigneeName','status','done','dueDate','planned','plannedEnd','plannedStartMin','plannedEndMin','reminderAt','sourceTaskId','recurrence','privateNote','version','updatedAt'].map(k=>[k,t[k]??null]));
const listPage=(rows,{offset=0,limit=30})=>({items:rows.slice(offset,offset+limit),total:rows.length,nextOffset:offset+limit<rows.length?offset+limit:null});
const fail=message=>{throw new Error(message);};
export function createKarnamaMcpServer(domain,user,scopes){
  const server=new McpServer({name:'Karnama',version:'0.1.0'});
  const snapshot=()=>domain.projection(user);
  const getTask=(state,taskId)=>state.tasks.find(t=>t.id===taskId)||fail('task_not_found');
  const projectCheck=(state,workspaceId,projectId)=>{
    if(!state.workspaces.some(w=>w.id===workspaceId))fail('workspace_not_found');
    if(projectId!=null&&!state.projects.some(p=>p.id===projectId&&p.workspaceId===workspaceId&&!p.archived))fail('project_not_found_or_archived');
  };
  function tool(name,description,schema,write,fn){
    if(!scopes.includes(write?WRITE:READ))return;
    const scheme={type:'oauth2',scopes:[write?WRITE:READ]};
    server.registerTool(name,{description,inputSchema:z.object(schema).strict(),annotations:{readOnlyHint:!write,destructiveHint:false,openWorldHint:false,idempotentHint:name!=='create_task'},_meta:{securitySchemes:[scheme]}},async args=>{
      try{
        const result=await fn(args);
        return {content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result};
      }catch(e){
        const code=typeof e?.error==='string'?e.error:typeof e?.code==='string'?e.code:typeof e?.message==='string'&&/^[a-z0-9_]+$/.test(e.message)?e.message:'operation_failed';
        return {isError:true,content:[{type:'text',text:JSON.stringify({error:code})}]};
      }
    });
  }
  tool('list_workspaces','List workspaces accessible to the signed-in user.',page,false,a=>listPage(snapshot().workspaces.map(w=>({id:w.id,name:w.name,kind:w.kind,shared:w.shared})),a));
  tool('list_projects','List projects in the user’s accessible workspaces.',{workspaceId:id.optional(),...page},false,a=>listPage(snapshot().projects.filter(p=>!a.workspaceId||p.workspaceId===a.workspaceId).map(p=>({id:p.id,name:p.name,workspaceId:p.workspaceId,archived:p.archived})),a));
  tool('list_tasks','List/search accessible tasks. Filter by workspace, status or title/notes query. Date fields are ISO calendar dates; times are minutes after midnight.',{workspaceId:id.optional(),status:status.optional(),query:z.string().max(200).optional(),...page},false,a=>listPage(snapshot().tasks.filter(t=>(!a.workspaceId||t.workspaceId===a.workspaceId)&&(!a.status||t.status===a.status)&&(!a.query||(t.title+' '+t.notes).toLocaleLowerCase().includes(a.query.toLocaleLowerCase()))).map(selectTask),a));
  tool('get_task','Read one visible task and its subtasks.',{taskId:id},false,a=>{const s=snapshot();return {task:selectTask(getTask(s,a.taskId)),subtasks:s.subtasks.filter(t=>t.taskId===a.taskId).map(t=>({id:t.id,title:t.title,done:t.done}))};});
  tool('list_calendar','Read planned execution dates/ranges and independent deadlines in a date interval. Shows only the viewer’s private plan and authorized tasks; no legacy time blocks.',{from:date,to:date,includeCompleted:z.boolean().default(false),workspaceId:id.optional(),...page},false,a=>{
    if(a.to<a.from)fail('invalid_date_range');
    const rows=snapshot().tasks.filter(t=>(!a.workspaceId||t.workspaceId===a.workspaceId)&&(a.includeCompleted||!t.done)).map(t=>({...selectTask(t),executionInRange:!!t.planned&&t.planned<=a.to&&(t.plannedEnd||t.planned)>=a.from,deadlineInRange:!!t.dueDate&&t.dueDate>=a.from&&t.dueDate<=a.to})).filter(t=>t.executionInRange||t.deadlineInRange);
    return listPage(rows,a);
  });
  tool('list_habits','Read the signed-in user’s habits and their recent progress; no habit mutations.',page,false,a=>listPage(snapshot().habits.map(h=>({id:h.id,name:h.name,type:h.type,unit:h.unit,target:h.target,value:h.value,weeklyTarget:h.weeklyTarget,weeklyDone:h.weeklyDone,history:h.history})),a));
  tool('create_task','Create a task in an accessible workspace. Date, deadline, execution interval and reminder are optional. Reuse the same idempotencyKey when retrying.',{...editable,title:editable.title.unwrap(),workspaceId:id,idempotencyKey:z.string().min(8).max(100)},true,a=>{
    const {idempotencyKey,...body}=a;
    if(body.status==='done')fail('create_task_requires_open_status');
    projectCheck(snapshot(),body.workspaceId,body.projectId);
    const result=domain.createTask(user,body,'mcp:'+idempotencyKey);
    return {task:selectTask(result.data.task)};
  });
  tool('update_task','Edit allowed fields of a visible task, using existing Karnama permissions. Pass only changed fields. No deletion, workspace move or assignment changes. Use complete_task for completion.',{taskId:id,expectedVersion:z.number().int().optional(),...editable,status:z.enum(['open','in_progress']).optional()},true,a=>{
    const {taskId,expectedVersion,...body}=a;const state=snapshot();const t=getTask(state,taskId);
    if(expectedVersion!==undefined&&t.version!==expectedVersion)fail('version_conflict');
    if(!Object.keys(body).length)fail('empty_update');
    if('projectId'in body)projectCheck(state,t.workspaceId,body.projectId);
    return {task:selectTask(domain.patchTask(user,taskId,body).task)};
  });
  tool('complete_task','Mark a visible non-recurring task done. Repeated completion is safe. Recurring completion is deliberately blocked until server-side recurrence parity is available.',{taskId:id,expectedVersion:z.number().int().optional()},true,a=>{
    const t=getTask(snapshot(),a.taskId);
    if(t.done)return {task:selectTask(t),alreadyCompleted:true};
    if(a.expectedVersion!==undefined&&t.version!==a.expectedVersion)fail('version_conflict');
    if(t.recurrence&&t.recurrence!=='')fail('recurring_task_complete_in_app');
    return {task:selectTask(domain.patchTask(user,t.id,{status:'done'}).task)};
  });
  return server;
}
