(() => {
"use strict";
/* ================= icons ================= */
const P={
 today:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 tasks:'<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>',
 cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 habit:'<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 3v4h-4"/>',
 proj:'<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>',
 room:'<path d="M4 21V8l8-5 8 5v13"/><path d="M9 21v-6h6v6"/>',
 review:'<path d="M4 6h16M4 12h10M4 18h7"/><circle cx="18" cy="17" r="3.2"/><path d="M18 15.5V17l1 .8"/>',
 settings:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
 mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
 eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
 check:'<path d="M4.5 12.5l5 5L19.5 7"/>',
 x:'<path d="M6 6l12 12M18 6L6 18"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/>',
 filter:'<path d="M4 5h16M7 12h10M10 19h4"/>',
 bell:'<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15L6 16z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/>',
 alert:'<path d="M12 3.5L22 20H2L12 3.5z"/><path d="M12 10v4.5M12 17.4v.1"/>',
 trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
 edit:'<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.5 6.5l3 3"/>',
 dots:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
 users:'<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5.6a3.5 3.5 0 0 1 0 6.3M17.5 14.2A6.5 6.5 0 0 1 21.5 20"/>',
 repeat:'<path d="M17 3l3.5 3.5L17 10"/><path d="M20.5 6.5H8a4 4 0 0 0-4 4v1M7 21l-3.5-3.5L7 14"/><path d="M3.5 17.5H16a4 4 0 0 0 4-4v-1"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 inbox:'<path d="M3 13l3-8h12l3 8v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6z"/><path d="M3 13h6l1.5 2h3L15 13h6"/>',
 send:'<path d="M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z"/>',
 download:'<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',
 chevR:'<path d="M9 5l7 7-7 7"/>',
 chevL:'<path d="M15 5l-7 7 7 7"/>',
 chevD:'<path d="M5 9l7 7 7-7"/>',
 chevU:'<path d="M5 15l7-7 7 7"/>',
 user:'<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8A2 2 0 0 1 21 9.5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>',
 phone:'<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
 link:'<path d="M10 14a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 0 0-7.1-7.1L11 5.9"/><path d="M14 10a5 5 0 0 0-7.1 0L4.5 12.4a5 5 0 0 0 7.1 7.1L13 18.1"/>',
 shield:'<path d="M12 3l7 2.8V12c0 4.4-2.9 7.4-7 9-4.1-1.6-7-4.6-7-9V5.8L12 3z"/><path d="M9 11.8l2.2 2.2L15.5 9.7"/>',
 key:'<circle cx="8" cy="15.5" r="4.5"/><path d="M11.3 12.2L20 3.5M16.5 7l3 3M13.8 9.7l2.4 2.4"/>',
 eyeOff:'<path d="M2.5 12S6 5.5 12 5.5c1.9 0 3.6.5 5.1 1.3M21.5 12S18 18.5 12 18.5c-1.7 0-3.3-.4-4.7-1.1"/><path d="M9.6 9.8a3 3 0 0 0 4.4 4M4 4l16 16"/>',
 flag:'<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>',
 data:'<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-13"/><path d="M4.5 12c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8"/>',
 archive:'<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>'
};
const ic=(n,cls)=>'<svg class="ic '+(cls||'')+'" viewBox="0 0 24 24" aria-hidden="true">'+P[n]+'</svg>';

/* ================= helpers ================= */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const HEX_COLOR_RE=/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i;
const safeColor=(c,fb='#A8AFBB')=>(typeof c==='string'&&HEX_COLOR_RE.test(c.trim()))?c.trim():fb;
const faNum=n=>String(n).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const toEn=s=>String(s).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
// The server preserves UUIDs, including through offline replay. Never assign
// a temporary task ID that becomes a different ID after its first sync.
const uid=()=>{
  if(globalThis.crypto?.randomUUID)return crypto.randomUUID();
  const b=crypto.getRandomValues(new Uint8Array(16));
  b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
  const h=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
  return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
};
let BASE=new Date(); BASE.setHours(0,0,0,0);
let NOW_MIN=new Date().getHours()*60+new Date().getMinutes();
/* Recompute "today" so an open tab rolls over at midnight instead of
   showing yesterday forever. Returns true when the day changed. */
function syncClock(){
  const now=new Date();
  const day=new Date(now);day.setHours(0,0,0,0);
  const changed=day.getTime()!==BASE.getTime();
  BASE=day;
  NOW_MIN=now.getHours()*60+now.getMinutes();
  return changed;
}
function rolloverCheck(){
  if(syncClock()){render();pullState();}
}
function dstr(off){const d=new Date(BASE);d.setDate(d.getDate()+off);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function offOf(iso){if(!iso)return null;const p=iso.split('-').map(Number);
  return Math.round((Date.UTC(p[0],p[1]-1,p[2])-Date.UTC(BASE.getFullYear(),BASE.getMonth(),BASE.getDate()))/86400000);}
const fmtDay=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{day:'numeric',month:'long'});
function fullLabel(d){
  const parts=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{weekday:'long',day:'numeric',month:'long'}).formatToParts(d);
  const g=t=>{const x=parts.find(p=>p.type===t);return x?x.value:'';};
  return g('weekday')+' '+g('day')+' '+g('month');
}
function dateLabel(iso){
  if(!iso)return '';
  const o=offOf(iso);
  if(o===0)return 'امروز'; if(o===1)return 'فردا'; if(o===-1)return 'دیروز';
  return fmtDay.format(new Date(iso+'T12:00:00'));
}
const fmtDayYear=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{day:'numeric',month:'long',year:'numeric'});
function dateLabelWithYear(iso){
  if(!iso)return '';
  return fmtDayYear.format(new Date(iso+'T12:00:00'));
}
function timeLabel(min){const h=Math.floor(min/60),m=min%60;return faNum(h)+':'+faNum(String(m).padStart(2,'0'));}
function durLabel(min){
  if(min<60)return faNum(min)+' دقیقه';
  const h=Math.floor(min/60),m=min%60;
  return faNum(h)+' ساعت'+(m?' و '+faNum(m)+' دقیقه':'');
}
const DOW=['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
/* JS getDay: 0=Sun..6=Sat -> index into DOW (Sat first) */
const dowIdx=d=> (d.getDay()+1)%7;

/* == v5 pure logic (tested) ==
   Date/recurrence/visibility helpers with no DOM or DB access; the
   wave2-v5-logic tests extract and exercise this section verbatim. */
function isoAddDays(isoStr,days){
  const p=String(isoStr).split('-').map(Number);
  const d=new Date(Date.UTC(p[0],p[1]-1,p[2]+days));
  return d.toISOString().slice(0,10);
}
function isoDiffDays(fromIso,toIso){
  const a=String(fromIso).split('-').map(Number),b=String(toIso).split('-').map(Number);
  return Math.round((Date.UTC(b[0],b[1]-1,b[2])-Date.UTC(a[0],a[1]-1,a[2]))/86400000);
}
function isoDowIdx(isoStr){
  const p=String(isoStr).split('-').map(Number);
  return (new Date(Date.UTC(p[0],p[1]-1,p[2])).getUTCDay()+1)%7;
}
/* Only a block's creator edits/deletes it. Blocks created locally and not
   yet synced carry no ownerId and are the current user's own. */
function canEditBlock(block,userId){
  if(!block)return false;
  return !block.ownerId||!userId||block.ownerId===userId;
}
/* Archived projects leave the pickers, filters and project groups, but
   their tasks keep the project label and stay in Today/Tasks/calendar.
   The currently-selected project stays listed (editing a task/block that
   already points at an archived project) so the label is never silently
   dropped; it is marked «آرشیوشده» in the picker. */
/* UI honesty gates mirroring server authz: shared task fields are
   creator/workspace-owner only; status/sooner/private plan also the
   assignee; project/team management is creator/owner; workspace
   invite/delete is owner only. Buttons the server would silently
   ignore are not rendered. */
function canToggleTaskUI(t){return isTaskCreatorOrOwner(t)||isTaskAssignee(t);}
function isWsOwnerUI(w){
  if(!w)return false;
  if(!w.shared)return true;
  const me=CURRENT_USER?.id;
  if(!me)return false;
  if(w.ownerId===me)return true;
  const m=(w.members||[]).find(x=>x.id===me);
  return Boolean(m&&m.role==='owner');
}
function canManageProjectUI(p){
  const w=wsById(p.ws);
  if(!w.shared)return true;
  const me=CURRENT_USER?.id;
  return Boolean(me&&(p.creatorId===me||isWsOwnerUI(w)));
}
function canManageTeamUI(w,team){
  if(!w||!w.shared)return false;
  const me=CURRENT_USER?.id;
  return Boolean(me&&(team?.creatorId===me||isWsOwnerUI(w)));
}
function visibleProjects(projects,wsId,currentId){
  return (projects||[]).filter(p=>(wsId===undefined||wsId===null||p.ws===wsId)
    &&(!p.archived||p.id===currentId));
}
function archivedProjects(projects){
  return (projects||[]).filter(p=>p.archived);
}
/* Task recurrence model (stored as a Persian string):
   'روزانه' | 'هفتگی' | 'روزهای انتخابی: شنبه، دوشنبه' (Saturday-first). */
function parseTaskRecurrence(rec){
  if(typeof rec!=='string'||!rec.trim())return null;
  const r=rec.trim();
  if(r==='روزانه')return {kind:'daily'};
  if(r==='هفتگی')return {kind:'weekly'};
  if(r.startsWith('روزهای انتخابی')){
    const days=r.split(':').slice(1).join(':').split(/[،,]/)
      .map(s=>DOW.indexOf(s.trim())).filter(i=>i>=0);
    return {kind:'weekdays',days:[...new Set(days)].sort((a,b)=>a-b)};
  }
  return null;
}
function nextRecurrenceDate(rec,fromIso){
  const p=parseTaskRecurrence(rec);
  if(!p||!fromIso)return null;
  if(p.kind==='daily')return isoAddDays(fromIso,1);
  if(p.kind==='weekly')return isoAddDays(fromIso,7);
  if(!p.days.length)return null;
  for(let i=1;i<=7;i++){
    const d=isoAddDays(fromIso,i);
    if(p.days.includes(isoDowIdx(d)))return d;
  }
  return null;
}
/* On save, an untouched weekday selection must not erase the stored days:
   no boxes checked + an existing weekday recurrence keeps the old string. */
function resolveRecurrenceOnSave(selected,checkedDayIdx,existingRecurrence){
  if(selected!=='روزهای انتخابی')return selected||'';
  const days=[...new Set(checkedDayIdx||[])].sort((a,b)=>a-b);
  if(days.length)return 'روزهای انتخابی: '+days.map(i=>DOW[i]).join('، ');
  const prev=parseTaskRecurrence(existingRecurrence);
  if(prev&&prev.kind==='weekdays'&&prev.days.length)return existingRecurrence;
  return 'روزهای انتخابی';
}
/* A task reminder is a private, independent instant. Legacy time-only
   caches use the previously implied planned/due date until saved. */
function taskReminderDate(t){
  const raw=t?.reminderAt;
  if(typeof raw==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw;
  if(raw&&Number.isFinite(Date.parse(raw))){
    const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(raw));
    const part=k=>parts.find(x=>x.type===k)?.value;
    return part('year')+'-'+part('month')+'-'+part('day');
  }
  return t?.reminder?(t.planned||t.due||dstr(0)):'';
}
function taskReminderText(t){
  const date=taskReminderDate(t),clock=t.reminder?faNum(toEn(t.reminder)):'';
  return [date?dateLabel(date):'',clock].filter(Boolean).join('، ');
}
function taskReminderInstant(date,time){
  const m=parseReminder(time);
  return date&&m?date+'T'+String(m.h).padStart(2,'0')+':'+String(m.m).padStart(2,'0')+':00+03:30':null;
}
function reminderSyncFields(t){
  // An explicit full datetime is authoritative when it matches the projected
  // clock. An old client/cache may still carry a stale twin after editing.
  const raw=t.reminderAt;
  if(raw&&typeof raw==='string'){
    if(/^\d{4}-\d{2}-\d{2}$/.test(raw)&&!t.reminder){delete t.reminder;return;}
    const a=parseReminder(t.reminder);
    if(a&&Number.isFinite(Date.parse(raw))){
      const hhmm=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tehran',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(raw));
      if(hhmm===String(a.h).padStart(2,'0')+':'+String(a.m).padStart(2,'0')){delete t.reminder;return;}
    }
  }
  delete t.reminderAt;
}
function shiftReminderDate(reminder,deltaDays){
  if(!reminder||typeof reminder!=='string')return reminder||null;
  const m=reminder.match(/^(\d{4}-\d{2}-\d{2})(.*)$/);
  return m?isoAddDays(m[1],deltaDays)+m[2]:reminder;
}
/* The next occurrence of a recurring task being completed. Shared fields
   copy over; the private plan (planned/reminder/privateNote) shifts by the
   same interval as the due date. Completing late rolls forward to the
   first occurrence that is not already past. The block link does not
   carry over: a block is a dated reservation, not part of the series. */
function buildNextOccurrence(task,todayIso,newId){
  if(!task||!parseTaskRecurrence(task.recurrence))return null;
  const base=task.due||task.planned||todayIso;
  let next=nextRecurrenceDate(task.recurrence,base);
  if(!next)return null;
  for(let guard=0;next<todayIso&&guard<400;guard++){
    const advanced=nextRecurrenceDate(task.recurrence,next);
    if(!advanced)break;
    next=advanced;
  }
  const delta=isoDiffDays(base,next);
  return {
    id:newId,title:task.title,notes:task.notes||'',ws:task.ws,
    teamId:task.teamId||null,project:task.project||'',assignee:task.assignee||'me',assigneeId:task.assigneeId??null,assigneeName:task.assigneeName??null,
    delegated:!!task.delegated,from:task.from||null,inbox:false,done:false,status:'open',
    due:task.due?isoAddDays(task.due,delta):null,
    planned:task.planned?isoAddDays(task.planned,delta):(task.due?null:next),
    reminder:shiftReminderDate(task.reminder||null,delta),
    reminderAt:shiftReminderDate(task.reminderAt||null,delta),
    recurrence:task.recurrence,sooner:!!task.sooner,blockId:null,privateNote:task.privateNote||'',
  };
}
/* An identical still-open occurrence already exists (spawned before a
   re-sync, or by completing, reopening and completing again). */
function findExistingOccurrence(tasks,candidate){
  if(!candidate)return null;
  const key=t=>t.due||t.planned||null;
  return (tasks||[]).find(t=>t.id!==candidate.id&&!t.done
    &&t.title===candidate.title&&t.ws===candidate.ws
    &&(t.assignee||'me')===(candidate.assignee||'me')
    &&t.recurrence===candidate.recurrence
    &&key(t)===key(candidate))||null;
}
/* Virtual expansion of a (possibly recurring) block over a visible range.
   Series model: '' | 'روزانه' | 'هفتگی' | 'سفارشی' + weekdays[] (Sat-first).
   Occurrences never precede the series start date; each carries the
   series id so editing an occurrence edits the series. */
function expandBlockOccurrences(block,fromIso,toIso){
  if(!block||!block.date||!fromIso||!toIso||fromIso>toIso)return [];
  const occ=date=>Object.assign({},block,{date:date,occurrenceDate:date,seriesDate:block.date});
  const rec=block.recurrence||'';
  if(!['روزانه','هفتگی','سفارشی'].includes(rec)){
    return block.date>=fromIso&&block.date<=toIso?[occ(block.date)]:[];
  }
  const out=[];
  if(rec==='هفتگی'){
    let d=block.date;
    for(let guard=0;d<=toIso&&guard<400;guard++){
      if(d>=fromIso)out.push(occ(d));
      d=isoAddDays(d,7);
    }
    return out;
  }
  const weekdays=rec==='سفارشی'
    ?new Set((block.weekdays||[]).map(Number).filter(i=>i>=0&&i<=6)):null;
  if(weekdays&&!weekdays.size){
    return block.date>=fromIso&&block.date<=toIso?[occ(block.date)]:[];
  }
  let d=block.date>fromIso?block.date:fromIso;
  for(let guard=0;d<=toIso&&guard<400;guard++){
    if(!weekdays||weekdays.has(isoDowIdx(d)))out.push(occ(d));
    d=isoAddDays(d,1);
  }
  return out;
}
function blockOccursOn(block,isoStr){
  return expandBlockOccurrences(block,isoStr,isoStr).length>0;
}
/* Tasks shown on a calendar day: due or privately planned that day,
   respecting the same workspace visibility toggles as blocks. */
function tasksForDate(tasks,date,visibleWs){
  return (tasks||[])
    .filter(t=>{
      if(visibleWs&&visibleWs[t.ws]===false)return false;
      if(t.due===date||t.planned===date)return true;
      if(t.planned&&t.plannedEnd&&t.planned<=date&&t.plannedEnd>=date)return true;
      return false;
    })
    .sort((a,b)=>(!!a.done-!!b.done)||((a.plannedStartMin??9999)-(b.plannedStartMin??9999))||String(a.title).localeCompare(String(b.title),'fa'));
}
function fmtPlanMin(min){
  if(!Number.isInteger(min)||min<0||min>1439)return '';
  return String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0');
}
function taskPlanDateText(t){
  if(!t||!t.planned)return 'تنظیم نشده';
  return t.plannedEnd&&t.plannedEnd>t.planned
    ?dateLabel(t.planned)+' تا '+dateLabel(t.plannedEnd)
    :dateLabel(t.planned);
}
function taskPlanTimeText(t){
  if(!t||!Number.isInteger(t.plannedStartMin))return 'تنظیم نشده';
  const s=timeLabel(t.plannedStartMin);
  if(!Number.isInteger(t.plannedEndMin))return s;
  const e=timeLabel(t.plannedEndMin);
  const multiDay=t.planned&&t.plannedEnd&&t.plannedEnd>t.planned;
  if(multiDay)return s+' تا '+e;
  const dur=t.plannedEndMin-t.plannedStartMin;
  return dur>0?s+' تا '+e+' ('+durLabel(dur)+')':s+' تا '+e;
}
function readableSourceTask(t){
  if(!t||!t.sourceTaskId)return null;
  const src=DB.tasks.find(x=>x.id===t.sourceTaskId);
  return src||null;
}
function followUpChildrenOf(taskId){
  if(!taskId)return [];
  return DB.tasks.filter(x=>x.sourceTaskId===taskId);
}
function normalizeDupTime(raw){
  if(raw===null||raw===undefined||raw==='')return null;
  if(typeof raw==='number'&&Number.isInteger(raw)&&raw>=0&&raw<1440){
    return String(Math.floor(raw/60)).padStart(2,'0')+':'+String(raw%60).padStart(2,'0');
  }
  const s=String(raw).replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)%16)).trim();
  const m=s.match(/^(\d{1,2}):(\d{2})$/);
  if(!m)return null;
  const h=Number(m[1]),min=Number(m[2]);
  if(h<0||h>23||min<0||min>59)return null;
  return String(h).padStart(2,'0')+':'+String(min).padStart(2,'0');
}
function findPossibleDuplicates(draft,tasks,exceptId){
  if(!draft||!Array.isArray(tasks))return [];
  const normFn=(typeof norm==='function')?norm:(s=>String(s||'').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[‌\s]+/g,' ').trim().toLowerCase());
  const dTitle=normFn(draft.title);
  if(!dTitle)return [];
  const dWs=draft.workspaceId!==undefined?String(draft.workspaceId||''):String(draft.ws||'');
  const dProj=draft.projectId!==undefined?String(draft.projectId||''):String(draft.project||'');
  const dDate=(draft.date!==undefined?draft.date:draft.planned)||null;
  const dTime=draft.time!==undefined?normalizeDupTime(draft.time):normalizeDupTime(draft.plannedStartMin);
  const allowedWs=draft.allowedWorkspaceIds instanceof Set?draft.allowedWorkspaceIds:null;
  const exact=[],similar=[];
  for(let i=0;i<tasks.length;i++){
    const tk=tasks[i];
    if(!tk||tk.deletedAt)continue;
    if(exceptId&&tk.id===exceptId)continue;
    const tWs=tk.workspaceId!==undefined?String(tk.workspaceId||''):String(tk.ws||'');
    if(allowedWs&&!allowedWs.has(tWs))continue;
    if(tWs!==dWs)continue;
    if(normFn(tk.title)!==dTitle)continue;
    const tProj=tk.projectId!==undefined?String(tk.projectId||''):String(tk.project||'');
    const tDate=(tk.date!==undefined?tk.date:tk.planned)||null;
    const tTime=tk.time!==undefined?normalizeDupTime(tk.time):normalizeDupTime(tk.plannedStartMin);
    if(tProj===dProj&&tDate===dDate&&tTime===dTime){
      exact.push({match:'exact',task:tk});
    }else{
      similar.push({match:'similar',task:tk});
    }
  }
  return exact.concat(similar);
}
if(typeof window!=='undefined')window.findPossibleDuplicates=findPossibleDuplicates;
function validateTaskPlanWindow(planned,plannedEnd,startMin,endMin){
  if(plannedEnd&&!planned)return {field:'tf-p-planned',msg:'برای تاریخ پایان، ابتدا تاریخ شروع انجام را انتخاب کنید.'};
  if(plannedEnd&&planned&&plannedEnd<planned)return {field:'tf-p-plannedEnd',msg:'تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.'};
  if(startMin!==null&&!planned)return {field:'tf-p-planned',msg:'برای ثبت ساعت انجام، ابتدا تاریخ انجام را تعیین کنید.'};
  if(endMin!==null&&startMin===null)return {field:'tf-p-start',msg:'برای ساعت پایان، ابتدا ساعت شروع را وارد کنید.'};
  if(plannedEnd&&planned&&plannedEnd>planned&&startMin!==null&&endMin===null){
    return {field:'tf-p-end',msg:'برای بازهٔ چندروزه با ساعت شروع، ساعت پایان را هم مشخص کنید.'};
  }
  if((!plannedEnd||plannedEnd===planned)&&startMin!==null&&endMin!==null&&endMin<=startMin){
    return {field:'tf-p-end',msg:'در یک روز، ساعت پایان باید بعد از ساعت شروع باشد.'};
  }
  return null;
}
/* Task-form date resolution. The quick-date picker shows the shared due
   date, or for a personal task its planned date (falling back to due).
   Editing must never silently overwrite due with planned (or invent a
   planned date): an untouched picker preserves both fields exactly, and
   an explicit picker change on a personal task moves the planned date —
   due only follows when due and planned were the same single date. */
function resolveTaskFormDates(o){
  const dateVal=o.dateVal||null,plannedSel=o.plannedSel||null;
  if(!o.isEdit)return {due:dateVal,planned:plannedSel||(o.shared?null:dateVal)};
  if(o.shared)return {due:dateVal,planned:plannedSel};
  if(dateVal===(o.initialDateVal||null)){
    return {due:o.existingDue||null,planned:plannedSel};
  }
  const due=(o.existingDue&&o.existingDue===o.existingPlanned)
    ?dateVal:(o.existingDue||null);
  const planned=(plannedSel&&plannedSel!==(o.existingPlanned||null))
    ?plannedSel:dateVal;
  return {due:due,planned:planned};
}
/* Weekly-review unfinished: open own tasks whose due (or planned) date
   is today or past. Undated tasks are NOT unfinished-this-week (the old
   offOf(null)<=0 check swept them in); future-dated are upcoming. */
function reviewUnfinished(tasks,todayIso){
  return (tasks||[])
    .filter(t=>!t.done&&taskStatusOf(t)!=='canceled'&&!t.inbox&&t.assignee==='me'
      &&(t.due||t.planned)&&(t.due||t.planned)<=todayIso)
    .sort((a,b)=>String(a.due||a.planned).localeCompare(String(b.due||b.planned))
      ||String(a.title).localeCompare(String(b.title),'fa'));
}
/* Overdue open own tasks for Today: due or planned before today, and not
   already in today's list (planned/due today wins; its row already
   carries the «گذشته» due marker). Oldest first. */
function overdueTasks(tasks,todayIso){
  const earliest=t=>[t.due,t.planned].filter(Boolean).sort()[0]||'9999-12-31';
  return (tasks||[])
    .filter(t=>!t.done&&taskStatusOf(t)!=='canceled'&&!t.inbox&&t.assignee==='me'
      &&t.due!==todayIso&&t.planned!==todayIso
      &&((t.due&&t.due<todayIso)||(t.planned&&t.planned<todayIso)))
    .sort((a,b)=>earliest(a).localeCompare(earliest(b))
      ||String(a.title).localeCompare(String(b.title),'fa'));
}
/* Habit history is the trailing 7 days ending today (history[6]=today),
   so weekday labels rotate with the actual dates instead of always
   starting on Saturday. Short labels are Saturday-first like DOW. */
function habitHistoryLabels(todayIso){
  const short=['ش','ی','د','س','چ','پ','ج'];
  return Array.from({length:7},(_,i)=>short[isoDowIdx(isoAddDays(todayIso,i-6))]);
}
/* Stale-overwrite warning from a sync response: this device's old
   snapshot overwrote newer server changes (server accepted the sync,
   last-write-wins, and names what was lost). Returns the Persian toast
   text, or null when the response carries no such warning. Self-
   contained digit conversion so the pure-logic tests can run it as-is. */
function staleOverwriteMessage(data){
  const w=data&&data.staleWarning;
  if(!w||!(w.overwrittenCount>0))return null;
  const fa=n=>String(n).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
  const titles=(Array.isArray(w.overwritten)?w.overwritten:[])
    .map(o=>o&&o.title).filter(Boolean).slice(0,3);
  return 'نسخهٔ کهنهٔ این دستگاه روی تغییرات تازه‌تر بازنویسی شد ('
    +fa(w.overwrittenCount)+' مورد'
    +(titles.length?': '+titles.map(t=>'«'+t+'»').join('، '):'')
    +'). تغییرات تازه‌تر آن موردها از دست رفت؛ در صورت نیاز دوباره اعمالشان کنید.';
}
/* Habits: weekdays are Saturday-first indexes (0=شنبه..6=جمعه, same as
   DOW/isoDowIdx). null/empty means every day (legacy habits). */
function habitWeekdays(h){
  const days=[...new Set((Array.isArray(h?.weekdays)?h.weekdays:[]).map(Number)
    .filter(d=>Number.isInteger(d)&&d>=0&&d<=6))].sort((a,b)=>a-b);
  return days.length?days:[0,1,2,3,4,5,6];
}
function habitDueOn(h,isoStr){return habitWeekdays(h).includes(isoDowIdx(isoStr));}
function activeHabits(habits){return (habits||[]).filter(h=>!h.archived);}
function archivedHabits(habits){return (habits||[]).filter(h=>h.archived);}
function sortHabits(habits){
  return [...(habits||[])].sort((a,b)=>
    ((a.sortOrder??1e9)-(b.sortOrder??1e9)));
}
/* Weekly progress counts only selected weekdays in the trailing 7 days;
   the denominator never exceeds the number of selected days. */
function habitWeeklyProgress(h,todayIso){
  const days=habitWeekdays(h);
  const hist=Array.isArray(h.history)?h.history:[];
  let done=0;
  for(let i=0;i<7;i++){
    if(!days.includes(isoDowIdx(isoAddDays(todayIso,i-6))))continue;
    const v=Number(hist[i]||0);
    if(h.type==='bool'?v>0:v>=(h.target||1))done++;
  }
  const target=Math.max(1,Math.min(Number(h.weeklyTarget)||days.length,days.length));
  return {done,target};
}
/* Task detail: status is open|in_progress|done (باز/در حال انجام/بسته);
   `done` is its boolean twin. Legacy rows without status derive it. */
const TASK_STATUS_FA={open:'باز',in_progress:'در حال انجام',done:'بسته',canceled:'لغو‌شده'};
function taskStatusOf(t){
  if(!t)return 'open';
  if(t.status==='open'||t.status==='in_progress'||t.status==='done'||t.status==='canceled')return t.status;
  return t.done?'done':'open';
}
function isTaskCanceled(t){return taskStatusOf(t)==='canceled';}
function isTaskClosed(t){const s=taskStatusOf(t);return s==='done'||s==='canceled';}
function subtasksOf(subtasks,taskId){
  return (subtasks||[]).filter(s=>s&&s.taskId===taskId)
    .sort((a,b)=>((a.sortOrder??0)-(b.sortOrder??0))
      ||((a.createdAt||0)-(b.createdAt||0))
      ||String(a.id).localeCompare(String(b.id)));
}
function subtaskProgressOf(subtasks,taskId){
  const list=subtasksOf(subtasks,taskId);
  return {done:list.filter(s=>s.done).length,total:list.length,
    open:list.filter(s=>!s.done).length};
}
function reportsOf(reports,taskId){
  return (reports||[]).filter(r=>r&&r.taskId===taskId)
    .sort((a,b)=>((b.createdAt||0)-(a.createdAt||0))
      ||String(b.id).localeCompare(String(a.id)));
}
function lastReportOf(reports,taskId){
  const list=reportsOf(reports,taskId);
  return list.length?list[0]:null;
}
/* History tab timeline: system events + progress reports merged newest
   first. Reports keep their body; events keep event/detail/actorName. */
function mergeActivity(history,reports,taskId){
  const items=[
    ...(history||[]).filter(h=>h&&h.taskId===taskId)
      .map(h=>({kind:'event',id:h.id,at:h.createdAt||0,event:h.event,
        detail:h.detail||null,actorName:h.actorName||null})),
    ...reportsOf(reports,taskId)
      .map(r=>({kind:'report',id:r.id,at:r.createdAt||0,body:r.body,
        actorName:r.authorName||null})),
  ];
  return items.sort((a,b)=>(b.at-a.at)||String(b.id).localeCompare(String(a.id)));
}
/* ---- timeless / deadline-only tasks («بدون زمان» / «سررسید نزدیک») ----
   A task may have no execution time at all, only a deadline (due), or
   neither. `sooner` («بهتر است زودتر انجام شود») is a simple on/off
   flag on the task itself — visible to workspace members like status;
   the private planned date stays private and is never derived from it.
   All sections below are the viewer's own open tasks (assignee 'me',
   not inbox); shared tasks assigned to others never surface here. */
function isOwnOpenTask(t){
  return !!t&&!t.done&&taskStatusOf(t)!=='canceled'&&!t.inbox&&t.assignee==='me';
}
function isTimelessTask(t){return !t.due&&!t.planned;}
function isDeadlineOnlyTask(t){return !!t.due&&!t.planned;}
const byCreatedAsc=(a,b)=>((a.createdAt||0)-(b.createdAt||0))
  ||String(a.title).localeCompare(String(b.title),'fa');
/* «بدون زمان»: flagged first, then oldest first, so nothing is buried. */
function timelessTasks(tasks){
  return (tasks||[]).filter(t=>isOwnOpenTask(t)&&isTimelessTask(t))
    .sort((a,b)=>(!!b.sooner-!!a.sooner)||byCreatedAsc(a,b));
}
/* «فقط سررسید»: deadline set, no private plan; nearest deadline first. */
function deadlineOnlyTasks(tasks){
  return (tasks||[]).filter(t=>isOwnOpenTask(t)&&isDeadlineOnlyTask(t))
    .sort((a,b)=>String(a.due).localeCompare(String(b.due))||byCreatedAsc(a,b));
}
/* «سررسید نزدیک» on Today: deadline in the next 7 days (tomorrow..+7;
   today/overdue already have their own sections), excluding anything
   already shown above it. Sorted by deadline. */
function nearDeadlineTasks(tasks,todayIso,shownIds){
  const shown=shownIds||new Set();
  const limit=isoAddDays(todayIso,7);
  return (tasks||[]).filter(t=>isOwnOpenTask(t)&&t.due
      &&t.due>todayIso&&t.due<=limit&&!shown.has(t.id))
    .sort((a,b)=>String(a.due).localeCompare(String(b.due))||byCreatedAsc(a,b));
}
/* «اگر وقت شد» on Today: flagged tasks with nothing pulling them into
   today/overdue/near-deadline — no planned date today or past, and no
   deadline within 7 days (a past deadline is overdue, not "if time").
   Oldest first; the UI caps the row at 3. */
function ifTimeTasks(tasks,todayIso){
  const limit=isoAddDays(todayIso,7);
  return (tasks||[]).filter(t=>isOwnOpenTask(t)&&t.sooner
      &&(!t.planned||t.planned>todayIso)
      &&(!t.due||t.due>limit))
    .sort(byCreatedAsc);
}
/* Whole days a task has been sitting here, for «N روز است اینجاست». */
function taskAgeDays(task,todayIso){
  if(!task||!Number.isFinite(task.createdAt))return 0;
  const start=Date.parse(todayIso+'T00:00:00Z');
  if(!Number.isFinite(start))return 0;
  return Math.max(0,Math.floor((start-task.createdAt)/86400000));
}
/* «این هفته» quick plan = end of the current Saturday-first week
   (Friday). On Friday itself that is today. */
function endOfWeekIso(todayIso){
  return isoAddDays(todayIso,6-isoDowIdx(todayIso));
}
/* Countdown chip for a near deadline: <=1 day red, <=2 amber. */
function deadlineCountdown(dueIso,todayIso){
  const days=isoDiffDays(todayIso,dueIso);
  return {days:days,tone:days<=1?'danger':days<=2?'amber':''};
}
/* == end v5 pure logic == */

/* ================= seed data ================= */
function seed(){
  return {settings:{},workspaces:[{id:'personal',name:'شخصی',color:'#C6F16D',shared:false,members:[{name:'من',role:'مالک'}],teams:[]}],
    projects:[],
    tasks:[],blocks:[],habits:[],subtasks:[],reports:[],taskHistory:[]};
}

/* ================= state & identity-scoped persistence ================= */
let DB=seed();
let CURRENT_USER=null;
let PENDING_DELETED={tasks:[],blocks:[],habits:[],projects:[],subtasks:[],reports:[]};
let localChangeSeq=0;
let authEpoch=0;
let activeSyncAbort=null;

function emptyDeleted(){return {tasks:[],blocks:[],habits:[],projects:[],subtasks:[],reports:[]};}
function cloneDeleted(d){
  return {
    tasks:[...(d?.tasks||[])],
    blocks:[...(d?.blocks||[])],
    habits:[...(d?.habits||[])],
    projects:[...(d?.projects||[])],
    subtasks:[...(d?.subtasks||[])],
    reports:[...(d?.reports||[])],
  };
}
function hasPendingDeleted(d=PENDING_DELETED){
  return ['tasks','blocks','habits','projects','subtasks','reports'].some(k=>(d?.[k]||[]).length>0);
}
function storagePrefix(userId){
  const origin=typeof location!=='undefined'?location.origin:'local';
  return 'karnama-v5:'+origin+':'+encodeURIComponent(String(userId));
}
function lsGet(userId,key){
  if(!userId)return null;
  try{return localStorage.getItem(storagePrefix(userId)+':'+key);}catch(e){return null;}
}
/* Local-save failure must never be silent: a full/blocked localStorage
   means offline edits would vanish on close while the UI said «ذخیرهٔ
   محلی». Surface a persistent banner + throttled toast; cleared by the
   next successful local write. */
let LOCAL_SAVE_FAILED=false;
let LOCAL_SAVE_ERROR=null; // 'quota' | 'blocked' | 'remove' | 'corrupt' | null
let LOCAL_CACHE_CORRUPT=false;
let LOCAL_SAFE_SEQ=0;
let SERVER_SYNCED_SEQ=0;
let PERSISTED_DIRTY=false;
// Each save is an immutable, identity-scoped delta before any async lock.
// A snapshot is a compacted view of those deltas, not a competing tab's
// full in-memory copy. Only short storage operations use the snapshot lock.
let LOCAL_VIEW=null;
let LOCAL_VIEW_DELETED=null;
let LOCAL_RAW=null;
// Last acknowledged server projection, persisted atomically with dirty snapshots.
let LOCAL_SERVER_BASE=null;
let LOCAL_APPLIED=[];
let LOCAL_DRAFTS=[];
let LOCAL_DRAFT_ORDER=0;
let LOCAL_RECOVERY_TIMER=null;
let LOCAL_RECOVERY_TRIES=0;
const localClone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const localEqual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function resetLocalCoordination(){
  clearTimeout(LOCAL_RECOVERY_TIMER);LOCAL_RECOVERY_TIMER=null;LOCAL_RECOVERY_TRIES=0;
  LOCAL_VIEW=null;LOCAL_VIEW_DELETED=null;LOCAL_RAW=null;LOCAL_SERVER_BASE=null;
  LOCAL_APPLIED=[];LOCAL_DRAFTS=[];
}
function rememberLocalView(){
  LOCAL_VIEW=localClone(DB);
  LOCAL_VIEW_DELETED=cloneDeleted(PENDING_DELETED);
}
// Keep references captured by existing edit forms and undo callbacks alive
// when another tab refreshes the data. Deleted entities stay detached.
function updateLocalRecord(target,source){
  for(const key of Object.keys(target))if(!Object.hasOwn(source,key))delete target[key];
  for(const [key,value] of Object.entries(source)){
    const previous=target[key];
    if(Array.isArray(value)&&Array.isArray(previous)&&value.concat(previous).every(x=>x&&typeof x.id==='string')){
      const indexed=new Map(previous.map(x=>[x.id,x]));
      target[key]=value.map(x=>{const old=indexed.get(x.id);return old?updateLocalRecord(old,x):localClone(x);});
    }else if(value&&previous&&typeof value==='object'&&typeof previous==='object'&&!Array.isArray(value)&&!Array.isArray(previous)){
      target[key]=updateLocalRecord(previous,value);
    }else target[key]=localClone(value);
  }
  return target;
}
function localDelta(before,after){
  const patch={};
  for(const key of new Set([...Object.keys(before||{}),...Object.keys(after||{})])){
    if(key==='taskHistory')continue;
    const a=before?.[key],b=after?.[key];
    if(localEqual(a,b))continue;
    if(Array.isArray(a)&&Array.isArray(b)&&a.concat(b).every(x=>x&&typeof x.id==='string')){
      const old=new Map(a.map(x=>[x.id,x]));
      const next=new Map(b.map(x=>[x.id,x]));
      patch[key]={entities:true,remove:a.filter(x=>!next.has(x.id)).map(x=>x.id),
        put:b.filter(x=>!localEqual(old.get(x.id),x)).map(x=>({
          id:x.id,add:!old.has(x.id),value:x,
          fields:old.has(x.id)?Object.fromEntries(Object.entries(x).filter(([k,v])=>!localEqual(old.get(x.id)[k],v))):null,
          unset:old.has(x.id)?Object.keys(old.get(x.id)).filter(k=>!Object.hasOwn(x,k)):[],
        }))};
    }else if(a&&b&&!Array.isArray(a)&&!Array.isArray(b)&&typeof a==='object'&&typeof b==='object'){
      patch[key]={object:true,put:Object.fromEntries(Object.entries(b).filter(([k,v])=>!localEqual(a[k],v))),
        remove:Object.keys(a).filter(k=>!Object.hasOwn(b,k))};
    }else patch[key]={value:b};
  }
  return patch;
}
function applyLocalDelta(state,patch){
  const next=localClone(state);
  for(const [key,op] of Object.entries(patch||{})){
    // Only recognized state fields are eligible for local replay.
    if(!Object.hasOwn(next,key)||key==='taskHistory')continue;
    if(op.entities){
      const removed=new Set(op.remove);
      next[key]=(next[key]||[]).filter(x=>!removed.has(x.id));
      for(const item of op.put){
        const i=next[key].findIndex(x=>x.id===item.id);
        if(i>=0){
          if(item.add||!item.fields)next[key][i]=localClone(item.value);
          else{
            Object.assign(next[key][i],localClone(item.fields));
            for(const k of item.unset||[])delete next[key][i][k];
          }
        }
        // An edit based on an already-deleted entity cannot resurrect it.
        else if(item.add)next[key].unshift(localClone(item.value));
      }
    }else if(op.object){
      next[key]=Object.assign({},next[key],op.put);
      for(const k of op.remove)delete next[key][k];
    }else next[key]=localClone(op.value);
  }
  return next;
}
function applyDeletedDelta(target,before,after){
  const out=cloneDeleted(target);
  for(const k of Object.keys(out)){
    const old=new Set(before?.[k]||[]),next=new Set(after?.[k]||[]);
    out[k]=out[k].filter(id=>!(old.has(id)&&!next.has(id)));
    for(const id of next)if(!old.has(id)&&!out[k].includes(id))out[k].push(id);
  }
  return out;
}
function snapshotEnvelope(raw){
  if(!raw)return null;
  try{
    const e=JSON.parse(raw);
    return e&&e.__karnamaSnapshot===2&&Array.isArray(e.state?.tasks)&&Array.isArray(e.state?.workspaces)&&(!Object.hasOwn(e,'applied')||Array.isArray(e.applied))?e:null;
  }catch(e){return null;}
}
function snapshotServerBase(env){
  if(!env)return null;
  const base=env.dirty?env.serverBase:env.state;
  return Array.isArray(base?.tasks)&&Array.isArray(base?.workspaces)?ensureShape(localClone(base)):null;
}
// Concurrent changes in the same field are reported. Different fields
// and different entities merge without replaying the old server snapshot.
function rebaseConflicts(base,remote,patch){
  let count=0;
  for(const [key,op] of Object.entries(patch)){
    if(!op.entities)continue;
    const old=new Map((base[key]||[]).map(x=>[x.id,x]));
    const now=new Map((remote[key]||[]).map(x=>[x.id,x]));
    for(const item of op.put){
      const a=old.get(item.id),b=now.get(item.id);
      if(item.add)continue;
      if(!b){count++;continue;}
      if([...Object.entries(item.fields||{}),...(item.unset||[]).map(k=>[k,undefined])].some(([k,v])=>!localEqual(a?.[k],b[k])&&!localEqual(v,b[k])))count++;
    }
    for(const id of op.remove)if(now.has(id)&&!localEqual(old.get(id),now.get(id)))count++;
  }
  return count;
}
function draftPrefix(uid){return storagePrefix(uid)+':mutation:';}
function stageLocalMutation(uid){
  if(!LOCAL_VIEW)rememberLocalView();
  const patch=localDelta(LOCAL_VIEW,DB);
  const before=LOCAL_VIEW_DELETED,after=cloneDeleted(PENDING_DELETED);
  if(!Object.keys(patch).length&&localEqual(before,after))return;
  const id=crypto.randomUUID?crypto.randomUUID():uid+'-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  const draft={id,order:LOCAL_DRAFT_ORDER=Math.max(Date.now(),LOCAL_DRAFT_ORDER+1),patch,before,after};
  const record=localClone(draft);
  try{
    localStorage.setItem(draftPrefix(uid)+id,JSON.stringify(record));
  }catch(e){
    LOCAL_DRAFTS.push(record);
    noteLocalSaveFailure(classifyStorageError(e));
  }
  rememberLocalView();
}
function readLocalDrafts(uid){
  const found=new Map(LOCAL_DRAFTS.map(d=>[d.id,d]));
  try{
    const prefix=draftPrefix(uid);
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key?.startsWith(prefix))continue;
      const raw=localStorage.getItem(key);
      if(!raw)continue;
      const d=JSON.parse(raw);
      if(d?.id===key.slice(prefix.length)&&d.patch&&d.before&&d.after)found.set(d.id,d);
      else throw new Error('invalid mutation');
    }
  }catch(e){
    LOCAL_SAVE_FAILED=true;LOCAL_SAVE_ERROR=e?.name==='SecurityError'?'blocked':'corrupt';
    return null;
  }
  return [...found.values()].sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
}
function unappliedLocalDrafts(uid){
  const raw=lsGet(uid,'snapshot');
  const applied=new Set(raw===LOCAL_RAW?LOCAL_APPLIED:(snapshotEnvelope(raw)?.applied||[]));
  if(LOCAL_DRAFTS.some(d=>!applied.has(d.id)))return true;
  try{
    const prefix=draftPrefix(uid);
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key?.startsWith(prefix)&&!applied.has(key.slice(prefix.length)))return true;
    }
  }catch(e){}
  return false;
}
function hasLocalDrafts(uid){
  if(LOCAL_DRAFTS.length)return true;
  if(!uid)return false;
  try{
    const prefix=draftPrefix(uid);
    for(let i=0;i<localStorage.length;i++)if(localStorage.key(i)?.startsWith(prefix))return true;
  }catch(e){}
  return false;
}
// Under the snapshot lock: read the latest durable state and replay only
// new drafts. Never mark a memory-only draft as durably applied or bump
// LOCAL_SAFE_SEQ before writeLocalSnapshot() persists it to localStorage.
function reconcileLocalSnapshot(uid){
  const raw=lsGet(uid,'snapshot'),env=snapshotEnvelope(raw);
  if(raw&&!env){LOCAL_CACHE_CORRUPT=true;LOCAL_SAVE_FAILED=true;LOCAL_SAVE_ERROR='corrupt';return false;}
  const drafts=readLocalDrafts(uid);
  if(!drafts)return false;
  const persistedApplied=new Set(env?.applied||[]);
  const applied=new Set(raw===LOCAL_RAW?LOCAL_APPLIED:persistedApplied);
  const pending=drafts.filter(d=>!applied.has(d.id));
  const diskPending=drafts.filter(d=>!persistedApplied.has(d.id));
  if(raw!==LOCAL_RAW&&env){
    updateLocalRecord(DB,ensureShape(localClone(env.state)));
    PENDING_DELETED=cloneDeleted(env.deleted);
    SYNC_VERSION=Number(env.version)||0;
    LOCAL_SERVER_BASE=snapshotServerBase(env);
    PERSISTED_DIRTY=!!env.dirty;
    localChangeSeq=Math.max(localChangeSeq,Number(env.localSeq)||0);
    if(!PERSISTED_DIRTY)SERVER_SYNCED_SEQ=localChangeSeq;
    else SERVER_SYNCED_SEQ=Math.min(localChangeSeq,Number(env.syncedSeq)||0);
    if(!diskPending.length&&!LOCAL_DRAFTS.length)LOCAL_SAFE_SEQ=localChangeSeq;
  }
  if(pending.length){
    for(const d of pending){
      updateLocalRecord(DB,applyLocalDelta(DB,d.patch));
      PENDING_DELETED=applyDeletedDelta(PENDING_DELETED,d.before,d.after);
      applied.add(d.id);
    }
    for(const k of Object.keys(PENDING_DELETED)){
      const gone=new Set(PENDING_DELETED[k]);
      if(Array.isArray(DB[k]))DB[k]=DB[k].filter(x=>!gone.has(x.id));
    }
    PERSISTED_DIRTY=true;
    localChangeSeq=Math.max(localChangeSeq,SERVER_SYNCED_SEQ+1);
  }
  if(!diskPending.length){
    LOCAL_RAW=raw;
  }
  LOCAL_APPLIED=[...applied].filter(id=>drafts.some(d=>d.id===id));
  rememberLocalView();
  return true;
}
function snapshotLock(uid,fn){
  if(!navigator.locks?.request){
    noteLocalSaveFailure('blocked');
    return Promise.resolve({ok:false,atomicOk:false,errorCode:'blocked'});
  }
  const epoch=authEpoch;
  return navigator.locks.request(storagePrefix(uid)+':snapshot-lock',()=>{
    if(epoch!==authEpoch||String(CURRENT_USER?.id)!==String(uid))return {ok:false,stale:true};
    return fn();
  }).catch(()=>{
    if(epoch===authEpoch)noteLocalSaveFailure('blocked');
    return {ok:false,atomicOk:false,errorCode:'blocked'};
  });
}
function refreshLocalView(){
  if(!ui.room||!DB.workspaces.some(w=>w.id===ui.room))ui.room=(personalWs()||DB.workspaces[0]||{}).id;
  DB.workspaces.forEach(w=>{if(ui.calVisible[w.id]===undefined)ui.calVisible[w.id]=true;});
  // Never destroy an in-progress form merely because another tab saved.
  if(!document.getElementById('dialogWrap')?.classList.contains('open'))render();
}
function compactLocalDrafts(uid){
  // Only drop a draft from memory once the persisted snapshot on disk
  // explicitly records its ID in envelope.applied.
  const persistedEnv=snapshotEnvelope(lsGet(uid,'snapshot'));
  const persistedApplied=new Set(persistedEnv?.applied||[]);
  LOCAL_DRAFTS=LOCAL_DRAFTS.filter(d=>!persistedApplied.has(d.id));
  if(!LOCAL_DRAFTS.length){clearTimeout(LOCAL_RECOVERY_TIMER);LOCAL_RECOVERY_TIMER=null;LOCAL_RECOVERY_TRIES=0;}
  for(const id of persistedApplied){
    try{localStorage.removeItem(draftPrefix(uid)+id);}catch(e){/* recorded in snapshot; retry cleanup later */}
  }
}
let LOCAL_SAVE_RETRY_FAILED=false;
let SYNC_RETRY_BUSY=false;
let localSaveToastAt=0;
function classifyStorageError(e){
  const n=e&&e.name;
  if(n==='QuotaExceededError'||n==='NS_ERROR_DOM_QUOTA_REACHED')return 'quota';
  if(n==='SecurityError')return 'blocked';
  return 'blocked';
}
// Memory-only drafts are the most vulnerable state. Retry the short
// local transaction independently of the network and of a peer's sync lock.
// Bounded backoff avoids spinning when storage is genuinely unavailable.
function scheduleLocalDraftRecovery(){
  const uid=CURRENT_USER?.id,epoch=authEpoch;
  if(!uid||!LOCAL_DRAFTS.length||LOCAL_RECOVERY_TIMER!==null||LOCAL_RECOVERY_TRIES>=5)return;
  const delay=500*Math.pow(2,LOCAL_RECOVERY_TRIES++);
  LOCAL_RECOVERY_TIMER=setTimeout(async()=>{
    LOCAL_RECOVERY_TIMER=null;
    if(epoch!==authEpoch||CURRENT_USER?.id!==uid||!LOCAL_DRAFTS.length)return;
    const before=localClone(DB);
    await persistLocalSnapshot(uid,{dirty:true});
    if(epoch!==authEpoch||CURRENT_USER?.id!==uid)return;
    renderSyncNotice();
    if(!localEqual(before,DB))refreshLocalView();
    if(LOCAL_DRAFTS.length)scheduleLocalDraftRecovery();
    else if(navigator.onLine&&CSRF&&hasUnsyncedLocal(uid))scheduleSync();
  },delay);
}
function noteLocalSaveFailure(errCode){
  LOCAL_SAVE_FAILED=true;
  if(errCode)LOCAL_SAVE_ERROR=errCode;
  else if(!LOCAL_SAVE_ERROR)LOCAL_SAVE_ERROR='blocked';
  scheduleLocalDraftRecovery();
  const msg='ذخیره روی این دستگاه ناموفق بود (حافظهٔ مرورگر پر یا مسدود است)؛ تا همگام‌سازی موفق، برنامه را نبندید.';
  try{renderSyncNotice({synced:false});}catch(e){}
  const now=Date.now();
  if(now-localSaveToastAt>30000){
    localSaveToastAt=now;
    try{toast(msg);}catch(e){}
  }
}
function lsSet(userId,key,val){
  if(!userId)return false;
  try{
    localStorage.setItem(storagePrefix(userId)+':'+key,val);
    return true;
  }catch(e){
    // Do NOT clear LOCAL_SAVE_FAILED on a single key write; only a full
    // coordinated snapshot (persistLocalSnapshot) may mark local storage safe.
    noteLocalSaveFailure(classifyStorageError(e));
    return false;
  }
}
function lsDel(userId,key){
  if(!userId)return false;
  try{
    localStorage.removeItem(storagePrefix(userId)+':'+key);
    return true;
  }catch(e){
    noteLocalSaveFailure('remove');
    return false;
  }
}
/* Offline cold start: remember which account last authenticated on this
   device (id + display fields only — never a token) so a network-down
   boot can open that account's cached state instead of the auth screen.
   The hint is cleared on logout and whenever the server confirms the
   session is gone; on reconnect the session is always revalidated. */
let OFFLINE_BOOT=false;
function rememberSessionHint(user){
  if(!user?.id)return;
  try{
    localStorage.setItem('karnama-v5:last-user',String(user.id));
    lsSet(user.id,'session',JSON.stringify({
      id:user.id,displayName:user.displayName||'',role:user.role||null,
      isSiteOwner:Boolean(user.isSiteOwner),
    }));
  }catch(e){}
}
function cachedSessionHint(){
  try{
    const id=localStorage.getItem('karnama-v5:last-user');
    if(!id)return null;
    const raw=lsGet(id,'session');
    const user=raw?JSON.parse(raw):null;
    if(!user||String(user.id)!==String(id))return null;
    if(!lsGet(id,'snapshot')&&!lsGet(id,'state'))return null;
    return user;
  }catch(e){return null;}
}
function clearSessionHint(){
  try{
    const id=localStorage.getItem('karnama-v5:last-user');
    if(id)lsDel(id,'session');
    localStorage.removeItem('karnama-v5:last-user');
  }catch(e){}
  OFFLINE_BOOT=false;
}
function persistDeleted(userId){
  const uid=userId||CURRENT_USER?.id;
  if(!uid)return false;
  if(hasPendingDeleted())return lsSet(uid,'deleted',JSON.stringify(PENDING_DELETED));
  return lsDel(uid,'deleted');
}
function snapshotAlreadyMatches(uid,dirtyFlag,verVal){
  const env=snapshotEnvelope(lsGet(uid,'snapshot'));
  if(!env)return false;
  if(Boolean(env.dirty)!==Boolean(dirtyFlag))return false;
  if((Number(env.version)||0)!==(Number(verVal)||0))return false;
  if(unappliedLocalDrafts(uid)||LOCAL_DRAFTS.length)return false;
  return true;
}
function persistLocalSnapshot(userId,opts){
  const uid=userId||CURRENT_USER?.id;
  if(!uid)return Promise.resolve({ok:false,errorCode:'blocked'});
  return snapshotLock(uid,()=>{
    if(!reconcileLocalSnapshot(uid))return {ok:false,errorCode:LOCAL_SAVE_ERROR};
    const res=writeLocalSnapshot(uid,Object.assign({},opts,{dirty:!!opts?.dirty||PERSISTED_DIRTY||hasPendingDeleted()}));
    return res;
  });
}
function writeLocalSnapshot(userId,opts){
  const uid=userId||CURRENT_USER?.id;
  if(!uid)return {ok:false,errorCode:'blocked',failedKey:'user',atomicOk:false};
  const o=opts||{};
  if(LOCAL_CACHE_CORRUPT&&!o.allowOverwriteCorrupt){
    LOCAL_SAVE_FAILED=true;
    LOCAL_SAVE_ERROR='corrupt';
    return {ok:false,errorCode:'corrupt',failedKey:'snapshot',atomicOk:false};
  }
  const dirtyFlag=o.dirty!==undefined?Boolean(o.dirty):(PERSISTED_DIRTY||hasPendingDeleted()||localChangeSeq>SERVER_SYNCED_SEQ);
  const verVal=(o.version!==undefined&&o.version!==null)?Number(o.version):Number(SYNC_VERSION||0);
  // Single atomic write: state + dirty + pending deletions + version + seqs
  // travel together in one localStorage entry so partial mirror failures
  // can never leave a newer state without its pending-sync intent on reload.
  const envelope={
    __karnamaSnapshot:2,
    state:DB,
    dirty:dirtyFlag,
    deleted:cloneDeleted(PENDING_DELETED),
    version:Number.isFinite(verVal)&&verVal>=0?verVal:0,
    localSeq:Number(localChangeSeq||0),
    syncedSeq:Number(SERVER_SYNCED_SEQ||0),
    updatedAt:Date.now(),
    applied:LOCAL_APPLIED,
    ...(dirtyFlag&&LOCAL_SERVER_BASE?{serverBase:LOCAL_SERVER_BASE}:{}),
  };
  let snapOk=true,stateOk=true,dirtyOk=true,delOk=true,verOk=true;
  let failedKey=null,errorCode=null;
  const envelopeRaw=JSON.stringify(envelope);
  if(!lsSet(uid,'snapshot',envelopeRaw)){
    snapOk=false;failedKey='snapshot';errorCode=LOCAL_SAVE_ERROR||'blocked';
    // Never write a newer legacy :state mirror when the atomic :snapshot failed,
    // preserving the previous valid snapshot untouched.
    LOCAL_SAVE_FAILED=true;
    if(errorCode)LOCAL_SAVE_ERROR=errorCode;
    return {ok:false,atomicOk:false,snapOk:false,stateOk:false,dirtyOk:false,delOk:false,verOk:false,failedKey,errorCode};
  }
  LOCAL_RAW=envelopeRaw;
  if(!dirtyFlag)LOCAL_SERVER_BASE=localClone(DB);
  rememberLocalView();
  compactLocalDrafts(uid);
  // Best-effort legacy mirrors for seamless rollback and inspection.
  const stateJson=JSON.stringify(DB);
  if(!lsSet(uid,'state',stateJson)){
    stateOk=false;failedKey=failedKey||'state';errorCode=errorCode||LOCAL_SAVE_ERROR||'blocked';
  }
  if(dirtyFlag){
    if(!lsSet(uid,'dirty','1')){
      dirtyOk=false;failedKey=failedKey||'dirty';errorCode=errorCode||LOCAL_SAVE_ERROR||'blocked';
    }
  }else{
    if(!lsDel(uid,'dirty')){
      dirtyOk=false;failedKey=failedKey||'dirty';errorCode=errorCode||LOCAL_SAVE_ERROR||'remove';
    }
  }
  if(!persistDeleted(uid)){
    delOk=false;failedKey=failedKey||'deleted';errorCode=errorCode||LOCAL_SAVE_ERROR||'blocked';
  }
  if(o.version!==undefined&&o.version!==null){
    if(!lsSet(uid,'version',String(verVal))){
      verOk=false;failedKey=failedKey||'version';errorCode=errorCode||LOCAL_SAVE_ERROR||'blocked';
    }
  }
  PERSISTED_DIRTY=dirtyFlag;
  if(snapOk){
    if(o.allowOverwriteCorrupt)LOCAL_CACHE_CORRUPT=false;
    LOCAL_SAFE_SEQ=Math.max(LOCAL_SAFE_SEQ,localChangeSeq);
  }
  const ok=snapOk&&stateOk&&dirtyOk&&delOk&&verOk;
  if(ok){
    LOCAL_SAVE_FAILED=false;
    LOCAL_SAVE_ERROR=null;
    LOCAL_SAVE_RETRY_FAILED=false;
  }else{
    LOCAL_SAVE_FAILED=true;
    if(errorCode)LOCAL_SAVE_ERROR=errorCode;
  }
  return {ok,atomicOk:snapOk,snapOk,failedKey,errorCode,stateOk,dirtyOk,delOk,verOk};
}
function trackDelete(kind,id){
  if(!id||!PENDING_DELETED[kind])return;
  if(!PENDING_DELETED[kind].includes(id))PENDING_DELETED[kind].push(id);
}
function untrackDelete(kind,id){
  if(!id||!PENDING_DELETED[kind])return;
  PENDING_DELETED[kind]=PENDING_DELETED[kind].filter(x=>x!==id);
}
function subtractDeleted(sent){
  ['tasks','blocks','habits','projects','subtasks','reports'].forEach(k=>{
    const s=new Set(sent?.[k]||[]);
    PENDING_DELETED[k]=(PENDING_DELETED[k]||[]).filter(id=>!s.has(id));
  });
}
function loadUserCache(userId){
  resetLocalCoordination();
  DB=seed();
  PENDING_DELETED=emptyDeleted();
  SYNC_VERSION=0;
  LOCAL_CACHE_CORRUPT=false;
  PERSISTED_DIRTY=false;
  localChangeSeq=0;
  SERVER_SYNCED_SEQ=0;
  LOCAL_SAFE_SEQ=0;
  let stateCorrupt=false;
  let delCorrupt=false;
  let snapCorrupt=false;
  let usedSnapshot=false;
  try{
    const snapRaw=lsGet(userId,'snapshot');
    if(snapRaw){
      try{
        const env=snapshotEnvelope(snapRaw);
        if(env){
          DB=ensureShape(env.state);
          if(env.deleted)PENDING_DELETED=cloneDeleted(env.deleted);
          const ev=Number(env.version||0);
          if(Number.isFinite(ev)&&ev>0)SYNC_VERSION=ev;
          const lsSeq=Number(env.localSeq);
          const ssSeq=Number(env.syncedSeq);
          if(Number.isFinite(lsSeq)&&lsSeq>=0)localChangeSeq=lsSeq;
          if(Number.isFinite(ssSeq)&&ssSeq>=0)SERVER_SYNCED_SEQ=ssSeq;
          PERSISTED_DIRTY=Boolean(env.dirty)||hasPendingDeleted()||(localChangeSeq>SERVER_SYNCED_SEQ);
          LOCAL_SAFE_SEQ=localChangeSeq;
          usedSnapshot=true;
        }else{
          snapCorrupt=true;
        }
      }catch(e){snapCorrupt=true;}
    }
    if(!usedSnapshot){
      const raw=lsGet(userId,'state');
      if(raw){
        try{
          const parsed=JSON.parse(raw);
          if(parsed&&parsed.tasks&&parsed.workspaces)DB=ensureShape(parsed);
          else stateCorrupt=true;
        }catch(e){stateCorrupt=true;}
      }
      const delRaw=lsGet(userId,'deleted');
      if(delRaw){
        try{
          const dp=JSON.parse(delRaw);
          PENDING_DELETED=cloneDeleted(dp);
        }catch(e){delCorrupt=true;}
      }
      const ver=Number(lsGet(userId,'version')||0);
      if(Number.isFinite(ver)&&ver>0)SYNC_VERSION=ver;
      const legacyDirty=lsGet(userId,'dirty')==='1';
      if(legacyDirty||hasPendingDeleted()){
        PERSISTED_DIRTY=true;
        localChangeSeq=1;
        SERVER_SYNCED_SEQ=0;
        LOCAL_SAFE_SEQ=1;
      }
    }
  }catch(e){
    stateCorrupt=true;
  }
  LOCAL_RAW=lsGet(userId,'snapshot');
  const loadedEnvelope=snapshotEnvelope(LOCAL_RAW);
  LOCAL_APPLIED=loadedEnvelope?.applied||[];
  LOCAL_SERVER_BASE=loadedEnvelope?snapshotServerBase(loadedEnvelope):(!PERSISTED_DIRTY&&SYNC_VERSION>0?localClone(DB):null);
  rememberLocalView();
  if(!snapCorrupt&&!stateCorrupt&&!delCorrupt&&hasLocalDrafts(userId))reconcileLocalSnapshot(userId);
  if(snapCorrupt||stateCorrupt||delCorrupt){
    LOCAL_CACHE_CORRUPT=true;
    LOCAL_SAVE_FAILED=true;
    LOCAL_SAVE_ERROR='corrupt';
  }
}
function ensureShape(db){
  if(!db||typeof db!=='object')return seed();
  db.settings=Object.assign({},db.settings||{});
  delete db.settings.gcal;
  if(!Array.isArray(db.workspaces)||!db.workspaces.length)db.workspaces=seed().workspaces;
  db.workspaces.forEach(w=>{
    w.color=safeColor(w.color,w.shared?'#B79CFF':'#C6F16D');
    if(!Array.isArray(w.members))w.members=[];
    if(!Array.isArray(w.teams))w.teams=[];
    w.teams.forEach(t=>{
      // Team membership is by user ID end-to-end. Server projections carry
      // IDs in `members` plus a `memberNames` display twin (dropped here;
      // names are derived from w.members by ID at render). Legacy cached
      // name entries convert to IDs only when the name is unique in this
      // workspace; ambiguous names stay raw so the server can warn instead
      // of guessing.
      if(!Array.isArray(t.members))t.members=Array.isArray(t.memberNames)?t.memberNames:[];
      t.members=t.members.map(ref=>{
        if(w.members.some(m=>m.id===ref))return ref;
        const matches=w.members.filter(m=>m.name===ref);
        return matches.length===1?matches[0].id:ref;
      });
      delete t.memberNames;
    });
  });
  ['projects','tasks','blocks','habits','subtasks','reports','taskHistory']
    .forEach(k=>{if(!Array.isArray(db[k]))db[k]=[];});
  db.tasks.forEach(t=>{t.status=taskStatusOf(t);t.done=t.status==='done';});
  db.subtasks.forEach(s=>{s.done=Boolean(s.done);
    if(!Number.isFinite(s.sortOrder))s.sortOrder=0;});
  db.projects.forEach(p=>{p.color=safeColor(p.color,'#A8AFBB');p.archived=Boolean(p.archived);});
  db.habits.forEach((h,i)=>{h.archived=Boolean(h.archived);
    h.weekdays=habitWeekdays(h);
    if(!Number.isFinite(h.sortOrder))h.sortOrder=i;
    if(!Array.isArray(h.history)||h.history.length!==7)h.history=[0,0,0,0,0,0,Number(h.value||0)];});
  return db;
}
let lastSaveSilentPending=false;
function save(opts){
  localChangeSeq+=1;
  lastSaveSilentPending=Boolean(opts&&opts.silentPending);
  const uid=CURRENT_USER?.id,epoch=authEpoch;
  if(!uid){scheduleSync();return;}
  stageLocalMutation(uid);
  // Do not announce durability until compaction has completed.
  if(!LOCAL_SAVE_FAILED)setSync('در حال ذخیره…');
  persistLocalSnapshot(uid,{dirty:true}).then(res=>{
    if(epoch!==authEpoch)return;
    if(!res.ok)noteLocalSaveFailure(res.errorCode);
    scheduleSync();
    refreshLocalView();
  });
}
/* ---- twin-field consistency ----
   Server projections carry both the short field the UI edits (done,
   assignee, project, due, ws, start/end, members) and a long twin
   (status, assigneeId/Name, projectId, dueDate, workspaceId,
   startMin/endMin, memberNames). Local edits keep both in step so the
   pre-sync render is right; the sync payload drops the twins
   (normalizeSyncState) so the edited short field is authoritative and a
   stale twin can never win on the server. status is the exception: it
   travels with done as a consistent pair because in_progress has no
   boolean form. */
function setTaskDone(t,done){
  t.done=!!done;
  t.status=done?'done':'open';
}
function setTaskStatus(t,status,reason){
  t.status=TASK_STATUS_FA[status]?status:'open';
  t.done=t.status==='done';
  if(t.status==='canceled'){
    t.canceledAt=t.canceledAt||Date.now();
    if(reason!==undefined)t.cancelReason=String(reason||'').trim().slice(0,300)||null;
  }else{
    t.cancelReason=null;
    t.canceledAt=null;
  }
}
function syncTaskTwins(t){
  t.status=taskStatusOf(t);
  t.done=t.status==='done';
  if(t.status!=='canceled'){t.cancelReason=null;t.canceledAt=null;}
  t.workspaceId=t.ws;
  t.projectId=t.project||null;
  t.dueDate=t.due||null;
  if(t.assignee==='me'){
    t.assigneeId=CURRENT_USER?.id||t.assigneeId||null;
    t.assigneeName=CURRENT_USER?.displayName||'من';
  }else if(t.assignee==='team'||!t.assignee){
    t.assigneeId=null;
    t.assigneeName=t.assignee||null;
  }else{
    const members=wsById(t.ws).members||[];
    const byId=t.assigneeId?members.find(m=>m.id===t.assigneeId):null;
    if(byId){
      // ID is authoritative; the display name follows it (duplicate
      // display names can never redirect the assignment).
      t.assignee=byId.id===CURRENT_USER?.id?'me':byId.name;
      t.assigneeName=byId.name;
    }else if(t.assigneeId===undefined){
      // Legacy/imported task carrying only a name: resolve if unique.
      const matches=members.filter(m=>m.name===t.assignee);
      t.assigneeId=matches.length===1?matches[0].id:null;
      t.assigneeName=t.assignee;
    }else{
      t.assigneeName=t.assignee;
    }
  }
}
function syncBlockTwins(b){
  b.workspaceId=b.ws;
  b.projectId=b.project||null;
  b.startMin=b.start;
  b.endMin=b.end;
}
/* Strip twin fields from a deep copy of the state before syncing. A short
   field that is entirely absent is first derived from its twin (legacy /
   imported caches); a short field present as null/'' is an intentional
   clear and stays authoritative. Live DB objects are never touched. */
function normalizeSyncState(state){
  const strip=(obj,keys)=>{keys.forEach(k=>delete obj[k]);};
  (state.tasks||[]).forEach(t=>{
    // status + done travel as a consistent pair (in_progress has no
    // boolean form); derived detail twins never go back to the server.
    t.status=taskStatusOf(t);
    t.done=t.status==='done';
    // Assignment travels by user ID: assigneeId + assigneeName
    // ('team' | external name | null); the display-cache `assignee`
    // short field is dropped so a name can never override the ID.
    if(t.assignee==='team'){t.assigneeId=null;t.assigneeName='team';}
    else if(t.assignee==='me'){t.assigneeId=CURRENT_USER?.id||t.assigneeId||null;t.assigneeName=null;}
    else if(t.assigneeId){t.assigneeName=null;}
    else if(t.assignee){
      const members=(state.workspaces||[]).find(w=>w.id===t.ws)?.members||[];
      const matches=members.filter(m=>m.name===t.assignee);
      if(matches.length===1){t.assigneeId=matches[0].id;t.assigneeName=null;}
      else{t.assigneeId=null;t.assigneeName=t.assignee;}
    }else if(t.assigneeName&&t.assigneeName!=='team'){
      t.assigneeId=null;
    }
    if(t.sooner!==undefined)t.sooner=!!t.sooner;
    delete t.assignee;
    if(t.project===undefined&&t.projectId!==undefined)t.project=t.projectId;
    if(t.due===undefined&&t.dueDate!==undefined)t.due=t.dueDate;
    if(t.ws===undefined&&t.workspaceId!==undefined)t.ws=t.workspaceId;
    reminderSyncFields(t);
    strip(t,['projectId','dueDate','workspaceId','subtaskProgress','lastReport']);
  });
  (state.blocks||[]).forEach(b=>{
    if(b.start===undefined&&b.startMin!==undefined)b.start=b.startMin;
    if(b.end===undefined&&b.endMin!==undefined)b.end=b.endMin;
    if(b.project===undefined&&b.projectId!==undefined)b.project=b.projectId;
    if(b.ws===undefined&&b.workspaceId!==undefined)b.ws=b.workspaceId;
    strip(b,['startMin','endMin','projectId','workspaceId']);
  });
  (state.projects||[]).forEach(p=>{
    if(p.ws===undefined&&p.workspaceId!==undefined)p.ws=p.workspaceId;
    strip(p,['workspaceId']);
  });
  const stripTeam=team=>{
    // members are user IDs; legacy name entries pass through for the
    // server's unique-name fallback / ambiguous warning.
    if(!Array.isArray(team.members)&&Array.isArray(team.memberNames))team.members=team.memberNames;
    strip(team,['memberNames']);
  };
  (state.workspaces||[]).forEach(w=>(w.teams||[]).forEach(stripTeam));
  (state.teams||[]).forEach(stripTeam);
  (state.subtasks||[]).forEach(s=>strip(s,['createdByName']));
  (state.reports||[]).forEach(r=>strip(r,['authorName']));
  delete state.taskHistory; // server-owned system events, read-only here
  return state;
}
const ui={
  view:'today', taskTab:'mine', calTab:'week', calMonthOffset:0, calShowDone:true, calMonthGantt:false,
  calDayOffset:0, calWeekOffset:0, room:null, roomDetail:null, roomQuery:'', roomFilter:'all',
  query:'', filters:{ws:'',project:'',status:'',date:'',reminder:'',sort:'due'},
  timeFilter:'all', deadlineFor:null, todayWs:'', todayOdPickId:null, todayQuickFuId:null, tasksPreset:'', tasksGroup:'', tasksDoneExpanded:false, tasksBulkMode:false, tasksBulkIds:[], tasksExpandedSubs:{}, tasksQuickFuId:null, tasksQaDraft:'', tasksQaDupForce:false, calProject:'', calBacklogOpen:false, calMonthSelected:null, reviewWeekOffset:0, reviewWs:'', reviewLogsImportantOnly:false, roomSort:'default', roomProjFilter:'', roomStatusFilter:'all', roomDoneExpanded:false, roomMemberFilter:'', roomQaDraft:'', roomQaProj:'', roomQaDupForce:false, projQuery:'', projWsFilter:'', projArchExpanded:false, habitFilter:'all', habitArchExpanded:false, habitMonthOpen:{}, tdEditingTitle:false, tdEditingNotes:false,
  calVisible:{},
  detailId:null,
  taskId:null, prevView:'today', detailTab:'reports',
  closeWarnTaskId:null, editingSubtaskId:null,
  reportDraft:'', subtaskDraft:'', followUpDraft:'',
  settingsSection:null, settingsQuery:'', inviteWs:''
};
/* Notification settings state (see production section for the logic):
   loading | unsupported | unconfigured | denied | permission | enabled | error */
const NOTIF={status:'loading',busy:false,refreshing:false,stale:true,serverConfigured:null};
/* Google Calendar settings state: loading | unconfigured | disconnected |
   connected | error. Driven only by /calendar/status — no local switch. */
const GCAL={status:'loading',busy:false,stale:true,email:null,lastSyncAt:null,lastError:null,configError:null};
/* Site-owner admin («دعوت به کارنما»): only ever populated for the site
   owner; regular accounts never see the section or call the endpoints. */
const SITE_ADMIN={invitations:null,users:null,backup:null,loading:false,failed:false,stale:true};
/* Connected devices for the settings section (inline list + nav chip). */
const DEVICES={list:null,loading:false,failed:false,stale:true};
const personalWs=()=>DB.workspaces.find(w=>!w.shared)||DB.workspaces[0];
const personalWsId=()=>personalWs()?.id||'personal';
const wsById=id=>DB.workspaces.find(w=>w.id===id)||personalWs();
const projById=id=>DB.projects.find(p=>p.id===id);
const taskById=id=>DB.tasks.find(t=>t.id===id);
// Only resolve an unambiguous legacy client ID against already authorized tasks.
function routeTaskById(id){
  const exact=taskById(id);
  if(exact)return exact;
  if(typeof id!=='string'||!/^id[a-z0-9]{1,16}$/i.test(id))return undefined;
  const matches=DB.tasks.filter(t=>t.id==='v5:task:'+t.ws+':'+encodeURIComponent(id));
  return matches.length===1?matches[0]:undefined;
}
const blockById=id=>DB.blocks.find(b=>b.id===id);
const teamById=(wsId,teamId)=>(wsById(wsId).teams||[]).find(t=>t.id===teamId)||null;
const assigneeLabel=a=>a==='me'?'من':(a==='team'?'کل تیم':a);
/* Duplicate display names are disambiguated wherever a person is picked:
   joined date when known, else a short ID suffix. */
function memberDisplayName(member,members){
  if(!member)return '';
  const dup=(members||[]).filter(m=>m.name===member.name).length>1;
  if(!dup)return member.name;
  if(member.joinedAt){
    const d=new Date(member.joinedAt);
    if(!Number.isNaN(d.getTime()))return member.name+' (عضو از '+d.toLocaleDateString('fa-IR-u-ca-persian')+')';
  }
  return member.name+' (…'+String(member.id||'').slice(-4)+')';
}
function memberById(wsId,id){
  return (wsById(wsId).members||[]).find(m=>m.id===id)||null;
}
/* Picker value for a task's assignee: 'team' or a user ID. */
function assigneeValueOf(t){
  if(t.assignee==='team')return 'team';
  if(t.assigneeId)return t.assigneeId;
  if(t.assignee==='me'||!t.assignee)return CURRENT_USER?.id||'me';
  const matches=(wsById(t.ws).members||[]).filter(m=>m.name===t.assignee);
  return matches.length===1?matches[0].id:t.assignee;
}
/* Apply a picker value ('team' | user ID) to a task object. */
function applyAssigneeValue(t,value){
  if(value==='team'){
    t.assignee='team';t.assigneeId=null;t.assigneeName='team';
  }else if(value&&value===CURRENT_USER?.id){
    t.assignee='me';t.assigneeId=value;t.assigneeName=CURRENT_USER?.displayName||'من';
  }else{
    const m=memberById(t.ws,value);
    t.assignee=m?m.name:value;
    t.assigneeId=m?m.id:null;
    t.assigneeName=t.assignee;
  }
  t.delegated=t.assignee!=='me';
  return t;
}
const inboxTasks=()=>DB.tasks.filter(t=>t.inbox&&!t.done);
/* Canonical Task-centric calendar projection (zero DB.blocks scheduling).
   Returns active scheduled tasks whose execution range covers `date` and
   whose workspace is visible. */
function taskCoversDate(t,date){
  if(!t||!date)return false;
  if(t.planned===date||t.due===date)return true;
  if(t.planned&&t.plannedEnd&&t.planned<=date&&t.plannedEnd>=date)return true;
  return false;
}
function isTodayEligible(t){
  if(!t||t.inbox)return false;
  if(t.assignee==='me')return true;
  // Tasks explicitly assigned to another member do not belong in my Today list.
  if(t.assignee&&t.assignee!=='me')return false;
  // Unassigned shared-workspace task: include when privately planned by me or created/owned by me.
  return Boolean(t.planned)||isTaskCreatorOrOwner(t);
}
function taskIntervalOn(t,date,opts){
  const includeDone=Boolean(opts&&opts.includeDone);
  if(!t||(!includeDone&&isTaskClosed(t))||!Number.isInteger(t.plannedStartMin))return null;
  const start=t.plannedStartMin;
  if(!Number.isInteger(t.plannedEndMin))return null;
  const isSameDay=!t.plannedEnd||t.plannedEnd===t.planned;
  if(isSameDay){
    if(t.plannedEndMin>start)return {start:start,end:t.plannedEndMin,contPrev:false,contNext:false,multiDay:false};
    return null;
  }
  // Multi-day range clipped to `date` with explicit continuation flags
  const s=t.planned===date?start:0;
  const e=t.plannedEnd===date?t.plannedEndMin:1440;
  return e>s?{start:s,end:e,contPrev:Boolean(t.planned&&t.planned<date),contNext:Boolean(t.plannedEnd&&t.plannedEnd>date),multiDay:true}:null;
}
function scheduledTasksOn(date,opts){
  const includeDone=Boolean(opts&&opts.includeDone);
  return DB.tasks
    .filter(t=>!t.inbox&&(includeDone||!isTaskClosed(t))&&ui.calVisible[t.ws]!==false&&Number.isInteger(t.plannedStartMin)
      &&(t.planned===date||(t.planned&&t.plannedEnd&&t.planned<=date&&t.plannedEnd>=date)))
    .sort((a,b)=>a.plannedStartMin-b.plannedStartMin);
}
function blocksOn(){return [];}
/* Half-open [start, end) overlap detection strictly over canonical Tasks
   with explicit execution intervals (adjacent 10:00-11:00 & 11:00-12:00 do NOT overlap). */
function conflictsFor(date){
  const intervals=scheduledTasksOn(date)
    .map(t=>{const iv=taskIntervalOn(t,date);return iv?{id:t.id,start:iv.start,end:iv.end}:null;})
    .filter(Boolean);
  const set=new Set();
  intervals.forEach((a,i)=>intervals.forEach((b,j)=>{
    if(i<j&&a.id!==b.id&&a.start<b.end&&b.start<a.end){set.add(a.id);set.add(b.id);}
  }));
  return set;
}
function toast(msg,undoFn){
  const zone=$('#toastZone');
  const el=document.createElement('div');el.className='toast';el.setAttribute('role','status');
  el.innerHTML='<span class="grow">'+esc(msg)+'</span>'+(undoFn?'<button class="undo" type="button">بازگردانی</button>':'')+'<button class="undo" type="button" aria-label="بستن پیام" style="color:var(--muted)">'+ic('x','sm')+'</button>';
  const btns=el.querySelectorAll('button');
  let gone=false;const kill=()=>{if(!gone){gone=true;el.remove();}};
  if(undoFn)btns[0].addEventListener('click',()=>{undoFn();kill();});
  btns[btns.length-1].addEventListener('click',kill);
  zone.appendChild(el);setTimeout(kill,6000);
}

/* ================= shared components ================= */
const NAV=[
  {id:'today',label:'امروز',icon:'today'},
  {id:'tasks',label:'کارها',icon:'tasks',badge:()=>inboxTasks().length},
  {id:'calendar',label:'تقویم',icon:'cal'},
  {id:'habits',label:'عادت‌ها',icon:'habit'},
  {id:'projects',label:'پروژه‌ها',icon:'proj'},
  {id:'workspaces',label:'فضاها',icon:'room'},
  {id:'review',label:'مرور هفتگی',icon:'review'},
  {id:'report',label:'لاگ سریع روزانه',icon:'review'},
  {id:'settings',label:'تنظیمات',icon:'settings'}
];
function renderNav(){
  const inbox=inboxTasks().length;
  const current=ui.view==='task'?(ui.prevView||'today'):ui.view;
  // Exactly one sidebar highlight: an open workspace highlights its own
  // sidebar entry, not also the «فضاها» nav item. The mobile bottom nav
  // keeps its previous behaviour (bottomActive below).
  const roomActive=current==='workspace'&&DB.workspaces.some(w=>w.id===ui.room);
  const activeView=current==='workspace'?(roomActive?'__room__':'workspaces'):current;
  const bottomActive=current==='workspace'?'workspaces':current;
  const item=n=>'<button type="button" class="nav-item'+(activeView===n.id?' active':'')+'" data-nav="'+n.id+'" '+(activeView===n.id?'aria-current="page"':'')+' title="'+n.label+'">'+ic(n.icon)+'<span>'+n.label+'</span>'+
    (n.badge&&n.badge()?'<span class="badge" aria-label="'+faNum(n.badge())+' کار دریافتی">'+faNum(n.badge())+'</span>':'')+'</button>';
  $('#sideNav').innerHTML=
    '<div class="side-quick">'+
      '<button type="button" class="btn primary side-add" data-action="new-task" title="افزودن کار (n)">'+ic('plus','sm')+'<span>افزودن کار</span></button>'+
      '<button type="button" class="btn mic-btn side-mic" data-action="voice-new" aria-label="ضبط صدا و افزودن کار با گفتار" title="ضبط صدا">'+ic('mic','sm')+'</button>'+
    '</div>'+
    NAV.map(item).join('')+
    '<div class="nav-sec-row"><span class="nav-sec">فضاها</span>'+
      '<button type="button" class="nav-sec-add" data-action="new-workspace" title="فضای کاری جدید" aria-label="فضای کاری جدید">'+ic('plus','sm')+'<span>جدید</span></button></div>'+
    DB.workspaces.map(w=>{
      const open=DB.tasks.filter(t=>t.ws===w.id&&!isTaskClosed(t)).length;
      const active=roomActive&&ui.room===w.id;
      return '<button type="button" class="nav-item side-ws'+(active?' active':'')+'" data-action="room-go" data-id="'+esc(w.id)+'" '+(active?'aria-current="page"':'')+' title="'+esc(w.name)+'">'+
        '<span class="dot" style="background:'+safeColor(w.color)+'"></span><span class="ws-name">'+esc(w.name)+'</span>'+
        (open?'<span class="badge" aria-label="'+faNum(open)+' کار باز">'+faNum(open)+'</span>':'')+'</button>';
    }).join('');
  // Mobile V2: Today, Tasks, central Add, Calendar, More (RTL).
  const main=[NAV[0],NAV[1],null,NAV[2]];
  const moreActive=['habits','projects','workspaces','review','report','settings'].includes(bottomActive);
  const moreOpen=$('#dialogWrap').classList.contains('open')&&$('#dialogBox').classList.contains('mobile-more-dialog');
  $('#bottomNav').innerHTML=main.map(n=>n?
    '<button type="button" class="'+(activeView===n.id?'active':'')+'" data-nav="'+n.id+'" '+(activeView===n.id?'aria-current="page"':'')+'>'+ic(n.icon)+'<span>'+n.label+'</span>'+
    (n.id==='tasks'&&inbox?'<span class="badge" aria-label="'+faNum(inbox)+' کار دریافتی">'+faNum(inbox)+'</span>':'')+'</button>'
    :'<button type="button" class="quick-add" data-action="new-task" aria-label="افزودن کار"><span class="quick-add-icon" aria-hidden="true">'+ic('plus')+'</span><span>افزودن</span></button>'
  ).join('')+'<button type="button" class="'+(moreActive?'active':'')+'" data-action="more" aria-haspopup="dialog" aria-controls="dialogBox" aria-expanded="'+moreOpen+'" '+(moreActive?'aria-current="page"':'')+'>'+ic('dots')+'<span>بیشتر</span></button>';
}
function wsTag(wsId){
  const w=wsById(wsId);
  return '<span class="tag"><span class="dot" style="background:'+safeColor(w.color)+'"></span>'+esc(w.name)+(w.shared?'':' · خصوصی')+'</span>';
}
function checkBtn(t){
  const can=canToggleTaskUI(t);
  return '<button type="button" class="check'+(t.done?' done':'')+'" '+(can?'data-action="toggle-task" data-id="'+esc(t.id)+'"':'disabled title="فقط سازنده، مالک فضا یا مسئول می‌تواند وضعیت را تغییر دهد"')+' role="checkbox" aria-checked="'+Boolean(t.done)+'" aria-label="'+(t.done?'بازگرداندن کار «':'انجام‌شده علامت زدن کار «')+esc(t.title)+'»"><span class="ring">'+ic('check')+'</span></button>';
}
function taskMeta(t,opts){
  opts=opts||{};const bits=[];
  if(wsById(t.ws).shared&&!opts.hideWs)bits.push(wsTag(t.ws));
  const p=projById(t.project);
  if(p&&!opts.hideProject)bits.push('<span class="tag"><span class="dot" style="background:'+safeColor(p.color,'#A8AFBB')+'"></span>'+esc(p.name)+'</span>');
  const tm=t.teamId?teamById(t.ws,t.teamId):null;
  if(tm)bits.push('<span class="m">'+ic('users','sm')+'تیم '+esc(tm.name)+'</span>');
  if(t.from&&t.inbox)bits.push('<span class="m">'+ic('inbox','sm')+'از '+esc(t.from)+'</span>');
  if(t.assignmentStatus==='clarification')bits.push('<span class="tag" style="color:var(--amber);border-color:rgba(242,196,109,.45)">نیازمند شفاف‌سازی</span>');
  if(taskStatusOf(t)==='in_progress')bits.push('<span class="tag" style="color:var(--amber);border-color:rgba(242,196,109,.45)">در حال انجام</span>');
  const subProg=subtaskProgressOf(DB.subtasks,t.id);
  const progTotal=subProg.total||t.subtaskProgress?.total||0;
  if(progTotal)bits.push('<span class="m">'+ic('tasks','sm')+faNum(subProg.total?subProg.done:(t.subtaskProgress?.done||0))+'/'+faNum(progTotal)+'</span>');
  if(opts.showAssignee&&t.assignee&&t.assignee!=='me')bits.push('<span class="m">'+ic('users','sm')+'مسئول: '+esc(assigneeLabel(t.assignee))+'</span>');
  if(t.sooner&&!t.done&&!canToggleSooner(t))bits.push('<span class="tag sooner-tag">'+ic('flag','sm')+'بهتر است زودتر</span>');
  if(t.due){
    const over=!t.done&&offOf(t.due)<0;
    if(!opts.countdown)bits.push('<span class="m'+(over?' overdue':'')+'">'+ic('cal','sm')+'مهلت '+dateLabel(t.due)+(over?' (گذشته)':'')+'</span>');
    if(opts.countdown&&!t.done){
      const cd=deadlineCountdown(t.due,dstr(0));
      bits.push('<span class="tag countdown'+(cd.tone?' '+cd.tone:'')+'">'+(cd.days<=0?'امروز سررسید است':cd.days===1?'۱ روز مانده':faNum(cd.days)+' روز مانده')+'</span>');
    }
  }
  if(opts.age&&!t.done){
    const age=taskAgeDays(t,dstr(0));
    bits.push('<span class="m">'+ic('clock','sm')+(age===0?'امروز ثبت شده':age===1?'۱ روز است اینجاست':faNum(age)+' روز است اینجاست')+'</span>');
  }
  if(t.planned&&(t.planned!==t.due||t.plannedEnd)&&!(opts.hidePlannedToday&&t.planned===dstr(0)&&!t.plannedEnd))bits.push('<span class="m">'+ic('lock','sm')+'برنامهٔ من: '+esc(taskPlanDateText(t))+'</span>');
  if(Number.isInteger(t.plannedStartMin))bits.push('<span class="m">'+ic('clock','sm')+esc(taskPlanTimeText(t))+'</span>');
  if(t.reminder||t.reminderAt)bits.push('<span class="m">'+ic('bell','sm')+'یادآور '+esc(taskReminderText(t))+'</span>');
  const srcTask=readableSourceTask(t);
  if(srcTask)bits.push('<span class="m">از: '+esc(srcTask.title)+'</span>');
  if(t.recurrence)bits.push('<span class="m">'+ic('repeat','sm')+esc(t.recurrence)+'</span>');
  return bits.length?'<div class="task-meta">'+bits.join('')+'</div>':'';
}
/* Who may flip «بهتر است زودتر»: creator / workspace owner / assignee
   (mirrors the server: shared-field editors plus the assignee, like
   status). Read-only members see the flag but get no toggle. */
function canToggleSooner(t){
  if(!t||t.done)return false;
  return isTaskCreatorOrOwner(t)||isTaskAssignee(t);
}
function soonerBtn(t){
  if(!canToggleSooner(t))return '';
  return '<button type="button" class="sooner-btn'+(t.sooner?' on':'')+'" data-action="toggle-sooner" data-id="'+esc(t.id)+'" aria-pressed="'+!!t.sooner+'" aria-label="'+(t.sooner?'برداشتن پرچم «بهتر است زودتر انجام شود» از «':'زدن پرچم «بهتر است زودتر انجام شود» روی «')+esc(t.title)+'»" title="بهتر است زودتر انجام شود">'+ic('flag','sm')+'</button>';
}
function taskRow(t,opts){
  const lastRep=lastReportOf(DB.reports,t.id)||t.lastReport||null;
  const repSnippet=lastRep&&lastRep.body
    ?'<span class="task-report">'+ic('review','sm')+'آخرین گزارش: '+esc(String(lastRep.body).length>90?String(lastRep.body).slice(0,90)+'…':lastRep.body)+'</span>':'';
  const metaHtml=taskMeta(t,opts);
  const metaId='tm-'+esc(t.id);
  const metaWrap=metaHtml?metaHtml.replace('<div class="task-meta">','<div class="task-meta" id="'+metaId+'">'):'';
  const canceled=isTaskCanceled(t);
  return '<div class="task-row'+(t.done?' is-done':'')+(canceled?' is-canceled':'')+'">'+checkBtn(t)+
    '<button type="button" class="task-main" data-action="open-task" data-id="'+esc(t.id)+'" aria-label="جزئیات کار «'+esc(t.title)+'»'+(canceled?' (لغو‌شده)':'')+'"'+(metaHtml?' aria-describedby="'+metaId+'"':'')+'>'+
    '<span class="task-title">'+(canceled?'<span class="cancel-badge" aria-hidden="true">× لغو‌شده</span> ':'')+esc(t.title)+'</span>'+metaWrap+repSnippet+'</button>'+
    '<span class="row-actions">'+soonerBtn(t)+(canToggleTaskUI(t)?'<button type="button" data-action="edit-task" data-id="'+esc(t.id)+'" aria-label="ویرایش «'+esc(t.title)+'»" title="ویرایش">'+ic('edit','sm')+'</button>':'')+
    (isTaskCreatorOrOwner(t)?'<button type="button" data-action="delete-task" data-id="'+esc(t.id)+'" aria-label="حذف «'+esc(t.title)+'»" title="حذف">'+ic('trash','sm')+'</button>':'')+'</span></div>';
}
function emptyState(big,sub,btnLabel,btnAction){
  return '<div class="empty"><div class="big">'+big+'</div><div>'+sub+'</div>'+
    (btnLabel?'<button type="button" class="btn primary sm" data-action="'+btnAction+'">'+ic('plus','sm')+btnLabel+'</button>':'')+'</div>';
}

/* ---- natural-language parsing (backed by core.js Persian schedule parser) ---- */
function parseCapture(text){
  const raw=String(text||'').trim();
  if(!raw)return {date:null,time:null,recurrence:null,title:''};
  if(typeof globalThis.classify==='function'){
    const res=globalThis.classify(raw);
    const date=(res&&res.meta&&res.meta.explicitDate&&res.date)?res.date:null;
    let time=null;
    if(res&&typeof res.time==='string'&&/^\d{2}:\d{2}$/.test(res.time)){
      const [hh,mm]=res.time.split(':').map(Number);
      time=faNum(hh)+':'+faNum(String(mm).padStart(2,'0'));
    }
    let recurrence=null;
    if(res&&res.rep==='هر روز')recurrence='روزانه';
    else if(res&&res.rep==='هر هفته')recurrence='هفتگی';
    let clean=raw;
    if(date||time||recurrence){
      clean=typeof globalThis.titleFrom==='function'?globalThis.titleFrom(raw):raw;
      clean=String(clean||'').replace(/\s+/g,' ').trim()||raw;
    }
    return {date,time,recurrence,title:clean};
  }
  const en=toEn(raw);let date=null,time=null,clean=raw;
  if(/پس‌فردا|پس فردا/.test(raw)){date=dstr(2);clean=clean.replace(/پس‌فردا|پس فردا/,'');}
  else if(/فردا/.test(raw)){date=dstr(1);clean=clean.replace('فردا','');}
  else if(/امروز/.test(raw)){date=dstr(0);clean=clean.replace('امروز','');}
  const m=en.match(/ساعت\s*(\d{1,2})(?:[:٫.](\d{2}))?/);
  if(m){const h=+m[1],mm=m[2]?+m[2]:0;if(h>=0&&h<=23){time=faNum(h)+':'+faNum(String(mm).padStart(2,'0'));clean=clean.replace(/ساعت\s*[۰-۹0-9]{1,2}(?:[:٫.][۰-۹0-9]{2})?/,'');}}
  return {date,time,recurrence:null,title:clean.replace(/\s+/g,' ').trim()};
}
window.__karnamaV5Parse=parseCapture;
/* ---- compact header actions ---- */
function headActions(){
  return '<div class="head-actions">'+
    '<button type="button" class="btn mic-btn" data-action="voice-new" aria-label="ضبط صدا و افزودن کار با گفتار">'+ic('mic','sm')+'ضبط صدا</button>'+
    '<button type="button" class="btn primary" data-action="new-task">'+ic('plus','sm')+'افزودن کار</button></div>';
}

/* A task on the calendar: dashed/accented chip, done tasks are muted,
   overlap badge shown when execution intervals overlap. */
function calTaskChip(t,date){
  const conf=conflictsFor(date);
  const hasConf=conf.has(t.id);
  const inPlan=t.planned===date||(t.planned&&t.plannedEnd&&t.planned<=date&&t.plannedEnd>=date);
  const kind=t.due===date&&inPlan?'مهلت و برنامهٔ من'
    :t.due===date?'مهلت':'برنامهٔ من';
  const timeText=(inPlan&&Number.isInteger(t.plannedStartMin))
    ?timeLabel(t.plannedStartMin)+(Number.isInteger(t.plannedEndMin)?'–'+timeLabel(t.plannedEndMin):''):'';
  const timeAria=timeText?' · '+timeText:'';
  const timeSpan=timeText?'<span class="cal-time" dir="ltr">'+timeText+'</span>':'';
  const canceled=isTaskCanceled(t);
  return '<button type="button" class="cal-task'+(t.done?' done':'')+(canceled?' canceled':'')+(hasConf?' conf':'')+'" data-action="open-task" data-id="'+esc(t.id)+'" title="'+esc(t.title)+(timeAria)+'" aria-label="کار «'+esc(t.title)+'»، '+kind+timeAria+(t.done?'، انجام‌شده':'')+(canceled?'، لغو‌شده':'')+(hasConf?'، دارای تداخل':'')+'">'+
    '<span class="dot" style="background:'+safeColor(wsById(t.ws).color)+'"></span>'+
    '<span class="ct">'+(t.done?ic('check','sm'):canceled?'× ':'')+esc(t.title)+(canceled?' <span class="cancel-badge">لغو</span>':'')+(hasConf?' <span class="conflict-tag">'+ic('alert','sm')+'تداخل</span>':'')+'</span>'+
    '<span class="cm">'+timeSpan+'<span>'+kind+'</span></span></button>';
}
function calProjectMatch(t){return !ui.calProject||t.project===ui.calProject;}
function calScheduledMinutesOn(date,includeDone){
  const ts=scheduledTasksOn(date,{includeDone:Boolean(includeDone)}).filter(t=>ui.calVisible[t.ws]!==false&&calProjectMatch(t));
  let total=0;
  for(const t of ts){
    const iv=taskIntervalOn(t,date,{includeDone:Boolean(includeDone)});
    if(iv&&iv.end>iv.start)total+=iv.end-iv.start;
  }
  return total;
}
function calFindEarliestFreeSlot(date,taskId,durationMin){
  const dur=Math.max(15,Math.min(480,durationMin||60));
  const others=scheduledTasksOn(date).filter(t=>t.id!==taskId&&!isTaskClosed(t))
    .map(t=>taskIntervalOn(t,date)).filter(iv=>iv&&iv.end>iv.start)
    .sort((a,b)=>a.start-b.start);
  let cursor=8*60;
  for(const iv of others){
    if(iv.start-cursor>=dur)return {start:cursor,end:cursor+dur};
    cursor=Math.max(cursor,iv.end);
  }
  if(22*60-cursor>=dur)return {start:cursor,end:cursor+dur};
  return null;
}
function openCalQuickPopover(taskId,date){
  const t=taskById(taskId);if(!t)return;
  const conf=conflictsFor(date).has(t.id);
  const timed=Number.isInteger(t.plannedStartMin);
  const st=taskStatusOf(t);
  const nextStLbl=st==='open'?'در حال انجام':st==='in_progress'?'انجام شد':'بازگردانی';
  const dur=timed&&Number.isInteger(t.plannedEndMin)?(t.plannedEndMin-t.plannedStartMin):60;
  const freeSlot=conf&&timed?calFindEarliestFreeSlot(date,t.id,dur):null;
  openDialog(closeX+'<h2>مدیریت سریع در تقویم</h2>'+
    '<p class="small muted"><b>'+esc(t.title)+'</b></p>'+
    '<div class="dn-row-tools" style="margin:12px 0;flex-wrap:wrap">'+
      '<button type="button" class="btn ghost sm" data-action="cal-q-move" data-id="'+esc(t.id)+'" data-date="'+esc(isoAddDays(date,-1))+'">−۱ روز</button>'+
      '<button type="button" class="btn ghost sm" data-action="cal-q-move" data-id="'+esc(t.id)+'" data-date="'+esc(isoAddDays(date,1))+'">+۱ روز</button>'+
      (timed?'<button type="button" class="btn ghost sm" data-action="cal-q-dur" data-id="'+esc(t.id)+'" data-d="-30">−۳۰ دقیقه</button>'+
             '<button type="button" class="btn ghost sm" data-action="cal-q-dur" data-id="'+esc(t.id)+'" data-d="30">+۳۰ دقیقه</button>':'')+
      (canToggleTaskUI(t)?'<button type="button" class="btn primary sm" data-action="cal-q-status" data-id="'+esc(t.id)+'">'+nextStLbl+'</button>':'')+
    '</div>'+
    (freeSlot?'<div style="margin:8px 0"><button type="button" class="btn ghost sm" data-action="cal-q-resolve" data-id="'+esc(t.id)+'" data-date="'+esc(date)+'" data-start="'+freeSlot.start+'" data-end="'+freeSlot.end+'">جابه‌جایی به اولین بازهٔ آزاد ('+timeLabel(freeSlot.start)+'–'+timeLabel(freeSlot.end)+')</button></div>':'')+
    '<div class="dialog-actions"><button type="button" class="btn ghost" data-action="open-task" data-id="'+esc(t.id)+'">بازکردن جزئیات</button>'+
    '<button type="button" class="btn ghost" data-action="close-dialog">بستن</button></div>');
}
function calTaskChipWrapped(t,date){
  return '<div class="cal-chip-wrap">'+calTaskChip(t,date)+
    '<button type="button" class="cal-chip-qbtn" data-action="cal-quick-open" data-id="'+esc(t.id)+'" data-date="'+esc(date)+'" aria-label="اقدامات سریع '+esc(t.title)+'">⋮</button></div>';
}
function calTasksHTML(date){
  const ts=tasksForDate(DB.tasks,date,ui.calVisible).filter(t=>(ui.calShowDone!==false||!t.done)&&calProjectMatch(t));
  if(!ts.length)return '';
  return '<div class="cal-tasks" aria-label="کارهای این روز">'+
    ts.map(t=>calTaskChip(t,date)).join('')+'</div>';
}

/* ---- agenda (canonical scheduled Tasks + free gaps + real time axis) ---- */
function agendaHTML(date,opts){
  opts=opts||{};
  const conf=conflictsFor(date);
  const showDone=ui.calShowDone!==false;
  const allTimed=scheduledTasksOn(date,{includeDone:true});
  const timed=showDone?allTimed:allTimed.filter(t=>!t.done);
  const tasksHTML=opts.tasks?calTasksHTML(date):'';
  const DAY_START=8*60,DAY_END=22*60;
  const gapRow=(from,to)=>{
    if(to-from<30)return '';
    return '<div class="ag-row"><div class="ag-time"><span class="t">'+timeLabel(from)+' – '+timeLabel(to)+'</span></div>'+
      '<div class="ag-rail"><span class="node"></span><span class="line"></span></div>'+
      '<div class="ag-body"><button type="button" class="free-gap" data-action="new-task-slot" data-date="'+date+'" data-start="'+from+'" data-end="'+Math.min(to,from+120)+'" aria-label="افزودن کار در بازهٔ '+timeLabel(from)+' تا '+timeLabel(to)+'">'+ic('plus','sm')+'<span class="free-gap-label"><b>آزاد</b><span class="free-gap-dur" dir="auto">'+durLabel(to-from)+'</span></span><span style="margin-inline-start:auto;color:var(--lime);font-weight:700">افزودن کار در این بازه</span></button></div></div>';
  };
  if(!timed.length){
    const emptyAxis=[
      [8*60,12*60],
      [12*60,16*60],
      [16*60,20*60],
      [20*60,22*60]
    ].map(([s,e])=>gapRow(s,e)).join('');
    const hiddenDone=allTimed.filter(t=>t.done).length;
    const note=hiddenDone
      ?'<div class="agenda-empty-note" role="status">'+faNum(hiddenDone)+' کار انجام‌شدهٔ زمان‌بندی‌شده پنهان است. برای مشاهده، «نمایش انجام‌شده‌ها» را فعال کنید.</div>'
      :'<div class="agenda-empty-note" role="status">برای این روز کار زمان‌بندی‌شده‌ای ثبت نشده؛ می‌توانید از بازه‌های آزاد زیر کار ساعت‌دار اضافه کنید.</div>';
    return tasksHTML+note+'<div class="agenda agenda-empty-axis" aria-label="محور زمانی آزاد">'+emptyAxis+'</div>';
  }
  let rows='',cursor=DAY_START;
  timed.forEach(t=>{
    const iv=taskIntervalOn(t,date,{includeDone:true});
    const start=iv?iv.start:t.plannedStartMin;
    if(iv&&start>cursor)rows+=gapRow(cursor,Math.min(start,DAY_END));
    if(iv)cursor=Math.max(cursor,iv.end);
    const w=wsById(t.ws);
    const p=projById(t.project);
    const tColor=t.done?'var(--faint)':safeColor((p&&p.color)||w.color,'#A8AFBB');
    const timeCol=iv
      ?(iv.multiDay
        ?(iv.contPrev&&iv.contNext?'<span class="t">کل روز</span><br>چندروزه'
          :iv.contNext?'<span class="t">از '+timeLabel(iv.start)+'</span><br>ادامه تا روز بعد'
          :'<span class="t">تا '+timeLabel(iv.end)+'</span><br>ادامه از روز قبل')
        :'<span class="t">'+timeLabel(iv.start)+' – '+timeLabel(iv.end)+'</span><br>'+durLabel(iv.end-iv.start))
      :'<span class="t">ساعت '+timeLabel(start)+'</span>';
    const contBit=(iv&&iv.multiDay)?'<span>'+esc(taskPlanDateText(t))+(iv.contPrev&&iv.contNext?' · ادامه از روز قبل و تا روز بعد':iv.contNext?' · ادامه تا روز بعد':' · ادامه از روز قبل')+'</span>':'';
    const showConf=!t.done&&conf.has(t.id);
    const cardInner='<span class="bt">'+(t.done?ic('check','sm'):'')+esc(t.title)+(showConf?'<span class="conflict-tag">'+ic('alert','sm')+'تداخل</span>':'')+'</span>'+
      '<span class="bm"><span>'+esc(w.name)+(w.shared?' · مشترک':' · خصوصی')+'</span>'+contBit+(t.done?'<span>انجام‌شده</span>':'')+(p?'<span>'+ic('folder','sm')+' پروژهٔ '+esc(p.name)+'</span>':'')+(t.recurrence?'<span>'+esc(t.recurrence)+'</span>':'')+'</span>';
    const isNowRow=date===dstr(0)&&iv&&NOW_MIN>=iv.start&&NOW_MIN<iv.end;
    rows+='<div class="ag-row'+(t.done?' is-done':'')+(isNowRow?' is-now':'')+'"><div class="ag-time">'+timeCol+'</div>'+
      '<div class="ag-rail"><span class="node" style="border-color:'+tColor+'"></span><span class="line"></span></div>'+
      '<div class="ag-body"><button type="button" class="block-card'+(t.done?' is-done':'')+'" style="border-inline-start-color:'+tColor+'" data-action="open-task" data-id="'+esc(t.id)+'" aria-label="کار «'+esc(t.title)+'»'+(t.done?'، انجام‌شده':'')+'">'+cardInner+'</button></div></div>';
  });
  if(cursor<DAY_END)rows+=gapRow(cursor,DAY_END);
  let busy=0,mergedEnd=-1,doneCount=0,activeCount=0;
  timed.forEach(t=>{
    if(t.done){doneCount++;return;}
    activeCount++;
    const iv=taskIntervalOn(t,date);if(!iv)return;
    const s=Math.max(iv.start,mergedEnd);if(iv.end>s)busy+=iv.end-s;mergedEnd=Math.max(mergedEnd,iv.end);
  });
  const summary=activeCount
    ?(busy?durLabel(busy)+' کار زمان‌بندی‌شده در امروز.':'کار ساعت‌دار برای امروز ثبت شده است.')+(doneCount?' ('+faNum(doneCount)+' انجام‌شده)':'')
    :faNum(doneCount)+' کار انجام‌شده در برنامهٔ زمانی امروز ثبت شده است.';
  return tasksHTML+'<div class="agenda">'+rows+'</div>'+
    '<p class="small muted" style="margin-top:4px">'+summary+(conf.size?' <span style="color:var(--danger);font-weight:700">تداخل زمانی بین کارها وجود دارد.</span>':'')+'</p>';
}

/* ---- habit row ---- */
function habitControls(h,compact){
  if(h.type==='bool'){
    return '<button type="button" class="btn '+(h.value?'primary':'ghost')+' sm" data-action="habit-toggle" data-id="'+esc(h.id)+'" aria-pressed="'+!!h.value+'">'+(h.value?ic('check','sm')+'انجام شد':'ثبت انجام')+'</button>';
  }
  const step=h.type==='duration'?5:1;
  return '<div class="stepper" role="group" aria-label="ثبت پیشرفت '+esc(h.name)+'">'+
    '<button type="button" data-action="habit-step" data-id="'+esc(h.id)+'" data-d="'+(-step)+'" aria-label="کم کردن '+esc(h.name)+'">−</button>'+
    '<input type="number" min="0" value="'+Number(h.value||0)+'" data-habit-input="'+esc(h.id)+'" aria-label="مقدار امروز '+esc(h.name)+' به '+esc(h.unit)+'">'+
    '<button type="button" data-action="habit-step" data-id="'+esc(h.id)+'" data-d="'+step+'" aria-label="زیاد کردن '+esc(h.name)+'">+</button></div>';
}
function habitScheduledStreak(h,todayIso){
  const hist=Array.isArray(h.history)?h.history:[];
  let streak=0;
  for(let i=6;i>=0;i--){
    const dIso=isoAddDays(todayIso,i-6);
    if(!habitDueOn(h,dIso))continue;
    const val=Number(hist[i]||0);
    const done=h.type==='bool'?val>0:val>=(Number(h.target)||1);
    if(done)streak++;
    else if(i===6)continue; // today not yet done doesn't break streak
    else break;
  }
  return streak;
}
function habitQuickStepsHTML(h){
  if(h.type==='bool'||!habitDueOn(h,dstr(0)))return '';
  const target=Math.max(1,Number(h.target)||1);
  if(h.type==='duration'){
    return '<div class="habit-quick-steps">'+
      '<button type="button" class="btn ghost sm" data-action="habit-step" data-id="'+esc(h.id)+'" data-d="15">+۱۵</button>'+
      '<button type="button" class="btn ghost sm" data-action="habit-step" data-id="'+esc(h.id)+'" data-d="30">+۳۰</button>'+
      '<button type="button" class="btn ghost sm" data-action="habit-complete" data-id="'+esc(h.id)+'">تکمیل هدف</button>'+
    '</div>';
  }
  return '<div class="habit-quick-steps">'+
    '<button type="button" class="btn ghost sm" data-action="habit-step" data-id="'+esc(h.id)+'" data-d="1">+۱</button>'+
    '<button type="button" class="btn ghost sm" data-action="habit-step" data-id="'+esc(h.id)+'" data-d="2">+۲</button>'+
    '<button type="button" class="btn ghost sm" data-action="habit-complete" data-id="'+esc(h.id)+'">تکمیل هدف</button>'+
  '</div>';
}
function habitMonthGridHTML(h,todayIso){
  const hist=Array.isArray(h.history)?h.history:[];
  const cells=[];
  for(let off=-27;off<=0;off++){
    const dIso=isoAddDays(todayIso,off);
    const offDay=!habitDueOn(h,dIso);
    const hIdx=6+off;
    const val=hIdx>=0&&hIdx<hist.length?Number(hist[hIdx]||0):0;
    const done=h.type==='bool'?val>0:val>=(Number(h.target)||1);
    const dayNum=faNum(jalaliParts(dIso).d);
    cells.push('<span class="habit-month-cell'+(offDay?' off':done?' on':'')+'" title="'+esc(dateLabel(dIso))+'">'+dayNum+'</span>');
  }
  return '<div class="habit-month-grid" aria-label="تاریخچه ۲۸ روزه">'+cells.join('')+'</div>';
}
function habitRow(h,full){
  const todayIso=dstr(0);
  const pct=h.type==='bool'?(h.value?100:0):Math.min(100,Math.round(h.value/(h.target||1)*100));
  const done=h.type==='bool'?!!h.value:h.value>=h.target;
  const streak=habitScheduledStreak(h,todayIso);
  const monthOpen=Boolean(ui.habitMonthOpen&&ui.habitMonthOpen[h.id]);
  let hist='';
  if(full){
    const labels=habitHistoryLabels(dstr(0));
    hist='<div class="hist" aria-label="تاریخچهٔ هفت روز گذشته؛ برای اصلاح هر روز روی آن بزنید">'+(h.history||[0,0,0,0,0,0,0]).map((v,i)=>{
      const dateIso=isoAddDays(todayIso,i-6);
      const off=!habitDueOn(h,dateIso);
      const inner=h.type==='bool'
        ?'<span class="hdot'+(v?' on':'')+'"></span>'
        :'<span class="bar" title="'+faNum(v)+' '+esc(h.unit)+'"><i style="height:'+Math.min(100,Math.round(v/(h.target||1)*100))+'%"></i></span>';
      return '<button type="button" class="d" '+(off?'disabled title="روز برنامهٔ این عادت نیست؛ ثبت نمی‌شود"':'data-action="habit-day" data-id="'+esc(h.id)+'" data-i="'+i+'"')+' '
        +'aria-label="اصلاح '+esc(h.name)+' در روز '+labels[i]+(off?' (روز برنامه نیست)':'')+'" '
        +'style="background:none;border:0;cursor:'+(off?'default':'pointer')+';opacity:'+(off?'.35':'1')+'">'+inner+labels[i]+'</button>';
    }).join('')+'</div>';
  }
  return '<div class="habit-row"><div class="habit-top">'+
    '<span class="habit-name">'+esc(h.name)+'</span>'+
    (h.type!=='bool'?'<span class="habit-val"><b>'+faNum(h.value)+'</b> از '+faNum(h.target)+' '+esc(h.unit)+'</span>':'<span class="habit-val">'+(h.value?'امروز انجام شد':'هنوز ثبت نشده')+'</span>')+
    (habitDueOn(h,todayIso)?habitControls(h):'<span class="week-note">امروز روز این عادت نیست</span>')+
    (full?'<div class="habit-mgmt">'+
      '<button type="button" class="icon-btn" data-action="habit-move" data-id="'+esc(h.id)+'" data-d="-1" aria-label="بالا بردن «'+esc(h.name)+'»" title="بالا">↑</button>'+
      '<button type="button" class="icon-btn" data-action="habit-move" data-id="'+esc(h.id)+'" data-d="1" aria-label="پایین بردن «'+esc(h.name)+'»" title="پایین">↓</button>'+
      '<button type="button" class="icon-btn" data-action="edit-habit" data-id="'+esc(h.id)+'" aria-label="ویرایش عادت «'+esc(h.name)+'»" title="ویرایش">'+ic('edit','sm')+'</button>'+
      '<button type="button" class="icon-btn" data-action="archive-habit" data-id="'+esc(h.id)+'" aria-label="آرشیو عادت «'+esc(h.name)+'»" title="آرشیو">'+ic('archive','sm')+'</button>'+
      '<button type="button" class="icon-btn" data-action="delete-habit" data-id="'+esc(h.id)+'" aria-label="حذف عادت «'+esc(h.name)+'»" title="حذف">'+ic('trash','sm')+'</button>'+
    '</div>':'')+
    '</div>'+
    (full?habitQuickStepsHTML(h):'')+
    '<div class="progress" role="progressbar" aria-valuenow="'+pct+'" aria-valuemin="0" aria-valuemax="100" aria-label="پیشرفت امروز '+esc(h.name)+'"><i style="width:'+pct+'%"></i></div>'+
    '<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">'+
      '<span class="week-note">هدف هفتگی: <b>'+faNum(habitWeeklyProgress(h,todayIso).done)+' از '+faNum(habitWeeklyProgress(h,todayIso).target)+' روز</b></span>'+
      '<span class="week-note">تداوم برنامه: <b>'+faNum(streak)+' روز</b></span>'+
      (h.reminder?'<span class="week-note">'+ic('bell','sm')+' یادآور ساعت '+esc(faNum(String(h.reminder).match(/\d{1,2}:\d{2}/)?.[0]||h.reminder))+'</span>':'')+
      (full?'<button type="button" class="btn ghost sm" data-action="habit-month-toggle" data-id="'+esc(h.id)+'" aria-expanded="'+String(monthOpen)+'">تاریخچهٔ ماه</button>':'')+
    '</div>'+
    hist+(full&&monthOpen?habitMonthGridHTML(h,todayIso):'')+'</div>';
}

/* ================= views ================= */
/* ---- Today UX helpers (UT-01..UT-12, zero schema changes) ---- */
function todayFocusKey(){return 'karnama.today-focus.v1:'+String(CURRENT_USER?.id||'local');}
function todayFocusLoad(date){
  try{
    const m=JSON.parse(localStorage.getItem(todayFocusKey())||'{}');
    return Array.isArray(m?.[date])?m[date].slice(0,3):[];
  }catch{return [];}
}
function todayFocusSave(date,ids){
  try{
    const m=JSON.parse(localStorage.getItem(todayFocusKey())||'{}');
    const obj=m&&typeof m==='object'&&!Array.isArray(m)?m:{};
    obj[date]=Array.isArray(ids)?ids.slice(0,3):[];
    localStorage.setItem(todayFocusKey(),JSON.stringify(obj));
  }catch{}
}
function todayCollapseKey(){return 'karnama.today-collapse.v1:'+String(CURRENT_USER?.id||'local');}
function todayCollapseMap(){
  try{
    const m=JSON.parse(localStorage.getItem(todayCollapseKey())||'{}');
    return m&&typeof m==='object'&&!Array.isArray(m)?m:{};
  }catch{return {};}
}
function todayIsCollapsed(sec){return Boolean(todayCollapseMap()[sec]);}
function todayToggleCollapse(sec){
  const m=todayCollapseMap();m[sec]=!m[sec];
  try{localStorage.setItem(todayCollapseKey(),JSON.stringify(m));}catch{}
}
function openTodaySlotPicker(date,start,end){
  const unsched=DB.tasks.filter(t=>isTodayEligible(t)&&!isTaskClosed(t)&&taskCoversDate(t,date)&&!Number.isInteger(t.plannedStartMin)&&(!ui.todayWs||t.ws===ui.todayWs));
  if(!unsched.length){
    openTaskForm(null,ui.todayWs||null,{planned:date,plannedStartMin:start,plannedEndMin:end});
    return;
  }
  const itemsHTML=unsched.slice(0,12).map(t=>
    '<button type="button" class="sheet-item" data-action="today-assign-slot" data-id="'+esc(t.id)+'" data-date="'+esc(date)+'" data-start="'+start+'" data-end="'+end+'">'+
    ic('clock','sm')+'<span>'+esc(t.title)+'</span></button>'
  ).join('');
  openDialog(closeX+'<h2>انتخاب کار برای بازهٔ '+timeLabel(start)+' – '+timeLabel(end)+'</h2>'+
    '<p class="small muted">یک کار بدون ساعت از امروز را در این بازه قرار دهید یا کار جدید بسازید.</p>'+
    '<div style="margin:10px 0">'+itemsHTML+'</div>'+
    '<div class="dialog-actions">'+
      '<button type="button" class="btn primary" data-action="today-slot-new" data-date="'+esc(date)+'" data-start="'+start+'" data-end="'+end+'">ساخت کار جدید در این بازه</button>'+
      '<button type="button" class="btn ghost" data-action="close-dialog">انصراف</button>'+
    '</div>');
}
function openEndOfDayWrapup(){
  const today=dstr(0);
  const wsFilter=t=>!ui.todayWs||t.ws===ui.todayWs;
  const todays=DB.tasks.filter(t=>isTodayEligible(t)&&taskCoversDate(t,today)&&!isTaskCanceled(t)&&wsFilter(t));
  const doneCount=todays.filter(t=>t.done).length;
  const openTasks=todays.filter(t=>!isTaskClosed(t));
  const dueHabits=DB.habits.filter(h=>!h.archived&&habitDueOn(h,today));
  const doneHabits=dueHabits.filter(h=>Number(h.value)>=Math.max(1,Number(h.target)||1)).length;
  const logCount=(typeof dnLoadCache==='function'?dnLoadCache():[]).filter(e=>e&&e.noteDate===today).length;
  openDialog(closeX+'<h2>جمع‌بندی پایان روز</h2>'+
    '<div class="dn-row-tools" style="margin:10px 0;gap:12px">'+
      '<span class="tag">انجام‌شده: '+faNum(doneCount)+'</span>'+
      '<span class="tag">باز مانده: '+faNum(openTasks.length)+'</span>'+
      '<span class="tag">عادت‌ها: '+faNum(doneHabits)+' / '+faNum(dueHabits.length)+'</span>'+
      '<span class="tag">لاگ‌های امروز: '+faNum(logCount)+'</span>'+
    '</div>'+
    (openTasks.length
      ?'<p class="small muted">'+faNum(openTasks.length)+' کار باز امروز به فردا منتقل شود؟ (فقط برنامهٔ خصوصی شما تغییر می‌کند.)</p>'+
       '<div class="dialog-actions"><button type="button" class="btn primary" id="eod-move-btn">انتقال بازهای امروز به فردا</button><button type="button" class="btn ghost" data-action="close-dialog">بستن</button></div>'
      :'<p class="small muted">همهٔ کارهای امروز تمام شده است!</p><div class="dialog-actions"><button type="button" class="btn primary" data-action="close-dialog">بستن</button></div>'));
  $('#eod-move-btn')?.addEventListener('click',()=>{
    const tmr=dstr(1);
    openTasks.forEach(t=>{t.planned=tmr;t.updatedAt=Date.now();syncTaskTwins(t);});
    save();closeDialog();render();
    toast(faNum(openTasks.length)+' کار به فردا منتقل شد.');
  });
}
function todayQuickTaskTools(t,isOverdue,today,focusIds){
  const pinned=focusIds.includes(t.id);
  const st=taskStatusOf(t);
  const stLbl=st==='open'?'شروع کار':st==='in_progress'?'انجام شد':'بازگردانی';
  const odTools=isOverdue
    ?'<button type="button" class="btn ghost sm" data-action="od-move" data-id="'+esc(t.id)+'" data-date="'+today+'">امروز</button>'+
     '<button type="button" class="btn ghost sm" data-action="od-move" data-id="'+esc(t.id)+'" data-date="'+dstr(1)+'">فردا</button>'+
     '<button type="button" class="btn ghost sm" data-action="od-pick-date" data-id="'+esc(t.id)+'">تغییر تاریخ</button>'+
     '<button type="button" class="btn ghost sm" data-action="cancel-task-dialog" data-id="'+esc(t.id)+'">لغو</button>'
    :'';
  const odPicker=(isOverdue&&ui.todayOdPickId===t.id)
    ?'<div class="dn-row-tools" style="padding:6px 0"><div style="min-width:150px">'+kDatePicker('od-date-'+esc(t.id),today,'',{label:'تاریخ جدید'})+'</div>'+
     '<button type="button" class="btn primary sm" data-action="od-pick-confirm" data-id="'+esc(t.id)+'">ثبت</button>'+
     '<button type="button" class="btn ghost sm" data-action="od-pick-cancel">انصراف</button></div>'
    :'';
  const fuForm=(ui.todayQuickFuId===t.id)
    ?'<div class="dn-row-tools" style="padding:6px 0"><input type="text" id="today-fu-input" maxlength="500" placeholder="عنوان کار پیرو…" style="flex:1 1 160px;min-width:0;padding:6px 10px;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);min-height:40px">'+
     '<button type="button" class="btn primary sm" data-action="today-fu-save" data-id="'+esc(t.id)+'">افزودن</button>'+
     '<button type="button" class="btn ghost sm" data-action="today-fu-cancel">انصراف</button></div>'
    :'';
  return '<div class="today-row-tools">'+
    odTools+
    '<button type="button" class="btn ghost sm" data-action="today-pin" data-id="'+esc(t.id)+'" aria-pressed="'+String(pinned)+'">'+(pinned?'★ در تمرکز':'☆ تمرکز')+'</button>'+
    '<button type="button" class="btn ghost sm" data-action="today-cycle-status" data-id="'+esc(t.id)+'">'+stLbl+'</button>'+
    '<button type="button" class="btn ghost sm" data-action="today-quick-fu" data-id="'+esc(t.id)+'">+ کار پیرو</button>'+
  '</div>'+odPicker+fuForm;
}
function viewToday(){
  const today=dstr(0);
  ui.todayWs='';
  const wsMatch=()=>true;
  const timedToday=scheduledTasksOn(today).filter(wsMatch);
  const current=timedToday.find(t=>{const iv=taskIntervalOn(t,today);return iv&&NOW_MIN>=iv.start&&NOW_MIN<iv.end;});
  const next=timedToday.find(t=>t.plannedStartMin>NOW_MIN);
  const conf=conflictsFor(today);
  const curIv=current?taskIntervalOn(current,today):null;
  const nowHTML='<section class="now-bar" aria-label="وضعیت اکنون و بعدی">'+
    '<span class="now-lab">اکنون '+timeLabel(NOW_MIN)+'</span>'+
    '<span class="now-val">'+(current&&curIv?esc(current.title)+' <span class="now-sub">تا '+timeLabel(curIv.end)+'</span>':'بازهٔ آزاد'+(next?' <span class="now-sub">تا '+timeLabel(next.plannedStartMin)+'</span>':''))+'</span>'+
    (next?'<span class="now-sep" aria-hidden="true">·</span><span class="now-lab">بعدی '+timeLabel(next.plannedStartMin)+'</span><span class="now-val">'+esc(next.title)+(conf.has(next.id)?' <span style="color:var(--danger);font-weight:800">تداخل</span>':'')+'</span>':'')+
    '<button type="button" class="btn ghost sm" data-action="today-jump-now" style="margin-inline-start:auto">رفتن به الان</button>'+
    '</section>';
  // UT-07: Quick interstitial log capture from Today
  const quickLogHTML='<form id="today-log-form" class="today-qlog" aria-label="ثبت سریع لاگ">'+
    '<input type="text" id="today-log-input" maxlength="2000" placeholder="لاگ سریع همین لحظه ('+esc(dnNowTime())+')…" aria-label="متن لاگ سریع">'+
    '<button type="button" class="btn ghost sm" data-action="dictate" data-target="today-log-input" aria-label="ضبط صدا برای لاگ سریع" title="ضبط صدا">'+ic('mic','sm')+'</button>'+
    '<button type="submit" class="btn primary sm">ثبت لاگ</button>'+
  '</form>';
  // UT-04: Today's active due habits strip
  const dueHabits=DB.habits.filter(h=>!h.archived&&habitDueOn(h,today));
  const habitsHTML=dueHabits.length
    ?'<section class="today-habits-sec" aria-label="عادت‌های امروز"><div class="sec-head"><h2 class="sec">'+ic('habit')+'عادت‌های امروز</h2></div>'+
      '<div class="card" style="padding:10px 14px"><div class="today-habits">'+
      dueHabits.map(h=>{
        const isBool=!h.type||h.type==='bool';
        const target=Math.max(1,Number(h.target)||1);
        const val=Number(h.value)||0;
        const done=val>=target;
        if(isBool){
          return '<button type="button" class="today-habit-chip'+(done?' done':'')+'" data-action="habit-toggle" data-id="'+esc(h.id)+'" aria-pressed="'+String(done)+'">'+
            (done?ic('check','sm'):'')+'<span>'+esc(h.name)+'</span></button>';
        }
        return '<div class="today-habit-chip'+(done?' done':'')+'"><span>'+esc(h.name)+' ('+faNum(val)+'/'+faNum(target)+')</span>'+
          '<button type="button" class="btn ghost sm" data-action="habit-step" data-id="'+esc(h.id)+'" data-d="1" aria-label="افزایش '+esc(h.name)+'">+</button></div>';
      }).join('')+
      '</div></div></section>'
    :'';
  const focusIds=todayFocusLoad(today);
  const inProgress=DB.tasks.filter(t=>isTodayEligible(t)&&taskStatusOf(t)==='in_progress');
  const inProgressFiltered=inProgress.filter(wsMatch);
  const inProgressIds=new Set(inProgressFiltered.map(t=>t.id));
  const inProgressHTML=inProgressFiltered.length?'<section aria-label="در حال انجام"><div class="sec-head"><h2 class="sec">'+ic('clock')+'در حال انجام <span class="tag">'+faNum(inProgressFiltered.length)+'</span></h2>'+
    '<button type="button" class="more" data-action="go-in-progress">همهٔ در حال انجام</button></div>'+
    '<div class="card" style="padding:8px 14px">'+inProgressFiltered.map(t=>taskRow(t,{hidePlannedToday:true})+todayQuickTaskTools(t,false,today,focusIds)).join('')+'</div></section>':'';
  const todays=DB.tasks.filter(t=>isTodayEligible(t)&&taskCoversDate(t,today));
  const todaysFiltered=todays.filter(wsMatch);
  const open=todaysFiltered.filter(t=>!isTaskClosed(t)&&!inProgressIds.has(t.id)),done=todaysFiltered.filter(t=>t.done);
  const overdue=overdueTasks(DB.tasks,today).filter(t=>!inProgressIds.has(t.id)&&wsMatch(t));
  // UT-01: Top 3 Daily Focus card
  const focusTasks=focusIds.map(fid=>DB.tasks.find(t=>t.id===fid&&!isTaskClosed(t)&&wsMatch(t))).filter(Boolean);
  const focusHTML=focusTasks.length
    ?'<section class="today-focus-card" aria-label="تمرکز اصلی امروز"><div class="sec-head" style="margin-bottom:4px"><h2 class="sec">★ تمرکز اصلی امروز <span class="tag">'+faNum(focusTasks.length)+'/۳</span></h2></div>'+
      focusTasks.map(t=>'<div class="today-focus-item"><button type="button" class="review-title" data-action="open-task" data-id="'+esc(t.id)+'">'+esc(t.title)+'</button>'+
        '<button type="button" class="btn ghost sm" data-action="today-pin" data-id="'+esc(t.id)+'">حذف از تمرکز</button></div>').join('')+
    '</section>'
    :'';
  const overdueHTML=overdue.length?'<section aria-label="کارهای عقب‌افتاده"><div class="sec-head"><h2 class="sec">'+ic('alert')+'عقب‌افتاده <span class="tag">'+faNum(overdue.length)+'</span></h2>'+
    '</div>'+
    '<div class="card" style="padding:8px 14px">'+overdue.map(t=>taskRow(t,{hidePlannedToday:true})+todayQuickTaskTools(t,true,today,focusIds)).join('')+'</div></section>':'';
  const shownIds=new Set([...todays,...overdue,...inProgress].map(t=>t.id));
  const nearDue=nearDeadlineTasks(DB.tasks,today,shownIds).filter(wsMatch);
  const nearCol=todayIsCollapsed('near');
  const nearDueHTML=nearDue.length?'<section aria-label="سررسید نزدیک">'+
    '<button type="button" class="today-collapse-btn" data-action="today-collapse" data-sec="near" aria-expanded="'+String(!nearCol)+'"><span>'+ic('cal','sm')+' سررسید نزدیک ('+faNum(nearDue.length)+')</span><span>'+(nearCol?'+':'−')+'</span></button>'+
    (nearCol?'':'<div class="card" style="padding:8px 14px"><div style="display:flex;justify-content:flex-end;margin-bottom:4px"><button type="button" class="more" data-action="go-deadline">همهٔ سررسیدهای نزدیک در کارها</button></div>'+nearDue.map(t=>taskRow(t,{countdown:true})).join('')+'</div>')+'</section>':'';
  const ifTime=ifTimeTasks(DB.tasks,today).filter(t=>!inProgressIds.has(t.id)&&wsMatch(t));
  const ifCol=todayIsCollapsed('iftime');
  const ifTimeHTML=ifTime.length?'<section aria-label="اگر وقت شد">'+
    '<button type="button" class="today-collapse-btn" data-action="today-collapse" data-sec="iftime" aria-expanded="'+String(!ifCol)+'"><span>'+ic('flag','sm')+' اگر وقت شد ('+faNum(ifTime.length)+')</span><span>'+(ifCol?'+':'−')+'</span></button>'+
    (ifCol?'':'<div class="card" style="padding:8px 14px">'+(ifTime.length>3?'<div style="display:flex;justify-content:flex-end;margin-bottom:4px"><button type="button" class="more" data-action="go-iftime">همهٔ «اگر وقت شد» در کارها</button></div>':'')+ifTime.slice(0,3).map(t=>taskRow(t)).join('')+'</div>')+'</section>':'';
  const doneCol=todayIsCollapsed('done');
  const doneHTML=done.length
    ?'<button type="button" class="today-collapse-btn" data-action="today-collapse" data-sec="done" aria-expanded="'+String(!doneCol)+'"><span>انجام‌شده ('+faNum(done.length)+')</span><span>'+(doneCol?'+':'−')+'</span></button>'+
     (doneCol?'':done.map(t=>taskRow(t,{hidePlannedToday:true})).join(''))
    :'';
  const inbox=inboxTasks();
  const triage=inbox.length?'<section class="triage" aria-label="کارهای دریافتی نیازمند تصمیم"><div class="sec-head"><h2 class="sec">'+ic('inbox')+'دریافتی‌های جدید <span class="tag">'+faNum(inbox.length)+'</span></h2>'+
    '<button type="button" class="more" data-action="go-inbox">همهٔ دریافتی‌ها</button></div>'+
    inbox.slice(0,2).map(t=>'<div style="padding:8px 0;border-top:1px solid var(--border)"><div class="from">از '+esc(t.from||'')+' · '+esc(wsById(t.ws).name)+((t.teamId&&teamById(t.ws,t.teamId))?' · تیم '+esc(teamById(t.ws,t.teamId).name):'')+(t.due?' · مهلت '+dateLabel(t.due):'')+'</div>'+
      '<button type="button" class="review-title" style="font-size:16px" data-action="open-task" data-id="'+esc(t.id)+'">'+esc(t.title)+'</button>'+(t.notes?'<div class="small muted">'+esc(t.notes)+'</div>':'')+
      '<div class="triage-actions"><button type="button" class="btn primary sm" data-action="accept-task" data-id="'+esc(t.id)+'">'+ic('check','sm')+'پذیرش و افزودن به کارهای من</button>'+
      '<button type="button" class="btn ghost sm" data-action="return-task" data-id="'+esc(t.id)+'">بازگرداندن برای شفاف‌سازی</button></div></div>').join('')+'</section>':'';
  const timedDoneToday=scheduledTasksOn(today,{includeDone:true}).filter(wsMatch).some(t=>isTaskClosed(t));
  // The calendar workspace toggles also filter Today's agenda
  // (scheduledTasksOn). Say so on Today, with a one-tap reset, instead
  // of silently showing a partial day.
  const hiddenWs=DB.workspaces.filter(w=>ui.calVisible[w.id]===false);
  const hiddenWsHTML=hiddenWs.length
    ?'<div class="privacy-note" role="note">'+ic('alert','sm')+
      '<span>در برنامهٔ زمانی امروز، '+(hiddenWs.length===1?'فضای «'+esc(hiddenWs[0].name)+'» پنهان است':faNum(hiddenWs.length)+' فضا پنهان‌اند')+' (فیلتر تقویم)؛ کارهای زمان‌دار آن در این برنامه دیده نمی‌شوند.</span>'+
      '<button type="button" class="btn ghost sm" data-action="cal-show-all">نمایش همهٔ فضاها</button></div>'
    :'';
  const doneToggleToday=timedDoneToday?'<button type="button" class="ws-toggle" data-action="cal-toggle-done" aria-pressed="'+(ui.calShowDone!==false)+'" style="min-height:32px;padding:3px 10px;font-size:12px">انجام‌شده‌ها</button>':'';
  return '<div class="page-head"><div><h1>'+fullLabel(BASE)+'</h1><div class="sub">'+faNum(open.length)+' کار باز برای امروز'+(inProgress.length?' · '+faNum(inProgress.length)+' در حال انجام':'')+(overdue.length?' · '+faNum(overdue.length)+' عقب‌افتاده':'')+'</div></div>'+
    '<button type="button" class="btn ghost sm" data-action="today-wrapup" style="min-height:44px">جمع‌بندی پایان روز</button></div>'+
    nowHTML+quickLogHTML+
    '<div class="today-grid"><section id="today-agenda" aria-label="برنامهٔ زمانی امروز"><div class="sec-head"><h2 class="sec">'+ic('clock')+'برنامهٔ زمانی امروز</h2>'+
    '<div style="display:flex;gap:8px;align-items:center">'+doneToggleToday+'<button type="button" class="more" data-action="new-task-slot" data-date="'+today+'">+ کار جدید</button></div></div>'+hiddenWsHTML+agendaHTML(today)+'</section>'+
    '<div class="col-stack">'+
      focusHTML+triage+habitsHTML+inProgressHTML+overdueHTML+
      '<section aria-label="کارهای امروز"><div class="sec-head"><h2 class="sec">'+ic('tasks')+'کارهای امروز</h2></div>'+
      '<div class="card" style="padding:8px 14px">'+
      ((open.length||done.length)?open.map(t=>taskRow(t,{hidePlannedToday:true})+todayQuickTaskTools(t,false,today,focusIds)).join('')+doneHTML
        :emptyState('کاری برای امروز برنامه‌ریزی نشده','با دکمهٔ «افزودن کار» یا ضبط صدا، اولین کار امروز را اضافه کنید.','افزودن کار','new-task'))+
      '</div></section>'+
      nearDueHTML+ifTimeHTML+
    '</div></div>';
}

/* Phase 2.1 (U09): Non-destructive Persian/Arabic/digit/ZWNJ search folding */
function normSearchFa(s){
  return String(s||'')
    .replace(/[\u064A\u0649\u06CC]/g,'\u06CC')
    .replace(/[\u0643\u06A9]/g,'\u06A9')
    .replace(/[\u06F0-\u06F9]/g,d=>String(d.charCodeAt(0)-0x06F0))
    .replace(/[\u0660-\u0669]/g,d=>String(d.charCodeAt(0)-0x0660))
    .replace(/[\u064B-\u065F\u0670\u0640]/g,'')
    .replace(/\u200C/g,' ')
    .replace(/\s+/g,' ')
    .trim()
    .toLowerCase();
}
/* Today «همه» destinations: the preset recomputes exactly the set the
   Today section shows (same eligibility + dedup), so landing in Tasks
   never shows a different set. Returns null for non-exact presets. */
function exactPresetIds(preset){
  const today=dstr(0);
  if(preset==='near-deadline'||preset==='iftime'||preset==='in-progress'){
    const inProgress=DB.tasks.filter(t=>isTodayEligible(t)&&taskStatusOf(t)==='in_progress');
    if(preset==='in-progress')return new Set(inProgress.map(t=>t.id));
    if(preset==='iftime'){
      const ipIds=new Set(inProgress.map(t=>t.id));
      return new Set(ifTimeTasks(DB.tasks,today).filter(t=>!ipIds.has(t.id)).map(t=>t.id));
    }
    const todays=DB.tasks.filter(t=>isTodayEligible(t)&&taskCoversDate(t,today));
    const shownIds=new Set([...todays,...overdueTasks(DB.tasks,today),...inProgress].map(t=>t.id));
    return new Set(nearDeadlineTasks(DB.tasks,today,shownIds).map(t=>t.id));
  }
  if(preset==='inbox-open')return new Set(inboxTasks().map(t=>t.id));
  return null;
}
const EXACT_PRESET_LABELS={'near-deadline':'سررسید نزدیک (همهٔ بخش امروز)','iftime':'اگر وقت شد','in-progress':'در حال انجام','inbox-open':'دریافتی‌های جدید'};
function resetTaskFilters(){
  ui.query='';ui.filters={ws:'',project:'',status:'',date:'',reminder:'',sort:'due'};
  ui.timeFilter='all';ui.tasksPreset='';ui.deadlineFor=null;
}
function filteredTasks(){
  const f=ui.filters;
  const qNorm=normSearchFa(ui.query);
  const exactIds=exactPresetIds(ui.tasksPreset);
  let list=DB.tasks.filter(t=>{
    if(exactIds&&!exactIds.has(t.id))return false;
    if(ui.taskTab==='mine'&&!(t.assignee==='me'&&!t.inbox))return false;
    if(ui.taskTab==='inbox'&&!t.inbox)return false;
    if(ui.taskTab==='delegated'&&!t.delegated)return false;
    if(qNorm&&!normSearchFa(t.title+' '+(t.notes||'')).includes(qNorm))return false;
    if(f.ws&&t.ws!==f.ws)return false;
    if(f.project&&t.project!==f.project)return false;
    if(f.status==='unfinished'&&isTaskClosed(t))return false;
    if(f.status==='open'&&taskStatusOf(t)!=='open')return false;
    if(f.status==='in_progress'&&taskStatusOf(t)!=='in_progress')return false;
    if(f.status==='done'&&!t.done)return false;
    if(f.status==='canceled'&&!isTaskCanceled(t))return false;
    if(f.date==='today'&&!(t.due===dstr(0)||t.planned===dstr(0)))return false;
    if(f.date==='week'){
      const pOff=t.planned?offOf(t.planned):null;
      const dOff=t.due?offOf(t.due):null;
      const inWin=x=>x!==null&&x>=0&&x<=6;
      if(!inWin(pOff)&&!inWin(dOff))return false;
    }
    if(f.date==='overdue'&&!(t.due&&offOf(t.due)<0&&!isTaskClosed(t)))return false;
    if(f.date==='none'&&(t.due||t.planned))return false;
    if(ui.timeFilter==='timeless'&&!isTimelessTask(t))return false;
    if(ui.timeFilter==='deadline'&&!isDeadlineOnlyTask(t))return false;
    if(ui.timeFilter==='has_planned'&&!t.planned)return false;
    if(ui.timeFilter==='has_time'&&!Number.isInteger(t.plannedStartMin))return false;
    if(ui.timeFilter==='has_due'&&!t.due)return false;
    if(f.reminder==='yes'&&!(t.reminder||t.reminderAt))return false;
    if(f.reminder==='no'&&(t.reminder||t.reminderAt))return false;
    if(ui.tasksPreset==='overdue'&&!(t.due&&offOf(t.due)<0&&!isTaskClosed(t)))return false;
    if(ui.tasksPreset==='sooner'&&(!t.sooner||(f.status!=='canceled'&&isTaskCanceled(t))))return false;
    if(ui.tasksPreset==='noproject'&&(t.project||(f.status!=='canceled'&&isTaskCanceled(t))))return false;
    return true;
  });
  const key=t=>t.due||t.planned||'9999';
  const closedRank=t=>t.done?1:isTaskCanceled(t)?2:0;
  if(ui.timeFilter==='timeless'&&f.sort==='due'){
    // «بدون زمان»: flagged first, then oldest first (closed sink last).
    list.sort((a,b)=>(closedRank(a)-closedRank(b))||(!!b.sooner-!!a.sooner)||byCreatedAsc(a,b));
  }
  else if(f.sort==='due')list.sort((a,b)=>(closedRank(a)-closedRank(b))||key(a).localeCompare(key(b)));
  if(f.sort==='title')list.sort((a,b)=>(closedRank(a)-closedRank(b))||a.title.localeCompare(b.title,'fa'));
  if(f.sort==='ws')list.sort((a,b)=>(closedRank(a)-closedRank(b))||wsById(a.ws).name.localeCompare(wsById(b.ws).name,'fa'));
  return list;
}
function activeFilterChips(){
  const f=ui.filters,chips=[];
  const add=(k,label)=>chips.push('<span class="fchip">'+esc(label)+'<button type="button" data-action="clear-filter" data-k="'+k+'" aria-label="حذف فیلتر '+esc(label)+'">'+ic('x','sm')+'</button></span>');
  if(f.ws)add('ws','فضا: '+wsById(f.ws).name);
  if(f.project&&projById(f.project))add('project','پروژه: '+projById(f.project).name);
  if(f.status)add('status',{unfinished:'ناتمام (باز و در حال انجام)',open:'فقط باز',in_progress:'در حال انجام',done:'فقط بسته',canceled:'لغو‌شده'}[f.status]||f.status);
  if(f.date)add('date',{today:'امروز',week:'هفت روز آینده',overdue:'گذشته از مهلت',none:'بدون تاریخ'}[f.date]);
  if(f.reminder)add('reminder',f.reminder==='yes'?'دارای یادآور':'بدون یادآور');
  if(f.sort!=='due')add('sort','مرتب‌سازی: '+(f.sort==='title'?'عنوان':'فضای کاری'));
  if(ui.tasksPreset)add('preset',EXACT_PRESET_LABELS[ui.tasksPreset]||{overdue:'عقب‌افتاده‌ها',sooner:'فقط فوری (زودتر)',noproject:'بدون پروژه'}[ui.tasksPreset]||ui.tasksPreset);
  if(!chips.length)return '';
  return '<div class="filter-chips" aria-label="فیلترهای فعال">'+chips.join('')+'<button type="button" class="clear-all" data-action="clear-filters">پاک کردن همه</button></div>';
}
/* One-tap scheduling for a timeless task: private plan today / end of
   this week (Friday), or a real deadline. «امروز»/«این هفته» only set
   the viewer's private planned date — on a shared task nobody else
   sees it. Setting a deadline edits the shared field, so it is offered
   only to the creator / workspace owner. */
function timelessActionsHTML(t){
  if(t.done)return '';
  const eow=endOfWeekIso(dstr(0));
  let h='<div class="timeless-actions">'+
    '<button type="button" class="btn ghost sm" data-action="plan-today" data-id="'+esc(t.id)+'">امروز</button>'+
    '<button type="button" class="btn ghost sm" data-action="plan-week" data-id="'+esc(t.id)+'" aria-label="برنامه‌ریزی خصوصی تا پایان این هفته، جمعه '+esc(dateLabel(eow))+'">این هفته (تا جمعه)</button>';
  if(isTaskCreatorOrOwner(t)){
    h+=ui.deadlineFor===t.id
      ?'<span class="deadline-inline"><label class="f" for="dl-'+esc(t.id)+'-day" style="margin:0">سررسید</label>'+
        kDatePicker('dl-'+esc(t.id),dstr(7))+
        '<button type="button" class="btn primary sm" data-action="set-deadline" data-id="'+esc(t.id)+'">ثبت سررسید</button>'+
        '<button type="button" class="btn ghost sm" data-action="set-deadline-cancel">انصراف</button></span>'
      :'<button type="button" class="btn ghost sm" data-action="set-deadline-open" data-id="'+esc(t.id)+'">سررسید بگذار</button>';
  }
  return h+'</div>';
}
/* ---- Tasks UX helpers (UK-01..UK-10, zero schema changes) ---- */
function tasksGroupKey(){return 'karnama.tasks-group.v1:'+String(CURRENT_USER?.id||'local');}
function tasksGetGroup(){
  if(ui.tasksGroup)return ui.tasksGroup;
  try{const v=localStorage.getItem(tasksGroupKey());if(v==='time'||v==='ws'||v==='none')return v;}catch{}
  return 'none';
}
function tasksSetGroup(g){
  ui.tasksGroup=g;
  try{localStorage.setItem(tasksGroupKey(),g);}catch{}
}
function tasksBulkSelectedSet(){return new Set(Array.isArray(ui.tasksBulkIds)?ui.tasksBulkIds:[]);}
function tasksTimeBucket(t,today){
  if(t.due&&offOf(t.due)<0&&!t.done)return 'overdue';
  if(t.planned===today||t.due===today)return 'today';
  const ref=t.planned||t.due;
  if(ref){
    const o=offOf(ref);
    if(o>=1&&o<=6)return 'week';
    if(o>6)return 'future';
  }
  return 'none';
}
function tasksDelegatedBucket(t){
  if(t.done)return 'done';
  if(t.assignmentStatus==='pending'||t.assignmentStatus==='clarification')return 'pending';
  if(taskStatusOf(t)==='in_progress')return 'in_progress';
  return 'planned';
}
function tasksRowExtraHTML(t,rowOpts){
  const subs=subtasksOf(DB.subtasks,t.id);
  const subDone=subs.filter(x=>x.done).length;
  const subExp=Boolean(ui.tasksExpandedSubs&&ui.tasksExpandedSubs[t.id]);
  const focusIds=todayFocusLoad(dstr(0));
  const pinned=focusIds.includes(t.id);
  const isIp=taskStatusOf(t)==='in_progress';
  const subBadge=subs.length
    ?'<button type="button" class="btn ghost sm" data-action="tasks-sub-toggle" data-id="'+esc(t.id)+'" aria-expanded="'+String(subExp)+'">زیرکار '+faNum(subDone)+'/'+faNum(subs.length)+'</button>'
    :'';
  const subPanel=(subs.length&&subExp)
    ?'<div class="tasks-sub-list">'+subs.map(st=>
        '<label class="tasks-sub-item'+(st.done?' done':'')+'"><input type="checkbox" data-action="tasks-sub-check" data-id="'+esc(st.id)+'"'+(st.done?' checked':'')+'><span>'+esc(st.title)+'</span></label>'
      ).join('')+'</div>'
    :'';
  const quickTools=!t.done
    ?'<div class="today-row-tools" style="padding:0 12px 8px">'+
       '<button type="button" class="btn ghost sm" data-action="plan-today" data-id="'+esc(t.id)+'">امروز</button>'+
       '<button type="button" class="btn ghost sm" data-action="tasks-toggle-ip" data-id="'+esc(t.id)+'" aria-pressed="'+String(isIp)+'">'+(isIp?'در حال انجام ✓':'در حال انجام')+'</button>'+
       '<button type="button" class="btn ghost sm" data-action="today-pin" data-id="'+esc(t.id)+'" aria-pressed="'+String(pinned)+'">'+(pinned?'★ تمرکز':'☆ تمرکز')+'</button>'+
       '<button type="button" class="btn ghost sm" data-action="tasks-quick-fu" data-id="'+esc(t.id)+'">+ کار پیرو</button>'+
       subBadge+
     '</div>'+
     (ui.tasksQuickFuId===t.id
       ?'<div class="dn-row-tools" style="padding:0 12px 8px"><input type="text" id="tasks-fu-input" maxlength="500" placeholder="عنوان کار پیرو…" style="flex:1 1 160px;min-width:0;padding:6px 10px;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);min-height:40px">'+
        '<button type="button" class="btn primary sm" data-action="tasks-fu-save" data-id="'+esc(t.id)+'">افزودن</button>'+
        '<button type="button" class="btn ghost sm" data-action="tasks-fu-cancel">انصراف</button></div>'
       :'')
    :(subBadge?'<div class="today-row-tools" style="padding:0 12px 8px">'+subBadge+'</div>':'');
  const baseRow=ui.timeFilter==='timeless'&&!t.done
    ?'<div class="timeless-item">'+taskRow(t,rowOpts)+timelessActionsHTML(t)+'</div>'
    :taskRow(t,rowOpts);
  const inner=baseRow+quickTools+subPanel;
  if(ui.tasksBulkMode){
    const sel=tasksBulkSelectedSet().has(t.id);
    return '<div class="tasks-bulk-row"><input type="checkbox" class="tasks-bulk-cb" data-action="tasks-bulk-check" data-id="'+esc(t.id)+'"'+(sel?' checked':'')+' aria-label="انتخاب '+esc(t.title)+'"><div style="flex:1;min-width:0">'+inner+'</div></div>';
  }
  return inner;
}
function tasksBulkBarHTML(){
  if(!ui.tasksBulkMode)return '';
  const ids=Array.isArray(ui.tasksBulkIds)?ui.tasksBulkIds:[];
  const wsOpts='<option value="">انتقال به فضا…</option>'+
    DB.workspaces.map(w=>'<option value="'+esc(w.id)+'">'+esc(w.name)+'</option>').join('');
  return '<div class="tasks-bulk-bar" role="region" aria-label="عملیات گروهی">'+
    '<b>'+faNum(ids.length)+' مورد انتخاب شده</b>'+
    '<button type="button" class="btn ghost sm" data-action="bulk-plan" data-when="today"'+(ids.length?'':' disabled')+'>امروز</button>'+
    '<button type="button" class="btn ghost sm" data-action="bulk-plan" data-when="tomorrow"'+(ids.length?'':' disabled')+'>فردا</button>'+
    '<button type="button" class="btn ghost sm" data-action="bulk-plan" data-when="week"'+(ids.length?'':' disabled')+'>این هفته</button>'+
    '<select id="bulk-move-ws" aria-label="انتقال به فضای کاری"'+(ids.length?'':' disabled')+'>'+wsOpts+'</select>'+
    '<button type="button" class="btn ghost sm" data-action="bulk-status" data-status="in_progress"'+(ids.length?'':' disabled')+'>در حال انجام</button>'+
    '<button type="button" class="btn primary sm" data-action="bulk-status" data-status="done"'+(ids.length?'':' disabled')+'>انجام شد</button>'+
    '<button type="button" class="btn ghost sm" data-action="tasks-bulk-clear" style="margin-inline-start:auto">لغو انتخاب</button>'+
  '</div>';
}
function viewTasks(){
  const inbox=inboxTasks().length;
  const delegated=DB.tasks.filter(t=>t.delegated&&!isTaskClosed(t)).length;
  const mine=DB.tasks.filter(t=>t.assignee==='me'&&!t.inbox&&!isTaskClosed(t)).length;
  const allOpen=DB.tasks.filter(t=>!isTaskClosed(t)).length;
  const list=filteredTasks();
  const activeCount=Object.entries(ui.filters).filter(([k,v])=>v&&!(k==='sort'&&v==='due')).length;
  const group=tasksGetGroup();
  const today=dstr(0);
  // UK-01: Workspace & inline project chips
  const wsChips='<div class="tasks-chips-scroll" role="group" aria-label="فیلتر سریع فضای کاری">'+
    '<button type="button" class="today-ws-chip'+(!ui.filters.ws?' active':'')+'" data-action="tasks-ws" data-ws="">همهٔ فضاها</button>'+
    DB.workspaces.map(w=>'<button type="button" class="today-ws-chip'+(ui.filters.ws===w.id?' active':'')+'" data-action="tasks-ws" data-ws="'+esc(w.id)+'">'+esc(w.name)+'</button>').join('')+
  '</div>';
  const activeWsProjs=ui.filters.ws?DB.projects.filter(pr=>!pr.archived&&pr.ws===ui.filters.ws):[];
  const projChips=activeWsProjs.length
    ?'<div class="tasks-chips-scroll" role="group" aria-label="فیلتر سریع پروژه">'+
       '<button type="button" class="today-ws-chip'+(!ui.filters.project?' active':'')+'" data-action="tasks-proj" data-proj="">همهٔ پروژه‌ها</button>'+
       activeWsProjs.map(pr=>'<button type="button" class="today-ws-chip'+(ui.filters.project===pr.id?' active':'')+'" data-action="tasks-proj" data-proj="'+esc(pr.id)+'">'+esc(pr.name)+'</button>').join('')+
     '</div>'
    :'';
  // UK-07: Quick preset chips + UK-02 grouping + UK-04 bulk mode toggle
  const presetChips='<div class="tasks-chips-scroll" role="group" aria-label="پیش‌تنظیم‌های فیلتر">'+
    '<button type="button" class="today-ws-chip'+(ui.tasksPreset==='overdue'?' active':'')+'" data-action="tasks-preset" data-preset="overdue" aria-pressed="'+String(ui.tasksPreset==='overdue')+'">عقب‌افتاده‌ها</button>'+
    '<button type="button" class="today-ws-chip'+(ui.tasksPreset==='sooner'?' active':'')+'" data-action="tasks-preset" data-preset="sooner" aria-pressed="'+String(ui.tasksPreset==='sooner')+'">فقط فوری (زودتر)</button>'+
    '<button type="button" class="today-ws-chip'+(ui.tasksPreset==='noproject'?' active':'')+'" data-action="tasks-preset" data-preset="noproject" aria-pressed="'+String(ui.tasksPreset==='noproject')+'">بدون پروژه</button>'+
    '<select id="task-group-sel" aria-label="گروه‌بندی کارها" style="margin-inline-start:auto;min-height:36px;padding:4px 8px;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text)">'+
      '<option value="none"'+(group==='none'?' selected':'')+'>بدون گروه</option>'+
      '<option value="time"'+(group==='time'?' selected':'')+'>بر اساس زمان</option>'+
      '<option value="ws"'+(group==='ws'?' selected':'')+'>بر اساس فضا و پروژه</option>'+
    '</select>'+
    '<button type="button" class="btn ghost sm" data-action="tasks-bulk-toggle" aria-pressed="'+String(ui.tasksBulkMode)+'">'+(ui.tasksBulkMode?'بستن انتخاب چندتایی':'انتخاب چندتایی')+'</button>'+
  '</div>';
  // UK-03: Contextual Quick Add with duplicate check
  const qaWs=ui.filters.ws||personalWsId();
  const qaDraft=String(ui.tasksQaDraft||'');
  const qaDups=qaDraft.trim()?findPossibleDuplicates({title:qaDraft,ws:qaWs,project:ui.filters.project||'',planned:null,plannedStartMin:null},DB.tasks,null):[];
  const qaDupHTML=(qaDups.length&&!ui.tasksQaDupForce)
    ?'<div class="dup-warn" role="status" aria-live="polite" style="margin-bottom:8px">'+
       '<div class="dup-warn-head">کار مشابه یا تکراری موجود است: '+esc(qaDups[0].task.title)+'</div>'+
       '<div class="dup-warn-actions">'+
         '<button type="button" class="btn ghost sm" data-action="open-task" data-id="'+esc(qaDups[0].task.id)+'">مشاهده کار موجود</button>'+
         '<button type="button" class="btn ghost sm" data-action="tasks-qa-force">ثبت به‌عنوان کار جدید</button>'+
       '</div></div>'
    :'';
  const quickAddHTML='<form id="tasks-quick-add" class="tasks-qa" aria-label="افزودن سریع کار">'+
    '<input type="text" id="tasks-qa-input" maxlength="500" placeholder="افزودن سریع کار در این نما…" value="'+esc(qaDraft)+'" aria-label="عنوان کار جدید">'+
    '<button type="button" class="btn ghost sm" data-action="dictate" data-target="tasks-qa-input" aria-label="ضبط صدا برای کار جدید" title="ضبط صدا">'+ic('mic','sm')+'</button>'+
    '<button type="submit" class="btn primary sm">افزودن</button>'+
  '</form>'+qaDupHTML;

  let body;
  if(!list.length){
    const hasFilter=Boolean(ui.query||activeCount||ui.timeFilter!=='all'||ui.tasksPreset);
    body='<div class="list-card">'+(hasFilter
      ?'<div class="empty"><div class="big">نتیجه‌ای مطابق فیلتر یا جست‌وجو نیست</div><div>فیلترها یا عبارت جست‌وجو را پاک کنید تا همهٔ کارهای این بخش دیده شوند.</div><button type="button" class="btn primary sm" data-action="clear-filters">پاک کردن فیلترها</button></div>'
      :ui.taskTab==='inbox'
      ?emptyState('صندوق دریافتی خالی است','کارهایی که دیگران به شما واگذار کنند اینجا می‌آیند تا بپذیرید یا برای شفاف‌سازی برگردانید.','','')
      :ui.timeFilter==='timeless'
        ?emptyState('کار بدون زمانی نیست','هر کار بازی که نه تاریخ برنامه داشته باشد نه سررسید، اینجا می‌آید تا گم نشود.','','')
        :ui.timeFilter==='deadline'
          ?emptyState('کار فقط‌سررسیدداری نیست','کارهایی که فقط مهلت دارند و برایشان روزی برنامه‌ریزی نکرده‌اید اینجا دیده می‌شوند.','','')
          :emptyState('کاری با این شرایط پیدا نشد','فیلترها را تغییر دهید یا کار تازه‌ای ثبت کنید.','افزودن کار','new-task'))+'</div>';
  }else if(ui.taskTab==='inbox'){
    body='<div class="list-card">'+list.map(t=>'<div style="padding:6px 0;border-bottom:1px solid var(--border)">'+taskRow(t)+
      '<div class="triage-actions" style="padding:0 50px 10px"><button type="button" class="btn primary sm" data-action="accept-task" data-id="'+esc(t.id)+'">'+ic('check','sm')+'پذیرش</button>'+
      '<button type="button" class="btn ghost sm" data-action="return-task" data-id="'+esc(t.id)+'">بازگرداندن برای شفاف‌سازی</button></div></div>').join('')+'</div>';
  }else{
    const rowOpts={showAssignee:ui.taskTab==='delegated'||ui.taskTab==='all',age:ui.timeFilter==='timeless',countdown:ui.timeFilter==='deadline'||ui.tasksPreset==='near-deadline'};
    const open=list.filter(t=>!isTaskClosed(t)),done=list.filter(t=>t.done),canceled=list.filter(t=>isTaskCanceled(t));
    let openHTML='';
    if(ui.taskTab==='delegated'){
      // UK-09: Delegated tab status grouping
      const buckets=[['pending','منتظر پذیرش'],['in_progress','در حال انجام'],['planned','برنامه‌ریزی‌شده']];
      openHTML=buckets.map(([k,lbl])=>{
        const items=open.filter(t=>tasksDelegatedBucket(t)===k);
        return items.length?'<div class="tasks-group-head"><span>'+lbl+'</span><span>'+faNum(items.length)+'</span></div>'+items.map(t=>tasksRowExtraHTML(t,rowOpts)).join(''):'';
      }).join('');
    }else if(group==='time'){
      const buckets=[['overdue','عقب‌افتاده'],['today','امروز'],['week','این هفته'],['future','آینده'],['none','بدون تاریخ']];
      openHTML=buckets.map(([k,lbl])=>{
        const items=open.filter(t=>tasksTimeBucket(t,today)===k);
        return items.length?'<div class="tasks-group-head"><span>'+lbl+'</span><span>'+faNum(items.length)+'</span></div>'+items.map(t=>tasksRowExtraHTML(t,rowOpts)).join(''):'';
      }).join('');
    }else if(group==='ws'){
      const byWs=new Map();
      open.forEach(t=>{
        const pr=t.project&&projById(t.project)?projById(t.project).name:'';
        const gk=wsById(t.ws).name+(pr?' · '+pr:'');
        if(!byWs.has(gk))byWs.set(gk,[]);
        byWs.get(gk).push(t);
      });
      openHTML=[...byWs.entries()].map(([lbl,items])=>
        '<div class="tasks-group-head"><span>'+esc(lbl)+'</span><span>'+faNum(items.length)+'</span></div>'+items.map(t=>tasksRowExtraHTML(t,rowOpts)).join('')
      ).join('');
    }else{
      openHTML=open.map(t=>tasksRowExtraHTML(t,rowOpts)).join('');
    }
    // UK-06: Done section collapsed by default unless status filter is 'done'
    const doneOpen=ui.filters.status==='done'||Boolean(ui.tasksDoneExpanded);
    const doneHTML=done.length
      ?'<button type="button" class="today-collapse-btn" style="padding:8px 12px" data-action="tasks-done-toggle" aria-expanded="'+String(doneOpen)+'"><span>انجام‌شده ('+faNum(done.length)+')</span><span>'+(doneOpen?'−':'+')+'</span></button>'+
       (doneOpen?done.map(t=>tasksRowExtraHTML(t,rowOpts)).join(''):'')
      :'';
    const canceledOpen=ui.filters.status==='canceled'||Boolean(ui.tasksCanceledExpanded);
    const canceledHTML=canceled.length
      ?'<button type="button" class="today-collapse-btn" style="padding:8px 12px" data-action="tasks-canceled-toggle" aria-expanded="'+String(canceledOpen)+'"><span>لغو‌شده ('+faNum(canceled.length)+')</span><span>'+(canceledOpen?'−':'+')+'</span></button>'+
       (canceledOpen?canceled.map(t=>tasksRowExtraHTML(t,rowOpts)).join(''):'')
      :'';
    body='<div class="list-card">'+openHTML+doneHTML+canceledHTML+'</div>';
  }
  return '<div class="page-head"><div><h1>کارها</h1></div></div>'+
    '<div class="toolbar" role="group" aria-label="نمای اصلی کارها">'+
      '<div class="segmented" role="tablist" aria-label="دستهٔ کارها">'+
        '<button type="button" role="tab" aria-selected="'+(ui.taskTab==='all')+'" class="'+(ui.taskTab==='all'?'active':'')+'" data-action="task-tab" data-tab="all">همه <span class="cnt">'+faNum(allOpen)+'</span></button>'+
        '<button type="button" role="tab" aria-selected="'+(ui.taskTab==='mine')+'" class="'+(ui.taskTab==='mine'?'active':'')+'" data-action="task-tab" data-tab="mine">کارهای من <span class="cnt">'+faNum(mine)+'</span></button>'+
        '<button type="button" role="tab" aria-selected="'+(ui.taskTab==='inbox')+'" class="'+(ui.taskTab==='inbox'?'active':'')+'" data-action="task-tab" data-tab="inbox">دریافتی '+(inbox?'<span class="cnt">'+faNum(inbox)+'</span>':'')+'</button>'+
        '<button type="button" role="tab" aria-selected="'+(ui.taskTab==='delegated')+'" class="'+(ui.taskTab==='delegated'?'active':'')+'" data-action="task-tab" data-tab="delegated">واگذارشده <span class="cnt">'+faNum(delegated)+'</span></button>'+
      '</div>'+
      '<div class="search tasks-toolbar-search-filter">'+ic('search','sm')+'<input type="search" id="taskSearch" placeholder="جست‌وجوی کارها…" aria-label="جست‌وجوی کارها" value="'+esc(ui.query)+'"></div>'+
      '<button type="button" class="btn ghost tasks-toolbar-search-filter" data-action="open-filters" aria-haspopup="dialog">'+ic('filter','sm')+'فیلترها'+(activeCount?' <span class="cnt" style="background:var(--lime);color:var(--lime-ink);border-radius:10px;padding:0 7px;font-weight:800;font-size:12.5px">'+faNum(activeCount)+'</span>':'')+'</button>'+
    '</div>'+
    '<div class="tasks-desktop-filters">'+
    wsChips+projChips+presetChips+
    '<div class="toolbar" role="group" aria-label="فیلتر زمانی کارها">'+
      '<div class="segmented" role="tablist" aria-label="زمان کارها">'+
        [['all','همهٔ کارها'],['timeless','بدون تاریخ و سررسید'],['deadline','فقط سررسید'],['has_planned','دارای تاریخ انجام'],['has_time','دارای ساعت انجام'],['has_due','دارای سررسید']].map(([id,lb])=>
          '<button type="button" role="tab" aria-selected="'+(ui.timeFilter===id)+'" class="'+(ui.timeFilter===id?'active':'')+'" data-action="time-filter" data-filter="'+id+'">'+lb+'</button>').join('')+
      '</div>'+
    '<div class="tf-sr-only" role="status" aria-live="polite" id="task-result-count">'+faNum(list.length)+' نتیجه</div>'+
    '</div></div>'+quickAddHTML+tasksBulkBarHTML()+activeFilterChips()+body;
}

const JALALI_MONTHS=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const jalaliFmt=new Intl.DateTimeFormat('en-US-u-ca-persian',{year:'numeric',month:'numeric',day:'numeric'});
function jalaliParts(isoStr){
  if(typeof globalThis.jparts==='function'){
    const p=globalThis.jparts(isoStr);
    if(p&&p.y&&p.m&&p.d)return {y:p.y,m:p.m,d:p.d};
  }
  const parts=jalaliFmt.formatToParts(new Date(isoStr+'T12:00:00'));
  const g=t=>Number(parts.find(x=>x.type===t)?.value||0);
  return {y:g('year'),m:g('month'),d:g('day')};
}
function jalaliMonthInfo(baseIso,monthOffset){
  let cur=baseIso;
  let jp=jalaliParts(cur);
  // Step to 1st of base Jalali month
  cur=isoAddDays(cur,-(jp.d-1));
  while(jalaliParts(cur).d!==1){
    const p=jalaliParts(cur);
    cur=isoAddDays(cur,p.d>15?1:-(p.d-1));
  }
  const step=monthOffset>=0?1:-1;
  for(let k=0;k<Math.abs(monthOffset);k++){
    if(step>0){
      // Move past end of current month into next month's 1st
      cur=isoAddDays(cur,28);
      while(jalaliParts(cur).d!==1)cur=isoAddDays(cur,1);
    }else{
      // Move to last day of previous month, then back to its 1st
      cur=isoAddDays(cur,-1);
      const prev=jalaliParts(cur);
      cur=isoAddDays(cur,-(prev.d-1));
    }
  }
  const startParts=jalaliParts(cur);
  const days=[];
  let probe=cur;
  for(let i=0;i<32;i++){
    const pp=jalaliParts(probe);
    if(pp.m!==startParts.m||pp.y!==startParts.y)break;
    days.push({iso:probe,day:pp.d});
    probe=isoAddDays(probe,1);
  }
  return {
    year:startParts.y,
    month:startParts.m,
    monthName:JALALI_MONTHS[(startParts.m-1)%12]||'',
    firstDow:dowIdx(new Date(cur+'T12:00:00')),
    days,
  };
}
window.__karnamaJalaliMonth=jalaliMonthInfo;

function monthGanttHTML(mi,showDone){
  const days=mi.days.map(d=>d.iso),first=days[0],last=days[days.length-1];
  const rows=DB.tasks.filter(t=>ui.calVisible[t.ws]!==false&&calProjectMatch(t)&&(showDone||!isTaskClosed(t))).map(t=>{
    const start=t.planned&&t.planned<=last&&(t.plannedEnd||t.planned)>=first?days.indexOf(t.planned<first?first:t.planned):-1;
    const end=start>=0?days.indexOf((t.plannedEnd||t.planned)>last?last:(t.plannedEnd||t.planned)):-1;
    return {t,start,end,due:days.indexOf(t.due)};
  }).filter(r=>r.start>=0||r.due>=0).sort((a,b)=>Math.min(a.start<0?999:a.start,a.due<0?999:a.due)-Math.min(b.start<0?999:b.start,b.due<0?999:b.due)||String(a.t.title).localeCompare(String(b.t.title),'fa'));
  const today=days.indexOf(dstr(0));
  const head='<div class="gantt-row gantt-header"><span class="gantt-name">کار</span><div class="gantt-track">'+mi.days.map((d,idx)=>'<button type="button" data-action="cal-day-open" data-date="'+esc(d.iso)+'"'+(idx===today?' class="gantt-today-line"':'')+' aria-label="مشاهدهٔ '+esc(dateLabel(d.iso))+'">'+faNum(d.day)+'</button>').join('')+'</div></div>';
  const groups=new Map();
  rows.forEach(r=>{
    const pr=r.t.project&&projById(r.t.project)?projById(r.t.project).name:'';
    const gk=wsById(r.t.ws).name+(pr?' · '+pr:'');
    if(!groups.has(gk))groups.set(gk,[]);
    groups.get(gk).push(r);
  });
  const rowsHTML=rows.length?[...groups.entries()].map(([gName,gRows])=>
    '<div class="gantt-group-head">'+esc(gName)+' ('+faNum(gRows.length)+')</div>'+
    gRows.map(({t,start,end,due})=>{
      const canceled=isTaskCanceled(t);
      const desc=(t.planned?'انجام: '+taskPlanDateText(t):'بدون تاریخ انجام')+(t.due?'؛ سررسید: '+dateLabel(t.due):'')+(t.done?'؛ انجام‌شده':'')+(canceled?'؛ لغو‌شده':'');
      return '<div class="gantt-row'+(t.done?' gantt-done':'')+(canceled?' gantt-canceled':'')+'"><button type="button" class="gantt-name" data-action="open-task" data-id="'+esc(t.id)+'" aria-label="'+esc(t.title+'؛ '+desc)+'"><b>'+(canceled?'× ':'')+esc(t.title)+'</b><small>'+esc(wsById(t.ws).name)+(canceled?' · لغو':'')+'</small></button><div class="gantt-track" aria-hidden="true">'+
        (today>=0?'<span class="gantt-today gantt-today-line" style="grid-column:'+(today+1)+'"></span>':'')+
        (start>=0&&end>=start?'<span class="gantt-bar" style="grid-column:'+(start+1)+' / '+(end+2)+'"></span>':'')+
        (due>=0?'<span class="gantt-due" style="grid-column:'+(due+1)+'">◆</span>':'')+'</div></div>';
    }).join('')
  ).join(''):'<p class="small muted">در این ماه کاری با تاریخ انجام یا سررسید ثبت نشده است.</p>';
  return '<div class="gantt-desktop"><p class="small muted">نوار آبی: بازهٔ انجام · لوزی: سررسید مستقل'+(today>=0?' · خط سبز: امروز':'')+'</p><div class="gantt-scroll" role="region" tabindex="0" aria-label="نمای گانت ماهانه" style="--gantt-days:'+days.length+'">'+head+rowsHTML+'</div></div>';
}

function calBacklogHTML(targetDate){
  const timeless=DB.tasks.filter(t=>isTimelessTask(t)&&ui.calVisible[t.ws]!==false&&calProjectMatch(t));
  if(!timeless.length)return '';
  return '<div class="cal-backlog">'+
    '<button type="button" class="today-collapse-btn" data-action="cal-backlog-toggle" aria-expanded="'+String(Boolean(ui.calBacklogOpen))+'">'+
      '<span>برنامه‌ریزی کارهای بدون زمان ('+faNum(timeless.length)+')</span><span>'+(ui.calBacklogOpen?'−':'+')+'</span></button>'+
    (ui.calBacklogOpen?timeless.slice(0,12).map(t=>
      '<div class="cal-backlog-item"><span>'+esc(t.title)+'</span>'+
        '<button type="button" class="btn ghost sm" data-action="cal-assign-timeless" data-id="'+esc(t.id)+'" data-date="'+esc(targetDate)+'">برنامه‌ریزی برای '+esc(dateLabel(targetDate))+'</button></div>'
    ).join(''):'')+
  '</div>';
}
function viewCalendar(){
  const tabs='<div class="segmented" role="tablist" aria-label="نمای تقویم">'+
    [['day','روز'],['week','هفته'],['month','ماه']].map(([id,lb])=>'<button type="button" role="tab" aria-selected="'+(ui.calTab===id)+'" class="'+(ui.calTab===id?'active':'')+'" data-action="cal-tab" data-tab="'+id+'">'+lb+'</button>').join('')+'</div>';
  const showDone=ui.calShowDone!==false;
  const doneToggle='<button type="button" class="ws-toggle" data-action="cal-toggle-done" aria-pressed="'+showDone+'">نمایش انجام‌شده‌ها</button>';
  const wsToggles=DB.workspaces.length<2?'':DB.workspaces.map(w=>
    '<button type="button" class="ws-toggle" data-action="cal-ws" data-id="'+esc(w.id)+'" aria-pressed="'+(ui.calVisible[w.id]!==false)+'"><span class="dot" style="background:'+safeColor(w.color)+'"></span>'+esc(w.name)+'</button>').join('');
  // UC-05: Project filter dynamically scoped to visible workspaces
  const availProjs=DB.projects.filter(pr=>!pr.archived&&ui.calVisible[pr.ws]!==false);
  if(ui.calProject&&!availProjs.some(pr=>pr.id===ui.calProject))ui.calProject='';
  const projSel=availProjs.length
    ?'<select id="cal-proj-sel" aria-label="فیلتر پروژه در تقویم" style="min-height:36px;padding:4px 8px;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text)">'+
       '<option value="">همهٔ پروژه‌ها</option>'+
       availProjs.map(pr=>'<option value="'+esc(pr.id)+'"'+(ui.calProject===pr.id?' selected':'')+'>'+esc(pr.name)+'</option>').join('')+
     '</select>'
    :'';
  const toggles='<div class="ws-toggles" role="group" aria-label="فیلترهای تقویم">'+doneToggle+wsToggles+projSel+'</div>';
  // UC-08: Quick Jalali date jump
  const jumpCur=dstr(ui.calTab==='day'?(ui.calDayOffset||0):0);
  const jumpHTML='<div class="cal-jump"><div style="min-width:140px">'+kDatePicker('cal-jump-date',jumpCur,'',{label:'پرش به تاریخ شمسی'})+'</div>'+
    '<button type="button" class="btn ghost sm" data-action="cal-jump-go">برو</button></div>';
  const navBtns=(kind,offset,prevLabel,nextLabel)=>'<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">'+
    '<button type="button" class="btn ghost sm" data-action="cal-'+kind+'-nav" data-dir="-1" aria-label="'+prevLabel+'">'+ic('chevR','sm')+prevLabel+'</button>'+
    (offset?'<button type="button" class="btn ghost sm" data-action="cal-today">امروز</button>':'')+
    '<button type="button" class="btn ghost sm" data-action="cal-'+kind+'-nav" data-dir="1" aria-label="'+nextLabel+'">'+nextLabel+ic('chevL','sm')+'</button></div>';
  let body='';
  if(ui.calTab==='day'){
    const off=ui.calDayOffset||0,date=dstr(off);
    const dayMin=calScheduledMinutesOn(date,false);
    // UC-09: Daily Log & Habit indicators in Day view
    const dayLogs=(typeof dnLoadCache==='function'?dnLoadCache():[]).filter(e=>e&&e.noteDate===date);
    const habitDone=off===0?DB.habits.filter(h=>!h.archived&&habitDueOn(h,date)&&Number(h.value)>=Math.max(1,Number(h.target)||1)).length:0;
    const habitTotal=off===0?DB.habits.filter(h=>!h.archived&&habitDueOn(h,date)).length:0;
    const indicators=(dayLogs.length||habitTotal)
      ?'<div class="cal-day-indicators">'+
         (dayLogs.length?'<button type="button" class="tag" data-dn-open-date="'+esc(date)+'">'+faNum(dayLogs.length)+' لاگ روزانه</button>':'')+
         (habitTotal?'<span class="tag">عادت‌های امروز: '+faNum(habitDone)+'/'+faNum(habitTotal)+'</span>':'')+
       '</div>'
      :'';
    body='<div class="card cal-day-card"><div class="sec-head"><h2 class="sec">'+fullLabel(new Date(date+'T12:00:00'))+(off===0?' (امروز)':'')+
      (dayMin?' <span class="cal-dur-badge">'+durLabel(dayMin)+'</span>':'')+'</h2>'+
      navBtns('day',off,'روز قبل','روز بعد')+
      '<button type="button" class="more" data-action="new-task-slot" data-date="'+date+'" data-start="540" data-end="600">+ کار جدید</button></div>'+
      indicators+agendaHTML(date,{tasks:true})+'</div>'+calBacklogHTML(date);
  }else if(ui.calTab==='week'){
    const weekOff=ui.calWeekOffset||0;
    const startOff=-dowIdx(BASE)+7*weekOff;
    let cols='';
    for(let i=0;i<7;i++){
      const off=startOff+i,date=dstr(off),d=new Date(date+'T12:00:00');
      const raw=tasksForDate(DB.tasks,date,ui.calVisible).filter(t=>(showDone||!t.done)&&calProjectMatch(t));
      // UC-02: Order timed (chronological), date-only planned, deadline-only
      const timed=raw.filter(t=>(t.planned===date||(t.planned&&t.plannedEnd&&t.planned<=date&&t.plannedEnd>=date))&&Number.isInteger(t.plannedStartMin))
        .sort((a,b)=>a.plannedStartMin-b.plannedStartMin);
      const timedIds=new Set(timed.map(t=>t.id));
      const plannedOnly=raw.filter(t=>!timedIds.has(t.id)&&(t.planned===date||(t.planned&&t.plannedEnd&&t.planned<=date&&t.plannedEnd>=date)));
      const plannedIds=new Set([...timedIds,...plannedOnly.map(t=>t.id)]);
      const dueOnly=raw.filter(t=>!plannedIds.has(t.id)&&t.due===date);
      const dayMin=calScheduledMinutesOn(date,false);
      cols+='<div class="day-col'+(off===0?' today':'')+(!raw.length?' is-empty':'')+'"><div class="dh"><div class="dn">'+DOW[i]+'</div><div class="dd">'+faNum(new Intl.DateTimeFormat('fa-IR-u-ca-persian',{day:'numeric'}).format(d))+'</div>'+
        (dayMin?'<div class="cal-dur-badge">'+durLabel(dayMin)+'</div>':'')+'</div>'+
        timed.map(t=>calTaskChipWrapped(t,date)).join('')+
        (plannedOnly.length?'<div class="cal-sec-lbl">بدون ساعت</div>'+plannedOnly.map(t=>calTaskChipWrapped(t,date)).join(''):'')+
        (dueOnly.length?'<div class="cal-sec-lbl">سررسید</div>'+dueOnly.map(t=>calTaskChipWrapped(t,date)).join(''):'')+
        '<button type="button" class="day-add" data-action="new-task-slot" data-date="'+date+'" data-start="540" data-end="600" aria-label="افزودن کار در '+DOW[i]+'">+ کار</button></div>';
    }
    const rangeLabel=fmtDay.format(new Date(dstr(startOff)+'T12:00:00'))+' تا '+fmtDay.format(new Date(dstr(startOff+6)+'T12:00:00'));
    body='<div class="sec-head" style="margin-bottom:12px"><h2 class="sec">'+rangeLabel+(weekOff===0?' (این هفته)':'')+'</h2>'+
      navBtns('week',weekOff,'هفتهٔ قبل','هفتهٔ بعد')+'</div>'+
      '<div class="week-grid">'+cols+'</div>'+calBacklogHTML(dstr(startOff))+
      '<p class="small muted" style="margin-top:12px">برای افزودن کار زمان‌بندی‌شده در هر روز، روی «+ کار» همان روز بزنید. تداخل‌های زمانی با نشان هشدار مشخص می‌شوند.</p>';
  }else{
    const todayIso=dstr(0);
    const mi=jalaliMonthInfo(todayIso,ui.calMonthOffset||0);
    let cells=DOW.map(d=>'<div class="month-dow">'+d+'</div>').join('');
    for(let i=0;i<mi.firstDow;i++)cells+='<div></div>';
    mi.days.forEach(({iso:date,day})=>{
      const conf=conflictsFor(date);
      const ts=tasksForDate(DB.tasks,date,ui.calVisible).filter(t=>(showDone||!t.done)&&calProjectMatch(t));
      cells+='<div class="month-cell'+(date===todayIso?' today':'')+'">'+
        '<button type="button" class="month-day" data-action="cal-day-open" data-date="'+date+'" aria-label="'+faNum(day)+' '+esc(mi.monthName)+'، '+faNum(ts.length)+' کار؛ برای مشاهدهٔ روز بزنید"><span class="md">'+faNum(day)+'</span></button>'+
        ts.slice(0,3).map(t=>{
          const hasConf=conf.has(t.id);
          return '<button type="button" class="ev ev-task'+(t.done?' done':'')+(hasConf?' conf':'')+'" data-action="open-task" data-id="'+esc(t.id)+'" aria-label="کار «'+esc(t.title)+'»'+(t.done?'، انجام‌شده':'')+(hasConf?'، دارای تداخل':'')+'">'+(t.done?'✓ ':'')+esc(t.title)+'</button>';
        }).join('')+
        (ts.length>3?'<button type="button" class="more-ev" data-action="cal-day-open" data-date="'+date+'" aria-label="مشاهدهٔ '+faNum(ts.length-3)+' کار دیگر در '+faNum(day)+' '+esc(mi.monthName)+'">+'+faNum(ts.length-3)+' مورد دیگر</button>':'')+
        '<span class="evdot" aria-hidden="true">'+ts.slice(0,4).map(t=>
          '<span class="dot" style="background:'+(t.done?'var(--muted)':safeColor(wsById(t.ws).color,'var(--lime)'))+'"></span>'
        ).join('')+'</span></div>';
    });
    body='<div class="sec-head" style="margin-bottom:12px"><h2 class="sec">'+esc(mi.monthName)+' '+faNum(mi.year)+'</h2>'+
      navBtns('month',ui.calMonthOffset||0,'ماه قبل','ماه بعد')+'</div><div class="gantt-controls"><button type="button" class="ws-toggle" data-action="cal-gantt-toggle" aria-pressed="'+ui.calMonthGantt+'">نمای گانت</button></div><div class="month-grid'+(ui.calMonthGantt?' gantt-selected':'')+'">'+cells+'</div>'+(ui.calMonthGantt?monthGanttHTML(mi,showDone):'');
  }
  return '<div class="page-head"><div><h1>تقویم یکپارچه</h1></div>'+
    '<div class="cal-head-actions"><button type="button" class="btn primary" data-action="new-task-slot" data-date="'+dstr(ui.calDayOffset||0)+'">'+ic('plus','sm')+'افزودن کار</button></div></div>'+
    '<div class="cal-bar">'+tabs+toggles+jumpHTML+'</div>'+body;
}

function viewHabits(){
  const todayIso=dstr(0);
  const act=sortHabits(activeHabits(DB.habits));
  const arch=sortHabits(archivedHabits(DB.habits));
  const dueToday=act.filter(h=>habitDueOn(h,todayIso));
  const doneToday=dueToday.filter(h=>h.type==='bool'?!!h.value:Number(h.value)>=Math.max(1,Number(h.target)||1));
  const weekMet=act.filter(h=>{const pr=habitWeeklyProgress(h,todayIso);return pr.target>0&&pr.done>=pr.target;});
  const hf=ui.habitFilter||'all';
  const filtered=act.filter(h=>{
    if(hf==='due')return habitDueOn(h,todayIso);
    if(hf==='rem')return habitDueOn(h,todayIso)&&!(h.type==='bool'?!!h.value:Number(h.value)>=Math.max(1,Number(h.target)||1));
    return true;
  });
  const summaryHTML='<div class="habit-summary" aria-label="خلاصه عادت‌ها">'+
    '<span class="tag">'+faNum(doneToday.length)+' از '+faNum(dueToday.length)+' عادت امروز</span>'+
    '<span class="tag">'+faNum(weekMet.length)+' عادت در هدف هفتگی</span>'+
  '</div>';
  const filterHTML='<div class="tasks-chips-scroll" role="tablist" aria-label="فیلتر عادت‌ها" style="margin-bottom:10px">'+
    [['all','همه'],['due','امروز در برنامه'],['rem','باقی‌ماندهٔ امروز']].map(([k,lbl])=>
      '<button type="button" role="tab" aria-selected="'+String(hf===k)+'" class="today-ws-chip'+(hf===k?' active':'')+'" data-action="habit-filter" data-filter="'+k+'">'+lbl+'</button>'
    ).join('')+
  '</div>';
  const archOpen=Boolean(ui.habitArchExpanded);
  return '<div class="page-head"><div><h1>عادت‌ها</h1></div>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">'+
      '<button type="button" class="btn ghost sm" data-action="go" data-view="report">ثبت در لاگ روزانه</button>'+
      '<button type="button" class="btn primary" data-action="new-habit">'+ic('plus','sm')+'عادت جدید</button>'+
    '</div></div>'+
    summaryHTML+filterHTML+
    '<div class="card" style="max-width:1080px;padding:6px 18px">'+
    (filtered.length?filtered.map(h=>habitRow(h,true)).join(''):(act.length?'<p class="small muted" style="padding:12px">عادتی در این فیلتر نیست.</p>':emptyState('هنوز عادتی ثبت نشده','با یک عادت ساده شروع کنید؛ مثلاً مطالعهٔ روزانه.','ساختن عادت','new-habit')))+
    '</div>'+
    (arch.length?'<section aria-label="عادت‌های آرشیوشده" style="max-width:1080px;margin-top:22px">'+
      '<button type="button" class="today-collapse-btn" data-action="habit-arch-toggle" aria-expanded="'+String(archOpen)+'"><span>آرشیوشده‌ها ('+faNum(arch.length)+')</span><span>'+(archOpen?'−':'+')+'</span></button>'+
      (archOpen?'<div class="card" style="padding:6px 18px">'+arch.map(h=>
        '<div class="habit-row"><div class="habit-top"><span class="habit-name">'+esc(h.name)+'</span>'+
        '<span class="week-note">یادآور و نمایش روزانه متوقف است؛ تاریخچه حفظ شده</span>'+
        '<button type="button" class="btn ghost sm" data-action="unarchive-habit" data-id="'+esc(h.id)+'">بازگردانی</button>'+
        '<button type="button" class="icon-btn" data-action="delete-habit" data-id="'+esc(h.id)+'" aria-label="حذف عادت «'+esc(h.name)+'»" title="حذف">'+ic('trash','sm')+'</button>'+
        '</div></div>').join('')+'</div>':'')+'</section>':'');
}

/* ---- Projects UX helpers (UP-01..UP-10, zero schema changes) ---- */
function projPinKey(){return 'karnama.proj-pins.v1:'+String(CURRENT_USER?.id||'local');}
function projPinsLoad(){
  try{const a=JSON.parse(localStorage.getItem(projPinKey())||'[]');return new Set(Array.isArray(a)?a:[]);}
  catch{return new Set();}
}
function projPinToggle(id){
  const set=projPinsLoad();
  if(set.has(id))set.delete(id);else set.add(id);
  try{localStorage.setItem(projPinKey(),JSON.stringify([...set]));}catch{}
}
function openProjectSummary(id){
  const p=projById(id);if(!p)return;
  const ts=DB.tasks.filter(t=>t.project===p.id);
  const open=ts.filter(t=>!t.done),done=ts.filter(t=>t.done);
  const logs=(typeof dnLoadCache==='function'?dnLoadCache():[]).filter(e=>e&&e.projectId===p.id).slice(0,5);
  openDialog(closeX+'<h2>'+esc(p.name)+'</h2>'+
    '<p class="small muted">فضای «'+esc(wsById(p.ws).name)+'» · '+faNum(open.length)+' کار باز · '+faNum(done.length)+' انجام‌شده</p>'+
    (open.length?'<div style="margin:10px 0"><b>کارهای باز</b>'+open.slice(0,6).map(t=>'<div class="review-item"><button type="button" class="review-title" data-action="open-task" data-id="'+esc(t.id)+'">'+esc(t.title)+'</button></div>').join('')+'</div>':'<p class="small muted">کار بازی در این پروژه نیست.</p>')+
    (logs.length?'<div style="margin:10px 0"><b>لاگ‌های این پروژه</b>'+logs.map(e=>'<div class="review-item"><span><span class="dn-time">'+esc(e.entryTime)+'</span> '+esc(e.content)+'</span><button type="button" class="btn ghost sm" data-dn-open-date="'+esc(e.noteDate)+'">بازکردن</button></div>').join('')+'</div>':'')+
    '<div class="dialog-actions">'+
      '<button type="button" class="btn primary" data-action="proj-go-tasks" data-id="'+esc(p.id)+'">مشاهده در کارها</button>'+
      '<button type="button" class="btn ghost" data-action="proj-add-task" data-id="'+esc(p.id)+'">+ کار</button>'+
      '<button type="button" class="btn ghost" data-action="close-dialog">بستن</button>'+
    '</div>');
}
function projCard(p){
  const ts=DB.tasks.filter(t=>t.project===p.id);
  const activeTs=ts.filter(t=>!isTaskCanceled(t));
  const openTasks=activeTs.filter(t=>!t.done);
  const open=openTasks.length,done=activeTs.filter(t=>t.done).length;
  const pct=activeTs.length?Math.round(done/activeTs.length*100):0;
  const todayIso=dstr(0);
  const ipCount=openTasks.filter(t=>taskStatusOf(t)==='in_progress').length;
  const odCount=openTasks.filter(t=>t.due&&t.due<todayIso).length;
  const dueDates=openTasks.map(t=>t.due).filter(Boolean).sort();
  const nextDue=dueDates[0]||null;
  const pinned=projPinsLoad().has(p.id);
  const healthHTML=(ipCount||odCount||nextDue)
    ?'<span class="proj-health">'+
       (ipCount?'<span class="tag">'+faNum(ipCount)+' در حال انجام</span>':'')+
       (odCount?'<span class="ws-od-badge">'+faNum(odCount)+' عقب‌افتاده</span>':'')+
       (nextDue?'<span class="tag">سررسید: '+esc(dateLabel(nextDue))+'</span>':'')+
     '</span>'
    :'';
  return '<article class="card proj-card">'+
    '<button type="button" class="proj-open" data-action="proj-summary" data-id="'+esc(p.id)+'" aria-label="خلاصهٔ پروژهٔ '+esc(p.name)+'">'+
    '<span class="dot" style="background:'+safeColor(p.color,'#A8AFBB')+'"></span>'+
    '<h3>'+esc(p.name)+'</h3><span class="small muted">'+faNum(open)+' کار باز · '+faNum(done)+' انجام‌شده</span>'+
    healthHTML+
    '<span class="progress" role="progressbar" aria-valuenow="'+pct+'" aria-valuemin="0" aria-valuemax="100" aria-label="پیشرفت پروژهٔ '+esc(p.name)+'"><i style="width:'+pct+'%"></i></span>'+
    '</button>'+
    '<div class="proj-actions">'+
      '<button type="button" class="btn ghost sm" data-action="proj-add-task" data-id="'+esc(p.id)+'">+ کار</button>'+
      '<button type="button" class="btn ghost sm" data-action="proj-open-cal" data-id="'+esc(p.id)+'">تقویم</button>'+
      '<button type="button" class="btn ghost sm" data-action="proj-pin" data-id="'+esc(p.id)+'" aria-pressed="'+String(pinned)+'">'+(pinned?'★ پین':'☆ پین')+'</button>'+
    '</div>'+
    (canManageProjectUI(p)?'<div class="proj-actions">'+
      '<button type="button" class="btn ghost sm" data-action="edit-project" data-id="'+esc(p.id)+'">'+ic('edit','sm')+'ویرایش</button>'+
      '<button type="button" class="btn ghost sm" data-action="archive-project" data-id="'+esc(p.id)+'">'+ic('archive','sm')+'آرشیو</button>'+
      '<button type="button" class="btn danger-ghost sm" data-action="delete-project" data-id="'+esc(p.id)+'">'+ic('trash','sm')+'حذف</button>'+
    '</div>':'')+'</article>';
}
function archivedProjRow(p){
  const ts=DB.tasks.filter(t=>t.project===p.id);
  const open=ts.filter(t=>!t.done).length,done=ts.filter(t=>t.done).length;
  return '<div class="member"><span class="dot" style="background:'+safeColor(p.color,'#A8AFBB')+'"></span>'+
    '<span class="grow" style="flex:1;min-width:0"><b>'+esc(p.name)+'</b>'+
    '<br><span class="tiny muted">فضای «'+esc(wsById(p.ws).name)+'» · '+faNum(open)+' کار باز · '+faNum(done)+' انجام‌شده</span></span>'+
    (canManageProjectUI(p)?'<button type="button" class="btn ghost sm" data-action="unarchive-project" data-id="'+esc(p.id)+'">'+ic('habit','sm')+'بازگردانی</button>'+
    '<button type="button" class="btn danger-ghost sm" data-action="delete-project" data-id="'+esc(p.id)+'">'+ic('trash','sm')+'حذف</button>':'')+'</div>';
}
function viewProjects(){
  const qNorm=normSearchFa(ui.projQuery||'');
  const wsFilter=ui.projWsFilter||'';
  const pins=projPinsLoad();
  // UP-01: Search & workspace filter bar
  const filterBar='<div class="proj-search-bar">'+
    '<input type="search" id="proj-search" placeholder="جست‌وجوی پروژه…" value="'+esc(ui.projQuery||'')+'" aria-label="جست‌وجوی پروژه">'+
  '</div>'+
  '<div class="tasks-chips-scroll" role="group" aria-label="فیلتر فضای کاری پروژه‌ها">'+
    '<button type="button" class="today-ws-chip'+(!wsFilter?' active':'')+'" data-action="proj-ws-filter" data-ws="">همهٔ فضاها</button>'+
    DB.workspaces.map(w=>'<button type="button" class="today-ws-chip'+(wsFilter===w.id?' active':'')+'" data-action="proj-ws-filter" data-ws="'+esc(w.id)+'">'+esc(w.name)+'</button>').join('')+
  '</div>';
  const matchQ=pr=>!qNorm||normSearchFa(pr.name).includes(qNorm);
  // UP-06: Pinned projects section
  const pinnedList=visibleProjects(DB.projects).filter(pr=>pins.has(pr.id)&&(!wsFilter||pr.ws===wsFilter)&&matchQ(pr));
  const pinnedHTML=pinnedList.length
    ?'<div class="proj-group-head"><h2 style="font-size:16px;font-weight:800">★ پروژه‌های پین‌شده</h2></div>'+
     '<div class="proj-grid" style="margin-bottom:16px">'+pinnedList.map(projCard).join('')+'</div>'
    :'';
  const targetWs=wsFilter?DB.workspaces.filter(w=>w.id===wsFilter):DB.workspaces;
  const groups=targetWs.map(w=>{
    const ps=visibleProjects(DB.projects,w.id).filter(matchQ);
    if(!ps.length&&!qNorm){
      // UP-08: Compact empty-workspace row
      return '<div class="proj-empty-row"><span><span class="dot" style="background:'+safeColor(w.color)+'"></span> فضای «'+esc(w.name)+'» — هنوز پروژه‌ای ندارد</span>'+
        '<button type="button" class="btn ghost sm" data-action="new-project" data-id="'+esc(w.id)+'">'+ic('plus','sm')+'پروژهٔ جدید</button></div>';
    }
    if(!ps.length)return '';
    return '<div class="proj-group-head"><span class="dot" style="background:'+safeColor(w.color)+'"></span><h2 style="font-size:16px;font-weight:800">پروژه‌های فضای «'+esc(w.name)+'»</h2>'+
      '<button type="button" class="btn ghost sm" style="margin-inline-start:auto" data-action="new-project" data-id="'+esc(w.id)+'">'+ic('plus','sm')+'پروژهٔ جدید</button></div>'+
      '<div class="proj-grid">'+ps.map(projCard).join('')+'</div>';
  }).join('');
  // UP-07: Collapsible archived section (collapsed by default)
  const archived=archivedProjects(DB.projects).filter(pr=>(!wsFilter||pr.ws===wsFilter)&&matchQ(pr));
  const archOpen=Boolean(ui.projArchExpanded);
  const archivedSec=archived.length
    ?'<button type="button" class="today-collapse-btn" data-action="proj-arch-toggle" aria-expanded="'+String(archOpen)+'" style="margin-top:14px"><span>آرشیوشده‌ها ('+faNum(archived.length)+')</span><span>'+(archOpen?'−':'+')+'</span></button>'+
     (archOpen?'<div class="card" style="padding:6px 18px">'+archived.map(archivedProjRow).join('')+'</div>':'')
    :'';
  return '<div class="page-head"><div><h1>پروژه‌ها</h1></div>'+
    '<button type="button" class="btn primary" data-action="new-project">'+ic('plus','sm')+'پروژهٔ جدید</button></div>'+
    filterBar+pinnedHTML+(groups||'<div class="card"><p class="small muted" style="padding:12px">پروژه‌ای مطابق فیلتر پیدا نشد.</p></div>')+archivedSec;
}

/* ---- workspace member management ----
   The authoritative list comes from GET /workspace/members; until it
   arrives (or if it fails) the members already in state are shown, so the
   room never renders empty. A failed fetch is remembered per workspace
   so re-renders do not refetch in a loop. */
let roomMembersCache={wsId:null,list:null,loading:false,failed:false};
function roleLabel(role){
  return role==='owner'?'مالک':role==='member'?'عضو':role==='admin'?'مدیر':(role||'عضو');
}
function fallbackMembers(room){
  return (room.members||[]).map(m=>({
    userId:m.id||null,
    displayName:m.name,
    role:m.role,
    joinedAt:null,
    isOwner:m.role==='owner'||m.role==='مالک'||Boolean(room.ownerId&&m.id===room.ownerId),
  }));
}
async function fetchRoomMembers(wsId){
  roomMembersCache={wsId:wsId,list:null,loading:true,failed:false};
  try{
    const {status,data}=await api('/workspace/members?workspaceId='+encodeURIComponent(wsId));
    if(status===200&&Array.isArray(data.members)){
      roomMembersCache={wsId:wsId,list:data.members,loading:false,failed:false};
      if(ui.view==='workspace'&&ui.room===wsId)render();
      return;
    }
  }catch(e){/* fall through to the state fallback below */}
  roomMembersCache={wsId:wsId,list:null,loading:false,failed:true};
}
function membersListHTML(room){
  const cache=roomMembersCache;
  if(cache.wsId!==room.id||(!cache.list&&!cache.loading&&!cache.failed))fetchRoomMembers(room.id);
  const list=(cache.wsId===room.id&&cache.list)?cache.list:fallbackMembers(room);
  const iAmOwner=room.ownerId
    ?room.ownerId===CURRENT_USER?.id
    :list.some(m=>m.isOwner&&m.userId&&m.userId===CURRENT_USER?.id);
  if(!list.length)return '<p class="small muted" style="padding:10px 2px">عضوی ثبت نشده است.</p>';
  return list.map(m=>{
    const name=m.displayName||'';
    const mts=(room.teams||[]).filter(t=>m.userId&&t.members.includes(m.userId));
    const joined=m.joinedAt?new Date(m.joinedAt):null;
    const joinedLabel=joined&&!Number.isNaN(joined.getTime())?'عضو از '+joined.toLocaleDateString('fa-IR-u-ca-persian'):'';
    const sub=[mts.length?'تیم: '+mts.map(t=>esc(t.name)).join('، '):'',joinedLabel].filter(Boolean).join(' · ');
    const canRemove=iAmOwner&&!m.isOwner&&m.userId&&m.userId!==CURRENT_USER?.id;
    return '<div class="member"><span class="avatar" aria-hidden="true">'+esc(name.trim()[0]||'؟')+'</span>'+
      '<span class="grow" style="flex:1;min-width:0"><b>'+esc(name)+'</b>'+(m.userId&&m.userId===CURRENT_USER?.id?' <span class="tiny muted">(شما)</span>':'')+
      (sub?'<br><span class="tiny muted">'+sub+'</span>':'')+'</span>'+
      '<span class="tag role">'+esc(roleLabel(m.role))+'</span>'+
      (canRemove?'<button type="button" class="btn danger-ghost sm" data-action="remove-member" data-id="'+esc(m.userId)+'" data-name="'+esc(name)+'">حذف عضو</button>':'')+
      '</div>';
  }).join('');
}
function removeMember(wsId,userId,name){
  openDialog(closeX+'<h2>حذف عضو از فضا</h2>'+
    '<p class="small muted">«'+esc(name)+'» از این فضای کاری حذف شود؟ دسترسی او به کارها و برنامه‌های مشترک این فضا قطع می‌شود.</p>'+
    '<div class="dialog-actions">'+
      '<button type="button" class="btn danger-ghost" id="ws-rm-confirm">بله، حذف شود</button>'+
      '<button type="button" class="btn ghost" data-action="close-dialog">انصراف</button>'+
    '</div>');
  $('#ws-rm-confirm')?.addEventListener('click',async()=>{
    closeDialog();
    try{
      const {status}=await api('/workspace/members?workspaceId='+encodeURIComponent(wsId)+'&userId='+encodeURIComponent(userId),{method:'DELETE'});
      if(status===200){
        toast('«'+name+'» از این فضا حذف شد.');
        roomMembersCache={wsId:null,list:null,loading:false,failed:false};
        await loadState();
        render();
        return;
      }
      toast(status===403?'فقط مالک فضا می‌تواند عضو حذف کند.'
        :status===400?'حذف این عضو ممکن نشد؛ شاید مالک فضا باشد یا دیگر عضو این فضا نباشد.'
        :'حذف عضو ناموفق بود؛ دوباره تلاش کنید.');
    }catch(e){
      toast('حذف عضو ناموفق بود؛ اتصال را بررسی کنید.');
    }
  });
}

/* One-time compact privacy note for shared rooms: shown until the
   user dismisses it (stored per user, locally). The private-plan lock
   indicators themselves always stay. */
function privacyNoteHTML(){
  if(lsGet(CURRENT_USER?.id,'privacy-note-seen'))return '';
  return '<div class="privacy-note" role="note">'+ic('lock','sm')+
    '<span>اعضا فقط کارهای مشترک همین فضا را می‌بینند؛ برنامه‌ریزی خصوصی، یادآور و یادداشت شخصی شما هرگز نمایش داده نمی‌شود.</span>'+
    '<button type="button" class="btn ghost sm" data-action="privacy-note-dismiss">متوجه شدم</button></div>';
}
/* ---- Workspaces UX helpers (UW-01..UW-10, zero schema changes) ---- */
function wsPinKey(){return 'karnama.ws-pins.v1:'+String(CURRENT_USER?.id||'local');}
function wsPinsLoad(){
  try{const a=JSON.parse(localStorage.getItem(wsPinKey())||'[]');return new Set(Array.isArray(a)?a:[]);}
  catch{return new Set();}
}
function wsPinToggle(wsId){
  const set=wsPinsLoad();
  if(set.has(wsId))set.delete(wsId);else set.add(wsId);
  try{localStorage.setItem(wsPinKey(),JSON.stringify([...set]));}catch{}
}
function workspaceDirectoryRows(){
  const q=ui.roomQuery.trim().toLocaleLowerCase('fa');
  const today=dstr(0);
  const pins=wsPinsLoad();
  let rooms=DB.workspaces.filter(w=>(!q||w.name.toLocaleLowerCase('fa').includes(q))&&
    (ui.roomFilter==='all'||(ui.roomFilter==='personal'&&!w.shared)||
    (ui.roomFilter==='owner'&&w.shared&&isWsOwnerUI(w))||
    (ui.roomFilter==='member'&&w.shared&&!isWsOwnerUI(w))));
  const openCount=w=>DB.tasks.filter(t=>t.ws===w.id&&!isTaskClosed(t)).length;
  const sortMode=ui.roomSort||'default';
  rooms=rooms.slice().sort((a,b)=>{
    if(sortMode==='default'){
      const pa=pins.has(a.id)?1:0,pb=pins.has(b.id)?1:0;
      if(pa!==pb)return pb-pa;
      return 0;
    }
    if(sortMode==='open')return openCount(b)-openCount(a);
    return String(a.name).localeCompare(String(b.name),'fa');
  });
  return rooms.map(w=>{
    const pinned=pins.has(w.id);
    const open=openCount(w);
    const projs=visibleProjects(DB.projects,w.id).length;
    const od=DB.tasks.filter(t=>t.ws===w.id&&!isTaskClosed(t)&&t.due&&t.due<today).length;
    const role=!w.shared?'شخصی':isWsOwnerUI(w)?(w.isBase?'مالک · فضای پایه':'مالک'):'عضو';
    return '<div class="ws-dir-row">'+
      '<button type="button" class="nav-item space-entry" data-action="room-go" data-id="'+esc(w.id)+'">'+
      '<span class="dot" style="background:'+safeColor(w.color)+'"></span><span class="grow"><b dir="auto">'+esc(w.name)+'</b><br><span class="small muted">'+
      role+' · '+faNum(open)+' کار باز · '+faNum(projs)+' پروژهٔ فعال'+
      (od?' <span class="ws-od-badge">'+faNum(od)+' عقب‌افتاده</span>':'')+
      '</span></span>'+ic('chevL','sm')+'</button>'+
      '<button type="button" class="ws-pin-btn" data-action="ws-pin" data-id="'+esc(w.id)+'" aria-pressed="'+String(pinned)+'" aria-label="'+(pinned?'برداشتن پین ':'پین کردن ')+esc(w.name)+'">'+(pinned?'★':'☆')+'</button>'+
    '</div>';
  }).join('') || '<div class="empty">فضایی با این فیلتر پیدا نشد.</div>';
}
function viewWorkspaceList(){
  return '<div class="page-head"><div><h1>فضاها</h1><p class="sub">فضاهای شخصی و مشترک شما</p></div><button type="button" class="btn primary" data-action="new-workspace">'+ic('plus','sm')+'فضای کاری جدید</button></div>'+
    '<div class="grid2" style="margin-bottom:8px"><div class="field"><label class="f" for="room-search">جست‌وجوی فضا</label><input type="search" id="room-search" value="'+esc(ui.roomQuery)+'"></div>'+
    '<div class="field"><label class="f" for="room-filter">نقش من</label><select id="room-filter">'+
    [['all','همهٔ فضاها'],['personal','شخصی'],['owner','مالک'],['member','عضو']].map(([v,l])=>'<option value="'+v+'"'+(ui.roomFilter===v?' selected':'')+'>'+l+'</option>').join('')+
    '</select></div></div>'+
    '<div class="field" style="max-width:260px;margin-bottom:10px"><label class="f" for="room-sort">مرتب‌سازی</label><select id="room-sort">'+
    [['default','پیش‌فرض (پین‌شده‌ها)'],['open','بیشترین کار باز'],['name','نام']].map(([v,l])=>'<option value="'+v+'"'+(ui.roomSort===v?' selected':'')+'>'+l+'</option>').join('')+
    '</select></div>'+
    '<div class="card room-directory" id="room-directory">'+workspaceDirectoryRows()+'</div>';
}
function wsTasksListHTML(room,roomTasks,roomProjects){
  const pf=ui.roomProjFilter||'';
  const sf=ui.roomStatusFilter||'all';
  const mf=ui.roomMemberFilter||'';
  const filtered=roomTasks.filter(t=>{
    if(pf==='__none__'&&t.project)return false;
    if(pf&&pf!=='__none__'&&t.project!==pf)return false;
    if(sf==='open'&&taskStatusOf(t)!=='open')return false;
    if(sf==='in_progress'&&taskStatusOf(t)!=='in_progress')return false;
    if(room.shared&&mf==='__unassigned__'&&(t.assigneeId||t.teamId))return false;
    if(room.shared&&mf&&mf!=='__unassigned__'&&t.assigneeId!==mf)return false;
    return true;
  });
  const open=filtered.filter(t=>!t.done),done=filtered.filter(t=>t.done);
  const doneOpen=Boolean(ui.roomDoneExpanded);
  const projOpts='<option value="">بدون پروژه</option>'+
    roomProjects.map(pr=>'<option value="'+esc(pr.id)+'"'+(ui.roomQaProj===pr.id?' selected':'')+'>'+esc(pr.name)+'</option>').join('');
  const filterBar='<div class="tasks-chips-scroll" style="margin-bottom:8px">'+
    '<select id="ws-proj-filter" aria-label="فیلتر پروژه">'+
      '<option value=""'+(!pf?' selected':'')+'>همهٔ پروژه‌ها</option>'+
      '<option value="__none__"'+(pf==='__none__'?' selected':'')+'>بدون پروژه</option>'+
      roomProjects.map(pr=>'<option value="'+esc(pr.id)+'"'+(pf===pr.id?' selected':'')+'>'+esc(pr.name)+'</option>').join('')+
    '</select>'+
    '<select id="ws-status-filter" aria-label="فیلتر وضعیت">'+
      [['all','همه وضعیت‌ها'],['open','باز'],['in_progress','در حال انجام']].map(([v,l])=>'<option value="'+v+'"'+(sf===v?' selected':'')+'>'+l+'</option>').join('')+
    '</select>'+
  '</div>';
  // UW-05: Contextual Quick Add inside workspace
  const qaDraft=String(ui.roomQaDraft||'');
  const qaDups=qaDraft.trim()?findPossibleDuplicates({title:qaDraft,ws:room.id,project:ui.roomQaProj||'',planned:null,plannedStartMin:null},DB.tasks,null):[];
  const qaDupHTML=(qaDups.length&&!ui.roomQaDupForce)
    ?'<div class="dup-warn" role="status" aria-live="polite" style="margin-bottom:8px"><div class="dup-warn-head">کار مشابه یا تکراری موجود است: '+esc(qaDups[0].task.title)+'</div>'+
      '<div class="dup-warn-actions"><button type="button" class="btn ghost sm" data-action="open-task" data-id="'+esc(qaDups[0].task.id)+'">مشاهده کار موجود</button>'+
      '<button type="button" class="btn ghost sm" data-action="ws-qa-force">ثبت به‌عنوان کار جدید</button></div></div>'
    :'';
  const qaForm='<form id="ws-quick-add" class="ws-qa" aria-label="افزودن سریع کار در این فضا">'+
    '<input type="text" id="ws-qa-input" maxlength="500" placeholder="افزودن سریع کار در این فضا…" value="'+esc(qaDraft)+'" aria-label="عنوان کار جدید">'+
    '<select id="ws-qa-proj" aria-label="پروژه">'+projOpts+'</select>'+
    '<button type="submit" class="btn primary sm">افزودن</button>'+
  '</form>'+qaDupHTML;
  const rowsHTML=open.length?open.map(t=>taskRow(t,{showAssignee:room.shared,hideWs:true})).join('')
    :(roomTasks.length?'<p class="small muted">کاری مطابق فیلتر یافت نشد.</p>':emptyState('هنوز کاری نیست','اولین کار این فضا را ثبت کنید.','کار جدید','new-task-room'));
  const doneHTML=done.length
    ?'<button type="button" class="today-collapse-btn" data-action="ws-done-toggle" aria-expanded="'+String(doneOpen)+'"><span>انجام‌شده ('+faNum(done.length)+')</span><span>'+(doneOpen?'−':'+')+'</span></button>'+
     (doneOpen?done.map(t=>taskRow(t,{showAssignee:room.shared,hideWs:true})).join(''):'')
    :'';
  return filterBar+qaForm+'<div class="card" style="padding:8px 14px">'+rowsHTML+doneHTML+'</div>';
}
function viewWorkspace(){
  const room=wsById(ui.room);
  const roomTasks=DB.tasks.filter(t=>t.ws===room.id);
  const roomProjects=visibleProjects(DB.projects,room.id);
  const todayIso=dstr(0);
  const roomScheduled=roomTasks.filter(t=>!isTaskClosed(t)&&(t.planned||t.due)&&((t.plannedEnd||t.planned||t.due)>=todayIso))
    .sort((a,b)=>(a.planned||a.due).localeCompare(b.planned||b.due)||((Number.isInteger(a.plannedStartMin)?a.plannedStartMin:9999)-(Number.isInteger(b.plannedStartMin)?b.plannedStartMin:9999)))
    .slice(0,20);
  const owned=room.shared&&isWsOwnerUI(room);
  // UW-03: Workspace Health Summary KPI Bar
  const kOpen=roomTasks.filter(t=>!isTaskClosed(t)&&taskStatusOf(t)==='open').length;
  const kIp=roomTasks.filter(t=>!isTaskClosed(t)&&taskStatusOf(t)==='in_progress').length;
  const kOd=roomTasks.filter(t=>!isTaskClosed(t)&&t.due&&t.due<todayIso).length;
  const kDone=roomTasks.filter(t=>t.done).length;
  const kpiBar='<div class="ws-kpi-bar" aria-label="خلاصه وضعیت فضا">'+
    '<div class="ws-kpi"><b>'+faNum(kOpen)+'</b><small>باز</small></div>'+
    '<div class="ws-kpi"><b>'+faNum(kIp)+'</b><small>در حال انجام</small></div>'+
    '<div class="ws-kpi"><b>'+faNum(kOd)+'</b><small>عقب‌افتاده</small></div>'+
    '<div class="ws-kpi"><b>'+faNum(kDone)+'</b><small>انجام‌شده</small></div>'+
  '</div>';
  // UW-06: Workspace Daily Logs section
  const wsLogs=(typeof dnLoadCache==='function'?dnLoadCache():[]).filter(e=>e&&e.workspaceId===room.id).slice(0,5);
  const wsLogsHTML=wsLogs.length
    ?'<section class="card" style="padding:12px 14px;margin-top:14px" aria-label="لاگ‌های این فضا"><h2 class="sec" style="margin-bottom:6px">لاگ‌های اخیر این فضا</h2>'+
      wsLogs.map(e=>'<div class="review-item"><span class="grow"><span class="dn-time">'+esc(e.entryTime)+'</span> '+(e.isImportant?'<span class="dn-imp-badge">مهم</span> ':'')+esc(e.content)+'<br><span class="small muted">'+esc(dateLabel(e.noteDate))+'</span></span>'+
        '<button type="button" class="btn ghost sm" data-dn-open-date="'+esc(e.noteDate)+'">بازکردن</button></div>').join('')+
    '</section>'
    :'';
  // UW-07: Quick jump to Calendar & Weekly Review filtered to this workspace
  const head='<button type="button" class="btn ghost sm" data-nav="workspaces">'+ic('chevR','sm')+'همهٔ فضاها</button>'+
    '<div class="page-head" style="margin-top:12px"><div><h1 dir="auto">'+esc(room.name)+'</h1></div>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">'+
      '<button type="button" class="btn ghost sm" data-action="ws-open-cal" data-id="'+esc(room.id)+'">تقویم این فضا</button>'+
      '<button type="button" class="btn ghost sm" data-action="ws-open-review" data-id="'+esc(room.id)+'">مرور هفتگی این فضا</button>'+
      '<button type="button" class="btn primary" data-action="new-task-room">'+ic('plus','sm')+'کار جدید در این فضا</button>'+
    '</div></div>'+
    '<nav class="toolbar room-actions" id="room-actions" aria-label="بخش‌های فضا">'+
    [['overview','نمای کلی'],...(room.shared?[['members','اعضا و دعوت‌ها']]:[]),['manage','تنظیمات فضا']].map(([v,l])=>
    '<button type="button" class="btn ghost" data-action="room-detail" data-id="'+v+'" aria-pressed="'+((ui.roomDetail||'overview')===v)+'">'+l+'</button>').join('')+'</nav>';
  if(ui.roomDetail==='manage')return head+'<div class="card"><h2 class="sec">نام و رنگ فضا</h2>'+
    (owned?'<button type="button" class="btn ghost" data-action="edit-workspace">ویرایش نام و رنگ</button>':
      '<p class="muted">'+(room.shared?'فقط مالک می‌تواند نام و رنگ فضا را تغییر دهد.':'این فضای شخصی است.')+'</p>')+
    '</div><div class="card" style="margin-top:12px"><h2 class="sec">حذف فضا</h2>'+
    (owned&&!room.isBase?'<p class="muted">فقط فضای خالی حذف می‌شود.</p><button type="button" class="btn danger-ghost" data-action="delete-workspace">بررسی و حذف فضا</button>':
      '<p class="muted">'+(!room.shared?'فضای شخصی قابل حذف نیست.':room.isBase?'فضای پایهٔ حساب قابل حذف نیست.':'حذف فضا در اختیار مالک آن است.')+'</p>')+'</div>';
  const projectsSec='<section aria-label="پروژه‌های این فضا"><div class="sec-head"><h2 class="sec">'+ic('folder')+'پروژه‌های این فضا</h2>'+
    '<button type="button" class="btn ghost sm" data-action="new-project" data-id="'+esc(room.id)+'">'+ic('plus','sm')+'پروژهٔ جدید</button></div>'+
    (roomProjects.length?'<div class="proj-grid">'+roomProjects.map(projCard).join('')+'</div>'
      :'<div class="card">'+emptyState('در این فضا پروژه‌ای نیست','پروژه‌ها را خودتان بسازید تا کارها را دسته‌بندی کنید.','','')+'</div>')+'</section>';
  if(!room.shared){
    return head+kpiBar+projectsSec+wsLogsHTML+
    '<section aria-label="کارهای شخصی" style="margin-top:22px"><div class="sec-head"><h2 class="sec">کارهای این فضا</h2></div>'+
    wsTasksListHTML(room,roomTasks,roomProjects)+'</section>';
  }
  const sharedTeamSection='<section aria-label="تیم‌های این فضا"><div class="sec-head"><h2 class="sec">'+ic('users')+'تیم‌ها</h2><button type="button" class="btn ghost sm" data-action="new-team">'+ic('plus','sm')+'تیم جدید</button></div>'+
    '<div class="team-grid">'+(room.teams||[]).map(team=>{
      const open=DB.tasks.filter(t=>t.ws===room.id&&t.teamId===team.id&&!t.done).length;
      const candidates=room.members.filter(m=>!team.members.includes(m.id));
      const teamMemberNames=team.members.map(id=>{const m=memberById(room.id,id);return m?memberDisplayName(m,room.members):id;});
      return '<article class="team-card"><h3><span class="dot" style="background:'+safeColor(room.color)+'"></span>تیم '+esc(team.name)+'</h3>'+
        '<div class="small muted">'+(teamMemberNames.length?teamMemberNames.map(esc).join('، '):'هنوز عضوی ندارد')+'</div>'+
        '<div style="margin-top:8px"><span class="tag">'+faNum(open)+' کار باز</span></div>'+
        (candidates.length&&canManageTeamUI(room,team)?'<div class="team-add"><select data-team-add="'+esc(team.id)+'" aria-label="انتخاب عضو برای افزودن به تیم '+esc(team.name)+'">'+candidates.map(m=>'<option value="'+esc(m.id)+'">'+esc(memberDisplayName(m,room.members))+'</option>').join('')+'</select>'+
          '<button type="button" class="btn ghost sm" data-action="add-team-member" data-id="'+esc(team.id)+'">'+ic('plus','sm')+'افزودن عضو</button></div>'
          :(candidates.length?'<div class="tiny muted" style="margin-top:12px">افزودن عضو تیم با سازندهٔ تیم یا مالک فضاست.</div>':'<div class="tiny muted" style="margin-top:12px">همهٔ اعضای فضا در این تیم هستند.</div>'))+
        '</article>';
    }).join('')+'</div></section>';
  if(ui.roomDetail==='members')return head+(owned?'<div class="room-bar"><button type="button" class="btn ghost sm" data-action="invite-room">دعوت عضو</button><button type="button" class="btn ghost sm" data-action="invite-list">دعوت‌های فعال</button></div>':'')+
    sharedTeamSection+'<section aria-label="اعضای فضا"><h2 class="sec">اعضا</h2><div class="card">'+membersListHTML(room)+'</div></section>';
  // UW-08: Shared workspace assignment breakdown
  const unassigned=roomTasks.filter(t=>!t.done&&!t.assigneeId&&!t.teamId).length;
  const assignBreakdown='<div class="tasks-chips-scroll" aria-label="تفکیک مسئولیت">'+
    '<button type="button" class="today-ws-chip'+(!ui.roomMemberFilter?' active':'')+'" data-action="ws-member-filter" data-id="">همه اعضا</button>'+
    '<button type="button" class="today-ws-chip'+(ui.roomMemberFilter==='__unassigned__'?' active':'')+'" data-action="ws-member-filter" data-id="__unassigned__">بی‌مسئول ('+faNum(unassigned)+')</button>'+
    (room.members||[]).map(m=>{
      const cnt=roomTasks.filter(t=>!t.done&&t.assigneeId===m.id).length;
      return '<button type="button" class="today-ws-chip'+(ui.roomMemberFilter===m.id?' active':'')+'" data-action="ws-member-filter" data-id="'+esc(m.id)+'">'+esc(memberDisplayName(m,room.members))+' ('+faNum(cnt)+')</button>';
    }).join('')+
  '</div>';
  return head+kpiBar+privacyNoteHTML()+sharedTeamSection+projectsSec+wsLogsHTML+
    '<div class="today-grid" style="margin-top:22px"><div class="col-stack">'+
      '<section aria-label="کارهای مشترک"><div class="sec-head"><h2 class="sec">کارهای مشترک</h2></div>'+assignBreakdown+
      wsTasksListHTML(room,roomTasks,roomProjects)+'</section>'+
      '<section aria-label="تقویم مشترک"><div class="sec-head"><h2 class="sec">برنامهٔ مشترک پیش رو</h2><button type="button" class="more" data-action="new-task-room">+ کار مشترک</button></div>'+
      '<div class="card" style="padding:8px 16px">'+(roomScheduled.length?roomScheduled.map(t=>{
        const dStr=t.planned?taskPlanDateText(t):(t.due?dateLabel(t.due):'');
        const tStr=(t.planned&&Number.isInteger(t.plannedStartMin))?' · '+taskPlanTimeText(t):'';
        const dueNote=(t.planned&&t.due)?' · سررسید: '+dateLabel(t.due):(!t.planned&&t.due?'سررسید: ':'');
        const hasConf=t.planned&&conflictsFor(t.planned).has(t.id);
        return '<div class="review-item"><span class="dot" style="background:'+safeColor(room.color)+'"></span><span class="grow"><b>'+esc(t.title)+'</b> '+(hasConf?'<span class="conflict-tag">'+ic('alert','sm')+'تداخل زمانی</span>':'')+'<br><span class="small muted">'+esc((!t.planned&&t.due?dueNote:'')+dStr+tStr+(t.planned&&t.due?dueNote:''))+(t.recurrence?' · '+esc(t.recurrence):'')+'</span></span>'+
          '<button type="button" class="btn ghost sm" data-action="open-task" data-id="'+esc(t.id)+'">باز کردن</button></div>';
      }).join('')
        :emptyState('کار زمان‌داری در این فضا ثبت نشده است.','','',''))+'</div></section>'+
    '</div><div class="col-stack">'+
      '<section aria-label="اعضای فضا"><div class="sec-head"><h2 class="sec">اعضا</h2></div><div class="card" style="padding:8px 16px">'+
      membersListHTML(room)+
      '</div></section>'+
    '</div></div>';
}

function reviewSnapshot(tasks,today){
  const past=isoAddDays(today,-6),next=isoAddDays(today,6);
  const eligible=tasks.filter(t=>!t.inbox&&isTodayEligible(t));
  const dueWeek=eligible.filter(t=>!isTaskCanceled(t)&&t.due&&t.due>=past&&t.due<=today);
  const overdue=eligible.filter(t=>!isTaskClosed(t)&&t.due&&t.due<today).sort((a,b)=>a.due.localeCompare(b.due));
  const active=eligible.filter(t=>taskStatusOf(t)==='in_progress');
  const dueSoon=eligible.filter(t=>!isTaskClosed(t)&&t.due&&t.due>=today&&t.due<=next).sort((a,b)=>a.due.localeCompare(b.due));
  const undated=eligible.filter(t=>!isTaskClosed(t)&&!t.due&&!t.planned);
  const canceledCount=eligible.filter(t=>isTaskCanceled(t)).length;
  return {dueWeek,overdue,active,dueSoon,undated,canceledCount};
}
function reviewSnapshotHTML(){
  const r=reviewSnapshot(DB.tasks,dstr(0));
  const groups=[['عقب‌افتاده',r.overdue],['در حال انجام',r.active],['سررسید هفت روز پیش رو (با امروز)',r.dueSoon],['بدون تاریخ انجام و سررسید',r.undated]];
  const focus=r.overdue[0]||r.active[0]||r.dueSoon[0];
  return '<section class="card review-snapshot" aria-label="خلاصه مرور هفتگی"><h2 class="sec">نمای کلی</h2><p class="small muted">از '+faNum(r.dueWeek.length)+' کار با سررسید در هفت روز منتهی به امروز، '+faNum(r.dueWeek.filter(t=>t.done).length)+' مورد اکنون تکمیل شده است.'+(r.canceledCount?' · '+faNum(r.canceledCount)+' کار لغو‌شده':'')+'</p>'+
    (focus?'<div class="review-focus"><span class="small muted">پیشنهاد برای شروع مرور</span> <button type="button" class="review-title" data-action="open-task" data-id="'+esc(focus.id)+'">'+esc(focus.title)+'</button></div>':'')+
    '<div class="review-snapshot-groups">'+groups.map(([label,list])=>'<details><summary>'+esc(label)+' <b>'+faNum(list.length)+'</b></summary>'+(list.length?list.map(t=>'<div class="review-item"><span class="grow"><button type="button" class="review-title" data-action="open-task" data-id="'+esc(t.id)+'">'+esc(t.title)+'</button><br><span class="small muted">'+esc(wsById(t.ws).name)+(t.due?' · '+esc(dateLabel(t.due)):'')+'</span></span></div>').join(''):'<p class="small muted">موردی نیست.</p>')+'</details>').join('')+'</div></section>';
}
/* ---- Weekly Review UX helpers (UR-01..UR-10, zero schema changes) ---- */
function reviewTop3Key(){return 'karnama.review-top3.v1:'+String(CURRENT_USER?.id||'local');}
function reviewTop3Load(weekKey){
  try{
    const m=JSON.parse(localStorage.getItem(reviewTop3Key())||'{}');
    return Array.isArray(m?.[weekKey])?m[weekKey].slice(0,3):[];
  }catch{return [];}
}
function reviewTop3Save(weekKey,ids){
  try{
    const m=JSON.parse(localStorage.getItem(reviewTop3Key())||'{}');
    const obj=m&&typeof m==='object'&&!Array.isArray(m)?m:{};
    obj[weekKey]=Array.isArray(ids)?ids.slice(0,3):[];
    localStorage.setItem(reviewTop3Key(),JSON.stringify(obj));
  }catch{}
}
function reviewWeekBounds(weekOffset){
  const startOff=-dowIdx(BASE)+7*(weekOffset||0);
  return {startOff,endOff:startOff+6,startIso:dstr(startOff),endIso:dstr(startOff+6)};
}
function reviewTaskDoneInRange(t,startIso,endIso){
  if(!t||!t.done)return false;
  const refDate=t.planned||t.due||(t.updatedAt?new Date(t.updatedAt).toISOString().slice(0,10):null);
  return Boolean(refDate&&refDate>=startIso&&refDate<=endIso);
}
function reviewScheduledMinInRange(tasks,startIso,endIso){
  let total=0;
  for(const t of tasks){
    if(!Number.isInteger(t.plannedStartMin)||!t.planned)continue;
    if(t.planned>=startIso&&t.planned<=endIso){
      const end=Number.isInteger(t.plannedEndMin)?t.plannedEndMin:(t.plannedStartMin+60);
      if(end>t.plannedStartMin)total+=end-t.plannedStartMin;
    }
  }
  return total;
}
function reviewDeltaText(cur,prev,unit){
  const d=cur-prev;
  const sign=d>0?'+':d<0?'−':'';
  return faNum(cur)+(unit?' '+unit:'')+' در برابر '+faNum(prev)+' ('+sign+faNum(Math.abs(d))+')';
}
function reviewBuildMarkdown(wb,wsMatch){
  const rangeLbl=fmtDay.format(new Date(wb.startIso+'T12:00:00'))+' تا '+fmtDay.format(new Date(wb.endIso+'T12:00:00'));
  const doneTasks=DB.tasks.filter(t=>wsMatch(t)&&reviewTaskDoneInRange(t,wb.startIso,wb.endIso));
  const habits=sortHabits(activeHabits(DB.habits));
  const logs=dnLoadCache().filter(e=>e&&e.noteDate>=wb.startIso&&e.noteDate<=wb.endIso&&e.isImportant&&(!ui.reviewWs||e.workspaceId===ui.reviewWs));
  const top3Ids=reviewTop3Load(wb.startIso);
  const top3=top3Ids.map(id=>DB.tasks.find(t=>t.id===id)).filter(Boolean);
  const lines=['# مرور هفتگی کارنما — '+rangeLbl,''];
  lines.push('## دستاوردهای تکمیل‌شده');
  if(!doneTasks.length)lines.push('- موردی ثبت نشده است.');
  else{
    const byWs=new Map();
    doneTasks.forEach(t=>{const k=wsById(t.ws).name;if(!byWs.has(k))byWs.set(k,[]);byWs.get(k).push(t);});
    for(const [wName,items] of byWs){
      lines.push('### '+wName);
      items.forEach(t=>lines.push('- [x] '+t.title));
    }
  }
  lines.push('','## پایبندی به عادت‌ها');
  if(!habits.length)lines.push('- عادت فعالی ثبت نشده است.');
  else habits.forEach(h=>{const pr=habitWeeklyProgress(h,wb.endIso);lines.push('- '+h.name+': '+pr.done+'/'+pr.target);});
  lines.push('','## لاگ‌های مهم این هفته');
  if(!logs.length)lines.push('- مورد مهمی ثبت نشده است.');
  else logs.forEach(e=>lines.push('- ['+e.noteDate+' '+e.entryTime+'] '+e.content));
  lines.push('','## ۳ اولویت هفتهٔ آینده');
  if(!top3.length)lines.push('- اولویتی انتخاب نشده است.');
  else top3.forEach((t,i)=>lines.push((i+1)+'. '+t.title));
  return lines.join('\n');
}
function viewReview(){
  if(ui.reviewWs&&!DB.workspaces.some(w=>w.id===ui.reviewWs))ui.reviewWs='';
  const wsMatch=t=>!ui.reviewWs||t.ws===ui.reviewWs;
  const wOff=ui.reviewWeekOffset||0;
  const wb=reviewWeekBounds(wOff);
  const pwb=reviewWeekBounds(wOff-1);
  const rangeLabel=fmtDay.format(new Date(wb.startIso+'T12:00:00'))+' تا '+fmtDay.format(new Date(wb.endIso+'T12:00:00'));

  // UR-01: Week navigation
  const navHTML='<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">'+
    '<button type="button" class="btn ghost sm" data-action="review-week-nav" data-dir="-1">هفتهٔ قبل</button>'+
    (wOff?'<button type="button" class="btn ghost sm" data-action="review-week-today">این هفته</button>':'')+
    '<button type="button" class="btn ghost sm" data-action="review-week-nav" data-dir="1">هفتهٔ بعد</button>'+
    '<button type="button" class="btn primary sm" data-action="review-copy-md">کپی خلاصهٔ Markdown</button>'+
  '</div>';

  // UR-05: Workspace filter chips
  const wsChips='<div class="today-ws-chips" role="group" aria-label="فیلتر فضای کاری مرور هفتگی">'+
    '<button type="button" class="today-ws-chip'+(!ui.reviewWs?' active':'')+'" data-action="review-ws" data-ws="">همهٔ فضاها</button>'+
    DB.workspaces.map(w=>'<button type="button" class="today-ws-chip'+(ui.reviewWs===w.id?' active':'')+'" data-action="review-ws" data-ws="'+esc(w.id)+'">'+esc(w.name)+'</button>').join('')+
  '</div>';

  // UR-02: Week-over-week comparison deltas
  const filteredAll=DB.tasks.filter(wsMatch);
  const curDone=filteredAll.filter(t=>reviewTaskDoneInRange(t,wb.startIso,wb.endIso));
  const prevDone=filteredAll.filter(t=>reviewTaskDoneInRange(t,pwb.startIso,pwb.endIso));
  const curMin=reviewScheduledMinInRange(filteredAll,wb.startIso,wb.endIso);
  const prevMin=reviewScheduledMinInRange(filteredAll,pwb.startIso,pwb.endIso);
  const habitsActive=sortHabits(activeHabits(DB.habits));
  const habitPct=endIso=>{
    if(!habitsActive.length)return 0;
    const sum=habitsActive.reduce((s,h)=>{const pr=habitWeeklyProgress(h,endIso);return s+(pr.target?pr.done/pr.target:0);},0);
    return Math.round((sum/habitsActive.length)*100);
  };
  const curHabPct=habitPct(wb.endIso),prevHabPct=habitPct(pwb.endIso);
  const deltaHTML='<div class="review-delta-grid" aria-label="مقایسه با هفته قبل">'+
    '<div class="review-delta-card"><small>کارهای تکمیل‌شده</small><b>'+faNum(curDone.length)+'</b><span class="review-delta-sub">'+reviewDeltaText(curDone.length,prevDone.length,'')+'</span></div>'+
    '<div class="review-delta-card"><small>نرخ پایبندی به عادت‌ها</small><b>'+faNum(curHabPct)+'%</b><span class="review-delta-sub">'+reviewDeltaText(curHabPct,prevHabPct,'%')+'</span></div>'+
    '<div class="review-delta-card"><small>زمان برنامه‌ریزی‌شده</small><b>'+durLabel(curMin)+'</b><span class="review-delta-sub">'+reviewDeltaText(Math.round(curMin/60*10)/10,Math.round(prevMin/60*10)/10,'ساعت')+'</span></div>'+
  '</div>';

  // UR-03: Completed achievements grouped by Workspace/Project
  const achGroups=new Map();
  curDone.forEach(t=>{
    const pr=t.project&&projById(t.project)?projById(t.project).name:'';
    const gk=wsById(t.ws).name+(pr?' · '+pr:'');
    if(!achGroups.has(gk))achGroups.set(gk,[]);
    achGroups.get(gk).push(t);
  });
  const achHTML='<section aria-label="دستاوردهای این هفته"><div class="sec-head"><h2 class="sec">دستاوردهای این هفته ('+faNum(curDone.length)+')</h2></div>'+
    (achGroups.size?[...achGroups.entries()].map(([lbl,items])=>
      '<details class="review-ach-group" open><summary><span>'+esc(lbl)+'</span><span class="tag">'+faNum(items.length)+'</span></summary>'+
      items.map(t=>'<div class="review-item"><span class="grow"><button type="button" class="review-title" data-action="open-task" data-id="'+esc(t.id)+'">'+esc(t.title)+'</button></span></div>').join('')+'</details>'
    ).join(''):'<div class="card" style="padding:10px 14px"><p class="small muted" style="margin:0">در این هفته کار تکمیل‌شده‌ای ثبت نشده است.</p></div>')+'</section>';

  // UR-07: Next Week Top 3 Priorities
  const top3Ids=reviewTop3Load(wb.startIso);
  const top3Tasks=top3Ids.map(id=>filteredAll.find(t=>t.id===id&&!t.done)).filter(Boolean);
  const top3HTML='<section class="review-top3-card" aria-label="۳ اولویت هفته آینده">'+
    '<div class="sec-head" style="margin-bottom:4px"><h2 class="sec">★ ۳ اولویت هفتهٔ آینده <span class="tag">'+faNum(top3Tasks.length)+'/۳</span></h2></div>'+
    (top3Tasks.length?top3Tasks.map(t=>'<div class="today-focus-item"><button type="button" class="review-title" data-action="open-task" data-id="'+esc(t.id)+'">'+esc(t.title)+'</button>'+
      '<button type="button" class="btn ghost sm" data-action="review-top3-pin" data-id="'+esc(t.id)+'" data-week="'+esc(wb.startIso)+'">حذف</button></div>').join('')
    :'<p class="small muted" style="margin:0">از بخش «ناتمام‌های این هفته» یا «مهلت‌های پیش رو» تا ۳ اولویت انتخاب کنید.</p>')+
  '</section>';

  // UR-06: Stagnant tasks (> 14 days old, open & unscheduled)
  const STAGNANT_MS=14*86400000;
  const stagnant=filteredAll.filter(t=>!isTaskClosed(t)&&!t.planned&&!t.due&&(Date.now()-(t.createdAt||t.updatedAt||Date.now()))>STAGNANT_MS);
  const stagnantHTML=stagnant.length
    ?'<details class="review-ach-group" aria-label="کارهای راکد"><summary><span>کارهای راکد بیش از ۱۴ روز</span><span class="tag">'+faNum(stagnant.length)+'</span></summary>'+
      stagnant.map(t=>'<div class="review-item"><span class="grow"><button type="button" class="review-title" data-action="open-task" data-id="'+esc(t.id)+'">'+esc(t.title)+'</button><br><span class="small muted">'+esc(wsById(t.ws).name)+'</span></span>'+
        '<button type="button" class="btn ghost sm" data-action="plan-week" data-id="'+esc(t.id)+'">این هفته</button>'+
        (canToggleTaskUI(t)?'<button type="button" class="btn ghost sm" data-action="cancel-task-dialog" data-id="'+esc(t.id)+'">لغو</button>':'')+
        (canToggleTaskUI(t)?'<button type="button" class="btn danger-ghost sm" data-action="close-task" data-id="'+esc(t.id)+'">بستن</button>':'')+'</div>').join('')+
    '</details>'
    :'';

  const unfinished=(wOff===0?reviewUnfinished(DB.tasks,dstr(0)):reviewUnfinished(DB.tasks,wb.endIso)).filter(wsMatch);
  // Same eligibility as «ناتمام‌ها» (reviewUnfinished): own, non-inbox
  // tasks only — not tasks assigned to other members.
  const upcoming=filteredAll.filter(t=>!isTaskClosed(t)&&!t.inbox&&t.assignee==='me'&&t.due&&offOf(t.due)>=1&&offOf(t.due)<=7).sort((a,b)=>a.due.localeCompare(b.due));
  const wsList=ui.reviewWs?DB.workspaces.filter(w=>w.id===ui.reviewWs):DB.workspaces;
  const maxOpen=Math.max(1,...wsList.map(w=>filteredAll.filter(t=>t.ws===w.id&&!isTaskClosed(t)).length));
  const wsMins=wsList.map(w=>({w,min:reviewScheduledMinInRange(filteredAll.filter(t=>t.ws===w.id),wb.startIso,wb.endIso),open:filteredAll.filter(t=>t.ws===w.id&&!isTaskClosed(t)).length}));
  const maxMin=Math.max(1,...wsMins.map(x=>x.min));

  return '<div class="page-head"><div><h1>مرور هفتگی</h1><div class="sub">'+esc(rangeLabel)+(wOff===0?' (این هفته)':'')+'</div></div>'+navHTML+'</div>'+
    wsChips+deltaHTML+top3HTML+reviewSnapshotHTML()+dnWeeklyReviewHTML(wb.startIso,wb.endIso,ui.reviewWs)+
    '<div class="today-grid"><div class="col-stack">'+
      achHTML+
      '<section aria-label="کارهای ناتمام"><div class="sec-head"><h2 class="sec">ناتمام‌های این هفته</h2></div><div class="card" style="padding:8px 16px">'+
      (unfinished.length?unfinished.map(t=>'<div class="review-item"><span class="grow"><button type="button" class="review-title" data-action="open-task" data-id="'+esc(t.id)+'">'+esc(t.title)+'</button><br><span class="small muted">'+esc(wsById(t.ws).name)+(t.due?' · مهلت '+dateLabel(t.due):'')+'</span></span>'+
        '<button type="button" class="btn ghost sm" data-action="review-top3-pin" data-id="'+esc(t.id)+'" data-week="'+esc(wb.startIso)+'">'+(top3Ids.includes(t.id)?'★ اولویت':'☆ اولویت')+'</button>'+
        '<button type="button" class="btn ghost sm" data-action="carry-over" data-id="'+esc(t.id)+'">انتقال به هفتهٔ بعد</button>'+
        '<button type="button" class="btn ghost sm" data-action="cancel-task-dialog" data-id="'+esc(t.id)+'">لغو</button>'+
        '<button type="button" class="btn danger-ghost sm" data-action="close-task" data-id="'+esc(t.id)+'">بستن</button></div>').join('')
        :emptyState('چیزی ناتمام نمانده است','هفتهٔ تمیزی داشتید.','',''))+'</div></section>'+
      '<section aria-label="مهلت‌های پیش رو"><div class="sec-head"><h2 class="sec">مهلت‌های هفتهٔ پیش رو</h2></div><div class="card" style="padding:8px 16px">'+
      (upcoming.length?upcoming.map(t=>'<div class="review-item"><span class="grow"><button type="button" class="review-title" data-action="open-task" data-id="'+esc(t.id)+'">'+esc(t.title)+'</button><br><span class="small muted">'+esc(wsById(t.ws).name)+' · مهلت '+dateLabel(t.due)+'</span></span>'+
        '<button type="button" class="btn ghost sm" data-action="review-top3-pin" data-id="'+esc(t.id)+'" data-week="'+esc(wb.startIso)+'">'+(top3Ids.includes(t.id)?'★ اولویت':'☆ اولویت')+'</button>'+
        '<button type="button" class="btn ghost sm" data-action="plan-tomorrow" data-id="'+esc(t.id)+'">برنامه‌ریزی برای فردا</button>'+
      '</div>').join('')
        :emptyState('مهلتی در هفتهٔ پیش رو نیست','','',''))+'</div></section>'+
      stagnantHTML+
    '</div><div class="col-stack">'+
      '<section aria-label="پایبندی به عادت‌ها"><div class="sec-head"><h2 class="sec">پایبندی به عادت‌ها</h2></div><div class="card">'+
      (habitsActive.length?habitsActive.map(h=>{const pr=habitWeeklyProgress(h,wb.endIso);const pct=Math.round(pr.done/pr.target*100);
        return '<div class="bar-row"><span>'+esc(h.name)+'</span><span class="bar-track"><i style="width:'+Math.min(100,pct)+'%;background:var(--lime)"></i></span><span class="muted">'+faNum(pr.done)+'/'+faNum(pr.target)+'</span></div>';}).join('')
        :'<p class="small muted" style="margin:0">هنوز عادت فعالی ثبت نشده است.</p>')+
      '</div></section>'+
      '<section aria-label="توزیع زمان بر اساس فضا"><div class="sec-head"><h2 class="sec">توزیع زمان بر اساس فضا</h2></div><div class="card">'+
      wsMins.map(({w,min,open})=>
        '<div class="bar-row"><span>'+esc(w.name)+'</span><span class="bar-track"><i style="width:'+Math.round(min/maxMin*100)+'%;background:'+safeColor(w.color)+'"></i></span><span class="muted">'+durLabel(min)+' · '+faNum(open)+' باز</span></div>'
      ).join('')+
      '</div></section>'+
      '<section aria-label="حجم کار بر اساس فضا"><div class="sec-head"><h2 class="sec">حجم کار باز بر اساس فضا</h2></div><div class="card">'+
      wsList.map(w=>{const n=filteredAll.filter(t=>t.ws===w.id&&!t.done).length;
        return '<div class="bar-row"><span>'+esc(w.name)+'</span><span class="bar-track"><i style="width:'+Math.round(n/maxOpen*100)+'%;background:'+safeColor(w.color)+'"></i></span><span class="muted">'+faNum(n)+' کار</span></div>';}).join('')+
      '</div></section>'+
    '</div></div>';
}

function accountRoleLabel(){
  if(!CURRENT_USER)return 'وارد نشده‌اید';
  return CURRENT_USER.displayName+(CURRENT_USER.isSiteOwner?' · مالک سایت':CURRENT_USER.role==='owner'?' · مالک':' · عضو');
}
/* ================= settings (sectioned redesign) =================
   Seven sections with status chips; mobile shows the section list
   (account card on top) and opens each section as its own page with a
   back button, desktop shows a settings side-nav + content pane.
   Search indexes every settings row and names its section above each
   hit. Sensitive actions live in a «ناحیهٔ حساس» at the bottom of
   their own section. All flows keep their real endpoints. */
function settingsChipFor(id){
  switch(id){
    case 'account':
      if(!CURRENT_USER)return null;
      return {t:CURRENT_USER.isSiteOwner?'مالک سایت':CURRENT_USER.role==='owner'?'مالک':'عضو',
        c:CURRENT_USER.isSiteOwner?'on':''};
    case 'notif':
      if(NOTIF.status==='enabled')return {t:'اعلان فعال',c:'on'};
      if(NOTIF.status==='permission')return {t:'اعلان خاموش',c:''};
      if(NOTIF.status==='loading')return {t:'در حال بررسی…',c:''};
      return {t:'نیازمند توجه',c:'warn'};
    case 'devices':
      return DEVICES.list?{t:faNum(DEVICES.list.filter(d=>d.status==='active').length)+' دستگاه فعال',c:''}:null;
    case 'data':
      return {t:'JSON',c:''};
    case 'google':
      if(GCAL.status==='connected')return {t:'متصل',c:'on'};
      if(GCAL.status==='unconfigured')return {t:'تنظیم نشده',c:'warn'};
      if(GCAL.status==='loading')return {t:'در حال بررسی…',c:''};
      if(GCAL.status==='error')return {t:'نیازمند توجه',c:'warn'};
      return {t:'متصل نیست',c:''};
    case 'owner':
      return SITE_ADMIN.users?{t:faNum(SITE_ADMIN.users.length)+' کاربر',c:''}:{t:'مالک سایت',c:'on'};
    case 'help':
      return {t:'۵ میانبر',c:''};
  }
  return null;
}
function settingsSections(){
  const all=[
    {id:'account',icon:'shield',title:'حساب و امنیت',sub:'مشخصات حساب، کد بازیابی، خروج',group:'شما'},
    {id:'notif',icon:'bell',title:'اعلان‌ها',sub:'اعلان روی این دستگاه و آزمایش آن',group:'شما'},
    {id:'devices',icon:'phone',title:'دستگاه‌ها و دعوت',sub:'دستگاه‌های جفت‌شده، جفت‌سازی تازه، دعوت عضو',group:'شما'},
    {id:'data',icon:'data',title:'داده‌ها',sub:'برون‌بری، وارد کردن، سطل بازیابی',group:'برنامه'},
    {id:'google',icon:'cal',title:'تقویم گوگل',sub:'اختیاری — همگام‌سازی برنامه با تقویم گوگل',group:'برنامه'},
    {id:'help',icon:'key',title:'راهنما',sub:'میانبرهای کیبورد دسکتاپ',group:'برنامه'},
    {id:'owner',icon:'users',title:'دعوت و کاربران',sub:'فقط مالک سایت — دعوت به کارنما و حساب‌ها',group:'مالک سایت'}
  ];
  return all.filter(s=>s.id!=='owner'||CURRENT_USER?.isSiteOwner);
}
const settingsSectionById=id=>settingsSections().find(s=>s.id===id)||null;
/* Search index: every settings row, with its section. */
const SETTINGS_INDEX=[
  ['account','حساب کاربری','نام و نقش حساب شما','نام نقش پروفایل'],
  ['account','کد بازیابی حساب','برای وقتی همهٔ دستگاه‌ها را از دست بدهید؛ فقط یک بار نشان داده می‌شود','ریکاوری recovery گم دستگاه'],
  ['account','خروج از حساب','در ناحیهٔ حساس حساب و امنیت','لاگ اوت sign out'],
  ['notif','اعلان روی این دستگاه','فعال‌سازی یا غیرفعال کردن اعلان مرورگر همین دستگاه','نوتیفیکیشن push یادآوری'],
  ['notif','ارسال اعلان آزمایشی','برای مطمئن شدن از رسیدن اعلان','تست آزمایش'],
  ['devices','دستگاه‌های متصل','دستگاه‌های جفت‌شدهٔ حساب شما','موبایل لپ تاپ سشن نشست'],
  ['devices','جفت‌سازی دستگاه جدید','با کد جفت‌سازی یا QR، بدون رمز','qr کد ورود دستگاه تازه'],
  ['devices','دعوت عضو به فضای مشترک','لینک دعوت برای فضای کاری مشترک','عضو تیم اشتراک لینک'],
  ['devices','لغو دسترسی دستگاه','در ناحیهٔ حساس دستگاه‌ها و دعوت','حذف دستگاه قطع دسترسی'],
  ['data','برون‌بری داده‌ها','دانلود JSON کامل، با تاریخچهٔ کامل عادت‌ها','اکسپورت export پشتیبان بکاپ دانلود json'],
  ['data','وارد کردن داده‌ها (ادغام)','ادغام JSON؛ چیزی حذف یا بازنویسی نمی‌شود','ایمپورت import بازیابی فایل json'],
  ['data','سطل بازیابی','حذف‌شده‌ها تا ۳۰ روز قابل برگشت‌اند','حذف شده trash برگرداندن'],
  ['google','اتصال به گوگل','اختیاری؛ ورود با گوگل هیچ‌وقت اجباری نیست','google تقویم اتصال'],
  ['google','همگام‌سازی اکنون','فرستادن رویدادهای تقویم به تقویم اختصاصی گوگل','سینک sync همگام'],
  ['google','قطع اتصال گوگل','در ناحیهٔ حساس تقویم گوگل','google قطع حذف اتصال'],
  ['owner','دعوت به کارنما','لینک یک‌بارمصرف هفت‌روزه برای حساب مستقل','دعوت سایت لینک کاربر تازه مالک'],
  ['owner','دعوت‌های فعال','تاریخ ساخت و انقضا، و لغو دعوت','لینک فعال انقضا لغو'],
  ['owner','کاربران کارنما','فهرست حساب‌ها، وضعیت و فعال کردن حساب','کاربر حساب ها مدیریت'],
  ['owner','غیرفعال کردن حساب','در ناحیهٔ حساس دعوت و کاربران','مسدود بستن حساب'],
  ['help','میانبرهای کیبورد','کار جدید، جست‌وجو، نماها، راهنما و بستن','کیبورد شورتکات کلید n']
];
const settingsNorm=s=>String(s).toLowerCase()
  .replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/ة/g,'ه')
  .replace(/[‌‏‎]/g,' ').replace(/[ً-ٰٟ]/g,'')
  .replace(/\s+/g,' ').trim();
function settingsSearchHits(query){
  const q=settingsNorm(query);
  if(!q)return [];
  const visible=new Set(settingsSections().map(s=>s.id));
  return SETTINGS_INDEX.filter(r=>visible.has(r[0])&&
    settingsNorm((settingsSectionById(r[0])?.title||'')+' '+r[1]+' '+r[2]+' '+r[3]).includes(q));
}
const setChipHTML=id=>{
  const chip=settingsChipFor(id);
  return chip?'<span class="set-chip'+(chip.c?' '+chip.c:'')+'" data-set-chip="'+id+'">'+esc(chip.t)+'</span>':'';
};
/* Keep nav chips (and the Google danger zone) in sync when async status
   refreshes land without a full render. */
function syncSettingsChips(){
  document.querySelectorAll('[data-set-chip]').forEach(el=>{
    const chip=settingsChipFor(el.dataset.setChip);
    if(!chip)return;
    el.textContent=chip.t;
    el.className='set-chip'+(chip.c?' '+chip.c:'');
  });
  const danger=document.getElementById('gcalDanger');
  if(danger)danger.hidden=GCAL.status!=='connected';
}
const setRow=(title,desc,control,stack)=>
  '<div class="set-row'+(stack?' stack':'')+'"><div class="grow"><b>'+title+'</b>'+
  (desc?'<div class="small muted">'+desc+'</div>':'')+'</div>'+(control||'')+'</div>';
const setCard=(title,inner)=>'<div class="card set-card">'+(title?'<h3 class="set-card-title">'+title+'</h3>':'')+inner+'</div>';
const dangerZoneHTML=inner=>'<div class="danger-zone"><h3>'+ic('alert','sm')+'ناحیهٔ حساس</h3>'+inner+'</div>';
function accountSummary(){
  const shared=DB.workspaces.filter(w=>w.shared).length;
  const role=CURRENT_USER?.isSiteOwner?'مالک سایت':CURRENT_USER?.role==='owner'?'مالک':'عضو';
  return role+' · حساب شخصی'+(shared?' و '+faNum(shared)+' فضای مشترک':'');
}
function settingsAccountCardHTML(){
  const name=CURRENT_USER?.displayName||'حساب کاربری';
  const initial=[...name.trim()][0]||'ک';
  return '<button type="button" class="set-account-card'+((!ui.settingsSection||ui.settingsSection==='account')&&!ui.settingsQuery?' active':'')+'" data-action="settings-go" data-id="account">'+
    '<span class="avatar" aria-hidden="true">'+esc(initial)+'</span>'+
    '<span class="grow"><b>'+esc(name)+'</b><span class="small muted">'+esc(accountSummary())+' · حساب و امنیت</span></span>'+
    '<span class="set-chev" aria-hidden="true">'+ic('chevL','sm')+'</span></button>';
}
function settingsNavHTML(){
  let lastGroup=null,html='';
  settingsSections().forEach(s=>{
    if(s.group!==lastGroup){html+='<div class="set-group-label">'+esc(s.group)+'</div>';lastGroup=s.group;}
    const active=(ui.settingsSection===s.id||(!ui.settingsSection&&s.id==='account'))&&!ui.settingsQuery;
    html+='<button type="button" class="set-nav-item'+(active?' active':'')+'" data-action="settings-go" data-id="'+s.id+'"'+
      (active?' aria-current="page"':'')+'>'+
      '<span class="set-sec-ic" aria-hidden="true">'+ic(s.icon)+'</span>'+
      '<span class="grow"><span class="set-nav-title"><b>'+esc(s.title)+'</b>'+setChipHTML(s.id)+'</span>'+
      '<span class="small muted">'+esc(s.sub)+'</span></span>'+
      '<span class="set-chev" aria-hidden="true">'+ic('chevL','sm')+'</span></button>';
  });
  return '<nav class="set-nav" aria-label="بخش‌های تنظیمات">'+settingsAccountCardHTML()+html+'</nav>';
}
function settingsSectionHeadHTML(s){
  return '<div class="set-pane-head">'+
    '<button type="button" class="btn ghost sm set-back" data-action="settings-back">'+ic('chevR','sm')+'تنظیمات</button>'+
    '<span class="set-sec-ic" aria-hidden="true">'+ic(s.icon)+'</span>'+
    '<span class="grow"><h2>'+esc(s.title)+'</h2><span class="small muted">'+esc(s.sub)+'</span></span>'+
    setChipHTML(s.id)+'</div>';
}
function settingsSearchHTML(){
  const hits=settingsSearchHits(ui.settingsQuery);
  if(!hits.length){
    return '<div class="card set-card set-no-hits"><b>چیزی پیدا نشد</b>'+
      '<span class="small muted">برای «'+esc(ui.settingsQuery.trim())+'» در تنظیمات موردی نیست. یک کلمهٔ کوتاه‌تر امتحان کنید.</span></div>';
  }
  return '<p class="small muted set-hits-count">'+faNum(hits.length)+' مورد در تنظیمات</p>'+
    '<div class="card set-card set-hits">'+hits.map(r=>{
      const sec=settingsSectionById(r[0]);
      return '<button type="button" class="set-hit" data-action="settings-go" data-id="'+r[0]+'">'+
        '<span class="grow"><span class="set-hit-where">'+esc(sec?sec.title:'')+'</span>'+
        '<b>'+esc(r[1])+'</b><span class="small muted">'+esc(r[2])+'</span></span>'+
        '<span class="set-chev" aria-hidden="true">'+ic('chevL','sm')+'</span></button>';
    }).join('')+'</div>';
}
function settingsAccountHTML(){
  const name=CURRENT_USER?.displayName||'حساب کاربری';
  const initial=[...name.trim()][0]||'ک';
  return setCard('', '<div class="set-row"><span class="avatar" aria-hidden="true">'+esc(initial)+'</span>'+
      '<div class="grow"><b>'+esc(name)+'</b><div class="small muted" id="accountInfo">'+esc(accountSummary())+'</div></div>'+
      setChipHTML('account')+'</div>')+
    setCard('بازیابی', setRow('کد بازیابی حساب',
      'وضعیت: '+(CURRENT_USER?.hasRecoveryCode===true?'کد بازیابی دارد':CURRENT_USER?.hasRecoveryCode===false?'کد بازیابی ندارد':'وضعیت کد بازیابی نامشخص است')+'. اگر همهٔ دستگاه‌های جفت‌شده را از دست بدهید، این کد تنها راه برگشت به حساب است. کد تازه، کد قبلی را باطل می‌کند و فقط یک بار نمایش داده می‌شود.',
      '<div class="set-actions"><button type="button" class="btn primary" data-action="recovery-generate">'+ic('lock','sm')+'ساخت کد بازیابی</button></div>',true))+
    dangerZoneHTML(setRow('خروج از حساب',
      'فقط از این دستگاه خارج می‌شوید؛ دستگاه‌های دیگر جفت‌شده می‌مانند.',
      '<button type="button" class="btn danger-ghost" data-action="logout">خروج</button>'));
}
function settingsNotifHTML(){
  return setCard('', '<div class="set-row" id="notifRow">'+notifRowInnerHTML()+'</div>');
}
function settingsDevicesHTML(){
  let list;
  if(DEVICES.failed){
    list=setRow('دریافت دستگاه‌ها ناموفق بود','اتصال را بررسی کنید و دوباره تلاش کنید.',
      '<button type="button" class="btn ghost" data-action="devices-refresh">تلاش دوباره</button>');
  }else if(!DEVICES.list){
    list='<p class="small muted set-loading">در حال دریافت دستگاه‌ها…</p>';
  }else if(!DEVICES.list.length){
    list='<p class="small muted set-loading">دستگاهی ثبت نشده است.</p>';
  }else{
    list=DEVICES.list.map(d=>{
      const active=d.status==='active';
      const last=d.lastActiveAt?new Date(d.lastActiveAt):null;
      const lastTxt=last&&!Number.isNaN(last.getTime())?' · آخرین فعالیت '+last.toLocaleDateString('fa-IR-u-ca-persian'):'';
      return '<div class="set-row"><div class="grow"><b>'+esc(d.displayName)+'</b>'+
      '<div class="small muted">'+(active?'فعال':'لغوشده')+esc(lastTxt)+'</div></div>'+
      (d.isCurrent?'<span class="set-chip on">این دستگاه</span>'
        :active?'<span class="set-chip on">فعال</span>':'<span class="set-chip warn">لغوشده</span>')+'</div>';
    }).join('');
  }
  const shared=DB.workspaces.filter(w=>w.shared);
  const ownedShared=shared.filter(w=>isWsOwnerUI(w));
  const inviteWs=ownedShared.find(w=>w.id===ui.inviteWs)||ownedShared[0]||null;
  const inviteRow=ownedShared.length
    ? setRow('دعوت عضو به فضای مشترک',
        'فضا را انتخاب کنید؛ دعوت‌شده فقط نامش را می‌دهد و وارد همان فضا می‌شود.',
        '<div class="set-actions"><label class="f" for="inviteWsSel" style="margin:0">فضا</label>'+
        '<select id="inviteWsSel" data-invite-ws>'+ownedShared.map(w=>'<option value="'+esc(w.id)+'"'+(inviteWs&&w.id===inviteWs.id?' selected':'')+'>'+esc(w.name)+'</option>').join('')+'</select>'+
        '<button type="button" class="btn ghost" data-action="invite">ساخت لینک دعوت عضو</button></div>',true)
    : shared.length
    ? setRow('دعوت عضو به فضای مشترک',
        'دعوت عضو با مالک هر فضاست؛ شما در فضاهای مشترک فعلی عضو هستید، نه مالک.',
        '',true)
    : setRow('دعوت عضو به فضای مشترک',
        'هنوز فضای مشترکی ندارید؛ اول یک فضای کاری مشترک بسازید تا بتوانید عضو دعوت کنید.',
        '<div class="set-actions"><button type="button" class="btn ghost" data-action="settings-go-workspace">ساخت فضای مشترک</button></div>',true);
  const others=(DEVICES.list||[]).filter(d=>!d.isCurrent&&d.status==='active');
  const danger=others.length
    ? others.map(d=>setRow('لغو دسترسی «'+esc(d.displayName)+'»',
        'آن دستگاه بلافاصله بیرون می‌افتد و برای برگشت باید دوباره جفت شود.',
        '<button type="button" class="btn danger-ghost" data-revoke-device="'+esc(d.id)+'" data-name="'+esc(d.displayName)+'">لغو دسترسی</button>')).join('')
    : '<p class="small muted set-loading">دستگاه دیگری برای لغو دسترسی نیست.</p>';
  return setCard('دستگاه‌های متصل',list)+
    setCard('افزودن',
      setRow('جفت‌سازی دستگاه جدید',
        'بدون رمز و بدون ورود دوباره: کد جفت‌سازی یا QR را در دستگاه تازه وارد کنید.',
        '<div class="set-actions"><button type="button" class="btn primary" data-action="pair-device">نمایش کد و QR</button></div>',true)+
      inviteRow)+
    dangerZoneHTML(danger);
}
function settingsDataHTML(){
  return setCard('پشتیبان و جابه‌جایی',
      setRow('برون‌بری داده‌ها',
        'همهٔ داده‌ها، از جمله تاریخچهٔ کامل عادت‌ها، در یک فایل JSON.',
        '<div class="set-actions"><button type="button" class="btn primary" data-action="export">'+ic('download','sm')+'دانلود JSON</button></div>',true)+
      setRow('وارد کردن داده‌ها (ادغام)',
        'ادغام با داده‌های فعلی؛ چیزی حذف یا بازنویسی نمی‌شود و نتیجهٔ ادغام گزارش داده می‌شود.',
        '<div class="set-actions"><button type="button" class="btn ghost" data-action="import">وارد کردن JSON</button></div>'+
        '<input type="file" id="importFile" accept="application/json" hidden>',true))+
    setCard('حذف‌شده‌ها',
      setRow('سطل بازیابی','حذف‌شده‌ها تا ۳۰ روز قابل بازگردانی‌اند.',
        '<button type="button" class="btn ghost" data-action="trash-open">'+ic('trash','sm')+'مشاهدهٔ حذف‌شده‌ها</button>'));
}
function settingsGoogleHTML(){
  const btn=(action,label,cls)=>'<button type="button" class="btn '+(cls||'ghost')+'" data-action="'+action+'"'+(GCAL.busy?' disabled':'')+'>'+label+'</button>';
  return setCard('', '<div class="set-row" id="gcalRow">'+gcalRowInnerHTML()+'</div>')+
    '<div id="gcalDanger"'+(GCAL.status==='connected'?'':' hidden')+'>'+
    dangerZoneHTML(setRow('قطع اتصال گوگل',
      'همگام‌سازی می‌ایستد؛ تقویم اختصاصی کارنما در گوگل و رویدادهایش دست‌نخورده می‌مانند.',
      btn('gcal-disconnect','قطع اتصال','danger-ghost')))+'</div>';
}
function settingsHelpHTML(){
  const keys=[
    ['n','کار جدید','شیت افزودن کار را از هر نما باز می‌کند'],
    ['/','جست‌وجو','مستقیم داخل کادر جست‌وجوی کارها می‌رود'],
    ['۱ تا ۸','نماها','امروز، کارها، تقویم، عادت‌ها، پروژه‌ها، فضای کاری، مرور و تنظیمات'],
    ['?','راهنما','همین فهرست میانبرها، روی هر صفحه'],
    ['Esc','بستن','دیالوگ باز یا جزئیات کار را می‌بندد']
  ];
  return setCard('میانبرهای کیبورد — دسکتاپ',
      keys.map(k=>'<div class="set-row"><div class="grow"><b>'+k[1]+'</b>'+
        '<div class="small muted">'+k[2]+'</div></div><kbd>'+k[0]+'</kbd></div>').join(''))+
    '<p class="small muted set-note">میانبرها وقتی داخل یک کادر متن تایپ می‌کنید کار نمی‌کنند، تا نوشتن کار خراب نشود.</p>'+
    '<div class="set-actions" style="margin-top:12px"><button type="button" class="btn ghost" data-action="shortcuts">مشاهدهٔ راهنما</button></div>';
}
function siteAdminSectionHTML(){
  if(!CURRENT_USER?.isSiteOwner)return '';
  const inv=SITE_ADMIN.invitations,users=SITE_ADMIN.users;
  if(SITE_ADMIN.failed){
    return setCard('', setRow('دریافت دعوت‌ها و کاربران ناموفق بود','بقیهٔ تنظیمات سر جایشان‌اند؛ دوباره تلاش کنید.',
      '<button type="button" class="btn ghost" data-action="site-admin-refresh">تلاش دوباره</button>'));
  }
  if(!inv||!users){
    return setCard('','<p class="small muted set-loading">در حال دریافت دعوت‌ها و کاربران…</p>');
  }
  const invites=inv.length?inv.map(i=>'<div class="set-row"><span class="grow"><b>لینک دعوت یک‌بارمصرف</b><br>'+
      '<span class="small muted">ساخته‌شده: '+esc(new Date(i.createdAt).toLocaleDateString('fa-IR-u-ca-persian'))+
      ' · انقضا: '+esc(new Date(i.expiresAt).toLocaleDateString('fa-IR-u-ca-persian'))+' · هنوز استفاده نشده</span></span>'+
      '<button type="button" class="btn danger-ghost sm" data-action="site-invite-revoke" data-id="'+esc(i.id)+'">لغو دعوت</button></div>').join('')
    :'<p class="small muted set-loading">دعوت فعالی وجود ندارد.</p>';
  const people=users.map(u=>{
    const joined=u.joinedAt?new Date(u.joinedAt).toLocaleDateString('fa-IR-u-ca-persian'):'—';
    const initial=[...String(u.displayName||'؟').trim()][0]||'؟';
    const tags=(u.isSiteOwner?'<span class="set-chip on">مالک سایت</span>':'')+
      (CURRENT_USER&&u.id===CURRENT_USER.id?'<span class="set-chip">شما</span>':'')+
      (u.status==='disabled'?'<span class="set-chip warn">غیرفعال</span>':'');
    const control=u.status==='disabled'
      ? '<button type="button" class="btn ghost sm" data-action="site-user-enable" data-id="'+esc(u.id)+'" data-name="'+esc(u.displayName)+'">فعال کردن حساب</button>'
      : '<span class="set-chip on">فعال</span>'
        +(u.isSiteOwner?'':'<button type="button" class="btn ghost sm" data-action="site-user-recovery" data-id="'+esc(u.id)+'" data-name="'+esc(u.displayName)+'">صدور کد بازیابی</button>');
    return '<div class="set-row"><span class="avatar" aria-hidden="true">'+esc(initial)+'</span>'+
      '<span class="grow"><b>'+esc(u.displayName)+'</b><br>'+
      '<span class="small muted">عضویت: '+esc(joined)+' · '+faNum(u.workspaceCount||0)+' فضای کاری · وضعیت: '+(u.status==='disabled'?'غیرفعال':'فعال')
      +' · کد بازیابی: '+(u.hasRecoveryCode?'دارد':'ندارد')+'</span>'+
      (tags?'<span class="set-tags">'+tags+'</span>':'')+'</span>'+control+'</div>';
  }).join('');
  const disablable=users.filter(u=>!u.isSiteOwner&&u.status!=='disabled');
  const danger=disablable.length
    ? disablable.map(u=>setRow('غیرفعال کردن حساب '+esc(u.displayName),
        'وارد حسابش نمی‌شود، ولی داده‌ها و فضاهایش سر جایشان می‌مانند و هر وقت بخواهید برمی‌گردد.',
        '<button type="button" class="btn danger-ghost" data-action="site-user-disable" data-id="'+esc(u.id)+'" data-name="'+esc(u.displayName)+'">غیرفعال کردن</button>')).join('')
    : '<p class="small muted set-loading">حساب فعالی برای غیرفعال کردن نیست.</p>';
  const bak=SITE_ADMIN.backup;
  const bakTxt=!bak?'وضعیت بکاپ معلوم نیست.'
    :bak.ok===null?'هنوز بکاپ زمان‌بندی‌شده‌ای ثبت نشده یا فایل وضعیت در دسترس نیست.'
    :bak.ok&&!bak.stale?'آخرین بکاپ موفق: '+new Date(bak.lastSuccessAt).toLocaleString('fa-IR-u-ca-persian',{hourCycle:'h23'})
    :(bak.ok?'بکاپ کهنه است؛ آخرین موفق: ':'آخرین اجرای بکاپ ناموفق بود؛ آخرین موفق: ')
      +(bak.lastSuccessAt?new Date(bak.lastSuccessAt).toLocaleString('fa-IR-u-ca-persian',{hourCycle:'h23'}):'هیچ‌وقت')
      +(bak.error?' · '+bak.error:'');
  const bakChip=bak&&bak.ok&&!bak.stale?'<span class="set-chip on">سالم</span>'
    :bak&&bak.ok===null?'<span class="set-chip">نامعلوم</span>'
    :'<span class="set-chip warn">نیازمند توجه</span>';
  return setCard('بکاپ سرور',
      '<div class="set-row"><div class="grow"><b>بکاپ روزانهٔ خودکار</b>'+
      '<div class="small muted">'+esc(bakTxt)+'</div></div>'+bakChip+'</div>')+
    setCard('دعوت به کارنما',
      setRow('ساخت لینک دعوت',
        'لینک یک‌بارمصرف ۷روزه برای ساخت حساب مستقل، بدون دسترسی به فضاهای شما. دعوت‌شده فقط نامش را می‌دهد و حساب و فضای شخصی خودش را می‌گیرد.',
        '<div class="set-actions"><button type="button" class="btn primary" data-action="site-invite-create">ساخت لینک دعوت</button></div>',true))+
    setCard('دعوت‌های فعال <span class="small muted">('+faNum(inv.length)+')</span>',invites)+
    setCard('کاربران کارنما <span class="small muted">('+faNum(users.length)+')</span>',people)+
    dangerZoneHTML(danger);
}
const SETTINGS_VIEWS={
  account:settingsAccountHTML,notif:settingsNotifHTML,devices:settingsDevicesHTML,
  data:settingsDataHTML,google:settingsGoogleHTML,help:settingsHelpHTML,
  owner:siteAdminSectionHTML
};
function viewSettings(){
  const searching=Boolean(ui.settingsQuery.trim());
  const active=settingsSectionById(ui.settingsSection)||settingsSections()[0];
  const pane=searching
    ? '<div class="set-pane-head"><button type="button" class="btn ghost sm set-back" data-action="settings-back">'+ic('chevR','sm')+'تنظیمات</button>'+
      '<span class="grow"><h2>نتایج جست‌وجو</h2></span></div>'+settingsSearchHTML()
    : settingsSectionHeadHTML(active)+SETTINGS_VIEWS[active.id]();
  return '<div class="page-head set-head"><div><h1>تنظیمات</h1></div>'+
    '<div class="set-search">'+ic('search','sm')+
    '<input type="search" id="settingsSearch" placeholder="جست‌وجو در تنظیمات…" aria-label="جست‌وجو در تنظیمات" autocomplete="off" value="'+esc(ui.settingsQuery)+'">'+
    (ui.settingsQuery?'<button type="button" class="set-search-clear" data-action="settings-search-clear" aria-label="پاک کردن جست‌وجو">'+ic('x','sm')+'</button>':'')+
    '</div></div>'+
    '<div class="set-layout'+(ui.settingsSection||searching?' has-section':'')+(searching?' searching':'')+'">'+
    settingsNavHTML()+
    '<div class="set-pane">'+pane+'</div></div>';
}

/* ================= dialogs ================= */
let lastFocus=null;
function openDialog(html,cls){
  if(!$('#dialogWrap').classList.contains('open'))lastFocus=document.activeElement;
  $('#dialogBox').className='dialog'+(cls?' '+cls:'');
  const dialog=$('#dialogBox');
  dialog.innerHTML=html;
  const heading=dialog.querySelector('h1,h2');
  if(heading){
    if(!heading.id)heading.id='k-dialog-title';
    dialog.setAttribute('aria-labelledby',heading.id);dialog.removeAttribute('aria-label');
  }else{
    dialog.removeAttribute('aria-labelledby');dialog.setAttribute('aria-label','پنجرهٔ کارنما');
  }
  $('#dialogWrap').classList.add('open');
  $('#bottomNav [data-action="more"]')?.setAttribute('aria-expanded',String(dialog.classList.contains('mobile-more-dialog')));
  const f=Array.from(dialog.querySelectorAll('input:not([type=hidden]),select,textarea,button:not(.close-x)')).find(el=>!el.disabled&&el.getClientRects().length);
  if(f)f.focus();
}
let authDialogLocked=false;
let dialogDirtyCheck=null;
function closeDialog(force){
  if(authDialogLocked&&!force)return;
  if(!force&&typeof dialogDirtyCheck==='function'&&dialogDirtyCheck()){
    let bar=document.getElementById('tf-dirty-bar');
    if(!bar){
      bar=document.createElement('div');
      bar.id='tf-dirty-bar';
      bar.setAttribute('role','alertdialog');
      bar.setAttribute('aria-label','تأیید بستن فرم دارای تغییرات ذخیره‌نشده');
      bar.style.cssText='margin-top:12px;padding:10px 12px;border:1px solid var(--amber);border-radius:10px;background:rgba(242,196,109,.1);display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:space-between';
      bar.innerHTML='<span class="small" style="font-weight:700">تغییرات ذخیره نشده‌اند؛ بدون ذخیره بسته شود؟</span>'+
        '<span style="display:flex;gap:8px">'+
        '<button type="button" class="btn ghost sm" id="tf-dirty-keep">ادامهٔ ویرایش</button>'+
        '<button type="button" class="btn sm" id="tf-dirty-discard" style="background:var(--danger,#e05c5c);color:#fff;border-color:transparent">بستن بدون ذخیره</button>'+
        '</span>';
      $('#dialogBox').appendChild(bar);
      bar.querySelector('#tf-dirty-keep').addEventListener('click',()=>{bar.remove();$('#tf-title')?.focus();});
      bar.querySelector('#tf-dirty-discard').addEventListener('click',()=>closeDialog(true));
    }
    bar.querySelector('#tf-dirty-keep')?.focus();
    return;
  }
  dialogDirtyCheck=null;
  if(typeof stopVoice==='function')stopVoice(true);
  $('#dialogWrap').classList.remove('open');
  $('#bottomNav [data-action="more"]')?.setAttribute('aria-expanded','false');
  $('#dialogBox').innerHTML='';
  if(lastFocus?.isConnected)lastFocus.focus();else $('#main')?.focus();
}
const closeX='<button type="button" class="icon-btn close-x" data-action="close-dialog" aria-label="بستن پنجره" title="بستن">'+ic('x','sm')+'</button>';
function teamOptions(wsId,val){
  const w=wsById(wsId);
  return '<option value="">بدون تیم</option>'+(w.teams||[]).map(t=>
    '<option value="'+esc(t.id)+'"'+(t.id===val?' selected':'')+'>'+esc(t.name)+'</option>').join('');
}
function memberOption(member,members,val){
  const isMe=Boolean(member.id&&CURRENT_USER&&member.id===CURRENT_USER.id);
  const label=memberDisplayName(member,members)+(isMe?' (خودم)':'');
  return '<option value="'+esc(member.id)+'"'+(member.id===val?' selected':'')+'>'+esc(label)+'</option>';
}
function assigneeOptions(wsId,teamId,val){
  const w=wsById(wsId);
  const members=w.members||[];
  const team=teamById(wsId,teamId);
  if(team){
    const teamMembers=(team.members||[]).map(id=>memberById(wsId,id)).filter(Boolean);
    return '<option value="team"'+(val==='team'?' selected':'')+'>کل تیم «'+esc(team.name)+'»</option>'+
      teamMembers.map(m=>memberOption(m,members,val)).join('');
  }
  // No team: assign directly to any workspace member (by user ID).
  const list=members.length?members:[{id:CURRENT_USER?.id||'me',name:CURRENT_USER?.displayName||'من'}];
  return list.map(m=>memberOption(m,members,val)).join('');
}
function projectOptions(wsId,val){
  return '<option value="">بدون پروژه</option>'+visibleProjects(DB.projects,wsId,val).map(pr=>
    '<option value="'+esc(pr.id)+'"'+(pr.id===val?' selected':'')+'>'+esc(pr.name)+(pr.archived?' (آرشیوشده)':'')+'</option>').join('');
}
let modalParse=null;
let modalManual={date:false,time:false};
let parsedTemporalChange=false;
function renderParseChips(){
  const box=$('#tf-parse-chips');if(!box)return;
  let chips='';
  if(modalParse&&modalParse.date)chips+='<span class="parse-chip">'+ic('cal','sm')+esc(dateLabel(modalParse.date))+'<button type="button" data-action="clear-parse-modal" data-k="date" aria-label="حذف تاریخ تشخیص‌داده‌شده از گفتار">'+ic('x','sm')+'</button></span>';
  if(modalParse&&modalParse.time)chips+='<span class="parse-chip">'+ic('bell','sm')+'یادآور ساعت '+esc(modalParse.time)+'<button type="button" data-action="clear-parse-modal" data-k="time" aria-label="حذف یادآور تشخیص‌داده‌شده از گفتار">'+ic('x','sm')+'</button></span>';
  box.innerHTML=chips;
}
/* ---- add-task sheet state (hidden inputs are the source of truth) ---- */
const tfVal=id=>{const e=$(id);return e?e.value:'';};
const setTf=(id,v)=>{const e=$(id);if(e)e.value=v==null?'':v;};
function parseReminder(v){
  const m=toEn(v||'').match(/(\d{1,2}):(\d{2})/);
  if(!m)return null;
  const h=+m[1],mm=+m[2];
  return (h>=0&&h<=23&&mm>=0&&mm<=59)?{h:h,m:mm}:null;
}
function refreshTaskSubmit(){
  const submit=$('#taskForm button[type="submit"]'),title=$('#tf-title');
  if(submit&&title)submit.disabled=!title.value.trim()||!!$('#tf-hour')?.validationMessage||!!$('#tf-minute')?.validationMessage;
}
function clockError(message){
  const err=$('#tf-clock-error');if(err){err.textContent=message;err.hidden=!message;}
  ['#tf-hour','#tf-minute'].forEach(id=>{const el=$(id);if(el){el.setCustomValidity(message);el.setAttribute('aria-invalid',String(!!message));}});
  refreshTaskSubmit();
}
function renderSteppers(){
  const t=parseReminder(tfVal('#tf-reminder'));
  const hour=$('#tf-hour'),minute=$('#tf-minute');
  if(hour&&minute){
    hour.value=t?faNum(String(t.h).padStart(2,'0')):'';
    minute.value=t?faNum(String(t.m).padStart(2,'0')):'';
    clockError('');
  }
  $('#tf-reminder')?.dispatchEvent(new Event('change',{bubbles:true}));
}
function markManualTime(){
  modalManual.time=true;if(modalParse)modalParse.time=null;renderParseChips();
}
function readInlineClock(){
  const h=toEn(tfVal('#tf-hour')).trim(),m=toEn(tfVal('#tf-minute')).trim();
  if(!h&&!m)return null;
  if((h&&!/^\d{1,2}$/.test(h))||(m&&!/^\d{1,2}$/.test(m))||+h>23||+m>59)return false;
  return {h:+h,m:+m};
}
function syncInlineClock(input){
  markManualTime();
  const t=readInlineClock();
  if(t===false){clockError('ساعت ۰ تا ۲۳ و دقیقه ۰ تا ۵۹ باشد.');return;}
  if(t&&input?.value){const other=$(input.id==='tf-hour'?'#tf-minute':'#tf-hour');if(other&&!other.value)other.value='۰۰';}
  setTf('#tf-reminder',t?faNum(t.h)+':'+faNum(String(t.m).padStart(2,'0')):'');
  clockError('');
  $('#tf-reminder')?.dispatchEvent(new Event('change',{bubbles:true}));
}
function setReminderTime(h,m){
  setTf('#tf-reminder',h==null?'':faNum(h)+':'+faNum(String(m).padStart(2,'0')));
  renderSteppers();
}
function setQuickDate(val){
  // Dictation remains supported; explicit date/due controls are independent.
  const id=wsById(tfVal('#tf-ws')||'personal').shared?'tf-p-due':'tf-p-planned';
  kSetDateField(id,val);
  parsedTemporalChange=true;
  try{$('#'+id)?.dispatchEvent(new Event('change',{bubbles:true}));}finally{parsedTemporalChange=false;}
}
function setTaskReminderDate(val){
  kSetDateField('tf-rem-date',val);
  parsedTemporalChange=true;
  try{$('#tf-rem-date')?.dispatchEvent(new Event('change',{bubbles:true}));}finally{parsedTemporalChange=false;}
}
function destLabelText(){
  const w=wsById(tfVal('#tf-ws')||'personal');
  if(!w.shared)return 'برای خودم';
  const team=teamById(w.id,tfVal('#tf-teamId'));
  const a=tfVal('#tf-assignee')||CURRENT_USER?.id||'me';
  const m=a==='team'?null:memberById(w.id,a);
  const label=a==='team'?'کل تیم':m?(m.id===CURRENT_USER?.id?'من':memberDisplayName(m,w.members)):assigneeLabel(a);
  return w.name+(team?' · '+team.name:'')+' · '+label;
}
function projectPickerHTML(wsId,val){
  const ps=visibleProjects(DB.projects,wsId,val);
  return '<button type="button" class="opt" role="option" aria-selected="'+(!val)+'" data-action="tf-opt" data-kind="project" data-value="">بدون پروژه</button>'+
    ps.map(pr=>'<button type="button" class="opt" role="option" aria-selected="'+(pr.id===val)+'" data-action="tf-opt" data-kind="project" data-value="'+esc(pr.id)+'"><span class="dot" style="background:'+safeColor(pr.color,'#A8AFBB')+'"></span>'+esc(pr.name)+(pr.archived?' (آرشیوشده)':'')+'</button>').join('')+
    (ps.length?'':'<div class="tiny muted" style="padding:8px 12px">در این فضا پروژه‌ای تعریف نشده است.</div>');
}
function updateDestUI(){
  const w=wsById(tfVal('#tf-ws')||personalWsId());
  const lab=$('#tf-dest-val');if(lab)lab.textContent=destLabelText();
  const target=$('#tf-target-confirm');if(target)target.textContent='مقصد ثبت: '+w.name+(w.shared?' · اعضای فضا می‌بینند':' · فقط خودم می‌بینم');
  document.querySelectorAll('[data-kind="dest"]').forEach(b=>
    b.setAttribute('aria-selected',String(b.dataset.value===w.id)));
  const sec=$('#tf-shared-sec');if(sec)sec.hidden=!w.shared;
  const warn=$('#tf-shared-note');
  if(warn)warn.innerHTML=w.shared?'<div class="shared-notice" style="margin:2px 0 4px">'+ic('eye','sm')+'<span>این کار در فضای مشترک «'+esc(w.name)+'» ثبت می‌شود و اعضای این فضا می‌توانند عنوان و مهلتش را ببینند. برنامه‌ریزی خصوصی شما هرگز به اشتراک گذاشته نمی‌شود.</span></div>':'';
  /* refresh teams and assignees for the selected workspace */
  const teamSel=$('#tf-team-sel'),asgSel=$('#tf-assignee-sel');
  let curTeam=tfVal('#tf-teamId');
  if(w.shared){
    if(curTeam&&!teamById(w.id,curTeam)){curTeam='';setTf('#tf-teamId','');if(tfVal('#tf-assignee')==='team')setTf('#tf-assignee',CURRENT_USER?.id||'me');}
    if(!curTeam&&tfVal('#tf-assignee')==='team')setTf('#tf-assignee',CURRENT_USER?.id||'me');
    if(teamSel){teamSel.innerHTML=teamOptions(w.id,curTeam);teamSel.value=curTeam;}
    if(asgSel){
      asgSel.innerHTML=assigneeOptions(w.id,curTeam,tfVal('#tf-assignee')||CURRENT_USER?.id||'me');
      asgSel.disabled=false;
      if(asgSel.value)setTf('#tf-assignee',asgSel.value);
    }
  }else{
    setTf('#tf-teamId','');setTf('#tf-assignee',CURRENT_USER?.id||'me');
  }
  /* project must belong to the chosen workspace */
  let proj=tfVal('#tf-project');
  const pr=projById(proj);
  if(proj&&(!pr||pr.ws!==w.id)){proj='';setTf('#tf-project','');}
  const pp=$('#picker-project');if(pp)pp.innerHTML=projectPickerHTML(w.id,proj);
  const pl=$('#tf-project-val');if(pl)pl.textContent=proj?projById(proj).name:'بدون پروژه';
}
function togglePicker(name,force){
  ['project','recurrence','dest'].forEach(k=>{
    const box=$('#picker-'+k),btn=document.querySelector('[data-picker="'+k+'"]');
    if(!box||!btn)return;
    const open=k===name?(force!==undefined?force:box.hidden):false;
    box.hidden=!open;
    btn.setAttribute('aria-expanded',String(open));
  });
}
function selRow(picker,icon,valId,valText,label){
  return '<button type="button" class="sel-row" data-action="tf-picker" data-picker="'+picker+'" aria-expanded="false" aria-haspopup="listbox" aria-label="'+label+': '+esc(valText)+'">'+
    '<span class="sel-ic">'+ic(icon)+'</span><span class="sel-val" id="'+valId+'">'+esc(valText)+'</span>'+
    '<span class="sel-chev">'+ic('chevD')+'</span></button>';
}
function taskFormHTML(t,isEdit){
  const dest=wsById(t.ws);
  const proj=(t.project&&projById(t.project)&&projById(t.project).ws===t.ws)?t.project:'';
  const recBase=(t.recurrence||'').startsWith('روزهای انتخابی')?'روزهای انتخابی':(t.recurrence||'');
  const team=t.teamId?teamById(t.ws,t.teamId):null;
  const assignee=dest.shared?assigneeValueOf(t):(CURRENT_USER?.id||'me');
  const asgMember=assignee==='team'?null:memberById(t.ws,assignee);
  const destText=dest.shared?(dest.name+(team?' · '+team.name:'')+' · '+(assignee==='team'?'کل تیم':asgMember?(asgMember.id===CURRENT_USER?.id?'من':memberDisplayName(asgMember,dest.members)):assigneeLabel(t.assignee))):'برای خودم';
  const opt=(kind,val,label,sel,sub)=>'<button type="button" class="opt" role="option" aria-selected="'+!!sel+'" data-action="tf-opt" data-kind="'+kind+'" data-value="'+esc(val)+'">'+label+(sub?' <span class="sub">'+sub+'</span>':'')+'</button>';
  const sharedWorkspaces=DB.workspaces.filter(w=>w.shared);
  const pWsId=personalWsId();
  return closeX+'<h2>'+(isEdit?'ویرایش کار':'افزودن کار')+'</h2>'+
  '<form id="taskForm"><input type="hidden" name="id" value="'+esc(t.id||'')+'">'+
  '<input type="hidden" id="tf-ws" name="ws" value="'+esc(t.ws)+'">'+
  '<input type="hidden" id="tf-teamId" name="teamId" value="'+esc(t.teamId||'')+'">'+
  '<input type="hidden" id="tf-assignee" name="assignee" value="'+esc(assignee)+'">'+
  '<input type="hidden" id="tf-project" name="project" value="'+esc(proj)+'">'+
  '<input type="hidden" id="tf-recurrence" name="recurrence" value="'+esc(recBase)+'">'+
  '<input type="hidden" id="tf-reminder" name="reminder" value="'+esc(t.reminder||'')+'">'+
  '<label class="tf-title-label" for="tf-title">عنوان کار <span aria-hidden="true">*</span></label>'+
  '<input type="text" class="sheet-title" id="tf-title" name="title" required maxlength="500" value="'+esc(t.title)+'" placeholder="عنوان کار (بنویس یا ضبط صدا بزن)" autocomplete="off">'+
  '<div class="tf-tools">'+
  '<button type="button" class="note-toggle" data-action="tf-note-toggle" aria-expanded="'+!!t.notes+'" aria-controls="tf-notes-wrap">+ یادداشت</button>'+
  '<details class="sheet-more"><summary>'+ic('dots','sm')+'گزینه‌های بیشتر</summary><div class="more-body">'+
    '<div class="field"><label class="check-row" for="tf-sooner"><input type="checkbox" id="tf-sooner" name="sooner"'+(t.sooner?' checked':'')+'> '+ic('flag','sm')+'بهتر است زودتر انجام شود</label>'+
    '<div class="tiny muted">برای کاری که زمان مشخصی ندارد ولی نباید عقب بیفتد؛ در «اگر وقت شد» امروز و بالای بخش «بدون زمان» دیده می‌شود.</div></div>'+
    '<div class="panel-sec private" style="margin-top:4px"><h3>'+ic('lock','sm')+'برنامه‌ریزی خصوصی من — فقط خودم می‌بینم</h3>'+
      '<div class="field" style="margin-bottom:0"><label class="f" for="tf-pnote">یادداشت خصوصی</label><textarea id="tf-pnote" name="privateNote" maxlength="5000" placeholder="فقط برای خودتان؛ هم‌تیمی‌ها هرگز نمی‌بینند.">'+esc(t.privateNote)+'</textarea></div>'+
    '</div>'+
  '</div></details>'+
  '</div>'+
  '<div id="tf-notes-wrap" '+(t.notes?'':'hidden')+'><label class="tf-sr-only" for="tf-notes">یادداشت کار</label>'+
    '<textarea id="tf-notes" name="notes" maxlength="10000" placeholder="یادداشت…">'+esc(t.notes)+'</textarea></div>'+
  '<div class="voice-status" id="tf-voice-status" role="status" aria-live="polite"></div>'+
  '<div class="parse-chips" id="tf-parse-chips"></div>'+
  '<div class="dup-warn" id="tf-dup-warn" role="status" aria-live="polite" hidden></div>'+
  '<section class="tf-task-properties" aria-label="مشخصات کار">'+
    '<div class="sel-stack">'+
      '<div class="tf-property tf-destination"><span class="small muted">فضای کاری و مسئول</span>'+selRow('dest','user','tf-dest-val',destText,'مقصد و مسئول')+'</div>'+
      '<div class="tf-property"><span class="small muted">پروژه</span>'+selRow('project','folder','tf-project-val',proj?projById(proj).name:'بدون پروژه','پروژه')+'</div>'+
      '<div class="tf-property"><span class="small muted">تکرار</span>'+selRow('recurrence','repeat','tf-rec-val',recBase||'بدون تکرار','تکرار')+'</div>'+
    '</div><div class="tf-picker-area">'+
      '<div class="picker" id="picker-project" role="listbox" aria-label="انتخاب پروژه" hidden>'+projectPickerHTML(t.ws,proj)+'</div>'+
      '<div class="picker" id="picker-recurrence" role="listbox" aria-label="انتخاب تکرار" hidden>'+
        opt('recurrence','','بدون تکرار',!recBase)+
        opt('recurrence','روزانه','هر روز',recBase==='روزانه')+
        opt('recurrence','هفتگی','هر هفته',recBase==='هفتگی')+
        opt('recurrence','روزهای انتخابی','روزهای انتخابی',recBase==='روزهای انتخابی')+
        '<div class="picker-sec" id="tf-rec-days" '+(recBase==='روزهای انتخابی'?'':'hidden')+'><div class="day-toggles">'+
          DOW.map((d,i)=>'<button type="button" data-action="tf-rec-day" data-day="'+i+'" aria-pressed="'+((parseTaskRecurrence(t.recurrence)?.days||[]).includes(i))+'">'+d+'</button>').join('')+
        '</div></div>'+
      '</div>'+
      '<div class="picker" id="picker-dest" role="listbox" aria-label="انتخاب مقصد" hidden>'+
        opt('dest',pWsId,'برای خودم',!dest.shared,'شخصی · خصوصی')+
        sharedWorkspaces.map(sw=>opt('dest',sw.id,esc(sw.name),dest.id===sw.id,'فضای مشترک')).join('')+
        '<div class="picker-sec" id="tf-shared-sec" '+(dest.shared?'':'hidden')+'>'+
          '<div><label class="f" for="tf-assignee-sel">مسئول انجام</label><select id="tf-assignee-sel">'+assigneeOptions(dest.shared?t.ws:(sharedWorkspaces[0]?sharedWorkspaces[0].id:pWsId),t.teamId,assignee)+'</select></div>'+
          '<div><label class="f" for="tf-team-sel">تیم (اختیاری)</label><select id="tf-team-sel">'+teamOptions(dest.shared?t.ws:(sharedWorkspaces[0]?sharedWorkspaces[0].id:pWsId),t.teamId)+'</select></div>'+
          '<div id="tf-shared-note"></div>'+
        '</div>'+
      '</div>'+
    '</div>'+
  '</section>'+
  '<div class="tf-temporal"><div class="tf-temporal-title">جزئیات اختیاری</div>'+
  '<div class="tf-shortcuts" role="group" aria-label="جزئیات اختیاری کار">'+
    '<button type="button" class="tf-sc" data-action="tf-sc" data-sc="planned" aria-expanded="false" aria-controls="tf-sc-planned"><span class="tf-sc-lbl">'+ic('cal','sm')+'تاریخ انجام</span><span class="tf-sc-val" id="tf-sc-planned-val">'+esc(taskPlanDateText(t))+'</span></button>'+
    '<button type="button" class="tf-sc" data-action="tf-sc" data-sc="time" aria-expanded="false" aria-controls="tf-sc-time"><span class="tf-sc-lbl">'+ic('clock','sm')+'ساعت انجام</span><span class="tf-sc-val" id="tf-sc-time-val">'+esc(taskPlanTimeText(t))+'</span></button>'+
    '<button type="button" class="tf-sc" data-action="tf-sc" data-sc="due" aria-expanded="false" aria-controls="tf-sc-due"><span class="tf-sc-lbl">'+ic('flag','sm')+'سررسید</span><span class="tf-sc-val" id="tf-sc-due-val">'+(t.due?esc(dateLabel(t.due)):'تنظیم نشده')+'</span></button>'+
    '<button type="button" class="tf-sc" data-action="tf-sc" data-sc="rem" aria-expanded="false" aria-controls="tf-sc-rem"><span class="tf-sc-lbl">'+ic('bell','sm')+'یادآور</span><span class="tf-sc-val" id="tf-sc-rem-val">'+((t.reminder||t.reminderAt)?esc(taskReminderText(t)):'بدون یادآور')+'</span></button>'+
  '</div>'+
  '<div id="tf-plan-error" role="alert" hidden></div>'+
  '<div class="tf-sc-panel" id="tf-sc-planned" hidden>'+
    '<div class="grid2"><div class="field"><label class="f" for="tf-p-planned-day">شروع انجام (شمسی)</label>'+kDatePicker('tf-p-planned',t.planned||'','plannedStart',{label:'شروع انجام',clear:true,quick:'plan'})+'</div>'+
    '<div class="field"><label class="f" for="tf-p-plannedEnd-day">پایان انجام (اختیاری)</label>'+kDatePicker('tf-p-plannedEnd',t.plannedEnd||'','plannedEnd',{label:'پایان انجام',clear:true,quick:'plan'})+'</div></div>'+
  '</div>'+
  '<div class="tf-sc-panel" id="tf-sc-time" hidden>'+
    '<div class="kc-range">'+
      '<div class="field"><label class="f" for="tf-p-start-hour">شروع (۲۴ ساعته)</label><input type="hidden" id="tf-p-start" name="plannedStartTime" value="'+esc(fmtPlanMin(t.plannedStartMin))+'"></div>'+
      '<div class="field"><label class="f" for="tf-p-end-hour">پایان (اختیاری)</label><input type="hidden" id="tf-p-end" name="plannedEndTime" value="'+esc(fmtPlanMin(t.plannedEndMin))+'"></div>'+
    '</div>'+
    '<div class="row-clear"><span class="small muted" id="tf-p-dur">'+esc(taskPlanTimeText(t))+'</span><button type="button" class="btn ghost sm" data-action="tf-clear-plan-time">پاک کردن ساعت انجام</button></div>'+
  '</div>'+
  '<div class="tf-sc-panel" id="tf-sc-due" hidden>'+
    '<div class="field"><label class="f" for="tf-p-due-day">سررسید مستقل (شمسی)</label>'+kDatePicker('tf-p-due',t.due||'','dueOverride',{label:'سررسید',clear:true,quick:'plan'})+'</div>'+
  '</div>'+
  '<div class="tf-sc-panel" id="tf-sc-rem" hidden>'+
    '<div class="field"><label class="f" for="tf-rem-date-day">تاریخ یادآور</label>'+kDatePicker('tf-rem-date',taskReminderDate(t),'reminderDate',{label:'تاریخ یادآور',clear:true,quick:'plan'})+'</div>'+
    '<div id="tf-clock" class="tf-clock" role="group" aria-label="ساعت و دقیقهٔ یادآور">'+
      '<div class="tf-clock-grid">'+
      '<div class="tf-time-unit"><label for="tf-hour">ساعت</label><button type="button" data-action="tf-step" data-part="h" data-dir="1" aria-label="افزایش ساعت">'+ic('chevU')+'</button><input id="tf-hour" type="text" inputmode="numeric" maxlength="2" placeholder="—" dir="ltr"><button type="button" data-action="tf-step" data-part="h" data-dir="-1" aria-label="کاهش ساعت">'+ic('chevD')+'</button></div>'+
      '<div class="tf-time-unit"><label for="tf-minute">دقیقه</label><button type="button" data-action="tf-step" data-part="m" data-dir="5" aria-label="افزایش دقیقه">'+ic('chevU')+'</button><input id="tf-minute" type="text" inputmode="numeric" maxlength="2" placeholder="—" dir="ltr"><button type="button" data-action="tf-step" data-part="m" data-dir="-5" aria-label="کاهش دقیقه">'+ic('chevD')+'</button></div>'+
      '</div><div class="tf-clock-actions"><button type="button" class="tf-no-time" data-action="tf-clear-time">پاک کردن یادآور</button><select id="tf-quick-time" aria-label="انتخاب ساعت سریع"><option value="">سریع</option>'+['09:00','12:00','15:00','18:00'].map(v=>'<option value="'+v+'">'+faNum(v)+'</option>').join('')+'</select></div>'+
    '</div><div id="tf-clock-error" role="status" hidden></div>'+
  '</div>'+
  '</div>'+
  '<p id="tf-target-confirm" class="small muted" aria-live="polite"></p><div class="sheet-footer">'+
    '<button type="submit" class="btn primary">'+(isEdit?'ذخیرهٔ تغییرات':'ثبت کار')+'</button>'+
    '<button type="button" class="btn mic-btn" id="tf-mic" data-action="voice-modal" aria-label="ضبط صدا و تبدیل گفتار به متن عنوان" aria-pressed="false">'+ic('mic')+'ضبط صدا</button>'+
  '</div><div class="voice-privacy">برای تبدیل گفتار فارسی، مرورگر ممکن است صدا را به سرویس تشخیص گفتار ارسال کند.</div></form>';
}
/* Assignee (not creator/owner) edit: the server applies only status,
   sooner and the private plan for them, so the form shows exactly
   those fields — never a full form whose shared-field edits would be
   silently dropped behind a «ذخیره شد» toast. */
function openAssigneeTaskForm(t){
  const status=taskStatusOf(t);
  openDialog(closeX+'<h2>ویرایش کار</h2>'+
  '<p class="small muted">«'+esc(t.title)+'» — فیلدهای مشترک (عنوان، سررسید، مسئول) با سازنده یا مالک فضاست؛ شما وضعیت، پرچم و برنامهٔ خصوصی خودتان را تغییر می‌دهید.</p>'+
  '<form id="assigneeTaskForm">'+
  '<div class="field" style="margin-top:14px"><label class="f" for="at-status">وضعیت</label><select id="at-status">'+
    ['open','in_progress','done'].map(x=>'<option value="'+x+'"'+(x===status?' selected':'')+'>'+TASK_STATUS_FA[x]+'</option>').join('')+'</select></div>'+
  '<div class="field"><label class="check-row" for="at-sooner"><input type="checkbox" id="at-sooner"'+(t.sooner?' checked':'')+'> '+ic('flag','sm')+'بهتر است زودتر انجام شود</label></div>'+
  '<div class="panel-sec private"><h3>'+ic('lock','sm')+'برنامه‌ریزی خصوصی من — فقط خودم می‌بینم</h3>'+
    '<div class="field"><label class="f" for="at-planned-day">تاریخ برنامه‌ریزی من</label>'+kDatePicker('at-planned',t.planned,'',{label:'تاریخ برنامه‌ریزی من',clear:true,quick:'plan'})+'</div>'+
    '<div class="field"><label class="f" for="at-rem-date-day">تاریخ یادآور</label>'+kDatePicker('at-rem-date',taskReminderDate(t),'',{label:'تاریخ یادآور',clear:true,quick:'plan'})+'</div>'+
    '<div class="field"><label class="f" for="at-reminder-hour">ساعت یادآور (اختیاری)</label><input type="hidden" id="at-reminder" value="'+esc(t.reminder||'')+'"></div>'+
    '<div class="field" style="margin-bottom:0"><label class="f" for="at-pnote">یادداشت خصوصی</label><textarea id="at-pnote" maxlength="5000" placeholder="فقط برای خودتان؛ هم‌تیمی‌ها هرگز نمی‌بینند.">'+esc(t.privateNote)+'</textarea></div>'+
  '</div>'+
  '<div class="form-actions"><button type="submit" class="btn primary">ذخیرهٔ تغییرات</button>'+
  '<button type="button" class="btn ghost" data-action="close-dialog">انصراف</button></div></form>');
  window.kClock('at-reminder','ساعت یادآور');
  $('#assigneeTaskForm').addEventListener('submit',e=>{
    e.preventDefault();
    const newStatus=$('#at-status').value;
    if(newStatus==='done'&&status!=='done'&&!confirmCloseWithOpenSubtasks(t))return;
    const planned=$('#at-planned').value||null;
    const rem=$('#at-reminder').value||null,remDate=$('#at-rem-date').value||null;
    const legacyDateOnly=!!remDate&&!rem&&t.reminderAt===remDate;
    if(!!remDate!==!!rem&&!legacyDateOnly){toast('برای یادآور تاریخ و ساعت را مشخص کنید.');$('#at-rem-date-day').focus();return;}
    const planErr=validateTaskPlanWindow(planned,t.plannedEnd||null,t.plannedStartMin??null,t.plannedEndMin??null);
    if(planErr){toast(planErr.msg);return;}
    setTaskStatus(t,newStatus);
    t.sooner=$('#at-sooner').checked;
    t.planned=planned;
    t.reminder=rem;
    t.reminderAt=legacyDateOnly?remDate:taskReminderInstant(remDate,rem);
    t.privateNote=$('#at-pnote').value;
    syncTaskTwins(t);save();closeDialog();render();
    toast('وضعیت و برنامهٔ خصوصی شما ذخیره شد.');
  });
}
function openTaskForm(existing,prefillWs,opts){
  opts=opts||{};
  const implicitToday=!existing&&opts.planned===undefined&&ui.view==='today';
  const defaultPlanned=opts.planned!==undefined?opts.planned:(implicitToday?dstr(0):null);
  const t=existing||{id:'',title:String(opts.title||''),notes:'',ws:prefillWs||personalWsId(),teamId:null,project:String(opts.project||''),assignee:'me',due:null,planned:defaultPlanned,plannedEnd:null,plannedStartMin:Number.isInteger(opts.plannedStartMin)?opts.plannedStartMin:null,plannedEndMin:Number.isInteger(opts.plannedEndMin)?opts.plannedEndMin:null,sourceTaskId:null,reminder:null,recurrence:'',sooner:false,blockId:null,privateNote:''};
  modalParse=null;
  modalManual={date:!!existing,time:!!existing};
  openDialog(taskFormHTML(t,!!existing),'task-dialog');
  let implicitPlannedDefault=implicitToday;
  const clearImplicitPlanned=()=>{
    if(!implicitPlannedDefault)return;
    implicitPlannedDefault=false;
    kSetDateField('tf-p-planned','');
    updateShortcutSummaries();
  };
  // Phase 2: 24-hour kClock controls for execution start/end time (zero AM/PM)
  const planStartClk=window.kClock('tf-p-start','ساعت شروع انجام');
  const planEndClk=window.kClock('tf-p-end','ساعت پایان انجام');
  const planMinutes=(id,clock)=>tfVal(id)?clock.minutes():null;
  const updateShortcutSummaries=()=>{
    const ps=tfVal('#tf-p-planned')||null;
    const pe=tfVal('#tf-p-plannedEnd')||null;
    const sm=planMinutes('#tf-p-start',planStartClk);
    const em=planMinutes('#tf-p-end',planEndClk);
    const dueO=tfVal('#tf-p-due')||null;
    const remV=tfVal('#tf-reminder')||'';
    const pEl=$('#tf-sc-planned-val');if(pEl)pEl.textContent=taskPlanDateText({planned:ps,plannedEnd:pe});
    const tEl=$('#tf-sc-time-val');if(tEl)tEl.textContent=taskPlanTimeText({planned:ps,plannedEnd:pe,plannedStartMin:Number.isFinite(sm)?sm:null,plannedEndMin:Number.isFinite(em)?em:null});
    const dEl=$('#tf-p-dur');if(dEl)dEl.textContent=tEl?tEl.textContent:'';
    const dueEl=$('#tf-sc-due-val');if(dueEl)dueEl.textContent=dueO?dateLabel(dueO):'تنظیم نشده';
    const remEl=$('#tf-sc-rem-val'),remDate=tfVal('#tf-rem-date');if(remEl)remEl.textContent=remDate&&remV?dateLabel(remDate)+'، '+remV:remV|| (remDate?dateLabel(remDate):'تنظیم نشده');
  };
  document.querySelectorAll('[data-action="tf-sc"]').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const key=btn.dataset.sc;
      const wasOpen=btn.getAttribute('aria-expanded')==='true';
      document.querySelectorAll('[data-action="tf-sc"]').forEach(b=>{
        const isTarget=b===btn&&!wasOpen;
        b.setAttribute('aria-expanded',String(isTarget));
        const panel=$('#tf-sc-'+b.dataset.sc);
        if(panel)panel.hidden=!isTarget;
      });
    });
  });
  document.querySelector('[data-action="tf-clear-plan-time"]')?.addEventListener('click',()=>{
    ['tf-p-start','tf-p-end'].forEach(id=>{
      const h=$('#'+id);if(h)h.value='';
      const hh=$('#'+id+'-hour');if(hh)hh.value='';
      const mm=$('#'+id+'-minute');if(mm)mm.value='';
      hh?.dispatchEvent(new Event('input',{bubbles:true}));
    });
    updateShortcutSummaries();
  });
  ['#tf-p-planned','#tf-p-plannedEnd','#tf-p-due','#tf-p-start','#tf-p-end','#tf-rem-date','#tf-reminder'].forEach(sel=>{
    const el=$(sel);
    if(el)el.addEventListener('change',()=>{
      if((sel==='#tf-p-planned'||sel==='#tf-p-plannedEnd')&&!parsedTemporalChange)implicitPlannedDefault=false;
      if((sel==='#tf-p-due'||sel==='#tf-rem-date'||sel==='#tf-reminder')&&el.value&&!parsedTemporalChange)clearImplicitPlanned();
      if(sel==='#tf-p-planned'){
        if(!el.value){
          kSetDateField('tf-p-plannedEnd','');
          for(const clk of [planStartClk,planEndClk]){
            clk.inputs.forEach(i=>i.value='');clk.inputs[0].dispatchEvent(new Event('input',{bubbles:true}));
          }
        }
      }
      if(sel==='#tf-p-planned'||sel==='#tf-p-due'){if(!parsedTemporalChange){modalManual.date=true;if(modalParse)modalParse.date=null;renderParseChips();}}
      if(sel==='#tf-rem-date'&&!parsedTemporalChange)markManualTime();
      updateShortcutSummaries();
    });
  });
  ['#tf-p-start-hour','#tf-p-start-minute','#tf-p-end-hour','#tf-p-end-minute'].forEach(sel=>{
    const el=$(sel);
    if(el)el.addEventListener('input',updateShortcutSummaries);
  });
  updateShortcutSummaries();
  updateDestUI();
  renderSteppers();
  let dupDismissedKey='';
  const currentTaskDraft=()=>{
    const ti=document.getElementById('tf-title')?.value||'';
    const ws=tfVal('#tf-ws')||t.ws;
    const proj=tfVal('#tf-project')||'';
    const pl=tfVal('#tf-p-planned')||null;
    const sm=planMinutes('#tf-p-start',planStartClk);
    return {title:ti,ws:ws,project:proj,planned:pl,plannedStartMin:Number.isInteger(sm)?sm:null};
  };
  const updateDupWarning=()=>{
    const box=document.getElementById('tf-dup-warn');if(!box)return;
    const draft=currentTaskDraft();
    const key=[norm(draft.title),draft.ws,draft.project,draft.planned||'',draft.plannedStartMin??''].join('|');
    if(!norm(draft.title)||key===dupDismissedKey){box.hidden=true;box.innerHTML='';return;}
    const matches=findPossibleDuplicates(draft,DB.tasks,existing?existing.id:null);
    if(!matches.length){box.hidden=true;box.innerHTML='';return;}
    const hasExact=matches.some(m=>m.match==='exact');
    const isEn=(document.documentElement.lang||'').toLowerCase().startsWith('en');
    box.className='dup-warn'+(hasExact?' exact':'');
    box.hidden=false;
    const head=hasExact
      ?(isEn?'Exact duplicate task already exists':'کار تکراری دقیق موجود است')
      :(isEn?'Similar task already exists':'کار مشابه موجود است');
    const viewLbl=isEn?'View existing task':'مشاهده کار موجود';
    const createLbl=isEn?'Create as new task':'ثبت به‌عنوان کار جدید';
    const itemsHTML=matches.slice(0,3).map(m=>{
      const mt=m.task;
      const meta=[];
      if(mt.planned)meta.push(esc(dateLabel(mt.planned)));
      if(Number.isInteger(mt.plannedStartMin))meta.push(esc(faNum(normalizeDupTime(mt.plannedStartMin)||'')));
      if(mt.project){const pr=projById(mt.project);if(pr)meta.push(esc(pr.name));}
      meta.push(esc(TASK_STATUS_FA[taskStatusOf(mt)]||'باز'));
      const mtCanceled=isTaskCanceled(mt);
      if(mtCanceled&&mt.cancelReason)meta.push(esc(mt.cancelReason.slice(0,80)));
      const badge=mtCanceled?(isEn?'Previously canceled':'لغو‌شده قبلی'):(m.match==='exact'?(isEn?'Exact':'دقیق'):(isEn?'Similar':'مشابه'));
      return '<div class="dup-warn-item">'+
        '<div><b>'+esc(mt.title)+'</b> <span class="'+(mtCanceled?'cancel-badge':'tag')+'">'+badge+'</span>'+
        (meta.length?'<div class="dup-warn-meta">'+meta.join(' · ')+'</div>':'')+'</div>'+
        '<button type="button" class="btn ghost sm" data-action="dup-open-task" data-id="'+esc(mt.id)+'">'+viewLbl+'</button>'+
      '</div>';
    }).join('');
    box.innerHTML='<div class="dup-warn-head">'+head+'</div>'+itemsHTML+
      '<div class="dup-warn-actions"><button type="button" class="btn ghost sm" data-action="dup-dismiss">'+createLbl+'</button></div>';
  };
  document.getElementById('tf-dup-warn')?.addEventListener('click',ev=>{
    const openBtn=ev.target.closest('[data-action="dup-open-task"]');
    if(openBtn){ev.preventDefault();dialogDirtyCheck=null;openTaskDetail(openBtn.dataset.id);return;}
    const disBtn=ev.target.closest('[data-action="dup-dismiss"]');
    if(disBtn){
      ev.preventDefault();
      const d=currentTaskDraft();
      dupDismissedKey=[norm(d.title),d.ws,d.project,d.planned||'',d.plannedStartMin??''].join('|');
      const box=document.getElementById('tf-dup-warn');if(box){box.hidden=true;box.innerHTML='';}
      document.querySelector('#taskForm button[type="submit"]')?.focus();
    }
  });
  window.__refreshDupWarning=updateDupWarning;
  $('#tf-title')?.addEventListener('input',()=>{refreshTaskSubmit();updateDupWarning();});
  ['#tf-ws','#tf-project','#tf-p-planned','#tf-p-start','#tf-p-start-hour','#tf-p-start-minute'].forEach(sel=>{
    const el=$(sel);
    if(el){el.addEventListener('change',updateDupWarning);el.addEventListener('input',updateDupWarning);}
  });
  updateDupWarning();
  ['#tf-hour','#tf-minute'].forEach(id=>{
    const input=$(id);
    input.addEventListener('input',()=>{if(input.value.trim())clearImplicitPlanned();syncInlineClock(input);});
    input.addEventListener('change',()=>{const t=readInlineClock();if(t&&input.value)input.value=faNum(String(id==='#tf-hour'?t.h:t.m).padStart(2,'0'));});
    input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();syncInlineClock(input);input.blur();}});
  });
  $('#tf-quick-time').addEventListener('change',e=>{const t=parseReminder(e.target.value);e.target.value='';if(!t)return;clearImplicitPlanned();markManualTime();setReminderTime(t.h,t.m);});
  refreshTaskSubmit();
  if(!existing){
    const titleInp=$('#tf-title');
    if(titleInp)titleInp.addEventListener('blur',()=>{if(titleInp.value.trim())applyDictationParse({quiet:true});});
  }
  const teamSel=$('#tf-team-sel'),asgSel=$('#tf-assignee-sel');
  if(teamSel)teamSel.addEventListener('change',e=>{
    setTf('#tf-teamId',e.target.value);
    if(asgSel){
      const prev=tfVal('#tf-assignee');
      asgSel.innerHTML=assigneeOptions(tfVal('#tf-ws'),e.target.value,prev);
      asgSel.disabled=false;
      // Keep a still-valid member selection; otherwise default to the
      // whole team when a team is chosen, or to me without a team.
      const valid=[...asgSel.options].some(o=>o.value===prev&&prev!=='team');
      setTf('#tf-assignee',valid?prev:(e.target.value?'team':CURRENT_USER?.id||'me'));
      asgSel.value=tfVal('#tf-assignee');
    }
    updateDestUI();
  });
  if(asgSel)asgSel.addEventListener('change',e=>{
    setTf('#tf-assignee',e.target.value);
    updateDestUI();
  });
  $('#taskForm').addEventListener('invalid',e=>{
    const panel=e.target.closest('.tf-sc-panel');
    if(panel?.hidden){const b=$('[aria-controls="'+panel.id+'"]');if(b)b.click();}
  },true);
  const initialTitle=String(t.title||'');
  const initialNotes=String(t.notes||'');
  const initialPNote=String(t.privateNote||'');
  dialogDirtyCheck=()=>{
    const f=document.getElementById('taskForm');
    if(!f)return false;
    const ti=document.getElementById('tf-title')?.value??'';
    const no=document.getElementById('tf-notes')?.value??'';
    const pn=document.getElementById('tf-pnote')?.value??'';
    return ti!==initialTitle||no!==initialNotes||pn!==initialPNote;
  };
  $('#taskForm').addEventListener('submit',e=>{
    e.preventDefault();
    dialogDirtyCheck=null;
    stopVoice(true);
    const fd=new FormData(e.target);
    // maxlength covers typing; voice dictation sets the value directly,
    // so clamp to the server cap here too.
    const title=String(fd.get('title')||'').trim().slice(0,500);
    if(!title){toast('عنوان کار را بنویسید یا با صدا بگویید.');$('#tf-title').focus();return;}
    const ws=String(fd.get('ws'));
    const shared=wsById(ws).shared;
    const teamId=shared?(String(fd.get('teamId')||'')||null):null;
    const assigneeValue=shared?String(fd.get('assignee')||CURRENT_USER?.id||'me'):(CURRENT_USER?.id||'me');
    const assigneeHolder={ws:ws};
    applyAssigneeValue(assigneeHolder,assigneeValue);
    const assignee=assigneeHolder.assignee;
    const recDays=[...document.querySelectorAll('[data-action="tf-rec-day"][aria-pressed="true"]')].map(b=>+b.dataset.day);
    const recurrence=resolveRecurrenceOnSave(String(fd.get('recurrence')||''),recDays,existing?existing.recurrence:'');
    let project=String(fd.get('project')||'');
    if(project&&(!projById(project)||projById(project).ws!==ws))project='';
    const finalPlanned=tfVal('#tf-p-planned')||null;
    const finalPlannedEnd=tfVal('#tf-p-plannedEnd')||null;
    const finalDue=tfVal('#tf-p-due')||null;
    const finalStartMin=planMinutes('#tf-p-start',planStartClk);
    const finalEndMin=planMinutes('#tf-p-end',planEndClk);
    const remDate=tfVal('#tf-rem-date')||null,remTime=tfVal('#tf-reminder')||null;
    const legacyDateOnly=!!remDate&&!remTime&&existing?.reminderAt===remDate;
    if(!!remDate!==!!remTime&&!legacyDateOnly){
      const err=$('#tf-plan-error');err.textContent='برای یادآور هر دو تاریخ و ساعت را مشخص کنید.';err.hidden=false;
      const b=$('[data-sc="rem"]');if(b.getAttribute('aria-expanded')!=='true')b.click();
      $(remDate?'#tf-hour':'#tf-rem-date-day').focus();return;
    }
    const planErr=validateTaskPlanWindow(finalPlanned,finalPlannedEnd,finalStartMin,finalEndMin);
    const errBox=$('#tf-plan-error');
    if(planErr){
      if(errBox){errBox.textContent=planErr.msg;errBox.hidden=false;}
      const targetPanel=['tf-p-start','tf-p-end'].includes(planErr.field)?'time':'planned';
      document.querySelectorAll('[data-action="tf-sc"]').forEach(b=>{
        const on=b.dataset.sc===targetPanel;
        b.setAttribute('aria-expanded',String(on));
        const p=$('#tf-sc-'+b.dataset.sc);if(p)p.hidden=!on;
      });
      const focusEl=$('#'+planErr.field+'-hour')||$('#'+planErr.field+'-day')||$('#'+planErr.field);
      if(focusEl)focusEl.focus();
      return;
    }
    if(errBox){errBox.hidden=true;errBox.textContent='';}
    const data={title:title,notes:String(fd.get('notes')||''),ws:ws,teamId:teamId,project:project,
      assignee:assignee,assigneeId:assigneeHolder.assigneeId,assigneeName:assigneeHolder.assigneeName,
      due:finalDue,planned:finalPlanned,plannedEnd:finalPlannedEnd,
      plannedStartMin:finalStartMin,plannedEndMin:finalEndMin,
      sourceTaskId:existing?(existing.sourceTaskId||null):(t.sourceTaskId||null),
      reminder:remTime,
      reminderAt:legacyDateOnly?remDate:taskReminderInstant(remDate,remTime),
      recurrence:recurrence,sooner:fd.get('sooner')==='on',
      blockId:existing?(existing.blockId||null):null,privateNote:String(fd.get('privateNote')||'')};
    if(existing){
      Object.assign(existing,data);existing.delegated=assignee!=='me';
      syncTaskTwins(existing);save();closeDialog();render();toast('تغییرات کار ذخیره شد.');
    }
    else{
      const nt=Object.assign({id:uid(),from:null,inbox:false,delegated:assignee!=='me',done:false,status:'open',createdAt:Date.now(),updatedAt:Date.now(),creatorId:CURRENT_USER?.id||null,creatorName:CURRENT_USER?.displayName||'من'},data);
      syncTaskTwins(nt);
      DB.tasks.unshift(nt);save();closeDialog();render();
      const team=teamId?teamById(ws,teamId):null;
      toast(assignee==='team'?'کار به کل تیم «'+(team?team.name:'')+'» واگذار شد.':
        assignee!=='me'?'کار به '+assignee+' واگذار شد.':
        shared?(team?'کار در تیم «'+team.name+'» ثبت شد.':'کار در فضای مشترک ثبت شد.'):'کار به‌صورت خصوصی ثبت شد.',
        ()=>{DB.tasks=DB.tasks.filter(x=>x.id!==nt.id);trackDelete('tasks',nt.id);save();render();});
    }
  });
  if(opts.voice)startVoice();
}

/* ---- voice dictation (SpeechRecognition, fa-IR) ---- */
const voice={rec:null,active:false,timer:null,started:0,base:'',manualStop:false};
function setVoiceStatus(kind,html){
  const box=$('#tf-voice-status');if(!box)return;
  if(!kind){box.className='voice-status';box.innerHTML='';return;}
  box.className='voice-status show '+kind;
  box.innerHTML=html;
}
function setMicRecording(on){
  const mic=$('#tf-mic');if(!mic)return;
  mic.classList.toggle('recording',on);
  mic.setAttribute('aria-pressed',String(on));
  mic.innerHTML=ic('mic')+(on?'توقف ضبط':'ضبط صدا');
}
function applyDictationParse(opts){
  opts=opts||{};
  const input=$('#tf-title');if(!input)return;
  const parsed=parseCapture(input.value);
  if(!parsed.date&&!parsed.time&&!parsed.recurrence)return;
  if(parsed.title)input.value=parsed.title;refreshTaskSubmit();
  modalParse={date:modalManual.date?null:parsed.date,time:modalManual.time?null:parsed.time};
  if(parsed.date&&!modalManual.date)setQuickDate(parsed.date);
  if(parsed.time&&!modalManual.time){
    setTaskReminderDate(parsed.date||tfVal('#tf-p-planned')||tfVal('#tf-p-due')||dstr(0));
    const pt=parseReminder(parsed.time);
    if(pt)setReminderTime(pt.h,pt.m);
  }
  if(parsed.recurrence&&!tfVal('#tf-recurrence')){
    setTf('#tf-recurrence',parsed.recurrence);
    const rl=$('#tf-rec-val');if(rl)rl.textContent=parsed.recurrence==='روزانه'?'هر روز':'هر هفته';
  }
  renderParseChips();
  if(!opts.quiet&&(modalParse.date||modalParse.time))toast('تاریخ و یادآور از گفتار شما تشخیص داده شد؛ در صورت نیاز برچسب‌ها را حذف کنید.');
}
function stopVoice(silent){
  if(voice.timer){clearInterval(voice.timer);voice.timer=null;}
  if(voice.rec&&voice.active){voice.manualStop=true;try{voice.rec.stop();}catch(e){}}
  voice.active=false;
  setMicRecording(false);
  if(silent)setVoiceStatus(null);
}
function toggleVoice(){if(voice.active)stopVoice(false);else startVoice();}
function startVoice(){
  const input=$('#tf-title');if(!input)return;
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){
    setVoiceStatus('error','<span class="grow">مرورگر شما تبدیل گفتار را پشتیبانی نمی‌کند؛ از تایپ صوتی صفحه‌کلید استفاده کنید.</span>');
    input.focus();
    return;
  }
  let rec;
  try{rec=new SR();}catch(e){
    setVoiceStatus('error','<span class="grow">مرورگر شما تبدیل گفتار را پشتیبانی نمی‌کند؛ از تایپ صوتی صفحه‌کلید استفاده کنید.</span>');
    return;
  }
  voice.rec=rec;voice.manualStop=false;
  voice.base=input.value.trim();
  rec.lang='fa-IR';rec.interimResults=true;rec.continuous=false;
  rec.onstart=()=>{
    voice.active=true;voice.started=Date.now();
    setMicRecording(true);
    const tick=()=>{
      const sec=Math.floor((Date.now()-voice.started)/1000);
      setVoiceStatus('listening','<span class="rec-dot" aria-hidden="true"></span><span class="grow">در حال شنیدن… برای توقف بزنید <span class="muted">('+faNum(sec)+' ثانیه)</span></span>');
    };
    tick();voice.timer=setInterval(tick,500);
  };
  rec.onresult=e=>{
    let finalTxt='',interimTxt='';
    for(let i=0;i<e.results.length;i++){
      if(e.results[i].isFinal)finalTxt+=e.results[i][0].transcript;
      else interimTxt+=e.results[i][0].transcript;
    }
    const spoken=(finalTxt+interimTxt).trim();
    input.value=(voice.base?voice.base+' ':'')+spoken;refreshTaskSubmit();
    if(typeof window.__refreshDupWarning==='function')window.__refreshDupWarning();
  };
  rec.onerror=e=>{
    const code=e&&e.error;
    if(voice.timer){clearInterval(voice.timer);voice.timer=null;}
    voice.active=false;setMicRecording(false);
    if(code==='aborted'&&voice.manualStop)return;
    if(code==='not-allowed'||code==='service-not-allowed'){
      setVoiceStatus('error','<span class="grow">دسترسی به میکروفون داده نشد. در تنظیمات مرورگر اجازهٔ میکروفون را فعال کنید و دوباره تلاش کنید.</span><button type="button" class="btn ghost sm" data-action="voice-retry">تلاش دوباره</button>');
    }else if(code==='no-speech'){
      setVoiceStatus('error','<span class="grow">صدایی شنیده نشد. نزدیک‌تر به میکروفون، دوباره بگویید.</span><button type="button" class="btn ghost sm" data-action="voice-retry">تلاش دوباره</button>');
    }else if(code==='audio-capture'){
      setVoiceStatus('error','<span class="grow">میکروفونی پیدا نشد. اتصال میکروفون را بررسی کنید.</span><button type="button" class="btn ghost sm" data-action="voice-retry">تلاش دوباره</button>');
    }else{
      setVoiceStatus('error','<span class="grow">تبدیل گفتار انجام نشد؛ دوباره تلاش کنید یا عنوان را تایپ کنید.</span><button type="button" class="btn ghost sm" data-action="voice-retry">تلاش دوباره</button>');
    }
  };
  rec.onend=()=>{
    if(voice.timer){clearInterval(voice.timer);voice.timer=null;}
    const wasActive=voice.active;
    voice.active=false;setMicRecording(false);
    const box=$('#tf-voice-status');
    if(box&&box.classList.contains('listening'))setVoiceStatus(null);
    if(wasActive||voice.manualStop)applyDictationParse();
    voice.manualStop=false;
    const inp=$('#tf-title');if(inp)inp.focus();
  };
  try{rec.start();}catch(e){
    setVoiceStatus('error','<span class="grow">شروع ضبط ممکن نشد؛ دوباره تلاش کنید.</span><button type="button" class="btn ghost sm" data-action="voice-retry">تلاش دوباره</button>');
  }
}

/* ---- team creation ---- */
function openWorkspaceForm(){
  openDialog(closeX+'<h2>فضای کاری جدید</h2><p class="small muted">فضای مشترک فقط وقتی ساخته می‌شود که خودتان بخواهید. تیم‌ها بعداً داخل همین فضا تعریف می‌شوند و اعضا با دعوت به آن می‌پیوندند.</p>'+
  '<form id="wsForm"><div class="field" style="margin-top:14px"><label class="f" for="ws-name">نام فضای کاری *</label><input type="text" id="ws-name" name="name" required maxlength="120" placeholder="مثلاً: تیم محصول"></div>'+
  '<div class="field"><label class="f" for="ws-color">رنگ فضا</label><select id="ws-color" name="color">'+
  [['#B79CFF','بنفش'],['#7CC7F2','آبی'],['#F2C46D','کهربایی'],['#FF8A7A','قرمز ملایم'],['#8FE3C0','سبز نعنایی']].map(c=>'<option value="'+c[0]+'">'+c[1]+'</option>').join('')+'</select></div>'+
  '<div class="form-actions"><button type="submit" class="btn primary">ساختن فضای کاری</button>'+
  '<button type="button" class="btn ghost" data-action="close-dialog">انصراف</button></div></form>');
  $('#wsForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const fd=new FormData(e.target);
    const name=String(fd.get('name')||'').trim();
    if(!name){toast('نام فضای کاری را بنویسید.');return;}
    let result;
    try{result=await api('/api/v5/workspaces',{method:'POST',body:JSON.stringify({name:name,color:fd.get('color')})});}
    catch{toast('ارتباط با سرور برقرار نشد؛ ساخت فضا تأیید نشده است.');return;}
    const {status,data}=result;
    if(status>=300){toast('ساختن فضای کاری ناموفق بود.');return;}
    closeDialog();
    await loadState();
    if(data.workspace&&data.workspace.id)ui.room=data.workspace.id;ui.roomDetail=null;
    ui.view='workspace';render();
    toast('فضای کاری «'+name+'» ساخته شد. حالا می‌توانید تیم بسازید و عضو دعوت کنید.');
  });
}
/* Direct workspace mutations must never clear unfinished task edits. */
const WS_BLOCKERS={tasks:'کارها',blocks:'بلوک‌های تقویم',projects:'پروژه‌ها',teams:'تیم‌ها',members:'اعضای دیگر'};
const WS_COLORS=[['#B79CFF','بنفش'],['#7CC7F2','آبی'],['#F2C46D','کهربایی'],['#FF8A7A','قرمز ملایم'],['#8FE3C0','سبز نعنایی'],['#C6F16D','سبز روشن']];
async function workspaceSaveBarrier(){
  const actor=CURRENT_USER?.id;
  if(!actor||!CSRF)return false;
  if(hasUnsyncedLocal(actor)||syncing)await syncNow(true);
  return CURRENT_USER?.id===actor&&!syncing&&!hasUnsyncedLocal(actor)&&!LOCAL_SAVE_FAILED;
}
function keepWorkspaceMeta(ws,userId){
  const index=DB.workspaces.findIndex(w=>w.id===ws.id);
  if(index!==-1)Object.assign(DB.workspaces[index],ws);
  else DB.workspaces.push(ws);
  rememberLocalView();
  // The subsequent pull publishes the server projection under the snapshot lock.
}
function openWorkspaceEdit(){
  const room=DB.workspaces.find(w=>w.id===ui.room);
  if(!room?.shared||!isWsOwnerUI(room))return;
  const colors=WS_COLORS.some(([v])=>v.toLowerCase()===safeColor(room.color).toLowerCase())?WS_COLORS:
    [[safeColor(room.color),'رنگ فعلی'],...WS_COLORS];
  openDialog(closeX+'<h2>ویرایش فضا</h2><form id="wsEditForm">'+
    '<div class="field"><label for="ws-edit-name" class="f">نام فضا</label><input id="ws-edit-name" name="name" required maxlength="120" value="'+esc(room.name)+'"></div>'+
    '<div class="field"><label for="ws-edit-color" class="f">رنگ فضا</label><select id="ws-edit-color" name="color">'+
    colors.map(([v,l])=>'<option value="'+v+'"'+(v.toLowerCase()===safeColor(room.color).toLowerCase()?' selected':'')+'>'+l+'</option>').join('')+
    '</select></div><p class="muted" role="alert" id="ws-edit-error"></p><div class="form-actions">'+
    '<button class="btn primary" type="submit">ذخیرهٔ تغییرات</button><button class="btn ghost" type="button" data-action="close-dialog">انصراف</button></div></form>');
  $('#wsEditForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const form=e.currentTarget, btn=form.querySelector('[type=submit]'), err=form.querySelector('[role=alert]');
    const actor=CURRENT_USER?.id, fd=new FormData(form),name=String(fd.get('name')||'').trim();
    if(!name){err.textContent='نام فضا را بنویسید.';return;}
    btn.disabled=true;err.textContent='';
    try{
      if(!await workspaceSaveBarrier()){err.textContent='ابتدا تغییرات محلی را همگام کنید؛ نام فضا هنوز تغییر نکرده است.';return;}
      if(!form.isConnected)return;
      const {status,data}=await api('/api/v5/workspaces/'+encodeURIComponent(room.id),
        {method:'PATCH',body:JSON.stringify({name,color:fd.get('color')})});
      if(CURRENT_USER?.id!==actor)return;
      if(status!==200||!data.workspace){err.textContent='ویرایش فضا ذخیره نشد. دسترسی یا ارتباط را بررسی کنید.';return;}
      keepWorkspaceMeta(data.workspace,actor);
      if(form.isConnected)closeDialog();
      render();$('[data-action=edit-workspace]')?.focus();toast('نام و رنگ فضا ذخیره شد.');
      pullState();
    }catch{err.textContent='ارتباط برقرار نشد؛ ویرایش تأیید نشده است.';}
    finally{btn.disabled=false;}
  });
}
async function deleteCurrentWorkspace(){
  const room=DB.workspaces.find(w=>w.id===ui.room);
  if(!room?.shared||!isWsOwnerUI(room))return;
  const actor=CURRENT_USER?.id,path='/api/v5/workspaces/'+encodeURIComponent(room.id);
  if(room.isBase){toast('فضای پایهٔ حساب قابل حذف نیست.');return;}
  if(!await workspaceSaveBarrier()){toast('ابتدا تغییرات محلی را همگام کنید؛ فضایی حذف نشد.');return;}
  if(ui.room!==room.id||ui.view!=='workspace'||ui.roomDetail!=='manage')return;
  let r;
  try{r=await api(path);}catch{toast('وضعیت فضا از سرور دریافت نشد؛ فضایی حذف نشد.');return;}
  if(CURRENT_USER?.id!==actor||ui.room!==room.id||ui.view!=='workspace'||ui.roomDetail!=='manage')return;
  if(r.status!==200){toast('وضعیت حذف فضا بررسی نشد.');return;}
  if(r.data.protectedReason){toast('فضای پایه یا شخصی قابل حذف نیست.');return;}
  const blockers=(r.data.blockers||[]).map(k=>WS_BLOCKERS[k]).filter(Boolean);
  if(blockers.length){
    openDialog(closeX+'<h2>این فضا هنوز قابل حذف نیست</h2><p class="muted">وابستگی‌های «'+esc(room.name)+'»:</p><ul>'+
     blockers.map(b=>'<li>'+b+'</li>').join('')+'</ul><button type="button" class="btn ghost" data-action="close-dialog">بازگشت</button>');return;
  }
  openDialog(closeX+'<h2>حذف فضای «'+esc(room.name)+'»</h2><p class="muted">فقط همین فضای خالی حذف می‌شود؛ دعوت‌های فعال آن لغو می‌شوند. حذف قابل بازگشت نیست.</p>'+
    '<form id="wsDeleteForm"><div class="field"><label class="f" for="ws-delete-name">نام دقیق فضا</label><input id="ws-delete-name" required autocomplete="off"></div>'+
    '<p class="muted" role="alert"></p><div class="form-actions"><button class="btn danger-ghost" type="submit">حذف قطعی</button>'+
    '<button class="btn ghost" type="button" data-action="close-dialog">انصراف</button></div></form>');
  $('#wsDeleteForm').addEventListener('submit',async e=>{
    e.preventDefault();const form=e.currentTarget,btn=form.querySelector('[type=submit]'),err=form.querySelector('[role=alert]');
    if(form.querySelector('input').value.trim()!==room.name){err.textContent='نام واردشده با نام فضا یکسان نیست.';return;}
    btn.disabled=true;
    try{
      if(!await workspaceSaveBarrier()){err.textContent='تغییرات محلی هنوز همگام نشده‌اند؛ حذف انجام نشد.';return;}
      if(!form.isConnected)return;
      const {status}=await api(path,{method:'DELETE'});
      if(CURRENT_USER?.id!==actor)return;
      if(status===409){err.textContent='وضعیت فضا تغییر کرده یا وابستگی دارد. پنجره را ببندید و دوباره بررسی کنید.';return;}
      if(status!==200){err.textContent='حذف فضا تأیید نشد.';return;}
      DB.workspaces=DB.workspaces.filter(w=>w.id!==room.id);
      rememberLocalView();
      ui.room=null;ui.roomDetail=null;go('workspaces');toast('فضای «'+room.name+'» حذف شد.');pullState();
    }catch{err.textContent='ارتباط قطع شد؛ وضعیت حذف تأیید نشده است.';}
    finally{btn.disabled=false;}
  });
}

function openTeamForm(wsId){
  const room=wsById(wsId);
  openDialog(closeX+'<h2>تیم جدید در «'+esc(room.name)+'»</h2><p class="small muted">این فضا با اعضا به اشتراک گذاشته شده؛ تیم‌ها داخل همین فضا تعریف می‌شوند و کارهای مشترک به یک تیم و مسئول آن واگذار می‌شوند.</p>'+
  '<form id="teamForm"><div class="field" style="margin-top:14px"><label class="f" for="tm-name">نام تیم *</label><input type="text" id="tm-name" name="name" required maxlength="120" placeholder="مثلاً: هوش مصنوعی"></div>'+
  '<div class="field"><label class="f">اعضای تیم</label><div class="link-list">'+
    room.members.map(m=>'<label><input type="checkbox" name="members" value="'+esc(m.id)+'"'+(m.id===CURRENT_USER?.id?' checked':'')+'>'+esc(memberDisplayName(m,room.members))+' <span class="tag">'+esc(m.role)+'</span></label>').join('')+
  '</div></div>'+
  '<div class="form-actions"><button type="submit" class="btn primary">ساختن تیم</button>'+
  '<button type="button" class="btn ghost" data-action="close-dialog">انصراف</button></div></form>');
  $('#teamForm').addEventListener('submit',e=>{
    e.preventDefault();
    const fd=new FormData(e.target);
    const name=String(fd.get('name')||'').trim();
    if(!name){toast('نام تیم را بنویسید.');return;}
    if((room.teams||[]).some(t=>t.name===name)){toast('تیمی با این نام در این فضا وجود دارد.');return;}
    room.teams=room.teams||[];
    room.teams.push({id:uid(),name:name,members:fd.getAll('members').map(String),creatorId:CURRENT_USER?.id||null});
    save();closeDialog();render();
    toast('تیم «'+name+'» در فضای «'+room.name+'» ساخته شد.');
  });
}
/* ---- project CRUD (persisted through the normal sync payload;
   deletions ride the deleted.projects tombstone list) ---- */
const PROJECT_COLORS=[['#7CC7F2','آبی'],['#F2C46D','کهربایی'],['#8FE3C0','سبز نعنایی'],['#B79CFF','بنفش'],['#FF8A7A','قرمز ملایم'],['#C6F16D','سبز لیمویی']];
function openProjectForm(wsId,existing){
  const p=existing||{name:'',ws:wsId||personalWsId(),color:PROJECT_COLORS[0][0]};
  const room=wsById(p.ws);
  openDialog(closeX+'<h2>'+(existing?'ویرایش پروژه':'پروژهٔ جدید')+'</h2>'+
  '<p class="small muted">پروژه فقط برچسب دسته‌بندی کارهای یک فضاست؛ مقصد کار همیشه خود فضاست.</p>'+
  '<form id="projectForm"><div class="field" style="margin-top:14px"><label class="f" for="pf-name">نام پروژه *</label>'+
  '<input type="text" id="pf-name" name="name" required maxlength="120" value="'+esc(p.name)+'" placeholder="مثلاً: پایان‌نامه"></div>'+
  (existing
    ?'<div class="field"><label class="f">فضای کاری</label><div class="small muted">«'+esc(room.name)+'»'+(room.shared?' · مشترک':' · خصوصی')+' — پروژه بین فضاها جابه‌جا نمی‌شود.</div></div>'
    :'<div class="field"><label class="f" for="pf-ws">فضای کاری</label><select id="pf-ws" name="ws">'+
      DB.workspaces.map(w=>'<option value="'+esc(w.id)+'"'+(w.id===p.ws?' selected':'')+'>'+esc(w.name)+(w.shared?' · مشترک':' · خصوصی')+'</option>').join('')+'</select></div>')+
  '<div class="field"><label class="f" for="pf-color">رنگ پروژه</label><select id="pf-color" name="color">'+
  (PROJECT_COLORS.some(c=>c[0].toLowerCase()===String(p.color||'').toLowerCase())||!p.color?''
    :'<option value="'+esc(p.color)+'" selected>رنگ فعلی</option>')+
  PROJECT_COLORS.map(c=>'<option value="'+c[0]+'"'+(c[0].toLowerCase()===String(p.color||'').toLowerCase()?' selected':'')+'>'+c[1]+'</option>').join('')+'</select></div>'+
  '<div class="form-actions"><button type="submit" class="btn primary">'+(existing?'ذخیرهٔ تغییرات':'ساختن پروژه')+'</button>'+
  '<button type="button" class="btn ghost" data-action="close-dialog">انصراف</button></div></form>');
  $('#projectForm').addEventListener('submit',e=>{
    e.preventDefault();
    const fd=new FormData(e.target);
    const name=String(fd.get('name')||'').trim();
    if(!name){toast('نام پروژه را بنویسید.');return;}
    const ws=existing?p.ws:String(fd.get('ws')||personalWsId());
    if(DB.projects.some(pr=>pr.ws===ws&&!pr.archived&&pr.name===name&&(!existing||pr.id!==existing.id))){
      toast('پروژه‌ای با این نام در این فضا وجود دارد.');return;
    }
    if(existing){
      existing.name=name;
      existing.color=String(fd.get('color'));
      save();closeDialog();render();
      toast('پروژهٔ «'+name+'» ویرایش شد.');
    }else{
      DB.projects.push({id:uid(),name:name,ws:ws,color:String(fd.get('color')),archived:false,creatorId:CURRENT_USER?.id||null});
      save();closeDialog();render();
      toast('پروژهٔ «'+name+'» در فضای «'+wsById(ws).name+'» ساخته شد.');
    }
  });
}
/* Archiving is allowed with open tasks (unlike delete): the project
   leaves pickers/filters/groups, its tasks stay exactly where they are.
   In a shared workspace it applies to every member, same as editing. */
function confirmArchiveProject(id){
  const p=projById(id);if(!p||p.archived)return;
  const ts=DB.tasks.filter(t=>t.project===id);
  const open=ts.filter(t=>!t.done).length;
  openDialog(closeX+'<h2>آرشیو پروژه</h2>'+
    '<p class="small muted">پروژهٔ «'+esc(p.name)+'» آرشیو شود؟ این پروژه '+faNum(open)+' کار باز و '+faNum(ts.length)+' کار در مجموع دارد؛ کارهایش حفظ می‌شوند.</p>'+
    '<div class="dialog-actions">'+
      '<button type="button" class="btn primary" id="proj-arch-confirm">بله، آرشیو شود</button>'+
      '<button type="button" class="btn ghost" data-action="close-dialog">انصراف</button>'+
    '</div>');
  $('#proj-arch-confirm')?.addEventListener('click',()=>{closeDialog();setProjectArchived(id,true,true);});
}
function setProjectArchived(id,archived,skipConfirm){
  const p=projById(id);if(!p||Boolean(p.archived)===archived)return;
  if(archived&&!skipConfirm){confirmArchiveProject(id);return;}
  const prevFilter=ui.filters.project;
  p.archived=archived;
  if(archived&&ui.filters.project===id)ui.filters.project='';
  save();render();
  toast(archived
    ?'پروژهٔ «'+p.name+'» آرشیو شد؛ کارهایش سر جایشان می‌مانند.'
    :'پروژهٔ «'+p.name+'» از آرشیو بازگردانده شد.',
    ()=>{p.archived=!archived;if(!ui.filters.project)ui.filters.project=prevFilter;save();render();});
}
function deleteProject(id){
  const idx=DB.projects.findIndex(pr=>pr.id===id);if(idx<0)return;
  const p=DB.projects[idx];
  const taskCount=DB.tasks.filter(t=>t.project===id).length;
  if(taskCount>0){
    toast('پروژهٔ «'+p.name+'» '+faNum(taskCount)+' کار دارد؛ اول کارهای این پروژه را جابه‌جا یا حذف کنید.');
    return;
  }
  openDialog(closeX+'<h2>حذف پروژه</h2>'+
    '<p class="small muted">پروژهٔ «'+esc(p.name)+'» حذف شود؟</p>'+
    '<div class="dialog-actions">'+
      '<button type="button" class="btn danger-ghost" id="proj-del-confirm">بله، حذف شود</button>'+
      '<button type="button" class="btn ghost" data-action="close-dialog">انصراف</button>'+
    '</div>');
  $('#proj-del-confirm')?.addEventListener('click',()=>{
    closeDialog();
    const curIdx=DB.projects.findIndex(pr=>pr.id===id);if(curIdx<0)return;
    const removed=DB.projects.splice(curIdx,1)[0];
    trackDelete('projects',removed.id);
    if(ui.filters.project===id)ui.filters.project='';
    save();render();
    toast('پروژهٔ «'+removed.name+'» حذف شد.',()=>{
      untrackDelete('projects',removed.id);
      removed.restore=true;
      if(!DB.projects.some(pr=>pr.id===removed.id))DB.projects.splice(Math.min(curIdx,DB.projects.length),0,removed);
      save();render();
    });
  });
}

function openHabitForm(existing){
  const h=existing||{name:'',type:'bool',target:1,unit:'',weeklyTarget:5,reminder:null,weekdays:[0,1,2,3,4,5,6]};
  const days=new Set(habitWeekdays(h));
  const reminderTime=h.reminder?String(h.reminder).match(/\d{1,2}:\d{2}/)?.[0]||'':'';
  const sel=(v)=>h.type===v?' selected':'';
  openDialog(closeX+'<h2>'+(existing?'ویرایش عادت':'عادت جدید')+'</h2><p class="small muted">عادت‌ها خصوصی‌اند؛ بدون امتیاز و رقابت، فقط ثبت سادهٔ پیشرفت.</p>'+
  '<form id="habitForm"><div class="field" style="margin-top:14px"><label class="f" for="hf-name">نام عادت *</label><input type="text" id="hf-name" name="name" required maxlength="120" value="'+esc(h.name)+'" placeholder="مثلاً: مطالعهٔ کتاب"></div>'+
  '<div class="grid2"><div class="field"><label class="f" for="hf-type">نوع</label><select id="hf-type" name="type"><option value="bool"'+sel('bool')+'>انجام شد / نشد</option><option value="qty"'+sel('qty')+'>مقدار عددی</option><option value="duration"'+sel('duration')+'>مدت زمان (دقیقه)</option></select></div>'+
  '<div class="field"><label class="f" for="hf-target">هدف روزانه</label><input type="number" id="hf-target" name="target" min="1" value="'+esc(h.target||1)+'"></div></div>'+
  '<div class="grid2"><div class="field"><label class="f" for="hf-unit">واحد (برای مقدار عددی)</label><input type="text" id="hf-unit" name="unit" maxlength="32" value="'+esc(h.type==='duration'?'':(h.unit||''))+'" placeholder="صفحه، لیوان، تکرار…"></div>'+
  '<div class="field"><label class="f" for="hf-weekly">هدف هفتگی (روز)</label><input type="number" id="hf-weekly" name="weekly" min="1" max="7" value="'+esc(h.weeklyTarget||5)+'"></div></div>'+
  '<div class="field"><label class="f">روزهای هفته</label><div class="day-toggles" id="hf-days">'+
    DOW.map((d,i)=>'<button type="button" data-day="'+i+'" aria-pressed="'+days.has(i)+'">'+d+'</button>').join('')+'</div>'+
  '<div class="small muted" style="margin-top:6px">عادت فقط در روزهای انتخاب‌شده انتظار و یادآوری می‌شود؛ هدف هفتگی از شمار این روزها بیشتر نمی‌شود.</div></div>'+
  '<div class="field"><label class="f" for="hf-reminder-hour">ساعت یادآور (اختیاری)</label><input type="hidden" id="hf-reminder" name="reminder" value="'+esc(reminderTime)+'">'+
  '<div class="small muted" style="margin-top:6px">یادآور در روزهای انتخاب‌شده و همین ساعت ارسال می‌شود؛ اگر اعلان‌ها فعال باشند و عادت آن روز انجام نشده باشد.</div></div>'+
  '<div class="form-actions"><button type="submit" class="btn primary">'+(existing?'ذخیرهٔ تغییرات':'ساختن عادت')+'</button><button type="button" class="btn ghost" data-action="close-dialog">انصراف</button></div></form>');
  document.querySelectorAll('#hf-days button').forEach(btn=>btn.addEventListener('click',()=>{
    btn.setAttribute('aria-pressed',btn.getAttribute('aria-pressed')!=='true');
  }));
  window.kClock('hf-reminder','ساعت یادآور');
  $('#habitForm').addEventListener('submit',e=>{
    e.preventDefault();const fd=new FormData(e.target);
    const name=String(fd.get('name')||'').trim();if(!name)return;
    const type=String(fd.get('type'));
    const chosen=[...document.querySelectorAll('#hf-days button[aria-pressed="true"]')]
      .map(b=>Number(b.dataset.day)).sort((a,b)=>a-b);
    if(!chosen.length){toast('دست‌کم یک روز هفته را انتخاب کنید.');return;}
    const fields={name:name,type:type,
      unit:type==='duration'?'دقیقه':type==='bool'?'':String(fd.get('unit')||'').trim(),
      target:type==='bool'?1:Math.max(1,+fd.get('target')||1),
      weeklyTarget:Math.min(chosen.length,Math.max(1,+fd.get('weekly')||chosen.length)),
      weekdays:chosen,
      reminder:String(fd.get('reminder')||'').trim()||null};
    if(existing){
      Object.assign(existing,fields);
      existing.history[6]=existing.value;
      existing.weeklyDone=habitWeeklyProgress(existing,dstr(0)).done;
      save();closeDialog();render();toast('عادت «'+name+'» ویرایش شد.');
    }else{
      const maxOrder=DB.habits.reduce((m,x)=>Math.max(m,Number(x.sortOrder)||0),-1);
      DB.habits.push({id:uid(),...fields,value:0,weeklyDone:0,archived:false,
        sortOrder:maxOrder+1,history:[0,0,0,0,0,0,0]});
      save();closeDialog();render();toast('عادت «'+name+'» ساخته شد.');
    }
  });
}
function setHabitArchived(id,archived){
  const h=DB.habits.find(x=>x.id===id);if(!h)return;
  h.archived=archived;save();render();
  toast(archived?'عادت «'+h.name+'» آرشیو شد.':'عادت «'+h.name+'» بازگردانی شد.',
    ()=>{h.archived=!archived;save();render();});
}
function openHabitDayForm(h,i){
  const dateIso=isoAddDays(dstr(0),i-6);
  const label=i===6?'امروز':DOW[isoDowIdx(dateIso)];
  openDialog(closeX+'<h2>اصلاح «'+esc(h.name)+'»</h2><p class="small muted">'+label+' — مقدار ثبت‌شده را اصلاح کنید.</p>'+
  '<form id="habitDayForm"><div class="field" style="margin-top:14px"><label class="f" for="hd-value">مقدار'+(h.unit?' ('+esc(h.unit)+')':'')+'</label>'+
  '<input type="number" id="hd-value" name="value" min="0" step="any" value="'+esc(Number(h.history[i]||0))+'"></div>'+
  '<div class="form-actions"><button type="submit" class="btn primary">ذخیره</button>'+
  '<button type="button" class="btn danger-ghost" id="hd-clear">پاک کردن</button>'+
  '<button type="button" class="btn ghost" data-action="close-dialog">انصراف</button></div></form>');
  const apply=v=>{
    h.history[i]=Math.max(0,Number(v)||0);
    if(i===6)h.value=h.history[6];
    h.weeklyDone=habitWeeklyProgress(h,dstr(0)).done;
    save();closeDialog();render();toast('ثبت '+label+' اصلاح شد.');
  };
  $('#habitDayForm').addEventListener('submit',e=>{e.preventDefault();apply($('#hd-value').value);});
  $('#hd-clear').addEventListener('click',()=>apply(0));
}
function tasksMobileActiveFilterCount(){
  let n=0;
  if(String(ui.query||'').trim())n++;
  if(ui.filters.ws)n++;
  if(ui.filters.project)n++;
  if(ui.filters.status)n++;
  if(ui.filters.date)n++;
  if(ui.filters.reminder)n++;
  if(ui.filters.sort&&ui.filters.sort!=='due')n++;
  if(ui.timeFilter&&ui.timeFilter!=='all')n++;
  if(ui.tasksPreset)n++;
  if(tasksGetGroup()!=='none')n++;
  return n;
}
function syncTasksMobileFab(){
  const fab=$('#tasksMobileFilterFab');
  if(!fab)return;
  if(ui.view!=='tasks'){fab.hidden=true;return;}
  fab.hidden=false;
  const cnt=tasksMobileActiveFilterCount();
  fab.innerHTML=ic('filter','sm')+'<span>فیلتر</span>'+(cnt?'<span class="cnt">'+faNum(cnt)+'</span>':'');
  fab.setAttribute('aria-label',cnt?'فیلتر و جست‌وجوی کارها ('+faNum(cnt)+' فیلتر فعال)':'فیلتر و جست‌وجوی کارها');
}
function openTasksMobileFilterSheet(){
  const group=tasksGetGroup();
  const f=ui.filters;
  const cnt=filteredTasks().length;
  const projList=visibleProjects(DB.projects).filter(p=>!f.ws||p.ws===f.ws);
  const wsChips='<div class="mfs-chips" role="group" aria-label="فضای کاری">'+
    '<button type="button" class="today-ws-chip'+(!f.ws?' active':'')+'" data-mfs-ws="">همهٔ فضاها</button>'+
    DB.workspaces.map(w=>'<button type="button" class="today-ws-chip'+(f.ws===w.id?' active':'')+'" data-mfs-ws="'+esc(w.id)+'">'+esc(w.name)+'</button>').join('')+
  '</div>';
  const presetChips='<div class="mfs-chips" role="group" aria-label="پیش‌تنظیم‌ها">'+
    [['overdue','عقب‌افتاده‌ها'],['sooner','فقط فوری (زودتر)'],['noproject','بدون پروژه']].map(([k,lbl])=>
      '<button type="button" class="today-ws-chip'+(ui.tasksPreset===k?' active':'')+'" data-mfs-preset="'+k+'" aria-pressed="'+String(ui.tasksPreset===k)+'">'+lbl+'</button>'
    ).join('')+
  '</div>';
  const timeOpts=[['all','همهٔ کارها'],['timeless','بدون تاریخ و سررسید'],['deadline','فقط سررسید'],['has_planned','دارای تاریخ انجام'],['has_time','دارای ساعت انجام'],['has_due','دارای سررسید']];
  openDialog(
    closeX+'<h2>فیلتر و مرتب‌سازی</h2>'+
    '<div class="mfs-body">'+
      '<div><label class="mfs-sec-lbl" for="mfs-search">جست‌وجو</label><input type="search" id="mfs-search" placeholder="جست‌وجوی کارها…" value="'+esc(ui.query||'')+'" style="min-height:44px"></div>'+
      '<div><span class="mfs-sec-lbl">پیش‌تنظیم‌های سریع</span>'+presetChips+'</div>'+
      '<div><span class="mfs-sec-lbl">فضای کاری</span>'+wsChips+'</div>'+
      '<div><label class="mfs-sec-lbl" for="mfs-project">پروژه</label><select id="mfs-project" style="min-height:44px"><option value="">همهٔ پروژه‌ها</option>'+projList.map(p=>'<option value="'+esc(p.id)+'"'+(f.project===p.id?' selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></div>'+
      '<div><label class="mfs-sec-lbl" for="mfs-status">وضعیت</label><select id="mfs-status" style="min-height:44px"><option value=""'+(!f.status?' selected':'')+'>همهٔ وضعیت‌ها</option><option value="unfinished"'+(f.status==='unfinished'?' selected':'')+'>ناتمام (باز و در حال انجام)</option><option value="open"'+(f.status==='open'?' selected':'')+'>فقط باز</option><option value="in_progress"'+(f.status==='in_progress'?' selected':'')+'>در حال انجام</option><option value="done"'+(f.status==='done'?' selected':'')+'>فقط بسته</option><option value="canceled"'+(f.status==='canceled'?' selected':'')+'>لغو‌شده</option></select></div>'+
      '<div><label class="mfs-sec-lbl" for="mfs-time">فیلتر زمانی</label><select id="mfs-time" style="min-height:44px">'+timeOpts.map(([v,l])=>'<option value="'+v+'"'+(ui.timeFilter===v?' selected':'')+'>'+l+'</option>').join('')+'</select></div>'+
      '<div class="grid2">'+
        '<div><label class="mfs-sec-lbl" for="mfs-group">گروه‌بندی</label><select id="mfs-group" style="min-height:44px"><option value="none"'+(group==='none'?' selected':'')+'>بدون گروه</option><option value="time"'+(group==='time'?' selected':'')+'>بر اساس زمان</option><option value="ws"'+(group==='ws'?' selected':'')+'>بر اساس فضا و پروژه</option></select></div>'+
        '<div><label class="mfs-sec-lbl" for="mfs-sort">مرتب‌سازی</label><select id="mfs-sort" style="min-height:44px"><option value="due"'+(f.sort==='due'?' selected':'')+'>مهلت</option><option value="title"'+(f.sort==='title'?' selected':'')+'>عنوان</option><option value="ws"'+(f.sort==='ws'?' selected':'')+'>فضای کاری</option></select></div>'+
      '</div>'+
    '</div>'+
    '<div class="mfs-footer">'+
      '<button type="button" class="btn danger-ghost" id="mfs-clear">پاک کردن همه</button>'+
      '<button type="button" class="btn primary" id="mfs-apply">نمایش '+faNum(cnt)+' کار</button>'+
    '</div>',
    'mobile-filter-sheet'
  );
  const updateLive=()=>{
    const n=filteredTasks().length;
    const btn=$('#mfs-apply');
    if(btn)btn.textContent='نمایش '+faNum(n)+' کار';
    syncTasksMobileFab();
  };
  const sInp=$('#mfs-search');
  if(sInp)sInp.addEventListener('input',()=>{ui.query=sInp.value;updateLive();});
  $('#dialogBox').querySelectorAll('[data-mfs-ws]').forEach(b=>b.addEventListener('click',()=>{
    ui.filters.ws=b.dataset.mfsWs||'';
    ui.filters.project='';
    $('#dialogBox').querySelectorAll('[data-mfs-ws]').forEach(x=>x.classList.toggle('active',x.dataset.mfsWs===ui.filters.ws));
    const ps=$('#mfs-project');
    if(ps){
      const pl=visibleProjects(DB.projects).filter(p=>!ui.filters.ws||p.ws===ui.filters.ws);
      ps.innerHTML='<option value="">همهٔ پروژه‌ها</option>'+pl.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('');
    }
    updateLive();
  }));
  $('#dialogBox').querySelectorAll('[data-mfs-preset]').forEach(b=>b.addEventListener('click',()=>{
    const k=b.dataset.mfsPreset||'';
    ui.tasksPreset=ui.tasksPreset===k?'':k;
    $('#dialogBox').querySelectorAll('[data-mfs-preset]').forEach(x=>{const on=x.dataset.mfsPreset===ui.tasksPreset;x.classList.toggle('active',on);x.setAttribute('aria-pressed',String(on));});
    updateLive();
  }));
  $('#mfs-project')?.addEventListener('change',e=>{ui.filters.project=e.target.value||'';updateLive();});
  $('#mfs-status')?.addEventListener('change',e=>{ui.filters.status=e.target.value||'';updateLive();});
  $('#mfs-time')?.addEventListener('change',e=>{ui.timeFilter=e.target.value||'all';updateLive();});
  $('#mfs-group')?.addEventListener('change',e=>{tasksSetGroup(e.target.value||'none');updateLive();});
  $('#mfs-sort')?.addEventListener('change',e=>{ui.filters.sort=e.target.value||'due';updateLive();});
  $('#mfs-clear')?.addEventListener('click',()=>{
    ui.query='';ui.filters={ws:'',project:'',status:'',date:'',reminder:'',sort:'due'};ui.timeFilter='all';ui.tasksPreset='';tasksSetGroup('none');
    closeDialog();render();
  });
  $('#mfs-apply')?.addEventListener('click',()=>{closeDialog();render();});
}
function openFilters(){
  const f=ui.filters;
  const sel=(id,label,opts,val)=>'<div class="field"><label class="f" for="'+id+'">'+label+'</label><select id="'+id+'" name="'+id+'">'+opts.map(([v,l])=>'<option value="'+esc(v)+'"'+(v===val?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></div>';
  openDialog(closeX+'<h2>فیلترها</h2><p class="small muted">فیلترها با هم ترکیب می‌شوند و در بالای فهرست به‌صورت برچسب قابل حذف دیده می‌شوند.</p>'+
  '<form id="filterForm" style="margin-top:14px"><div class="grid2">'+
    sel('f-ws','فضای کاری',[['','همهٔ فضاها']].concat(DB.workspaces.map(w=>[w.id,w.name])),f.ws)+
    sel('f-project','پروژه',[['','همهٔ پروژه‌ها']].concat(visibleProjects(DB.projects).map(p=>[p.id,p.name+' — '+wsById(p.ws).name])),f.project)+
    sel('f-status','وضعیت',[['','همهٔ وضعیت‌ها'],['unfinished','ناتمام (باز و در حال انجام)'],['open','فقط باز'],['in_progress','در حال انجام'],['done','فقط بسته'],['canceled','لغو‌شده']],f.status)+
    sel('f-date','تاریخ',[['','همهٔ تاریخ‌ها'],['today','امروز'],['week','این هفته'],['overdue','گذشته از مهلت'],['none','بدون تاریخ']],f.date)+
    sel('f-reminder','یادآور',[['','همه'],['yes','دارای یادآور'],['no','بدون یادآور']],f.reminder)+
    sel('f-sort','مرتب‌سازی',[['due','مهلت'],['title','عنوان'],['ws','فضای کاری']],f.sort)+
  '</div><div class="form-actions"><button type="submit" class="btn primary">اعمال فیلترها</button>'+
  '<button type="button" class="btn danger-ghost" data-action="clear-filters">پاک کردن همه</button>'+
  '<button type="button" class="btn ghost" data-action="close-dialog">انصراف</button></div></form>');
  $('#filterForm').addEventListener('submit',e=>{
    e.preventDefault();
    ui.filters={ws:$('#f-ws').value,project:$('#f-project').value,status:$('#f-status').value,
      date:$('#f-date').value,reminder:$('#f-reminder').value,sort:$('#f-sort').value};
    closeDialog();render();
  });
}
function openMore(){
  openDialog(closeX+'<h2>بیشتر</h2><div style="margin-top:10px">'+
    [['habits','عادت‌ها','habit'],['workspaces','فضاها','room'],['projects','پروژه‌ها','proj'],['review','مرور هفتگی','review'],['report','لاگ سریع روزانه','review'],['settings','تنظیمات','settings']]
    .map(([v,l,i])=>'<button type="button" class="sheet-item" data-action="go" data-view="'+v+'">'+ic(i)+l+'</button>').join('')+
    '</div>','mobile-more-dialog');
}

/* ================= task detail page =================
   Full-page Jira-like detail (subtasks + progress reports), replacing
   the old slide-over panel. Appearance follows the approved prototype:
   breadcrumb + actions + status, main column (جزئیات/توضیحات/زیرکارها/
   فعالیت), side column (افراد/تاریخ‌ها/پیشرفت), single column on mobile.
   Private tasks show the same page with private reports and no
   assignee; the private plan (planned/reminder/privateNote) is only
   ever rendered from the viewer's own projection fields. */
function fmtDateTime(ms){
  if(!ms||!Number.isFinite(ms))return '—';
  const d=new Date(ms);
  const time=faNum(String(d.getHours()).padStart(2,'0'))+':'+faNum(String(d.getMinutes()).padStart(2,'0'));
  const day=new Date(d);day.setHours(0,0,0,0);
  const off=Math.round((day-BASE)/86400000);
  if(off===0)return 'امروز '+time;
  if(off===-1)return 'دیروز '+time;
  return fmtDay.format(d)+' · '+time;
}
function avatarHTML(name,cls){
  const n=String(name||'؟').trim();
  return '<span class="td-avatar '+(cls||'')+'" aria-hidden="true">'+esc(n[0]||'؟')+'</span>';
}
function isTaskCreatorOrOwner(t){
  const w=wsById(t.ws);
  if(!w.shared)return true;
  const me=CURRENT_USER?.id;
  return Boolean(me&&(t.creatorId===me||w.ownerId===me));
}
function isTaskAssignee(t){
  if(t.assignee==='me')return true;
  if(t.assigneeId&&CURRENT_USER&&t.assigneeId===CURRENT_USER.id)return true;
  const team=t.teamId?teamById(t.ws,t.teamId):null;
  if(t.assignee==='team'&&team){
    return Boolean(CURRENT_USER?.id&&(team.members||[]).includes(CURRENT_USER.id));
  }
  return false;
}
/* Mirrors the server rule: creator, workspace owner, or assignee. */
function canEditSubtasksUI(t){return isTaskCreatorOrOwner(t)||isTaskAssignee(t);}
const HISTORY_FIELDS={workspace:'فضای کاری',title:'عنوان',notes:'توضیحات',due_date:'سررسید',recurrence:'تکرار',sooner:'اولویت زودتر',status:'وضعیت',assignment_status:'وضعیت واگذاری',assignee_id:'مسئول',assignee_name:'نوع واگذاری',team_id:'تیم',project_id:'پروژه',planned_date:'تاریخ برنامه‌ریزی خصوصی',reminder_at:'یادآور خصوصی',private_note:'یادداشت خصوصی',block_id:'بلوک مرتبط خصوصی'};
function getHistoryDetail(raw){try{return JSON.parse(raw)}catch{return null}}
function historyValue(field,value){
  if(value===null||value===undefined||value==='')return '—';
  if(field==='due_date')return new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'long'}).format(new Date(value+'T12:00:00'));
  if(field==='status')return TASK_STATUS_FA[value]||value;
  if(field==='assignment_status')return {pending:'در انتظار پذیرش',accepted:'پذیرفته شد',clarification:'نیازمند شفاف‌سازی',none:'بدون واگذاری'}[value]||value;
  if(field==='sooner')return value?'بله':'خیر';
  if(field==='assignee_name'&&value==='team')return 'تیم';
  return value;
}
function historyLabel(item){
  const actor=item.actorName||'عضو فضا';
  if(item.kind==='report')return '<b>'+esc(actor)+'</b> گزارش پیشرفت ثبت کرد: '+esc(item.body);
  const detail=item.detail||'';
  switch(item.event){
    case 'edited':{
      const changes=getHistoryDetail(detail)?.changes;
      if(!Array.isArray(changes))return '<b>'+esc(actor)+'</b> کار را ویرایش کرد.';
      return '<b>'+esc(actor)+'</b> کار را ویرایش کرد.'+changes.map(ch=>{
        if(!HISTORY_FIELDS[ch.field])return '';
        if(ch.field==='workspace')return '<div>فضای کاری تغییر کرد؛ مقادیر فضای قبلی نمایش داده نمی‌شوند.</div>';
        return '<div><b>'+HISTORY_FIELDS[ch.field]+':</b> <bdi>'+esc(historyValue(ch.field,ch.before))+'</bdi> ← <bdi>'+esc(historyValue(ch.field,ch.after))+'</bdi></div>';
      }).join('');
    }
    case 'private_edited':{
      const fields=getHistoryDetail(detail);
      return '<b>'+esc(actor)+'</b> برنامهٔ خصوصی خود را ویرایش کرد: '+esc(Array.isArray(fields)?fields.map(k=>HISTORY_FIELDS[k]).filter(Boolean).join('، '):'');
    }
    case 'created':return '<b>'+esc(actor)+'</b> کار را ساخت.';
    case 'completed':return '<b>'+esc(actor)+'</b> کار را بست.';
    case 'reopened':return '<b>'+esc(actor)+'</b> کار را دوباره باز کرد.';
    case 'status':{
      if(typeof detail==='string'&&detail.startsWith('canceled:')){
        return 'وضعیت به «لغو‌شده» تغییر کرد — '+esc(detail.slice('canceled:'.length).trim());
      }
      return 'وضعیت به «'+esc(TASK_STATUS_FA[detail]||detail)+'» تغییر کرد.';
    }
    case 'assignment_status':return 'وضعیت واگذاری: '+esc(
      {pending:'در انتظار پذیرش',accepted:'پذیرفته شد',clarification:'نیازمند شفاف‌سازی',none:'بدون واگذاری'}[detail]||detail)+'.';
    case 'deleted':return '<b>'+esc(actor)+'</b> کار را حذف کرد.';
    case 'restored':return '<b>'+esc(actor)+'</b> کار را بازگرداند.';
    case 'subtask_added':return 'زیرکار «'+esc(detail)+'» افزوده شد.';
    case 'subtask_done':return 'زیرکار «'+esc(detail)+'» انجام شد.';
    case 'subtask_reopened':return 'زیرکار «'+esc(detail)+'» دوباره باز شد.';
    case 'subtask_deleted':return 'زیرکار «'+esc(detail)+'» حذف شد.';
    default:return esc(item.event);
  }
}
function viewTaskDetail(){
  const t=taskById(ui.taskId);
  if(!t){
    return '<div class="td-back-row"><button type="button" class="btn ghost sm" data-action="task-back">'+ic('chevR','sm')+'بازگشت</button></div>'+
      '<div class="card">'+emptyState('این کار دیگر وجود ندارد','شاید حذف شده یا دسترسی‌تان به فضای آن برداشته شده است.','','')+'</div>';
  }
  const w=wsById(t.ws),p=projById(t.project);
  const team=t.teamId?teamById(t.ws,t.teamId):null;
  const status=taskStatusOf(t);
  const subs=subtasksOf(DB.subtasks,t.id);
  const prog=subtaskProgressOf(DB.subtasks,t.id);
  const pct=prog.total?Math.round(prog.done/prog.total*100):0;
  const reports=reportsOf(DB.reports,t.id);
  const editableSubs=canEditSubtasksUI(t);
  const canManage=isTaskCreatorOrOwner(t);
  const canStatus=canManage||isTaskAssignee(t);
  const myName=CURRENT_USER?.displayName||'من';
  const creatorName=t.creatorName||t.from||(t.creatorId===CURRENT_USER?.id?myName:null)||'—';
  const assigneeName=t.assignee==='me'?myName:assigneeLabel(t.assignee);
  const kv=(k,v)=>'<div class="kv"><span class="k">'+k+'</span><span class="v">'+v+'</span></div>';
  const person=name=>'<span class="td-person">'+avatarHTML(name)+esc(name)+'</span>';
  const focusIds=todayFocusLoad(dstr(0));
  const isPinned=focusIds.includes(t.id);

  // UD-04: Clickable workspace & project breadcrumbs
  const crumbs='<nav class="td-crumbs" aria-label="مسیر">'+
    '<button type="button" class="btn ghost sm" data-action="task-back">'+ic('chevR','sm')+'بازگشت</button>'+
    '<span class="td-ws-ic" style="background:'+safeColor(w.color)+'22;color:'+safeColor(w.color)+'" aria-hidden="true">'+esc(String(w.name||'؟').trim()[0]||'؟')+'</span>'+
    '<button type="button" class="td-crumb-btn" data-action="td-go-ws" data-id="'+esc(w.id)+'">'+esc(w.name)+'</button>'+
    (p?'<span aria-hidden="true">/</span><button type="button" class="td-crumb-btn" data-action="td-go-proj" data-id="'+esc(p.id)+'">'+esc(p.name)+'</button>':'')+
  '</nav>';

  // UD-03 + UD-09: One-tap complete/reopen button + Pin to Today Focus
  const quickCompleteBtn=canStatus
    ?(status==='canceled'
      ?'<button type="button" class="btn primary sm" data-action="td-quick-reopen" data-id="'+esc(t.id)+'">بازگردانی به باز</button>'
      :'<button type="button" class="btn '+(status==='done'?'ghost':'primary')+' sm" data-action="td-quick-complete" data-id="'+esc(t.id)+'">'+(status==='done'?'بازکردن مجدد':'تکمیل کار ✓')+'</button>'+
       (status!=='done'?'<button type="button" class="btn ghost sm" data-action="cancel-task-dialog" data-id="'+esc(t.id)+'">لغو کار</button>':''))
    :'';
  const pinBtn='<button type="button" class="btn ghost sm" data-action="today-pin" data-id="'+esc(t.id)+'" aria-pressed="'+String(isPinned)+'">'+(isPinned?'★ در تمرکز امروز':'☆ تمرکز امروز')+'</button>';
  const actions='<div class="td-actions">'+
    quickCompleteBtn+
    pinBtn+
    (canStatus?'<button type="button" class="btn ghost" data-action="edit-task" data-id="'+esc(t.id)+'">'+ic('edit','sm')+'ویرایش</button>':'')+
    '<button type="button" class="btn ghost" data-action="add-report-focus">'+ic('plus','sm')+'افزودن گزارش</button>'+
    (w.shared&&canManage?'<button type="button" class="btn ghost" data-action="assign-task" data-id="'+esc(t.id)+'">'+ic('users','sm')+'واگذاری</button>':'')+
    (canManage?'<button type="button" class="btn danger-ghost" data-action="delete-task" data-id="'+esc(t.id)+'">'+ic('trash','sm')+'حذف</button>':'')+
    '<div class="td-status-wrap"><label for="tdStatus">وضعیت</label>'+
    '<select id="tdStatus" class="td-status '+status+'" data-task-status="'+esc(t.id)+'" '+(canStatus?'':'disabled title="فقط سازنده، مالک فضا یا مسئول می‌تواند وضعیت را تغییر دهد"')+' aria-label="وضعیت کار">'+
      ['open','in_progress','done','canceled'].map(s=>'<option value="'+s+'"'+(s===status?' selected':'')+'>'+TASK_STATUS_FA[s]+'</option>').join('')+
    '</select></div></div>'+
    (status==='canceled'?'<div class="cancel-banner" role="status"><strong>× لغو‌شده</strong>'+(t.cancelReason?'<span>— '+esc(t.cancelReason)+'</span>':'<span>(بدون دلیل ثبت‌شده)</span>')+'</div>':'');
  const inboxActions=t.inbox?'<div class="triage-actions" style="margin:4px 0 14px">'+
    '<button type="button" class="btn primary" data-action="accept-task" data-id="'+esc(t.id)+'">'+ic('check','sm')+'پذیرش و افزودن به کارهای من</button>'+
    '<button type="button" class="btn ghost" data-action="return-task" data-id="'+esc(t.id)+'">بازگرداندن برای شفاف‌سازی</button></div>':'';
  // UD-10: Programmatic focus + assertive role="alert" on closeWarn
  const closeWarn=ui.closeWarnTaskId===t.id&&prog.open>0
    ?'<div class="td-warn" id="tdCloseWarn" role="alert" aria-live="assertive" tabindex="-1"><span>'+faNum(prog.open)+' زیرکار هنوز باز است. کار را با همین وضعیت ببندیم؟</span>'+
      '<button type="button" class="btn ghost sm" data-action="close-anyway" data-id="'+esc(t.id)+'">بستن با همین زیرکارهای باز</button>'+
      '<button type="button" class="btn ghost sm" data-action="close-cancel">انصراف</button></div>':'';

  // UD-01: Inline edit for task title (when canManage)
  const titleHTML=(canManage&&ui.tdEditingTitle)
    ?'<form id="tdTitleForm" class="td-inline-edit"><input type="text" id="tdTitleInput" maxlength="500" value="'+esc(t.title)+'" aria-label="ویرایش عنوان کار" autocomplete="off">'+
      '<button type="submit" class="btn primary sm">ذخیره</button>'+
      '<button type="button" class="btn ghost sm" data-action="td-title-cancel">انصراف</button></form>'
    :(canManage
      ?'<h1 class="td-title'+(status==='done'?' done':'')+'"><button type="button" class="td-title-btn" data-action="td-title-edit" title="برای ویرایش عنوان کلیک کنید">'+esc(t.title)+'</button></h1>'
      :'<h1 class="td-title'+(status==='done'?' done':'')+'">'+esc(t.title)+'</h1>');

  const metaBits=[];
  if(team)metaBits.push('<span class="m">'+ic('users','sm')+'تیم '+esc(team.name)+'</span>');
  if(w.shared)metaBits.push('<span class="m">مسئول: '+esc(assigneeName)+'</span>');
  if(w.shared)metaBits.push('<span class="m">سازنده: '+esc(creatorName)+'</span>');
  const dueOff=t.due?offOf(t.due):null;
  const dueCountdown=(t.due&&!isTaskClosed(t))
    ?' ('+(dueOff<0?faNum(-dueOff)+' روز گذشته':dueOff===0?'امروز سررسید است':dueOff===1?'۱ روز مانده':faNum(dueOff)+' روز مانده')+')':'';
  metaBits.push('<span class="m">'+ic('cal','sm')+'سررسید: '+(t.due?esc(dateLabelWithYear(t.due))+dueCountdown:'ندارد')+'</span>');
  metaBits.push('<span class="m">'+ic('lock','sm')+'برنامهٔ شخصی من: '+(t.planned?esc(dateLabel(t.planned)):'برنامه‌ریزی نشده')+'</span>');
  if(t.recurrence)metaBits.push('<span class="m">'+ic('repeat','sm')+esc(t.recurrence)+'</span>');
  if(w.shared&&t.assignmentStatus&&t.assignmentStatus!=='none')
    metaBits.push('<span class="m">'+esc({pending:'در انتظار پذیرش',accepted:'پذیرفته شده',clarification:'نیازمند شفاف‌سازی'}[t.assignmentStatus]||t.assignmentStatus)+'</span>');
  metaBits.push('<span class="sooner-detail">'+(t.sooner?ic('flag','sm')+'بهتر است زودتر انجام شود':'')+
    (canToggleSooner(t)?'<button type="button" class="btn ghost sm" data-action="toggle-sooner" data-id="'+esc(t.id)+'" aria-pressed="'+!!t.sooner+'">'+(t.sooner?'برداشتن پرچم':'پرچم «بهتر است زودتر»')+'</button>':'')+'</span>');
  const detailsCard='<div class="td-meta-line" aria-label="مشخصات کار">'+metaBits.join('')+'</div>';

  // UD-01: Always show توضیحات card when authorized (even when empty) with inline edit & mic
  const descCard=canManage
    ?'<section class="card td-card" aria-label="توضیحات"><h2>توضیحات</h2>'+
      '<form id="tdNotesForm">'+
        '<textarea id="tdNotesInput" class="td-desc-ta" maxlength="10000" placeholder="توضیحات یا نکات تکمیلی کار را بنویسید یا با صدا وارد کنید…" aria-label="توضیحات کار">'+esc(t.notes||'')+'</textarea>'+
        '<div style="display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap">'+
          '<button type="submit" class="btn primary sm">ذخیرهٔ توضیحات</button>'+
          '<button type="button" class="td-mic" data-action="dictate" data-target="tdNotesInput" aria-label="ضبط صدا برای توضیحات" title="ضبط صدا">'+ic('mic','sm')+'</button>'+
        '</div></form></section>'
    :(t.notes?'<section class="card td-card" aria-label="توضیحات"><h2>توضیحات</h2><p class="td-desc">'+esc(t.notes)+'</p></section>':'');

  const subRow=(s,i)=>{
    if(ui.editingSubtaskId===s.id){
      return '<form class="td-sub-edit" id="subtaskEditForm" data-id="'+esc(s.id)+'">'+
        '<input type="text" id="subtaskEditInput" maxlength="500" value="'+esc(s.title)+'" aria-label="عنوان زیرکار" autocomplete="off">'+
        '<button type="submit" class="btn primary sm">ذخیره</button>'+
        '<button type="button" class="btn ghost sm" data-action="subtask-edit-cancel">انصراف</button></form>';
    }
    return '<div class="td-sub'+(s.done?' done':'')+'">'+
      '<button type="button" class="td-check" role="checkbox" aria-checked="'+Boolean(s.done)+'" '+
        (editableSubs?'data-action="subtask-toggle" data-id="'+esc(s.id)+'"':'disabled')+
        ' aria-label="انجام زیرکار «'+esc(s.title)+'»">'+ic('check','sm')+'</button>'+
      '<span class="td-sub-title">'+esc(s.title)+'</span>'+
      (editableSubs?'<span class="td-sub-actions">'+
        '<button type="button" data-action="subtask-move" data-id="'+esc(s.id)+'" data-d="-1" '+(i===0?'disabled':'')+' aria-label="بالا بردن زیرکار «'+esc(s.title)+'»" title="بالا">↑</button>'+
        '<button type="button" data-action="subtask-move" data-id="'+esc(s.id)+'" data-d="1" '+(i===subs.length-1?'disabled':'')+' aria-label="پایین بردن زیرکار «'+esc(s.title)+'»" title="پایین">↓</button>'+
        '<button type="button" data-action="subtask-edit" data-id="'+esc(s.id)+'" aria-label="ویرایش زیرکار «'+esc(s.title)+'»" title="ویرایش">'+ic('edit','sm')+'</button>'+
        '<button type="button" class="td-sub-del" data-action="subtask-delete" data-id="'+esc(s.id)+'" aria-label="حذف زیرکار «'+esc(s.title)+'»" title="حذف">'+ic('x','sm')+'</button>'+
      '</span>':'')+
    '</div>';
  };
  const subsCard='<section class="card td-card" aria-label="زیرکارها"><h2>زیرکارها'+
    (prog.total?'<span class="td-hint">'+faNum(prog.done)+'/'+faNum(prog.total)+'</span>':'')+'</h2>'+
    (prog.total?'<div class="td-progress-row"><div class="td-bar" role="progressbar" aria-label="پیشرفت زیرکارها" aria-valuenow="'+pct+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+pct+'%"></i></div>'+
      '<span class="td-progress-txt">'+faNum(prog.done)+' از '+faNum(prog.total)+' انجام شده</span></div>':'')+
    (subs.length?subs.map(subRow).join('')
      :'<p class="td-empty">زیرکاری نیست؛ کار را به اجزای کوچک‌تر بشکنید.</p>')+
    (editableSubs
      ?'<form class="td-quick-add" id="subtaskForm">'+
        '<input type="text" id="subtaskInput" maxlength="500" placeholder="زیرکار تازه… (بنویس یا ضبط صدا بزن)" aria-label="زیرکار تازه" autocomplete="off" value="'+esc(ui.subtaskDraft)+'">'+
        '<button type="button" class="td-mic" data-action="dictate" data-target="subtaskInput" aria-label="ضبط صدا برای زیرکار" title="ضبط صدا">'+ic('mic','sm')+'</button>'+
        '<button type="submit" class="btn primary">افزودن</button></form>'
      :'<p class="td-empty">فقط سازندهٔ کار، مالک فضا یا مسئول می‌تواند زیرکارها را تغییر دهد.</p>')+
    '</section>';

  const visLabel=w.shared
    ?ic('users','sm')+'گزارش‌ها برای اعضای فضای «'+esc(w.name)+'» قابل مشاهده‌اند؛ یادداشت خصوصی شما جدا و محرمانه می‌ماند.'
    :ic('lock','sm')+'گزارش‌ها فقط برای خودتان دیده می‌شوند و به هیچ عضوی نمایش داده نمی‌شوند.';
  const reportsPanel='<div id="tdPanelReports" role="tabpanel" aria-labelledby="tdTabReports" '+(ui.detailTab==='reports'?'':'hidden')+'>'+
    '<p class="td-vis-label">'+visLabel+'</p>'+
    (reports.length?reports.map(r=>'<article class="td-report">'+avatarHTML(r.authorName||myName)+
      '<div class="td-report-main"><div class="td-report-meta"><b>'+esc(r.authorName||myName)+'</b> · '+esc(fmtDateTime(r.createdAt))+
      (r.authorId===CURRENT_USER?.id
        ?'<button type="button" class="td-report-del" data-action="report-delete" data-id="'+esc(r.id)+'" aria-label="حذف گزارش من" title="حذف گزارش">'+ic('trash','sm')+'</button>':'')+
      '</div><div class="td-report-body">'+esc(r.body)+'</div></div></article>').join('')
      :'<p class="td-empty">هنوز گزارشی ثبت نشده است.</p>')+
    '<form class="td-comment-box" id="reportForm">'+avatarHTML(myName)+
      '<div class="td-comment-grow">'+
      '<textarea id="reportInput" maxlength="5000" placeholder="گزارش پیشرفت بنویسید… مثلاً: بخش اول تمام شد، منتظر پاسخ استادم" aria-label="گزارش تازه">'+esc(ui.reportDraft)+'</textarea>'+
      '<div class="td-comment-actions"><button type="submit" class="btn primary">ثبت گزارش</button>'+
      '<button type="button" class="td-mic" data-action="dictate" data-target="reportInput" aria-label="ضبط صدا برای گزارش" title="ضبط صدا">'+ic('mic','sm')+'</button>'+
      '<span class="td-tip">کار انجام شده ولی تمام نشده؟ همین‌جا گزارشش کنید.</span></div>'+
      '</div></form></div>';
  const activity=mergeActivity(DB.taskHistory,DB.reports,t.id);
  const isPrivate=item=>item.event==='private_edited';
  const timeline=(items,panelId,labelId,tab)=>'<div id="'+panelId+'" role="tabpanel" aria-labelledby="'+labelId+'" '+(ui.detailTab===tab?'':'hidden')+'>'+
    (items.length?items.map(item=>'<div class="td-hist"><span class="td-hist-when">'+esc(item.at?new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'medium',timeStyle:'short',hourCycle:'h23',timeZone:'Asia/Tehran'}).format(item.at):'—')+'</span><span>'+historyLabel(item)+'</span></div>').join('')
      :'<p class="td-empty">هنوز رویدادی ثبت نشده است.</p>')+'</div>';
  const historyPanel=timeline(activity.filter(item=>!isPrivate(item)),'tdPanelHistory','tdTabHistory','history');
  const privatePanel=timeline(activity.filter(isPrivate),'tdPanelPrivateHistory','tdTabPrivateHistory','private-history');
  // UD-10: Proper aria-controls & aria-labelledby on td-tabs
  const activityCard='<section class="card td-card" id="tdActivity" aria-label="فعالیت"><h2>فعالیت</h2>'+
    '<div class="td-tabs" role="tablist" aria-label="فعالیت کار">'+
      '<button type="button" role="tab" id="tdTabReports" aria-controls="tdPanelReports" aria-selected="'+(ui.detailTab==='reports')+'" data-action="detail-tab" data-tab="reports">گزارش‌ها</button>'+
      '<button type="button" role="tab" id="tdTabHistory" aria-controls="tdPanelHistory" aria-selected="'+(ui.detailTab==='history')+'" data-action="detail-tab" data-tab="history">تاریخچه</button>'+
      '<button type="button" role="tab" id="tdTabPrivateHistory" aria-controls="tdPanelPrivateHistory" aria-selected="'+(ui.detailTab==='private-history')+'" data-action="detail-tab" data-tab="private-history">تاریخچهٔ خصوصی من</button>'+
    '</div>'+reportsPanel+historyPanel+privatePanel+'</section>';

  // UD-07: Connected Daily Logs (Migration 020 linkedTaskId)
  const linkedLogs=(typeof dnLoadCache==='function'?dnLoadCache():[]).filter(e=>e&&e.linkedTaskId===t.id);
  const logsCard='<section class="card td-card" aria-label="لاگ‌های مرتبط با این کار"><h2>لاگ‌های مرتبط با این کار'+
    (linkedLogs.length?'<span class="td-hint">'+faNum(linkedLogs.length)+'</span>':'')+'</h2>'+
    (linkedLogs.length?linkedLogs.map(e=>'<div class="review-item"><span class="grow"><span class="dn-time">'+esc(e.entryTime)+'</span> '+esc(e.content)+'<br><span class="small muted">'+esc(dateLabel(e.noteDate))+'</span></span></div>').join('')
      :'<p class="td-empty">هنوز لاگی به این کار متصل نشده است.</p>')+
    '<form id="td-log-form" class="today-qlog" style="margin-top:8px;margin-bottom:0">'+
      '<input type="text" id="td-log-input" maxlength="2000" placeholder="ثبت لاگ مرتبط با این کار…" aria-label="متن لاگ مرتبط">'+
      '<button type="button" class="td-mic" data-action="dictate" data-target="td-log-input" aria-label="ضبط صدا برای لاگ" title="ضبط صدا">'+ic('mic','sm')+'</button>'+
      '<button type="submit" class="btn primary sm">ثبت لاگ</button>'+
    '</form></section>';

  const srcTask=readableSourceTask(t);
  const children=followUpChildrenOf(t.id);
  const sourceChip=srcTask
    ?'<div style="margin:0 0 8px"><button type="button" class="source-chip" data-action="open-task" data-id="'+esc(srcTask.id)+'">'+ic('link','sm')+'از: '+esc(srcTask.title)+'</button></div>':'';
  // UD-09: Quick inline status toggle on child follow-ups
  const followupCard='<section class="card td-card" aria-label="کارهای پیرو"><h2>کارهای پیرو'+
    (children.length?'<span class="td-hint">'+faNum(children.length)+'</span>':'')+'</h2>'+
    (children.length?children.map(ch=>'<div class="td-followup-item">'+
      '<button type="button" class="td-check" role="checkbox" aria-checked="'+String(Boolean(ch.done))+'" data-action="td-fu-toggle" data-id="'+esc(ch.id)+'" aria-label="تغییر وضعیت کار پیرو «'+esc(ch.title)+'»">'+ic('check','sm')+'</button>'+
      '<button type="button" class="td-followup-link" data-action="open-task" data-id="'+esc(ch.id)+'">'+esc(ch.title)+'</button>'+
      '<span class="tag">'+esc(TASK_STATUS_FA[taskStatusOf(ch)])+'</span></div>').join('')
      :'<p class="td-empty">هنوز کار پیرویی از روی این کار ثبت نشده است.</p>')+
    '<form class="td-followup-form" id="followUpForm" data-source-id="'+esc(t.id)+'">'+
      '<label class="f" for="followUpInput">ثبت کار پیرو (هر خط یک کار مستقل)</label>'+
      '<textarea id="followUpInput" maxlength="2000" placeholder="مثلاً:\nارسال صورت‌جلسه\nپیگیری تصمیم بخش دوم">'+esc(ui.followUpDraft||'')+'</textarea>'+
      '<div style="display:flex;justify-content:flex-start;gap:8px;flex-wrap:wrap;align-items:center"><button type="submit" class="btn primary sm">'+ic('plus','sm')+'ثبت کار پیرو</button>'+
      '<button type="button" class="td-mic" data-action="dictate" data-target="followUpInput" aria-label="ضبط صدا برای کار پیرو" title="ضبط صدا">'+ic('mic','sm')+'</button></div>'+
    '</form></section>';

  // UD-02 + UD-06: Inline scheduling, project (if canManage), and always-visible editable private note
  const wsProjects=visibleProjects(DB.projects,t.ws,t.project);
  const inlinePlanHTML=canStatus
    ?'<div class="td-side-field"><label class="f" for="td-plan-day">'+ic('lock','sm')+' برنامهٔ شخصی من</label>'+
      kDatePicker('td-plan',t.planned||'','',{label:'تاریخ انجام',clear:true})+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">'+
      '<button type="button" class="btn ghost sm" id="td-plan-save">ذخیرهٔ تاریخ انجام</button>'+
      (!isTaskClosed(t)
        ?'<button type="button" class="btn ghost sm" data-action="plan-today" data-id="'+esc(t.id)+'">امروز</button>'+
         '<button type="button" class="btn ghost sm" data-action="plan-week" data-id="'+esc(t.id)+'">این هفته</button>'
        :'')+
      '</div></div>'
    :'';
  const inlineDueHTML=canManage
    ?'<div class="td-side-field"><label class="f" for="td-due-day">سررسید (مشترک)</label>'+
      kDatePicker('td-due',t.due||'','',{label:'سررسید',clear:true})+
      '<button type="button" class="btn ghost sm" id="td-due-save" style="margin-top:6px">ذخیرهٔ سررسید</button></div>'
    :'';
  const inlineProjHTML=canManage
    ?'<div class="td-side-field"><label class="f" for="td-proj-sel">پروژه</label>'+
      '<select id="td-proj-sel"><option value="">بدون پروژه</option>'+
      wsProjects.map(pr=>'<option value="'+esc(pr.id)+'"'+(t.project===pr.id?' selected':'')+'>'+esc(pr.name)+'</option>').join('')+
      '</select></div>'
    :'';
  const inlinePrivateNoteHTML='<div class="td-side-field"><form id="tdPrivateNoteForm">'+
    '<label class="f" for="tdPrivateNote">'+ic('lock','sm')+' یادداشت خصوصی من</label>'+
    '<textarea id="tdPrivateNote" maxlength="5000" placeholder="فقط برای خودتان؛ هم‌تیمی‌ها هرگز نمی‌بینند.">'+esc(t.privateNote||'')+'</textarea>'+
    '<button type="submit" class="btn ghost sm" style="margin-top:6px">ذخیرهٔ یادداشت خصوصی</button></form></div>';

  const sideCard='<section class="card td-card td-side-card" aria-label="مشخصات"><h2>مشخصات</h2>'+
    (w.shared?kv('مسئول',t.assignee?person(assigneeName):'—')+kv('سازنده',person(creatorName)):'')+
    kv('ساخته‌شده',esc(fmtDateTime(t.createdAt)))+
    (t.plannedEnd?kv('بازهٔ انجام',esc(taskPlanDateText(t))+' '+ic('lock','sm')):'')+
    (Number.isInteger(t.plannedStartMin)?kv('ساعت انجام',esc(taskPlanTimeText(t))+' '+ic('lock','sm')):'')+
    ((t.reminder||t.reminderAt)?kv('یادآور خصوصی',esc(taskReminderText(t))+' '+ic('lock','sm')):'')+
    inlinePlanHTML+inlineDueHTML+inlineProjHTML+inlinePrivateNoteHTML+
    '</section>';
  return crumbs+actions+sourceChip+titleHTML+detailsCard+
    inboxActions+closeWarn+
    '<div class="td-layout"><div class="td-main">'+
      descCard+subsCard+followupCard+logsCard+activityCard+
    '</div><aside class="td-side">'+sideCard+'</aside></div>';
}
function openTaskDetail(id){
  const t=routeTaskById(id);if(!t)return;
  if(ui.view!=='task')ui.prevView=ui.view;
  ui.view='task';ui.taskId=t.id;ui.detailId=t.id;
  ui.detailTab='reports';ui.closeWarnTaskId=null;ui.editingSubtaskId=null;ui.tdEditingTitle=false;ui.tdEditingNotes=false;
  ui.reportDraft='';ui.subtaskDraft='';ui.followUpDraft='';
  closeDialog();syncRouteFromView(false);render();window.scrollTo({top:0});
}
function backFromTask(){
  ui.taskId=null;ui.detailId=null;ui.closeWarnTaskId=null;ui.editingSubtaskId=null;
  go(ui.prevView&&ui.prevView!=='task'?ui.prevView:'today');
}
/* Legacy name kept for call sites that refreshed the old panel. */
function openDetail(id){openTaskDetail(id);}
function closeDetail(){if(ui.view==='task')backFromTask();else{ui.detailId=null;}}
function openAssignForm(t){
  if(!t)return;
  openDialog(closeX+'<h2>واگذاری کار</h2><p class="small muted">مسئول انجام «'+esc(t.title)+'» را از اعضای فضای «'+esc(wsById(t.ws).name)+'» انتخاب کنید؛ تیم اختیاری است و واگذاری مستقیم به یک عضو هم ممکن است.</p>'+
  '<form id="assignForm" style="margin-top:14px">'+
    '<div class="field"><label class="f" for="as-team">تیم (اختیاری)</label><select id="as-team">'+teamOptions(t.ws,t.teamId)+'</select></div>'+
    '<div class="field"><label class="f" for="as-assignee">مسئول انجام</label><select id="as-assignee">'+assigneeOptions(t.ws,t.teamId,assigneeValueOf(t))+'</select></div>'+
    '<div class="form-actions"><button type="submit" class="btn primary">ثبت واگذاری</button>'+
    '<button type="button" class="btn ghost" data-action="close-dialog">انصراف</button></div></form>');
  const teamSel=$('#as-team'),asgSel=$('#as-assignee');
  teamSel.addEventListener('change',()=>{
    const prev=asgSel.value;
    asgSel.innerHTML=assigneeOptions(t.ws,teamSel.value,prev);
    const valid=[...asgSel.options].some(o=>o.value===prev&&prev!=='team');
    asgSel.value=valid?prev:(teamSel.value?'team':CURRENT_USER?.id||'me');
  });
  $('#assignForm').addEventListener('submit',e=>{
    e.preventDefault();
    t.teamId=teamSel.value||null;
    applyAssigneeValue(t,asgSel.value||CURRENT_USER?.id||'me');
    t.inbox=false;
    t.assignmentStatus=t.assignee==='me'?'none':'pending';
    syncTaskTwins(t);save();closeDialog();render();
    toast(t.assignee==='me'?'کار به خودتان برگشت.':'کار به '+assigneeLabel(t.assignee)+' واگذار شد.');
  });
}
/* Generic fa-IR dictation into a detail-page field (same pattern as the
   task form's voice input, without its date parsing). */
const dictation={rec:null,btn:null};
function stopDictation(){
  if(dictation.rec){try{dictation.rec.stop();}catch(e){}dictation.rec=null;}
  if(dictation.btn){dictation.btn.classList.remove('rec');dictation.btn=null;}
}
function startDictation(input,btn){
  if(!input)return;
  if(dictation.rec){stopDictation();return;}
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){toast('مرورگر شما تبدیل گفتار را پشتیبانی نمی‌کند؛ از تایپ صوتی صفحه‌کلید استفاده کنید.');input.focus();return;}
  let rec;
  try{rec=new SR();}catch(e){toast('شروع ضبط ممکن نشد؛ دوباره تلاش کنید.');return;}
  const base=input.value.trim();
  dictation.rec=rec;dictation.btn=btn;
  rec.lang='fa-IR';rec.interimResults=true;rec.continuous=false;
  if(btn)btn.classList.add('rec');
  rec.onresult=e=>{
    let txt='';
    for(let i=0;i<e.results.length;i++)txt+=e.results[i][0].transcript;
    input.value=(base?base+' ':'')+txt.trim();
    input.dispatchEvent(new Event('input',{bubbles:true}));
  };
  rec.onerror=e=>{
    stopDictation();
    if(e&&e.error==='not-allowed')toast('دسترسی به میکروفون داده نشد. در تنظیمات مرورگر اجازهٔ میکروفون را فعال کنید.');
    else if(e&&e.error!=='aborted')toast('تبدیل گفتار انجام نشد؛ دوباره تلاش کنید یا تایپ کنید.');
  };
  rec.onend=()=>{stopDictation();input.focus();};
  try{rec.start();}catch(e){stopDictation();toast('شروع ضبط ممکن نشد؛ دوباره تلاش کنید.');}
}
/* ---- subtask / report mutations (whole-state sync carries them) ---- */
function addSubtask(taskId,title){
  const clean=String(title||'').trim().slice(0,500);
  if(!clean)return false;
  const subs=subtasksOf(DB.subtasks,taskId);
  DB.subtasks.push({
    id:uid(),taskId:taskId,title:clean,done:false,
    sortOrder:subs.length?Math.max(...subs.map(s=>s.sortOrder||0))+1:0,
    createdBy:CURRENT_USER?.id||null,
    createdByName:CURRENT_USER?.displayName||'من',
    createdAt:Date.now(),updatedAt:Date.now(),
  });
  ui.subtaskDraft='';
  save();render();
  const inp=$('#subtaskInput');if(inp)inp.focus();
  return true;
}
function toggleSubtask(id){
  const s=DB.subtasks.find(x=>x.id===id);if(!s)return;
  s.done=!s.done;s.updatedAt=Date.now();save();render();
}
function deleteSubtask(id){
  const idx=DB.subtasks.findIndex(x=>x.id===id);if(idx<0)return;
  const removed=DB.subtasks.splice(idx,1)[0];
  trackDelete('subtasks',removed.id);
  save();render();
  toast('زیرکار «'+removed.title+'» حذف شد.',()=>{
    untrackDelete('subtasks',removed.id);
    removed.restore=true;
    if(!DB.subtasks.some(x=>x.id===removed.id))DB.subtasks.splice(Math.min(idx,DB.subtasks.length),0,removed);
    save();render();
  });
}
function moveSubtask(id,dir){
  const s=DB.subtasks.find(x=>x.id===id);if(!s)return;
  const subs=subtasksOf(DB.subtasks,s.taskId);
  const i=subs.findIndex(x=>x.id===id),j=i+dir;
  if(i<0||j<0||j>=subs.length)return;
  [subs[i],subs[j]]=[subs[j],subs[i]];
  subs.forEach((x,k)=>{x.sortOrder=k;x.updatedAt=Date.now();});
  save();render();
}
function addReport(taskId,body){
  const clean=String(body||'').trim().slice(0,5000);
  if(!clean){toast('اول متن گزارش را بنویسید یا ضبط کنید.');return false;}
  DB.reports.push({
    id:uid(),taskId:taskId,authorId:CURRENT_USER?.id||null,
    authorName:CURRENT_USER?.displayName||'من',
    body:clean,createdAt:Date.now(),
  });
  ui.reportDraft='';
  save();render();
  toast('گزارش پیشرفت ثبت شد.');
  return true;
}
function deleteReport(id){
  const idx=DB.reports.findIndex(x=>x.id===id);if(idx<0)return;
  const removed=DB.reports.splice(idx,1)[0];
  trackDelete('reports',removed.id);
  save();render();
  toast('گزارش حذف شد.',()=>{
    untrackDelete('reports',removed.id);
    removed.restore=true;
    if(!DB.reports.some(x=>x.id===removed.id))DB.reports.splice(Math.min(idx,DB.reports.length),0,removed);
    save();render();
  });
}

/* ================= render & actions ================= */
/* ================= Interstitial Daily Capture (Migration 020, offline-first) ================= */
function dnCacheKey(){return 'karnama.daily-log.v2:'+String(CURRENT_USER?.id||'local');}
function dnQueueKey(){return 'karnama.daily-log-queue.v2:'+String(CURRENT_USER?.id||'local');}
function dnNowTime(){
  const d=new Date();
  return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
}
function dnLoadCache(){
  try{
    const arr=JSON.parse(localStorage.getItem(dnCacheKey())||'[]');
    return Array.isArray(arr)?arr:[];
  }catch{return [];}
}
function dnSaveCache(arr){
  try{localStorage.setItem(dnCacheKey(),JSON.stringify(Array.isArray(arr)?arr:[]));return true;}
  catch{return false;}
}
function dnLoadQueue(){
  try{
    const arr=JSON.parse(localStorage.getItem(dnQueueKey())||'[]');
    return Array.isArray(arr)?arr:[];
  }catch{return [];}
}
function dnSaveQueue(arr){
  try{localStorage.setItem(dnQueueKey(),JSON.stringify(Array.isArray(arr)?arr:[]));return true;}
  catch{return false;}
}
function dnEnqueue(item){
  const q=dnLoadQueue();
  q.push(item);
  dnSaveQueue(q);
}
function dnSortEntries(arr){
  return arr.slice().sort((a,b)=>{
    const dc=String(a.noteDate||'').localeCompare(String(b.noteDate||''));
    if(dc!==0)return dc;
    const tc=String(a.entryTime||'').localeCompare(String(b.entryTime||''));
    if(tc!==0)return tc;
    return (Number(a.createdAt)||0)-(Number(b.createdAt)||0);
  });
}
let dnSyncing=false;
async function dnFlushAndSync(opts={}){
  if(!CURRENT_USER?.id||OFFLINE_BOOT||dnSyncing)return;
  dnSyncing=true;
  try{
    const q=dnLoadQueue();
    if(q.some(op=>op.op==='create'&&op.payload?.linkedTaskId)&&(syncTimer||syncing)){
      if(typeof syncNow==='function'&&!syncing&&syncTimer){clearTimeout(syncTimer);syncTimer=null;await syncNow();}
      if(syncing){return;}
    }
    const remain=[];
    for(let i=0;i<q.length;i++){
      const op=q[i];
      try{
        let r;
        if(op.op==='create'){
          r=await api('/api/v5/daily-notes',{method:'POST',body:JSON.stringify(op.payload)});
        }else if(op.op==='patch'){
          r=await api('/api/v5/daily-notes/'+encodeURIComponent(op.id),{method:'PATCH',body:JSON.stringify(op.payload)});
        }else if(op.op==='delete'){
          r=await api('/api/v5/daily-notes/'+encodeURIComponent(op.id),{method:'DELETE'});
        }else{continue;}
        if(r.status>=200&&r.status<300)continue;
        if(r.status===404&&(op.op==='patch'||op.op==='delete'))continue;
        if(r.status===404&&op.op==='create'&&r.data?.error==='task_not_found'){remain.push(...q.slice(i));break;}
        if(r.status>=500||r.status===0){remain.push(...q.slice(i));break;}
      }catch{
        remain.push(...q.slice(i));
        break;
      }
    }
    dnSaveQueue(remain);
    if(remain.length===0){
      const r=await api('/api/v5/daily-notes');
      if(r.status===200&&Array.isArray(r.data?.entries)){
        dnSaveCache(dnSortEntries(r.data.entries));
        if(opts.render!==false&&(ui.view==='report'||ui.view==='review'||ui.view==='task'))render();
      }
    }
  }catch{}
  finally{dnSyncing=false;}
}
window.addEventListener('online',()=>{dnFlushAndSync({render:true});});
function dnDaysSummary(entries){
  const byDate=new Map();
  for(const e of entries){
    if(!e||!e.noteDate)continue;
    let g=byDate.get(e.noteDate);
    if(!g){g={date:e.noteDate,count:0,importantCount:0,preview:String(e.content||'')};byDate.set(e.noteDate,g);}
    g.count+=1;
    if(e.isImportant)g.importantCount+=1;
  }
  return [...byDate.values()].sort((a,b)=>b.date.localeCompare(a.date));
}
function dnWeeklyReviewHTML(rangeStart,rangeEnd,wsId){
  const startIso=rangeStart||dstr(-6);
  const endIso=rangeEnd||dstr(0);
  const allEntries=dnLoadCache().filter(e=>e&&e.noteDate&&e.noteDate>=startIso&&e.noteDate<=endIso&&(!wsId||e.workspaceId===wsId));
  const filtered=ui.reviewLogsImportantOnly?allEntries.filter(e=>e.isImportant):allEntries;
  const ordered=filtered.slice().sort((a,b)=>Number(Boolean(b.isImportant))-Number(Boolean(a.isImportant))||b.noteDate.localeCompare(a.noteDate)||b.entryTime.localeCompare(a.entryTime)).slice(0,8);
  return '<section class="card" style="padding:14px 16px;margin-bottom:16px" aria-label="خلاصه لاگ‌های این هفته">'+
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">'+
      '<h2 class="sec" style="margin:0">خلاصهٔ لاگ‌های این هفته</h2>'+
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">'+
        '<button type="button" class="ws-toggle" data-action="review-logs-imp" aria-pressed="'+String(Boolean(ui.reviewLogsImportantOnly))+'">فقط مهم‌ها</button>'+
        '<button type="button" class="btn ghost sm" data-action="go" data-view="report">مشاهدهٔ همه</button>'+
      '</div>'+
    '</div>'+
    (ordered.length
      ?ordered.map(e=>'<div class="review-item"><span class="grow">'+
          '<span class="dn-time">'+esc(e.entryTime)+'</span> '+
          (e.isImportant?'<span class="dn-imp-badge">مهم</span> ':'')+
          '<span>'+esc(e.content)+'</span>'+
          '<br><span class="small muted">'+esc(dateLabel(e.noteDate))+'</span></span>'+
          '<button type="button" class="btn ghost sm" data-action="review-log-to-task" data-id="'+esc(e.id)+'">تبدیل به کار</button>'+
          '<button type="button" class="btn ghost sm" data-dn-open-date="'+esc(e.noteDate)+'">بازکردن</button></div>').join('')
      :'<p class="small muted" style="margin:0">'+(ui.reviewLogsImportantOnly?'لاگ مهمی در این هفته ثبت نشده است.':'در این هفته لاگی ثبت نشده است.')+'</p>')+
  '</section>';
}
const dnUI={
  date:'',draft:'',ws:'',project:'',important:false,
  editingId:null,confirmDeleteId:null,
  rec:null,active:false,timer:null,started:0,base:'',status:'',statusKind:'',
  syncedOnce:false,
};
function dnStopVoice(keepStatus){
  if(dnUI.timer){clearInterval(dnUI.timer);dnUI.timer=null;}
  const r=dnUI.rec,wasActive=dnUI.active;
  dnUI.rec=null;dnUI.active=false;
  if(r&&wasActive){try{r.stop();}catch{}}
  if(!keepStatus){dnUI.status='';dnUI.statusKind='';}
}
function dnStartVoice(){
  const input=$('#dn-input');if(!input)return;
  if(dnUI.active){dnStopVoice(false);render();return;}
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){
    dnUI.statusKind='error';
    dnUI.status='مرورگر شما تبدیل گفتار مستقیم را پشتیبانی نمی‌کند؛ از تایپ صوتی صفحه‌کلید استفاده کنید.';
    render();input.focus();return;
  }
  let rec;
  try{rec=new SR();}catch{
    dnUI.statusKind='error';
    dnUI.status='شروع ضبط صدا ممکن نشد؛ از تایپ صوتی صفحه‌کلید استفاده کنید.';
    render();return;
  }
  dnUI.rec=rec;
  dnUI.base=input.value.trim();
  rec.lang='fa-IR';rec.interimResults=true;rec.continuous=true;
  rec.onstart=()=>{
    dnUI.active=true;dnUI.started=Date.now();dnUI.statusKind='listening';
    const tick=()=>{
      const sec=Math.floor((Date.now()-dnUI.started)/1000);
      dnUI.status='در حال شنیدن… ('+faNum(sec)+' ثانیه)';
      const st=$('#dn-status');
      if(st){
        if(!st.classList.contains('listening')||!$('#dn-stop-btn')){
          st.className='dn-status listening';st.hidden=false;
          st.innerHTML='<span class="rec-dot" aria-hidden="true"></span><span id="dn-status-text">'+esc(dnUI.status)+'</span><button type="button" class="btn ghost sm" id="dn-stop-btn" style="margin-inline-start:auto">توقف</button>';
          $('#dn-stop-btn')?.addEventListener('click',()=>{dnStopVoice(false);render();});
        }else{
          const tx=$('#dn-status-text');if(tx)tx.textContent=dnUI.status;
        }
      }
      const btn=$('#dn-mic-btn');
      if(btn){btn.classList.add('recording');btn.setAttribute('aria-pressed','true');btn.innerHTML=ic('mic','sm')+'توقف ضبط';}
    };
    tick();dnUI.timer=setInterval(tick,500);
  };
  rec.onresult=e=>{
    let finalChunk='',interimChunk='';
    for(let i=0;i<e.results.length;i++){
      const tr=String(e.results[i][0]?.transcript||'');
      if(e.results[i].isFinal)finalChunk+=tr;
      else interimChunk+=tr;
    }
    const spoken=(finalChunk+interimChunk).trim();
    const nextVal=dnUI.base?(spoken?dnUI.base+' '+spoken:dnUI.base):spoken;
    dnUI.draft=nextVal;
    const inp=$('#dn-input');if(inp)inp.value=nextVal;
  };
  rec.onerror=e=>{
    const code=e&&e.error;dnStopVoice(true);
    if(code==='aborted')return;
    dnUI.statusKind='error';
    if(code==='not-allowed'||code==='service-not-allowed')dnUI.status='دسترسی به میکروفون داده نشد. اجازهٔ میکروفون را در مرورگر فعال کنید.';
    else if(code==='no-speech')dnUI.status='صدایی شنیده نشد. دوباره تلاش کنید.';
    else dnUI.status='تبدیل گفتار انجام نشد؛ دوباره تلاش کنید یا متن را تایپ کنید.';
    render();
  };
  rec.onend=()=>{
    const wasActive=dnUI.active;
    dnStopVoice(wasActive?false:true);
    if(wasActive)render();
  };
  try{rec.start();}catch{
    dnStopVoice(true);dnUI.statusKind='error';
    dnUI.status='شروع ضبط صدا ممکن نشد؛ دوباره تلاش کنید.';render();
  }
}
function viewDailyNote(){
  if(!dnUI.date)dnUI.date=dstr(0);
  if(!dnUI.syncedOnce&&CURRENT_USER?.id&&!OFFLINE_BOOT){
    dnUI.syncedOnce=true;
    queueMicrotask(()=>dnFlushAndSync({render:true}));
  }
  const allEntries=dnSortEntries(dnLoadCache());
  const dayEntries=allEntries.filter(e=>e.noteDate===dnUI.date);
  const days=dnDaysSummary(allEntries);
  const isListening=dnUI.active&&dnUI.statusKind==='listening';
  const wsOpts='<option value="">بدون فضای کاری</option>'+
    DB.workspaces.map(w=>'<option value="'+esc(w.id)+'"'+(dnUI.ws===w.id?' selected':'')+'>'+esc(w.name)+'</option>').join('');
  const projList=DB.projects.filter(p=>!p.archived&&(!dnUI.ws||p.ws===dnUI.ws));
  const projOpts='<option value="">بدون پروژه</option>'+
    projList.map(p=>'<option value="'+esc(p.id)+'"'+(dnUI.project===p.id?' selected':'')+'>'+esc(p.name)+'</option>').join('');
  const entriesHTML=dayEntries.length
    ?dayEntries.map(e=>{
      const ws=e.workspaceId?DB.workspaces.find(w=>w.id===e.workspaceId):null;
      const pr=e.projectId?DB.projects.find(p=>p.id===e.projectId):null;
      if(dnUI.editingId===e.id){
        return '<article class="dn-entry'+(e.isImportant?' important':'')+'" data-dn-entry="'+esc(e.id)+'">'+
          '<div class="dn-entry-head"><span class="dn-time">'+esc(e.entryTime)+'</span></div>'+
          '<textarea class="dn-note" id="dn-edit-text" maxlength="2000" style="min-height:70px">'+esc(e.content)+'</textarea>'+
          '<div class="dn-entry-actions">'+
            '<button type="button" class="btn primary sm" data-dn-save-edit="'+esc(e.id)+'">ذخیره</button>'+
            '<button type="button" class="btn ghost sm" data-dn-cancel-edit="1">انصراف</button>'+
          '</div></article>';
      }
      return '<article class="dn-entry'+(e.isImportant?' important':'')+'" data-dn-entry="'+esc(e.id)+'">'+
        '<div class="dn-entry-head">'+
          '<span class="dn-time">'+esc(e.entryTime)+'</span>'+
          (e.isImportant?'<span class="dn-imp-badge">★ مهم / تصمیم</span>':'')+
          (ws?'<span class="tag">'+esc(ws.name)+'</span>':'')+
          (pr?'<span class="tag">'+esc(pr.name)+'</span>':'')+
        '</div>'+
        '<div class="dn-entry-body">'+esc(e.content)+'</div>'+
        '<div class="dn-entry-actions">'+
          '<button type="button" class="btn ghost sm" data-dn-star="'+esc(e.id)+'" aria-pressed="'+String(Boolean(e.isImportant))+'">'+(e.isImportant?'برداشتن نشان مهم':'★ مهم')+'</button>'+
          '<button type="button" class="btn ghost sm" data-dn-edit="'+esc(e.id)+'">ویرایش</button>'+
          '<button type="button" class="btn ghost sm" data-dn-to-task="'+esc(e.id)+'">تبدیل به کار</button>'+
          '<button type="button" class="btn danger-ghost sm" data-dn-del="'+esc(e.id)+'">حذف</button>'+
        '</div>'+
        (dnUI.confirmDeleteId===e.id
          ?'<div class="dn-confirm-reset" role="alert"><span>این لاگ حذف شود؟</span>'+
            '<button type="button" class="btn danger-ghost sm" data-dn-del-confirm="'+esc(e.id)+'">بله، حذف شود</button>'+
            '<button type="button" class="btn ghost sm" data-dn-del-cancel="1">انصراف</button></div>':'')+
      '</article>';
    }).join('')
    :'<p class="small muted">هنوز لاگی برای این روز ثبت نشده است.</p>';
  const daysHTML=days.length
    ?days.map(d=>'<button type="button" class="dn-day-item'+(d.date===dnUI.date?' active':'')+'" data-dn-day="'+esc(d.date)+'">'+
        '<b>'+esc(dateLabel(d.date))+'</b>'+
        '<span class="small muted">'+faNum(d.count)+' مورد'+(d.importantCount?' · '+faNum(d.importantCount)+' مهم':'')+'</span>'+
        '<span class="dn-day-preview">'+esc(d.preview)+'</span>'+
      '</button>').join('')
    :'<p class="small muted">هنوز روزی ثبت نشده است.</p>';
  return '<div class="page-head"><div><h1>لاگ سریع روزانه</h1><div class="small muted">ثبت لحظه‌ای بین کارها با همگام‌سازی بین دستگاه‌ها (صوت ذخیره نمی‌شود)</div></div></div>'+
    '<div class="dn-layout"><div class="col-stack">'+
      '<section class="card" style="padding:14px 16px;margin-bottom:14px">'+
        '<div class="dn-controls">'+
          '<div style="min-width:160px;flex:0 1 200px">'+kDatePicker('dn-date',dnUI.date,'',{label:'تاریخ لاگ (شمسی)'})+'</div>'+
          '<button type="button" class="btn ghost sm" id="dn-yesterday-btn">دیروز</button>'+
          '<button type="button" class="btn ghost sm" id="dn-today-btn">امروز</button>'+
        '</div>'+
        '<form id="dn-form" class="dn-composer">'+
          '<label class="f" for="dn-input">لاگ جدید ('+esc(dnNowTime())+')</label>'+
          '<textarea id="dn-input" class="dn-note" maxlength="2000" placeholder="اتفاق، تصمیم یا نکتهٔ همین لحظه را بنویسید یا ضبط صدا بزنید…">'+esc(dnUI.draft)+'</textarea>'+
          '<div class="dn-row-tools">'+
            '<select id="dn-ws" aria-label="فضای کاری (اختیاری)">'+wsOpts+'</select>'+
            '<select id="dn-proj" aria-label="پروژه (اختیاری)">'+projOpts+'</select>'+
            '<button type="button" class="btn ghost sm dn-star-btn" id="dn-imp-toggle" aria-pressed="'+String(dnUI.important)+'">★ مهم</button>'+
            '<button type="button" class="btn ghost sm dn-mic-btn'+(isListening?' recording':'')+'" id="dn-mic-btn" aria-pressed="'+String(isListening)+'">'+ic('mic','sm')+(isListening?'توقف ضبط':'ضبط صدا')+'</button>'+
            '<button type="submit" class="btn primary sm" id="dn-add-btn" style="margin-inline-start:auto">ثبت لاگ</button>'+
          '</div>'+
        '</form>'+
        '<div id="dn-status" class="dn-status'+(isListening?' listening':'')+'" role="status" aria-live="polite"'+(dnUI.status?'':' hidden')+'>'+
          (isListening?'<span class="rec-dot" aria-hidden="true"></span>':'')+
          '<span>'+esc(dnUI.status)+'</span>'+
          (isListening?'<button type="button" class="btn ghost sm" id="dn-stop-btn" style="margin-inline-start:auto">توقف</button>':'')+
        '</div>'+
      '</section>'+
      '<section aria-label="لاگ‌های ثبت‌شدهٔ این روز">'+entriesHTML+'</section>'+
    '</div>'+
    '<aside class="card" style="padding:12px 14px" aria-label="روزهای ثبت‌شده">'+
      '<h2 class="sec" style="margin-bottom:8px">روزهای ثبت‌شده</h2>'+daysHTML+
    '</aside></div>';
}
function dnCreateEntryLocal(text){
  const content=String(text||'').trim().slice(0,2000);
  if(!content){dnUI.status='متن لاگ را وارد کنید.';dnUI.statusKind='error';render();return;}
  const id=uid();
  const now=Date.now();
  const entry={
    id,noteDate:dnUI.date||dstr(0),entryTime:dnNowTime(),content,
    workspaceId:dnUI.ws||null,projectId:dnUI.project||null,
    isImportant:Boolean(dnUI.important),linkedTaskId:null,
    createdAt:now,updatedAt:now,
  };
  const next=dnSortEntries(dnLoadCache().concat([entry]));
  dnSaveCache(next);
  dnEnqueue({op:'create',id,payload:{
    id:entry.id,noteDate:entry.noteDate,entryTime:entry.entryTime,content:entry.content,
    workspaceId:entry.workspaceId,projectId:entry.projectId,isImportant:entry.isImportant,
  },at:now});
  dnUI.draft='';dnUI.important=false;dnUI.status='';dnUI.statusKind='';
  render();
  dnFlushAndSync({render:true});
}
function wireDailyNoteEvents(){
  if(ui.view!=='report')return;
  $('#dn-date')?.addEventListener('change',e=>{
    if(!e.target.value)return;
    dnStopVoice(false);dnUI.date=e.target.value;dnUI.editingId=null;dnUI.confirmDeleteId=null;render();
  });
  $('#dn-yesterday-btn')?.addEventListener('click',()=>{
    dnStopVoice(false);dnUI.date=dstr(-1);dnUI.editingId=null;dnUI.confirmDeleteId=null;render();
  });
  $('#dn-today-btn')?.addEventListener('click',()=>{
    dnStopVoice(false);dnUI.date=dstr(0);dnUI.editingId=null;dnUI.confirmDeleteId=null;render();
  });
  $('#dn-input')?.addEventListener('input',e=>{dnUI.draft=e.target.value;});
  $('#dn-ws')?.addEventListener('change',e=>{dnUI.ws=e.target.value;dnUI.project='';render();});
  $('#dn-proj')?.addEventListener('change',e=>{dnUI.project=e.target.value;});
  $('#dn-imp-toggle')?.addEventListener('click',()=>{dnUI.important=!dnUI.important;render();});
  $('#dn-mic-btn')?.addEventListener('click',dnStartVoice);
  $('#dn-stop-btn')?.addEventListener('click',()=>{dnStopVoice(false);render();});
  $('#dn-form')?.addEventListener('submit',e=>{
    e.preventDefault();dnStopVoice(false);
    dnCreateEntryLocal($('#dn-input')?.value||dnUI.draft);
  });
  document.querySelectorAll('[data-dn-day]').forEach(btn=>btn.addEventListener('click',()=>{
    dnStopVoice(false);dnUI.date=btn.dataset.dnDay;dnUI.editingId=null;dnUI.confirmDeleteId=null;render();
  }));
  document.querySelectorAll('[data-dn-star]').forEach(btn=>btn.addEventListener('click',()=>{
    const id=btn.dataset.dnStar,arr=dnLoadCache(),it=arr.find(x=>x.id===id);if(!it)return;
    it.isImportant=!it.isImportant;it.updatedAt=Date.now();
    dnSaveCache(arr);
    dnEnqueue({op:'patch',id,payload:{isImportant:it.isImportant},at:Date.now()});
    render();dnFlushAndSync({render:true});
  }));
  document.querySelectorAll('[data-dn-edit]').forEach(btn=>btn.addEventListener('click',()=>{
    dnUI.editingId=btn.dataset.dnEdit;dnUI.confirmDeleteId=null;render();
  }));
  document.querySelectorAll('[data-dn-cancel-edit]').forEach(btn=>btn.addEventListener('click',()=>{
    dnUI.editingId=null;render();
  }));
  document.querySelectorAll('[data-dn-save-edit]').forEach(btn=>btn.addEventListener('click',()=>{
    const id=btn.dataset.dnSaveEdit,txt=String($('#dn-edit-text')?.value||'').trim().slice(0,2000);
    if(!txt){dnUI.status='متن لاگ نمی‌تواند خالی باشد.';dnUI.statusKind='error';render();return;}
    const arr=dnLoadCache(),it=arr.find(x=>x.id===id);if(!it)return;
    it.content=txt;it.updatedAt=Date.now();
    dnSaveCache(arr);
    dnEnqueue({op:'patch',id,payload:{content:txt},at:Date.now()});
    dnUI.editingId=null;render();dnFlushAndSync({render:true});
  }));
  document.querySelectorAll('[data-dn-del]').forEach(btn=>btn.addEventListener('click',()=>{
    dnUI.confirmDeleteId=btn.dataset.dnDel;render();
  }));
  document.querySelectorAll('[data-dn-del-cancel]').forEach(btn=>btn.addEventListener('click',()=>{
    dnUI.confirmDeleteId=null;render();
  }));
  document.querySelectorAll('[data-dn-del-confirm]').forEach(btn=>btn.addEventListener('click',()=>{
    const id=btn.dataset.dnDelConfirm;
    const prev=dnLoadCache().filter(x=>x.id!==id);
    dnSaveCache(prev);
    dnEnqueue({op:'delete',id,payload:{},at:Date.now()});
    dnUI.confirmDeleteId=null;render();dnFlushAndSync({render:true});
  }));
  document.querySelectorAll('[data-dn-to-task]').forEach(btn=>btn.addEventListener('click',()=>{
    const it=dnLoadCache().find(x=>x.id===btn.dataset.dnToTask);if(!it)return;
    openTaskForm(null,it.workspaceId||undefined,{title:it.content,project:it.projectId||'',planned:it.noteDate});
  }));
}

const VIEWS={today:viewToday,tasks:viewTasks,calendar:viewCalendar,habits:viewHabits,
  projects:viewProjects,workspaces:viewWorkspaceList,workspace:viewWorkspace,review:viewReview,report:viewDailyNote,settings:viewSettings,
  task:viewTaskDetail};
function render(){
  if(ui.view==='task'){
    const task=routeTaskById(ui.taskId);
    if(task&&task.id!==ui.taskId){
      ui.taskId=task.id;ui.detailId=task.id;syncRouteFromView(true);
    }
  }
  syncClock();
  if(ui.filters.project){
    const fp=projById(ui.filters.project);
    if(!fp||fp.archived)ui.filters.project='';
  }
  renderNav();
  syncTasksMobileFab();
  document.body.dataset.view=ui.view;
  const prevAct=document.activeElement;
  const focusTabSel=(prevAct&&prevAct.getAttribute?.('role')==='tab'&&prevAct.dataset?.action)
    ?'[role="tab"][data-action="'+prevAct.dataset.action+'"]'+(prevAct.dataset.tab?'[data-tab="'+prevAct.dataset.tab+'"]':prevAct.dataset.filter?'[data-filter="'+prevAct.dataset.filter+'"]':''):'';
  $('#main').innerHTML=VIEWS[ui.view]();
  if(ui.view==='report')wireDailyNoteEvents();
  if(ui.view==='projects'){
    const ps=$('#proj-search');
    if(ps)ps.addEventListener('input',()=>{
      ui.projQuery=ps.value;const pos=ps.selectionStart;render();
      const ns=$('#proj-search');if(ns){ns.focus();ns.setSelectionRange(pos,pos);}
    });
  }
  if(ui.view==='workspaces'){
    $('#room-sort')?.addEventListener('change',e=>{ui.roomSort=e.target.value;$('#room-directory').innerHTML=workspaceDirectoryRows();});
  }
  if(ui.view==='workspace'){
    $('#ws-proj-filter')?.addEventListener('change',e=>{ui.roomProjFilter=e.target.value;render();});
    $('#ws-status-filter')?.addEventListener('change',e=>{ui.roomStatusFilter=e.target.value;render();});
    $('#ws-qa-proj')?.addEventListener('change',e=>{ui.roomQaProj=e.target.value;});
    $('#ws-qa-input')?.addEventListener('input',e=>{ui.roomQaDraft=e.target.value;ui.roomQaDupForce=false;});
    $('#ws-quick-add')?.addEventListener('submit',e=>{
      e.preventDefault();
      const inp=$('#ws-qa-input'),title=String(inp?.value||'').trim().slice(0,500);
      if(!title){toast('عنوان کار را بنویسید.');inp?.focus();return;}
      const room=wsById(ui.room);
      const proj=(ui.roomQaProj&&projById(ui.roomQaProj)&&projById(ui.roomQaProj).ws===room.id)?ui.roomQaProj:'';
      const dups=findPossibleDuplicates({title,ws:room.id,project:proj,planned:null,plannedStartMin:null},DB.tasks,null);
      if(dups.length&&!ui.roomQaDupForce){ui.roomQaDraft=title;render();return;}
      const now=Date.now();
      const nt={
        id:uid(),title,notes:'',ws:room.id,teamId:null,project:proj,
        assignee:'me',assigneeId:CURRENT_USER?.id||null,assigneeName:null,
        from:null,inbox:false,delegated:false,done:false,status:'open',
        sooner:false,due:null,planned:null,plannedEnd:null,
        plannedStartMin:null,plannedEndMin:null,sourceTaskId:null,
        reminder:null,reminderAt:null,recurrence:'',blockId:null,privateNote:'',
        createdAt:now,updatedAt:now,creatorId:CURRENT_USER?.id||null,creatorName:CURRENT_USER?.displayName||'من',
      };
      syncTaskTwins(nt);DB.tasks.unshift(nt);save();
      ui.roomQaDraft='';ui.roomQaDupForce=false;render();toast('کار ثبت شد.');
    });
  }
  if(ui.view==='calendar'){
    $('#cal-proj-sel')?.addEventListener('change',e=>{ui.calProject=e.target.value;render();});
  }
  if(ui.view==='tasks'){
    $('#task-group-sel')?.addEventListener('change',e=>{tasksSetGroup(e.target.value);render();});
    $('#bulk-move-ws')?.addEventListener('change',e=>{
      const targetWs=e.target.value;if(!targetWs)return;
      const ids=Array.isArray(ui.tasksBulkIds)?ui.tasksBulkIds:[];
      let moved=0;
      ids.forEach(tid=>{
        const tk=taskById(tid);
        if(tk&&isTaskCreatorOrOwner(tk)){tk.ws=targetWs;tk.project='';tk.updatedAt=Date.now();syncTaskTwins(tk);moved++;}
      });
      e.target.value='';
      if(moved){save();render();toast(faNum(moved)+' کار منتقل شد.');}
      else toast('فقط سازنده یا مالک فضا می‌تواند کار را منتقل کند.');
    });
    $('#tasks-qa-input')?.addEventListener('input',e=>{ui.tasksQaDraft=e.target.value;ui.tasksQaDupForce=false;});
    $('#tasks-quick-add')?.addEventListener('submit',e=>{
      e.preventDefault();
      const inp=$('#tasks-qa-input');
      const title=String(inp?.value||'').trim().slice(0,500);
      if(!title){toast('عنوان کار را بنویسید.');inp?.focus();return;}
      const ws=ui.filters.ws||personalWsId();
      const proj=(ui.filters.project&&projById(ui.filters.project)&&projById(ui.filters.project).ws===ws)?ui.filters.project:'';
      const dups=findPossibleDuplicates({title,ws,project:proj,planned:null,plannedStartMin:null},DB.tasks,null);
      if(dups.length&&!ui.tasksQaDupForce){ui.tasksQaDraft=title;render();return;}
      const now=Date.now();
      const nt={
        id:uid(),title,notes:'',ws,teamId:null,project:proj,
        assignee:'me',assigneeId:CURRENT_USER?.id||null,assigneeName:null,
        from:null,inbox:false,delegated:false,done:false,status:'open',
        sooner:false,due:null,planned:null,plannedEnd:null,
        plannedStartMin:null,plannedEndMin:null,sourceTaskId:null,
        reminder:null,reminderAt:null,recurrence:'',blockId:null,privateNote:'',
        createdAt:now,updatedAt:now,creatorId:CURRENT_USER?.id||null,creatorName:CURRENT_USER?.displayName||'من',
      };
      syncTaskTwins(nt);DB.tasks.unshift(nt);save();
      ui.tasksQaDraft='';ui.tasksQaDupForce=false;render();
      toast('کار ثبت شد.');
    });
  }
  if(ui.view==='today'){
    $('#today-log-form')?.addEventListener('submit',e=>{
      e.preventDefault();
      const inp=$('#today-log-input');
      const txt=String(inp?.value||'').trim();
      if(!txt){toast('متن لاگ را بنویسید.');inp?.focus();return;}
      const prevDate=dnUI.date;dnUI.date=dstr(0);
      dnCreateEntryLocal(txt);
      dnUI.date=prevDate;
      if(inp)inp.value='';
      toast('لاگ سریع ثبت شد.');
    });
  }
  document.querySelectorAll('[role="tablist"]').forEach(tl=>{
    const tabs=[...tl.querySelectorAll('[role="tab"]')];
    if(!tabs.length)return;
    const activeIdx=Math.max(0,tabs.findIndex(el=>el.getAttribute('aria-selected')==='true'));
    tabs.forEach((el,i)=>el.tabIndex=i===activeIdx?0:-1);
  });
  if(focusTabSel){
    const nextTab=document.querySelector(focusTabSel);
    if(nextTab)nextTab.focus();
  }
  if(ui.view==='settings'&&NOTIF.stale)queueMicrotask(()=>refreshNotificationStatus());
  if(ui.view==='settings'&&GCAL.stale)queueMicrotask(()=>refreshGcalStatus());
  if(ui.view==='settings'&&CURRENT_USER?.isSiteOwner&&SITE_ADMIN.stale)queueMicrotask(()=>refreshSiteAdmin());
  if(ui.view==='settings'&&DEVICES.stale)queueMicrotask(()=>refreshDevices());
  const rs=$('#room-search'),rf=$('#room-filter');
  if(rs)rs.addEventListener('input',()=>{ui.roomQuery=rs.value;$('#room-directory').innerHTML=workspaceDirectoryRows();});
  if(rf)rf.addEventListener('change',()=>{ui.roomFilter=rf.value;$('#room-directory').innerHTML=workspaceDirectoryRows();});
  const s=$('#taskSearch');
  if(s)s.addEventListener('input',()=>{
    ui.query=s.value;const pos=s.selectionStart;render();
    const ns=$('#taskSearch');if(ns){ns.focus();ns.setSelectionRange(pos,pos);}
  });
  const setSearch=$('#settingsSearch');
  if(setSearch)setSearch.addEventListener('input',()=>{
    ui.settingsQuery=setSearch.value;const pos=setSearch.selectionStart;render();
    const ns=$('#settingsSearch');if(ns){ns.focus();ns.setSelectionRange(pos,pos);}
  });
  if(ui.view==='task'){
    if(ui.closeWarnTaskId)$('#tdCloseWarn')?.focus();
    const tObj=taskById(ui.taskId);
    const ti=$('#tdTitleInput');
    if(ti){
      ti.focus();
      ti.addEventListener('keydown',ev=>{if(ev.key==='Escape'){ui.tdEditingTitle=false;render();}});
    }
    $('#tdTitleForm')?.addEventListener('submit',ev=>{
      ev.preventDefault();
      if(!tObj||!isTaskCreatorOrOwner(tObj))return;
      const v=String($('#tdTitleInput')?.value||'').trim().slice(0,500);
      if(!v){toast('عنوان کار نمی‌تواند خالی باشد.');return;}
      tObj.title=v;tObj.updatedAt=Date.now();syncTaskTwins(tObj);save();ui.tdEditingTitle=false;render();toast('عنوان کار ذخیره شد.');
    });
    $('#tdNotesForm')?.addEventListener('submit',ev=>{
      ev.preventDefault();
      if(!tObj||!isTaskCreatorOrOwner(tObj))return;
      tObj.notes=String($('#tdNotesInput')?.value||'').slice(0,10000);tObj.updatedAt=Date.now();syncTaskTwins(tObj);save();render();toast('توضیحات ذخیره شد.');
    });
    $('#tdPrivateNoteForm')?.addEventListener('submit',ev=>{
      ev.preventDefault();
      if(!tObj)return;
      tObj.privateNote=String($('#tdPrivateNote')?.value||'').slice(0,5000);tObj.updatedAt=Date.now();syncTaskTwins(tObj);save();render();toast('یادداشت خصوصی ذخیره شد.');
    });
    $('#td-plan-save')?.addEventListener('click',()=>{
      if(!tObj)return;
      tObj.planned=tfVal('#td-plan')||null;tObj.updatedAt=Date.now();syncTaskTwins(tObj);save();render();toast('تاریخ انجام ذخیره شد.');
    });
    $('#td-due-save')?.addEventListener('click',()=>{
      if(!tObj||!isTaskCreatorOrOwner(tObj))return;
      tObj.due=tfVal('#td-due')||null;tObj.updatedAt=Date.now();syncTaskTwins(tObj);save();render();toast('سررسید ذخیره شد.');
    });
    $('#td-proj-sel')?.addEventListener('change',ev=>{
      if(!tObj||!isTaskCreatorOrOwner(tObj))return;
      tObj.project=ev.target.value||'';tObj.updatedAt=Date.now();syncTaskTwins(tObj);save();render();toast('پروژه به‌روزرسانی شد.');
    });
    $('#td-log-form')?.addEventListener('submit',ev=>{
      ev.preventDefault();
      if(!tObj)return;
      const inp=$('#td-log-input'),txt=String(inp?.value||'').trim().slice(0,2000);
      if(!txt){toast('متن لاگ را بنویسید.');return;}
      const id=uid(),now=Date.now(),entry={
        id,noteDate:dstr(0),entryTime:dnNowTime(),content:txt,
        workspaceId:tObj.ws||null,projectId:tObj.project||null,
        isImportant:false,linkedTaskId:tObj.id,createdAt:now,updatedAt:now,
      };
      dnSaveCache(dnSortEntries(dnLoadCache().concat([entry])));
      dnEnqueue({op:'create',id,payload:{id,noteDate:entry.noteDate,entryTime:entry.entryTime,content:txt,workspaceId:entry.workspaceId,projectId:entry.projectId,isImportant:false,linkedTaskId:tObj.id},at:now});
      if(inp)inp.value='';
      render();dnFlushAndSync({render:true});toast('لاگ مرتبط ثبت شد.');
    });
    const subForm=$('#subtaskForm');
    if(subForm)subForm.addEventListener('submit',e=>{
      e.preventDefault();stopDictation();
      const inp=$('#subtaskInput');
      if(inp&&addSubtask(ui.taskId,inp.value))ui.subtaskDraft='';
    });
    const subInp=$('#subtaskInput');
    if(subInp)subInp.addEventListener('input',()=>{ui.subtaskDraft=subInp.value;});
    const repForm=$('#reportForm');
    if(repForm)repForm.addEventListener('submit',e=>{
      e.preventDefault();stopDictation();
      const inp=$('#reportInput');
      if(inp)addReport(ui.taskId,inp.value);
    });
    const repInp=$('#reportInput');
    if(repInp)repInp.addEventListener('input',()=>{ui.reportDraft=repInp.value;});
    const editForm=$('#subtaskEditForm');
    if(editForm)editForm.addEventListener('submit',e=>{
      e.preventDefault();
      const s=DB.subtasks.find(x=>x.id===editForm.dataset.id);
      const title=$('#subtaskEditInput').value.trim().slice(0,500);
      if(s&&title){s.title=title;s.updatedAt=Date.now();save();}
      ui.editingSubtaskId=null;render();
    });
    const editInp=$('#subtaskEditInput');
    if(editInp){editInp.focus();editInp.setSelectionRange(editInp.value.length,editInp.value.length);}
    const fuInput=$('#followUpInput');
    if(fuInput)fuInput.addEventListener('input',()=>{ui.followUpDraft=fuInput.value;});
    const fuForm=$('#followUpForm');
    if(fuForm)fuForm.addEventListener('submit',e=>{
      e.preventDefault();
      const src=taskById(fuForm.dataset.sourceId);
      const inp=$('#followUpInput');
      if(!src||!inp)return;
      const titles=String(inp.value||'').split(/\r?\n/).map(x=>x.trim().slice(0,500)).filter(Boolean);
      if(!titles.length){toast('دست‌کم یک عنوان کار پیرو بنویسید.');inp.focus();return;}
      const now=Date.now();
      const proj=(src.project&&projById(src.project)&&projById(src.project).ws===src.ws&&!projById(src.project).archived)?src.project:'';
      titles.forEach((ft,i)=>{
        const child={
          id:uid(),title:ft,notes:'',ws:src.ws,teamId:null,project:proj,
          assignee:'me',assigneeId:CURRENT_USER?.id||null,assigneeName:null,
          from:null,inbox:false,delegated:false,done:false,status:'open',
          sooner:false,due:null,planned:null,plannedEnd:null,
          plannedStartMin:null,plannedEndMin:null,
          sourceTaskId:src.id,
          reminder:null,recurrence:'',blockId:null,privateNote:'',
          createdAt:now+i,updatedAt:now+i,
          creatorId:CURRENT_USER?.id||null,creatorName:CURRENT_USER?.displayName||'من',
        };
        syncTaskTwins(child);
        DB.tasks.unshift(child);
      });
      ui.followUpDraft='';inp.value='';
      save();render();
      toast(titles.length===1?'کار پیرو ثبت شد.':faNum(titles.length)+' کار پیرو ثبت شد.');
    });
  }
  document.querySelectorAll('[data-habit-input]').forEach(inp=>{
    inp.addEventListener('change',()=>{
      const h=DB.habits.find(x=>x.id===inp.dataset.habitInput);if(!h)return;
      h.value=Math.max(0,+toEn(inp.value)||0);
      h.history[6]=h.value;
      h.weeklyDone=habitWeeklyProgress(h,dstr(0)).done;save({silentPending:true});render();
    });
  });
}
/* Phase 2.1 (U03): Hash-based URL routing (#/today, #/tasks, #/tasks/:id, …).
   Works with deploy/nginx.conf's strict no-SPA-fallback rule, offline SW boot,
   reload, Back/Forward, and new tabs while leaving #invite/#pair tokens intact. */
function syncRouteFromView(replace){
  if(typeof history==='undefined'||!history.pushState)return;
  if(location.hash&&!location.hash.startsWith('#/')&&/(invite|pair)/i.test(location.hash))return;
  const viewPaths={today:'/today',tasks:'/tasks',calendar:'/calendar',habits:'/habits',projects:'/projects',workspaces:'/spaces',workspace:'/spaces',review:'/review',settings:'/settings'};
  let path=ui.view==='task'&&ui.taskId?('/tasks/'+encodeURIComponent(ui.taskId)):(viewPaths[ui.view]||'/today');
  let search='';
  if(ui.view==='tasks'&&(ui.taskTab==='inbox'||ui.taskTab==='delegated'))search='?tab='+ui.taskTab;
  else if(ui.view==='calendar'&&ui.calTab&&ui.calTab!=='day')search='?view='+ui.calTab;
  const next='#'+path+search;
  if(location.hash===next)return;
  try{
    if(replace)history.replaceState({view:ui.view,taskId:ui.taskId||null},'',next);
    else history.pushState({view:ui.view,taskId:ui.taskId||null},'',next);
  }catch(e){}
}
function applyRouteFromLocation(){
  const raw=location.hash||'';
  if(!raw.startsWith('#/'))return;
  const [pathPart,queryPart='']=raw.slice(1).split('?');
  const p=pathPart.replace(/\/+$/,'')||'/';
  const qs=new URLSearchParams(queryPart);
  if(p==='/'||p==='/today'){ui.view='today';return;}
  if(p==='/tasks'){
    ui.view='tasks';
    const tab=qs.get('tab');
    if(tab==='inbox'||tab==='delegated'||tab==='mine')ui.taskTab=tab;
    return;
  }
  const tm=p.match(/^\/tasks\/([^/]+)$/);
  if(tm){
    let id;
    try{id=decodeURIComponent(tm[1]);}catch(e){ui.view='tasks';return;}
    // During cold boot the authorized state is not loaded yet. Retain the
    // requested task route; render resolves it when state becomes available.
    const task=routeTaskById(id);
    ui.view='task';ui.taskId=task?.id||id;ui.detailId=ui.taskId;
    if(task&&task.id!==id)syncRouteFromView(true);
    return;
  }
  if(p==='/calendar'){
    ui.view='calendar';
    const v=qs.get('view');
    if(v==='day'||v==='week'||v==='month')ui.calTab=v;
    return;
  }
  if(p==='/habits'){ui.view='habits';return;}
  if(p==='/projects'){ui.view='projects';return;}
  if(p==='/spaces'||p==='/workspaces'){ui.view='workspaces';return;}
  if(p==='/review'){ui.view='review';return;}
  if(p==='/report'||p==='/notes'){ui.view='report';return;}
  if(p==='/settings'){ui.view='settings';return;}
}
window.addEventListener('popstate',()=>{
  applyRouteFromLocation();
  render();
});
window.addEventListener('hashchange',()=>{
  applyRouteFromLocation();
  render();
});
function go(view){
  const returnId=view==='workspaces'&&ui.view==='workspace'?ui.room:null;
  ui.view=view;
  if(view==='settings'){ui.settingsSection=null;ui.settingsQuery='';}
  if(view!=='task'){ui.taskId=null;ui.detailId=null;ui.closeWarnTaskId=null;ui.editingSubtaskId=null;}
  closeDialog();syncRouteFromView(false);render();window.scrollTo({top:0});
  if(returnId){const row=[...document.querySelectorAll('#room-directory button')].find(b=>b.dataset.id===returnId);(row||$('#room-search'))?.focus();}
}
/* Completing a recurring task creates its next occurrence exactly once:
   only on the open->done transition, and never when an identical open
   occurrence already exists (reopen + complete again, re-sync). Returns
   the spawned task or null. Caller saves/renders. */
function completeTask(t){
  if(!t||t.done)return null;
  setTaskDone(t,true);
  const candidate=buildNextOccurrence(t,dstr(0),uid());
  if(!candidate||findExistingOccurrence(DB.tasks,candidate))return null;
  syncTaskTwins(candidate);
  DB.tasks.unshift(candidate);
  return candidate;
}
function uncompleteTask(t,spawned){
  setTaskDone(t,false);
  if(spawned){
    DB.tasks=DB.tasks.filter(x=>x.id!==spawned.id);
    trackDelete('tasks',spawned.id);
  }
}
function confirmCloseWithOpenSubtasks(t){
  return subtaskProgressOf(DB.subtasks,t.id).open===0;
}
function toggleTask(id){
  const t=taskById(id);if(!t)return;
  if(!canToggleTaskUI(t)){toast('فقط سازنده، مالک فضا یا مسئول می‌تواند وضعیت این کار را تغییر دهد.');return;}
  if(t.done){
    setTaskDone(t,false);save();render();
    return;
  }
  const openSubs=subtaskProgressOf(DB.subtasks,t.id).open;
  if(openSubs>0){
    openDialog(closeX+'<h2>بستن کار با زیرکارهای باز</h2>'+
      '<p class="small muted">'+faNum(openSubs)+' زیرکار هنوز باز است. کار «'+esc(t.title)+'» با همین وضعیت بسته شود؟</p>'+
      '<div class="dialog-actions">'+
        '<button type="button" class="btn primary" id="td-force-close-btn">بله، بسته شود</button>'+
        '<button type="button" class="btn ghost" data-action="close-dialog">انصراف</button>'+
      '</div>');
    $('#td-force-close-btn')?.addEventListener('click',()=>{
      closeDialog();
      const cur=taskById(id);if(!cur||cur.done)return;
      const spawned=completeTask(cur);save();render();
      toast('«'+cur.title+'» انجام شد.'+(spawned?' تکرار بعدی برای '+dateLabel(spawned.due||spawned.planned)+' ساخته شد.':''),
        ()=>{uncompleteTask(cur,spawned);save();render();});
    });
    return;
  }
  const spawned=completeTask(t);
  save();render();
  toast('«'+t.title+'» انجام شد.'+(spawned?' تکرار بعدی برای '+dateLabel(spawned.due||spawned.planned)+' ساخته شد.':''),
    ()=>{uncompleteTask(t,spawned);save();render();});
}
/* Status dropdown on the detail page. Closing with open subtasks shows
   the inline gentle warning first (ui.closeWarnTaskId) instead of a
   native confirm; close-anyway re-enters with force. */
function openCancelTaskDialog(taskId){
  const t=taskById(taskId);if(!t)return;
  if(!canToggleTaskUI(t)){toast('تغییر وضعیت این کار با سازنده، مالک فضا یا مسئول آن است.');return;}
  const openSubs=subtaskProgressOf(DB.subtasks,t.id).open;
  const chips=['تکراری','اولویت تغییر کرد','دیگر نیاز نیست'];
  openDialog(
    closeX+'<h2>لغو کار</h2>'+
    '<p class="small muted">«'+esc(t.title)+'» به‌عنوان «لغو‌شده» بسته می‌شود و در دستاوردهای انجام‌شده شمرده نمی‌شود. تاریخچه حفظ می‌شود و همیشه قابل بازگردانی است.</p>'+
    (openSubs?'<div class="td-warn" role="alert" style="margin:8px 0"><span>'+faNum(openSubs)+' زیرکار هنوز باز است. با لغو کار، زیرکارها دست‌نخورده می‌مانند.</span></div>':'')+
    '<form id="cancelTaskForm" style="margin-top:10px">'+
      '<label class="f" for="cancel-reason-input">دلیل لغو (اختیاری)</label>'+
      '<input type="text" id="cancel-reason-input" maxlength="300" placeholder="مثلاً: تکراری، اولویت تغییر کرد…" value="'+esc(t.cancelReason||'')+'" autocomplete="off">'+
      '<div class="cancel-chips" role="group" aria-label="پیشنهاد دلیل لغو">'+
        chips.map(c=>'<button type="button" data-cancel-chip="'+esc(c)+'">'+esc(c)+'</button>').join('')+
      '</div>'+
      '<div class="form-actions">'+
        '<button type="submit" class="btn primary">لغو کار</button>'+
        '<button type="button" class="btn ghost" data-action="close-dialog">انصراف</button>'+
      '</div>'+
    '</form>'
  );
  $('#dialogBox').querySelectorAll('[data-cancel-chip]').forEach(b=>b.addEventListener('click',()=>{
    const inp=$('#cancel-reason-input');if(inp){inp.value=b.dataset.cancelChip||'';inp.focus();}
  }));
  $('#cancelTaskForm')?.addEventListener('submit',ev=>{
    ev.preventDefault();
    const reason=String($('#cancel-reason-input')?.value||'').trim().slice(0,300);
    closeDialog(true);
    applyTaskStatus(t,'canceled',true,reason);
  });
}
function applyTaskStatus(t,status,force,cancelReason){
  if(!t||(taskStatusOf(t)===status&&(status!=='canceled'||cancelReason===undefined)))return;
  if(status==='done'&&!force&&subtaskProgressOf(DB.subtasks,t.id).open>0){
    ui.closeWarnTaskId=t.id;render();return;
  }
  ui.closeWarnTaskId=null;
  let spawned=null;
  if(status==='done')spawned=completeTask(t);
  else setTaskStatus(t,status,cancelReason);
  save();render();
  toast('وضعیت کار: '+TASK_STATUS_FA[status]+
    (spawned?' تکرار بعدی برای '+dateLabel(spawned.due||spawned.planned)+' ساخته شد.':''));
}
function deleteTask(id){
  const idx=DB.tasks.findIndex(t=>t.id===id);if(idx<0)return;
  if(!isTaskCreatorOrOwner(DB.tasks[idx])){toast('حذف این کار با سازنده یا مالک فضاست.');return;}
  const removed=DB.tasks.splice(idx,1)[0];
  trackDelete('tasks',removed.id);
  save();
  if(ui.view==='task'&&ui.taskId===id)backFromTask();else render();
  toast('«'+removed.title+'» حذف شد.',()=>{
    untrackDelete('tasks',removed.id);
    removed.restore=true;
    if(!DB.tasks.some(t=>t.id===removed.id))DB.tasks.splice(Math.min(idx,DB.tasks.length),0,removed);
    save();render();
  });
}
document.addEventListener('click',e=>{
  const nav=e.target.closest('[data-nav]');
  if(nav){go(nav.dataset.nav);return;}
  const el=e.target.closest('[data-action]');
  if(!el)return;
  const a=el.dataset.action,id=el.dataset.id;
  switch(a){
    case 'go':go(el.dataset.view);break;
    case 'retry-sync':retrySaveOrSync();break;
    case 'go-inbox':resetTaskFilters();ui.taskTab='inbox';ui.tasksPreset='inbox-open';go('tasks');break;
    case 'more':openMore();break;
    case 'voice-new':openTaskForm(null,null,{voice:true});break;
    case 'voice-modal':toggleVoice();break;
    case 'voice-retry':startVoice();break;
    case 'clear-parse-modal':{
      const k=el.dataset.k;
      if(k==='date'){setQuickDate('');}
      else{setReminderTime(null);setTaskReminderDate('');}
      if(modalParse)modalParse[k]=null;
      renderParseChips();break;}
    case 'tf-picker':togglePicker(el.dataset.picker);break;
    case 'tf-opt':{
      const kind=el.dataset.kind,val=el.dataset.value;
      if(kind==='project'){
        setTf('#tf-project',val);
        document.querySelectorAll('[data-kind="project"]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.value===val)));
        const pl=$('#tf-project-val');if(pl)pl.textContent=val?projById(val).name:'بدون پروژه';
        togglePicker('project',false);
      }
      else if(kind==='recurrence'){
        setTf('#tf-recurrence',val);
        document.querySelectorAll('[data-kind="recurrence"]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.value===val)));
        const rl=$('#tf-rec-val');if(rl)rl.textContent=val==='روزانه'?'هر روز':val==='هفتگی'?'هر هفته':(val||'بدون تکرار');
        const days=$('#tf-rec-days');if(days)days.hidden=val!=='روزهای انتخابی';
        if(val!=='روزهای انتخابی')togglePicker('recurrence',false);
      }
      else if(kind==='dest'){
        setTf('#tf-ws',val);
        const w=wsById(val);
        if(!w.shared){setTf('#tf-teamId','');setTf('#tf-assignee',CURRENT_USER?.id||'me');togglePicker('dest',false);}
        else{setTf('#tf-teamId','');setTf('#tf-assignee','team');}
        updateDestUI();
      }
      break;}
    case 'tf-step':{
      markManualTime();const t=readInlineClock()||{h:9,m:0},part=el.dataset.part,limit=part==='h'?24:60;
      t[part]=(t[part]+Number(el.dataset.dir)+limit)%limit;setReminderTime(t.h,t.m);break;}
    case 'tf-clear-time':{
      markManualTime();setReminderTime(null,0);setTaskReminderDate('');break;}
    case 'tf-rec-day':
      el.setAttribute('aria-pressed',el.getAttribute('aria-pressed')!=='true');break;
    case 'tf-note-toggle':{
      const wrap=$('#tf-notes-wrap');
      if(wrap){wrap.hidden=!wrap.hidden;el.setAttribute('aria-expanded',String(!wrap.hidden));
        if(!wrap.hidden){const ta=$('#tf-notes');if(ta)ta.focus();}}
      break;}
    case 'new-team':openTeamForm(ui.room);break;
    case 'new-workspace':openWorkspaceForm();break;
    case 'delete-workspace':deleteCurrentWorkspace();break;
    case 'invite-room':createInvite(ui.room);break;
    case 'invite-list':showInvitations(ui.room);break;
    case 'add-team-member':{
      const room=wsById(ui.room);
      const team=(room.teams||[]).find(t=>t.id===id);
      const sel=[...document.querySelectorAll('[data-team-add]')].find(el=>el.dataset.teamAdd===id);
      if(team&&sel&&sel.value&&!team.members.includes(sel.value)){
        team.members.push(sel.value);save();render();
        const added=memberById(room.id,sel.value);
        toast('«'+(added?memberDisplayName(added,room.members):sel.value)+'» به تیم «'+team.name+'» اضافه شد.');
      }
      break;}
    case 'new-task':openTaskForm(null);break;
    case 'new-task-room':openTaskForm(null,ui.room);break;
    case 'edit-task':{
      const t=taskById(id);if(!t)break;
      if(isTaskCreatorOrOwner(t))openTaskForm(t);
      else if(isTaskAssignee(t))openAssigneeTaskForm(t);
      else toast('ویرایش این کار با سازنده، مالک فضا یا مسئول آن است.');
      break;}
    case 'open-task':openTaskDetail(id);break;
    case 'close-detail':closeDetail();break;
    case 'task-back':backFromTask();break;
    case 'detail-tab':ui.detailTab=el.dataset.tab;render();$('#tdActivity [aria-selected=true]')?.focus();break;
    case 'add-report-focus':{
      ui.detailTab='reports';render();
      const box=$('#tdActivity');if(box)box.scrollIntoView({behavior:'smooth',block:'start'});
      setTimeout(()=>{const inp=$('#reportInput');if(inp)inp.focus();},250);
      break;}
    case 'assign-task':openAssignForm(taskById(id));break;
    case 'close-anyway':applyTaskStatus(taskById(id),'done',true);break;
    case 'close-cancel':ui.closeWarnTaskId=null;render();break;
    case 'td-go-ws':ui.room=id;ui.roomDetail='overview';go('workspace');break;
    case 'td-go-proj':resetTaskFilters();ui.taskTab='all';ui.filters.project=id;ui.filters.ws=projById(id)?.ws||'';go('tasks');break;
    case 'td-title-edit':ui.tdEditingTitle=true;render();break;
    case 'td-title-cancel':ui.tdEditingTitle=false;render();break;
    case 'td-quick-complete':{
      const tk=taskById(id);if(!tk)break;
      applyTaskStatus(tk,tk.done?'open':'done',false);break;
    }
    case 'td-fu-toggle':{
      const ch=taskById(id);if(!ch||!canToggleTaskUI(ch))break;
      applyTaskStatus(ch,ch.done?'open':'done',true);break;
    }
    case 'subtask-toggle':toggleSubtask(id);break;
    case 'subtask-delete':deleteSubtask(id);break;
    case 'subtask-move':moveSubtask(id,+el.dataset.d||0);break;
    case 'subtask-edit':ui.editingSubtaskId=id;render();break;
    case 'subtask-edit-cancel':ui.editingSubtaskId=null;render();break;
    case 'report-delete':deleteReport(id);break;
    case 'dictate':startDictation(document.getElementById(el.dataset.target),el);break;
    case 'close-dialog':closeDialog();break;
    case 'toggle-task':toggleTask(id);break;
    case 'delete-task':deleteTask(id);break;
    case 'accept-task':{
      const t=taskById(id);if(!t)break;
      const prevStatus=t.assignmentStatus||'pending';
      const prevPlanned=t.planned;
      t.assignmentStatus='accepted';t.inbox=false;t.planned=t.planned||dstr(0);save();render();
      toast('«'+t.title+'» پذیرفته شد و به کارهای شما اضافه شد. برنامه‌ریزی خصوصی‌تان را هر وقت خواستید تنظیم کنید.',
        ()=>{t.assignmentStatus=prevStatus;t.inbox=prevStatus==='pending';t.planned=prevPlanned;save();render();});
      break;}
    case 'return-task':{
      const t=taskById(id);if(!t)break;
      const prevStatus=t.assignmentStatus||'pending';
      t.assignmentStatus='clarification';t.inbox=false;save();
      render();
      toast('«'+t.title+'» برای شفاف‌سازی به '+(t.from||'واگذارکننده')+' بازگردانده شد.',
        ()=>{t.assignmentStatus=prevStatus;t.inbox=prevStatus==='pending';save();render();});
      break;}
    case 'cal-month-nav':{
      ui.calMonthOffset=(ui.calMonthOffset||0)+(+el.dataset.dir||0);render();break;}
    case 'cal-day-nav':{
      ui.calDayOffset=(ui.calDayOffset||0)+(+el.dataset.dir||0);render();break;}
    case 'cal-week-nav':{
      ui.calWeekOffset=(ui.calWeekOffset||0)+(+el.dataset.dir||0);render();break;}
    case 'cal-today':
    case 'cal-month-today':{
      ui.calMonthOffset=0;ui.calDayOffset=0;ui.calWeekOffset=0;render();break;}
    case 'task-tab':ui.taskTab=el.dataset.tab;render();break;
    case 'time-filter':ui.timeFilter=el.dataset.filter;ui.deadlineFor=null;render();break;
    // Today «همه» links land on exactly the set the section showed
    // (exact presets), with stale filters/search cleared first.
    // go-timeless is kept as an alias of the «اگر وقت شد» destination.
    case 'go-iftime':
    case 'go-timeless':resetTaskFilters();ui.taskTab='mine';ui.tasksPreset='iftime';go('tasks');break;
    case 'go-deadline':resetTaskFilters();ui.taskTab='mine';ui.tasksPreset='near-deadline';go('tasks');break;
    case 'go-in-progress':resetTaskFilters();ui.taskTab='all';ui.tasksPreset='in-progress';go('tasks');break;
    case 'toggle-sooner':{
      const t=taskById(id);if(!t||!canToggleSooner(t))break;
      t.sooner=!t.sooner;save();render();
      toast(t.sooner?'پرچم «بهتر است زودتر انجام شود» روی «'+t.title+'» زده شد.':'پرچم «بهتر است زودتر» از «'+t.title+'» برداشته شد.');
      break;}
    case 'plan-today':{
      const t=taskById(id);if(!t)break;
      const old=t.planned,oldRem=t.reminderAt;t.planned=dstr(0);save();render();
      toast('«'+t.title+'» به‌صورت خصوصی برای امروز برنامه‌ریزی شد.',()=>{t.planned=old;t.reminderAt=oldRem;save();render();});
      break;}
    case 'plan-week':{
      const t=taskById(id);if(!t)break;
      const old=t.planned,oldRem=t.reminderAt,eow=endOfWeekIso(dstr(0));t.planned=eow;moveTaskReminderTo(t,eow);save();render();
      toast('«'+t.title+'» به‌صورت خصوصی تا پایان این هفته (جمعه '+dateLabel(eow)+') برنامه‌ریزی شد.',()=>{t.planned=old;t.reminderAt=oldRem;save();render();});
      break;}
    case 'set-deadline-open':ui.deadlineFor=id;render();{
      const inp=document.getElementById('dl-'+id+'-day');if(inp)inp.focus();}break;
    case 'set-deadline-cancel':ui.deadlineFor=null;render();break;
    case 'set-deadline':{
      const t=taskById(id);if(!t||!isTaskCreatorOrOwner(t))break;
      const inp=document.getElementById('dl-'+id);
      const val=inp?inp.value:'';
      if(!/^\d{4}-\d{2}-\d{2}$/.test(val)){toast('تاریخ سررسید را انتخاب کنید.');break;}
      const old=t.due,oldRem=t.reminderAt;t.due=val;syncTaskTwins(t);ui.deadlineFor=null;save();render();
      toast('سررسید «'+t.title+'» برای '+dateLabel(val)+' ثبت شد.',()=>{t.due=old;t.reminderAt=oldRem;syncTaskTwins(t);save();render();});
      break;}
    case 'open-filters':openFilters();break;
    case 'open-tasks-mobile-filters':openTasksMobileFilterSheet();break;
    case 'clear-filter':{
      const k=el.dataset.k;
      if(k==='preset')ui.tasksPreset='';
      else ui.filters[k]=(k==='sort'?'due':'');
      render();break;}
    case 'clear-filters':
      resetTaskFilters();
      closeDialog();render();break;
    case 'cal-tab':ui.calTab=el.dataset.tab;render();break;
    case 'cal-gantt-toggle':ui.calMonthGantt=!ui.calMonthGantt;render();break;
    case 'cal-backlog-toggle':ui.calBacklogOpen=!ui.calBacklogOpen;render();break;
    case 'cal-assign-timeless':{
      const tk=taskById(id);if(!tk)break;
      tk.planned=el.dataset.date||dstr(0);tk.updatedAt=Date.now();syncTaskTwins(tk);save();render();
      toast('کار برای '+dateLabel(tk.planned)+' برنامه‌ریزی شد.');break;
    }
    case 'cal-jump-go':{
      const targetIso=tfVal('#cal-jump-date');
      if(targetIso){ui.calDayOffset=offOf(targetIso);ui.calTab='day';syncRouteFromView(false);render();}
      break;
    }
    case 'cal-quick-open':openCalQuickPopover(id,el.dataset.date||dstr(0));break;
    case 'cal-q-move':{
      const tk=taskById(id);if(!tk)break;
      tk.planned=el.dataset.date||dstr(0);tk.updatedAt=Date.now();syncTaskTwins(tk);save();closeDialog();render();
      toast('کار به '+dateLabel(tk.planned)+' منتقل شد.');break;
    }
    case 'cal-q-dur':{
      const tk=taskById(id);if(!tk||!Number.isInteger(tk.plannedStartMin))break;
      const curEnd=Number.isInteger(tk.plannedEndMin)?tk.plannedEndMin:(tk.plannedStartMin+60);
      const nextEnd=Math.max(tk.plannedStartMin+15,Math.min(24*60,curEnd+(+el.dataset.d)));
      tk.plannedEndMin=nextEnd;tk.updatedAt=Date.now();syncTaskTwins(tk);save();closeDialog();render();break;
    }
    case 'cal-q-status':{
      const tk=taskById(id);if(!tk||!canToggleTaskUI(tk))break;
      const cur=taskStatusOf(tk);const next=cur==='open'?'in_progress':cur==='in_progress'?'done':'open';
      tk.status=next;tk.done=next==='done';tk.updatedAt=Date.now();syncTaskTwins(tk);save();closeDialog();render();break;
    }
    case 'cal-q-resolve':{
      const tk=taskById(id);if(!tk)break;
      tk.planned=el.dataset.date||dstr(0);
      tk.plannedStartMin=+el.dataset.start;
      tk.plannedEndMin=+el.dataset.end;
      tk.updatedAt=Date.now();syncTaskTwins(tk);save();closeDialog();render();
      toast('کار به اولین بازهٔ آزاد منتقل شد.');break;
    }
    case 'cal-toggle-done':ui.calShowDone=!(ui.calShowDone!==false);render();break;
    case 'cal-ws':ui.calVisible[id]=!(ui.calVisible[id]!==false);render();break;
    case 'cal-show-all':DB.workspaces.forEach(w=>{ui.calVisible[w.id]=true;});render();break;
    case 'new-task-slot':{
      const pDate=el.dataset.date||null;
      const pStart=el.dataset.start!==undefined&&el.dataset.start!==''?+el.dataset.start:null;
      const pEnd=el.dataset.end!==undefined&&el.dataset.end!==''?+el.dataset.end:null;
      if(ui.view==='today'&&pDate===dstr(0)&&pStart!==null&&pEnd!==null){openTodaySlotPicker(pDate,pStart,pEnd);break;}
      openTaskForm(null,null,{planned:pDate,plannedStartMin:pStart,plannedEndMin:pEnd});
      break;
    }
    case 'today-slot-new':{
      const pDate=el.dataset.date||null;
      const pStart=el.dataset.start!==undefined&&el.dataset.start!==''?+el.dataset.start:null;
      const pEnd=el.dataset.end!==undefined&&el.dataset.end!==''?+el.dataset.end:null;
      closeDialog();openTaskForm(null,ui.todayWs||null,{planned:pDate,plannedStartMin:pStart,plannedEndMin:pEnd});
      break;
    }
    case 'today-assign-slot':{
      const tk=taskById(id);if(!tk)break;
      tk.planned=el.dataset.date||dstr(0);
      tk.plannedStartMin=+el.dataset.start;
      tk.plannedEndMin=+el.dataset.end;
      tk.updatedAt=Date.now();syncTaskTwins(tk);save();closeDialog();render();
      toast('کار در بازهٔ زمانی امروز قرار گرفت.');
      break;
    }
    case 'today-ws':ui.todayWs=el.dataset.ws||'';render();break;
    case 'proj-ws-filter':ui.projWsFilter=el.dataset.ws||'';render();break;
    case 'proj-pin':projPinToggle(id);render();break;
    case 'proj-arch-toggle':ui.projArchExpanded=!ui.projArchExpanded;render();break;
    case 'proj-summary':openProjectSummary(id);break;
    case 'proj-go-tasks':{closeDialog();resetTaskFilters();ui.taskTab='all';ui.filters.project=id;ui.filters.ws=projById(id)?.ws||'';go('tasks');break;}
    case 'proj-add-task':{
      const pr=projById(id);closeDialog();
      if(pr)openTaskForm(null,pr.ws,{project:pr.id});break;
    }
    case 'proj-open-cal':{
      const pr=projById(id);
      if(pr){ui.calVisible[pr.ws]=true;ui.calProject=pr.id;go('calendar');}break;
    }
    case 'ws-pin':wsPinToggle(id);$('#room-directory')?$('#room-directory').innerHTML=workspaceDirectoryRows():render();break;
    case 'ws-done-toggle':ui.roomDoneExpanded=!ui.roomDoneExpanded;render();break;
    case 'ws-qa-force':{
      ui.roomQaDupForce=true;
      const form=$('#ws-quick-add');if(form)form.requestSubmit();else render();
      break;
    }
    case 'ws-member-filter':ui.roomMemberFilter=el.dataset.id||'';render();break;
    case 'ws-open-cal':{
      DB.workspaces.forEach(w=>{ui.calVisible[w.id]=w.id===id;});
      go('calendar');break;
    }
    case 'ws-open-review':{ui.reviewWs=id;go('review');break;}
    case 'review-week-nav':ui.reviewWeekOffset=(ui.reviewWeekOffset||0)+(+el.dataset.dir||0);render();break;
    case 'review-week-today':ui.reviewWeekOffset=0;render();break;
    case 'review-ws':ui.reviewWs=el.dataset.ws||'';render();break;
    case 'review-logs-imp':ui.reviewLogsImportantOnly=!ui.reviewLogsImportantOnly;render();break;
    case 'review-log-to-task':{
      const entry=dnLoadCache().find(x=>x.id===id);if(!entry)break;
      openTaskForm(null,entry.workspaceId||undefined,{title:entry.content,project:entry.projectId||'',planned:entry.noteDate});
      break;
    }
    case 'review-top3-pin':{
      const wk=el.dataset.week||reviewWeekBounds(ui.reviewWeekOffset||0).startIso;
      const list=reviewTop3Load(wk),idx=list.indexOf(id);
      if(idx>=0){list.splice(idx,1);reviewTop3Save(wk,list);render();}
      else if(list.length>=3){toast('حداکثر ۳ اولویت برای هفتهٔ آینده قابل انتخاب است.');}
      else{list.push(id);reviewTop3Save(wk,list);render();}
      break;
    }
    case 'review-copy-md':{
      const wb=reviewWeekBounds(ui.reviewWeekOffset||0);
      const md=reviewBuildMarkdown(wb,t=>!ui.reviewWs||t.ws===ui.reviewWs);
      if(navigator.clipboard?.writeText){
        navigator.clipboard.writeText(md).then(()=>toast('خلاصهٔ Markdown کپی شد.')).catch(()=>toast('کپی خودکار ممکن نشد؛ دسترسی کلیپ‌بورد را بررسی کنید.'));
      }else{toast('کپی خودکار در این مرورگر در دسترس نیست.');}
      break;
    }
    case 'tasks-ws':
      ui.filters.ws=el.dataset.ws||'';
      if(!ui.filters.ws||projById(ui.filters.project)?.ws!==ui.filters.ws)ui.filters.project='';
      render();break;
    case 'tasks-proj':ui.filters.project=el.dataset.proj||'';render();break;
    case 'tasks-preset':ui.tasksPreset=ui.tasksPreset===el.dataset.preset?'':el.dataset.preset;render();break;
    case 'tasks-done-toggle':ui.tasksDoneExpanded=!ui.tasksDoneExpanded;render();break;
    case 'tasks-canceled-toggle':ui.tasksCanceledExpanded=!ui.tasksCanceledExpanded;render();break;
    case 'cancel-task-dialog':openCancelTaskDialog(id);break;
    case 'td-quick-reopen':{const t=taskById(id);if(t)applyTaskStatus(t,'open',true);break;}
    case 'tasks-qa-force':{
      ui.tasksQaDupForce=true;
      const form=$('#tasks-quick-add');if(form)form.requestSubmit();else render();
      break;
    }
    case 'tasks-bulk-toggle':
      ui.tasksBulkMode=!ui.tasksBulkMode;
      if(!ui.tasksBulkMode)ui.tasksBulkIds=[];
      render();break;
    case 'tasks-bulk-clear':ui.tasksBulkIds=[];render();break;
    case 'tasks-bulk-check':{
      const set=tasksBulkSelectedSet();
      if(el.checked)set.add(id);else set.delete(id);
      ui.tasksBulkIds=[...set];
      render();break;
    }
    case 'bulk-plan':{
      const target=el.dataset.when==='tomorrow'?dstr(1):el.dataset.when==='week'?endOfWeekIso(dstr(0)):dstr(0);
      const ids=Array.isArray(ui.tasksBulkIds)?ui.tasksBulkIds:[];
      ids.forEach(tid=>{const tk=taskById(tid);if(tk){tk.planned=target;tk.updatedAt=Date.now();syncTaskTwins(tk);}});
      save();ui.tasksBulkIds=[];render();toast(faNum(ids.length)+' کار برنامه‌ریزی شد.');break;
    }
    case 'bulk-status':{
      const st=el.dataset.status==='done'?'done':'in_progress';
      const ids=Array.isArray(ui.tasksBulkIds)?ui.tasksBulkIds:[];
      ids.forEach(tid=>{const tk=taskById(tid);if(tk&&canToggleTaskUI(tk)){tk.status=st;tk.done=st==='done';tk.updatedAt=Date.now();syncTaskTwins(tk);}});
      save();ui.tasksBulkIds=[];render();toast('وضعیت '+faNum(ids.length)+' کار به‌روزرسانی شد.');break;
    }
    case 'tasks-toggle-ip':{
      const tk=taskById(id);if(!tk||!canToggleTaskUI(tk))break;
      const next=taskStatusOf(tk)==='in_progress'?'open':'in_progress';
      tk.status=next;tk.done=false;tk.updatedAt=Date.now();syncTaskTwins(tk);save();render();break;
    }
    case 'tasks-quick-fu':ui.tasksQuickFuId=id;render();$('#tasks-fu-input')?.focus();break;
    case 'tasks-fu-cancel':ui.tasksQuickFuId=null;render();break;
    case 'tasks-fu-save':{
      const src=taskById(id),title=String($('#tasks-fu-input')?.value||'').trim().slice(0,500);
      if(!src||!title){toast('عنوان کار پیرو را بنویسید.');break;}
      const now=Date.now();
      const proj=(src.project&&projById(src.project)&&projById(src.project).ws===src.ws&&!projById(src.project).archived)?src.project:'';
      const child={
        id:uid(),title,notes:'',ws:src.ws,teamId:null,project:proj,
        assignee:'me',assigneeId:CURRENT_USER?.id||null,assigneeName:null,
        from:null,inbox:false,delegated:false,done:false,status:'open',
        sooner:false,due:null,planned:null,plannedEnd:null,
        plannedStartMin:null,plannedEndMin:null,sourceTaskId:src.id,
        reminder:null,reminderAt:null,recurrence:'',blockId:null,privateNote:'',
        createdAt:now,updatedAt:now,creatorId:CURRENT_USER?.id||null,creatorName:CURRENT_USER?.displayName||'من',
      };
      syncTaskTwins(child);DB.tasks.unshift(child);save();ui.tasksQuickFuId=null;render();toast('کار پیرو ثبت شد.');break;
    }
    case 'tasks-sub-toggle':{
      if(!ui.tasksExpandedSubs)ui.tasksExpandedSubs={};
      ui.tasksExpandedSubs[id]=!ui.tasksExpandedSubs[id];render();break;
    }
    case 'tasks-sub-check':toggleSubtask(id);break;
    case 'today-wrapup':openEndOfDayWrapup();break;
    case 'today-collapse':todayToggleCollapse(el.dataset.sec||'');render();break;
    case 'today-jump-now':{
      const target=document.querySelector('.ag-row.is-now')||document.getElementById('today-agenda');
      target?.scrollIntoView({behavior:'smooth',block:'center'});
      break;
    }
    case 'today-pin':{
      const today=dstr(0),list=todayFocusLoad(today);
      const idx=list.indexOf(id);
      if(idx>=0){list.splice(idx,1);todayFocusSave(today,list);render();}
      else if(list.length>=3){toast('حداکثر ۳ کار برای تمرکز امروز قابل انتخاب است.');}
      else{list.push(id);todayFocusSave(today,list);render();}
      break;
    }
    case 'od-move':{
      const tk=taskById(id);if(!tk)break;
      tk.planned=el.dataset.date||dstr(0);tk.updatedAt=Date.now();syncTaskTwins(tk);save();render();
      toast('تاریخ انجام کار به‌روزرسانی شد.');
      break;
    }
    case 'od-pick-date':ui.todayOdPickId=id;render();break;
    case 'od-pick-cancel':ui.todayOdPickId=null;render();break;
    case 'od-pick-confirm':{
      const tk=taskById(id);const nv=tfVal('#od-date-'+id);
      if(tk&&nv){tk.planned=nv;tk.updatedAt=Date.now();syncTaskTwins(tk);save();ui.todayOdPickId=null;render();toast('تاریخ انجام کار به‌روزرسانی شد.');}
      break;
    }
    case 'today-cycle-status':{
      const tk=taskById(id);if(!tk||!canToggleTaskUI(tk))break;
      const cur=taskStatusOf(tk);
      const next=cur==='open'?'in_progress':cur==='in_progress'?'done':'open';
      tk.status=next;tk.done=next==='done';tk.updatedAt=Date.now();syncTaskTwins(tk);save();render();
      break;
    }
    case 'today-quick-fu':ui.todayQuickFuId=id;render();$('#today-fu-input')?.focus();break;
    case 'today-fu-cancel':ui.todayQuickFuId=null;render();break;
    case 'today-fu-save':{
      const src=taskById(id);const title=String($('#today-fu-input')?.value||'').trim().slice(0,500);
      if(!src||!title){toast('عنوان کار پیرو را بنویسید.');break;}
      const now=Date.now();
      const proj=(src.project&&projById(src.project)&&projById(src.project).ws===src.ws&&!projById(src.project).archived)?src.project:'';
      const child={
        id:uid(),title,notes:'',ws:src.ws,teamId:null,project:proj,
        assignee:'me',assigneeId:CURRENT_USER?.id||null,assigneeName:null,
        from:null,inbox:false,delegated:false,done:false,status:'open',
        sooner:false,due:null,planned:dstr(0),plannedEnd:null,
        plannedStartMin:null,plannedEndMin:null,sourceTaskId:src.id,
        reminder:null,reminderAt:null,recurrence:'',blockId:null,privateNote:'',
        createdAt:now,updatedAt:now,creatorId:CURRENT_USER?.id||null,creatorName:CURRENT_USER?.displayName||'من',
      };
      syncTaskTwins(child);DB.tasks.unshift(child);save();ui.todayQuickFuId=null;render();
      toast('کار پیرو ثبت شد.');
      break;
    }
    case 'cal-day-open':{
      const targetIso=el.dataset.date||dstr(0);
      ui.calDayOffset=offOf(targetIso);
      ui.calTab='day';
      syncRouteFromView(false);
      render();
      break;
    }
    case 'new-block':
      openTaskForm(null,null,{planned:el.dataset.date||null});
      break;
    case 'new-block-room':
      openTaskForm(null,ui.room);
      break;
    case 'reserve-gap':{
      const s=el.dataset.start!==undefined&&el.dataset.start!==''?+el.dataset.start:null;
      const e=el.dataset.end!==undefined&&el.dataset.end!==''?+el.dataset.end:null;
      openTaskForm(null,null,{planned:el.dataset.date||null,plannedStartMin:s,plannedEndMin:(s!==null&&e!==null)?Math.min(e,s+120):null});
      break;
    }
    case 'new-habit':openHabitForm();break;
    case 'edit-habit':{const h=DB.habits.find(x=>x.id===id);if(h)openHabitForm(h);break;}
    case 'archive-habit':setHabitArchived(id,true);break;
    case 'unarchive-habit':setHabitArchived(id,false);break;
    case 'habit-move':{
      const act=sortHabits(activeHabits(DB.habits));
      const idx=act.findIndex(h=>h.id===id);const j=idx+(+el.dataset.d||0);
      if(idx<0||j<0||j>=act.length)break;
      [act[idx],act[j]]=[act[j],act[idx]];
      act.forEach((h,k)=>{h.sortOrder=k;});
      save({silentPending:true});render();break;}
    case 'habit-day':{
      const h=DB.habits.find(x=>x.id===id);if(!h)break;
      const i=Math.min(6,Math.max(0,+el.dataset.i||0));
      if(!habitDueOn(h,isoAddDays(dstr(0),i-6))){toast('آن روز، روز برنامهٔ این عادت نیست و ثبت نمی‌شود.');break;}
      if(h.type==='bool'){
        h.history[i]=h.history[i]?0:1;
        if(i===6)h.value=h.history[6];
        h.weeklyDone=habitWeeklyProgress(h,dstr(0)).done;
        save({silentPending:true});render();
      }else openHabitDayForm(h,i);
      break;}
    case 'delete-habit':{
      const idx=DB.habits.findIndex(h=>h.id===id);if(idx<0)break;
      const target=DB.habits[idx];
      openDialog(closeX+'<h2>حذف عادت</h2>'+
        '<p class="small muted">عادت «'+esc(target.name)+'» حذف دائمی شود؟ برای حفظ تاریخچه، آرشیو گزینهٔ امن‌تری است.</p>'+
        '<div class="dialog-actions">'+
          '<button type="button" class="btn primary" id="hd-archive-btn">آرشیو (حفظ تاریخچه)</button>'+
          '<button type="button" class="btn danger-ghost" id="hd-delete-btn">حذف دائمی</button>'+
          '<button type="button" class="btn ghost" data-action="close-dialog">انصراف</button>'+
        '</div>');
      $('#hd-archive-btn')?.addEventListener('click',()=>{closeDialog();setHabitArchived(id,true);});
      $('#hd-delete-btn')?.addEventListener('click',()=>{
        closeDialog();
        const curIdx=DB.habits.findIndex(h=>h.id===id);if(curIdx<0)return;
        const removed=DB.habits.splice(curIdx,1)[0];
        trackDelete('habits',removed.id);
        save();render();
        toast('عادت «'+removed.name+'» حذف شد.',()=>{
          untrackDelete('habits',removed.id);
          removed.restore=true;
          if(!DB.habits.some(h=>h.id===removed.id))DB.habits.splice(Math.min(curIdx,DB.habits.length),0,removed);
          save();render();
        });
      });
      break;}
    case 'habit-filter':ui.habitFilter=el.dataset.filter||'all';render();break;
    case 'habit-arch-toggle':ui.habitArchExpanded=!ui.habitArchExpanded;render();break;
    case 'habit-month-toggle':{
      if(!ui.habitMonthOpen)ui.habitMonthOpen={};
      ui.habitMonthOpen[id]=!ui.habitMonthOpen[id];render();break;
    }
    case 'habit-complete':{
      const h=DB.habits.find(x=>x.id===id);if(!h)break;
      h.value=Math.max(1,Number(h.target)||1);
      h.history[6]=h.value;
      h.weeklyDone=habitWeeklyProgress(h,dstr(0)).done;
      save({silentPending:true});render();break;
    }
    case 'habit-toggle':{
      const h=DB.habits.find(x=>x.id===id);if(!h)break;
      h.value=h.value?0:1;h.history[6]=h.value;
      h.weeklyDone=habitWeeklyProgress(h,dstr(0)).done;
      save({silentPending:true});render();break;}
    case 'habit-step':{
      const h=DB.habits.find(x=>x.id===id);if(!h)break;
      h.value=Math.max(0,h.value+(+el.dataset.d));
      h.history[6]=h.value;
      h.weeklyDone=habitWeeklyProgress(h,dstr(0)).done;
      save({silentPending:true});render();break;}
    case 'open-project':
      // All project tasks the user can see (incl. assigned to others,
      // as counted on the project card), no stale filters/search.
      resetTaskFilters();ui.taskTab='all';ui.filters.project=id;ui.filters.ws=projById(id)?.ws||'';go('tasks');break;
    case 'new-project':openProjectForm(id||null,null);break;
    case 'edit-project':{const p=projById(id);if(p)openProjectForm(p.ws,p);break;}
    case 'archive-project':setProjectArchived(id,true);break;
    case 'unarchive-project':setProjectArchived(id,false);break;
    case 'delete-project':deleteProject(id);break;
    case 'remove-member':removeMember(ui.room,id,el.dataset.name||'این عضو');break;
    case 'recovery-generate':generateRecoveryCode();break;
    case 'auth-recovery':showRecoveryForm();break;
    case 'auth-back':showAuth(true);break;
    case 'auth-cancel-landing':clearLandingParams();showAuth(true);break;
    case 'join-existing-cancel':clearLandingParams();unmountAuth();render();break;
    case 'room':ui.room=id;ui.roomDetail=null;render();break;
    case 'room-go':ui.room=id;ui.roomDetail=null;go('workspace');break;
    case 'room-detail':ui.roomDetail=id;render();$('#room-actions [aria-pressed=true]')?.focus();break;
    case 'edit-workspace':openWorkspaceEdit();break;
    case 'privacy-note-dismiss':lsSet(CURRENT_USER?.id,'privacy-note-seen','1');render();break;
    case 'carry-over':{
      const t=taskById(id);if(!t)break;
      const oldDue=t.due,oldPlanned=t.planned,oldRem=t.reminderAt;
      /* Next week means 7 days from today at the earliest: a task a
         month overdue must actually leave the overdue list, not move
         from -30 to -23. */
      if(t.due)t.due=dstr(Math.max(offOf(t.due)+7,7));
      t.planned=dstr(7);syncTaskTwins(t);save();render();
      toast('«'+t.title+'» به هفتهٔ بعد منتقل شد.',()=>{t.due=oldDue;t.planned=oldPlanned;t.reminderAt=oldRem;syncTaskTwins(t);save();render();});
      break;}
    case 'close-task':{
      const t=taskById(id);if(!t)break;
      if(!confirmCloseWithOpenSubtasks(t))break;
      const spawned=completeTask(t);
      save();render();
      toast('«'+t.title+'» بسته شد.'+(spawned?' تکرار بعدی برای '+dateLabel(spawned.due||spawned.planned)+' ساخته شد.':''),
        ()=>{uncompleteTask(t,spawned);save();render();});
      break;}
    case 'plan-tomorrow':{
      const t=taskById(id);if(!t)break;
      const old=t.planned,oldRem=t.reminderAt;t.planned=dstr(1);save();render();
      toast('«'+t.title+'» به‌صورت خصوصی برای فردا برنامه‌ریزی شد.',()=>{t.planned=old;t.reminderAt=oldRem;save();render();});
      break;}
    case 'notif-enable':enableNotifications();break;
    case 'notif-disable':disableNotifications();break;
    case 'notif-test':testNotification();break;
    case 'gcal-connect':connectGcal();break;
    case 'gcal-disconnect':{if(confirm('اتصال تقویم گوگل قطع شود؟ رویدادهای تقویم اختصاصی کارنما در گوگل دست‌نخورده می‌مانند.'))disconnectGcal();break;}
    case 'gcal-sync':syncGcalNow();break;
    case 'gcal-refresh':GCAL.stale=true;refreshGcalStatus();break;
    case 'export':{exportDataFile();break;}
    case 'import':{const f=document.getElementById('importFile');if(f)f.click();break;}
    case 'devices':{showDevices();break;}
    case 'trash-open':{showTrash();break;}
    case 'trash-restore':{trashAction('restore',el.dataset.kind,id);break;}
    case 'trash-purge':{trashAction('purge',el.dataset.kind,id,el.dataset.title||'این مورد');break;}
    case 'invite':{createInvite(ui.inviteWs||undefined);break;}
    case 'site-invite-create':createSiteInvite();break;
    case 'site-invite-revoke':revokeSiteInvite(id);break;
    case 'site-user-disable':toggleSiteUser(id,true,el.dataset.name||'');break;
    case 'site-user-enable':toggleSiteUser(id,false,el.dataset.name||'');break;
    case 'site-user-recovery':issueSiteUserRecovery(id,el.dataset.name||'');break;
    case 'site-admin-refresh':SITE_ADMIN.stale=true;refreshSiteAdmin();break;
    case 'shortcuts':showShortcuts();break;
    case 'settings-go':ui.settingsSection=id;ui.settingsQuery='';render();window.scrollTo({top:0});break;
    case 'settings-back':ui.settingsSection=null;ui.settingsQuery='';render();window.scrollTo({top:0});break;
    case 'settings-search-clear':ui.settingsQuery='';render();{const ns=$('#settingsSearch');if(ns)ns.focus();}break;
    case 'settings-go-workspace':go('workspaces');break;
    case 'devices-refresh':DEVICES.stale=true;refreshDevices();break;
    case 'logout':{if(confirm('از حساب روی این دستگاه خارج می‌شوید؟ دستگاه‌های دیگر جفت‌شده می‌مانند.'))doLogout();break;}
  }
});
document.addEventListener('change',e=>{
  const sel=e.target.closest('[data-task-status]');
  if(sel)applyTaskStatus(taskById(sel.dataset.taskStatus),sel.value,false);
});
$('#dialogWrap').addEventListener('click',e=>{if(e.target.id==='dialogWrap')closeDialog();});
document.addEventListener('keydown',e=>{
  if(document.querySelector('.kp-dialog[open]'))return;
  if(e.key==='Tab'&&$('#dialogWrap').classList.contains('open')){
    const dlg=$('#dialogBox');
    const focusables=[...dlg.querySelectorAll('button,input,textarea,select,a[href],[tabindex]')]
      .filter(el=>!el.disabled&&el.tabIndex>=0&&el.getClientRects().length);
    const from=document.activeElement, first=focusables[0], last=focusables.at(-1);
    if(first&&(!dlg.contains(from)||(e.shiftKey?from===first:from===last))){
      e.preventDefault();(e.shiftKey?last:first).focus();return;
    }
  }
  const typing=/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'')
    ||document.activeElement?.isContentEditable;
  if(e.key==='Escape'){
    if($('#dialogWrap').classList.contains('open'))closeDialog();
    else if(ui.view==='task')backFromTask();
    return;
  }
  if(typing||e.metaKey||e.ctrlKey||e.altKey)return;
  if($('#dialogWrap').classList.contains('open'))return;
  if(!document.getElementById('authWrap')?.hidden)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='Home'||e.key==='End'){
    const tab=document.activeElement?.closest?.('[role="tab"]');
    const list=tab?.closest?.('[role="tablist"]');
    if(tab&&list){
      const tabs=[...list.querySelectorAll('[role="tab"]')].filter(el=>!el.disabled);
      const idx=tabs.indexOf(tab);
      if(idx>=0&&tabs.length>1){
        e.preventDefault();
        const isRtl=getComputedStyle(list).direction==='rtl';
        let nextIdx=idx;
        if(e.key==='Home')nextIdx=0;
        else if(e.key==='End')nextIdx=tabs.length-1;
        else if(e.key==='ArrowLeft')nextIdx=(idx+(isRtl?1:-1)+tabs.length)%tabs.length;
        else if(e.key==='ArrowRight')nextIdx=(idx+(isRtl?-1:1)+tabs.length)%tabs.length;
        const targetTab=tabs[nextIdx];
        const targetAction=targetTab.dataset.action||'';
        const targetVal=targetTab.dataset.tab||targetTab.dataset.filter||'';
        targetTab.click();
        const refocused=document.querySelector('[role="tab"]'+(targetAction?'[data-action="'+targetAction+'"]':'')+(targetTab.dataset.tab?'[data-tab="'+targetVal+'"]':targetTab.dataset.filter?'[data-filter="'+targetVal+'"]':''));
        if(refocused){refocused.tabIndex=0;refocused.focus();}
        return;
      }
    }
  }
  let shortcutsOff=false;
  try{shortcutsOff=localStorage.getItem('karnama-v5:shortcuts-disabled')==='1';}catch(err){}
  if(shortcutsOff)return;
  if(e.key==='/'){
    e.preventDefault();
    if(ui.view!=='tasks')go('tasks');
    const inp=$('#taskSearch');if(inp)inp.focus();
  }else if(e.key==='n'||e.key==='N'){
    e.preventDefault();openTaskForm(null);
  }else if(e.key==='?'){
    e.preventDefault();showShortcuts();
  }else if(/^[1-8]$/.test(e.key)){
    const n=NAV[Number(e.key)-1];
    if(n){e.preventDefault();go(n.id);}
  }
});
function showShortcuts(){
  const row=(k,label)=>'<div class="kv"><span class="k"><kbd>'+k+'</kbd></span><span class="v">'+label+'</span></div>';
  openDialog(closeX+'<h2>میانبرهای کیبورد</h2>'+
    row('n','کار جدید')+row('/','جست‌وجوی کارها')+
    row('۱ تا ۸','جابه‌جایی بین نماها (امروز، کارها، تقویم، عادت‌ها، پروژه‌ها، فضاها، مرور، تنظیمات)')+
    row('Esc','بستن پنجره / بازگشت از جزئیات کار')+row('?','همین راهنما'));
}
/* ================= production API / auth / sync ================= */
let CSRF=null, SYNC_VERSION=0, syncTimer=null, syncing=false;
const api=async(path,opts={})=>{
  const headers={'Content-Type':'application/json',...(CSRF?{'X-CSRF-Token':CSRF}:{}),...(opts.headers||{})};
  const r=await fetch(path,{credentials:'same-origin',...opts,headers});
  let data={};try{data=await r.json();}catch(e){}
  return {status:r.status,data};
};
/* ================= notifications (Web Push) =================
   Capability checks only, never UA gating: desktop Chrome, Android and
   an installed iOS PWA all take the same path. The subscription is
   registered server-side tied to the session user + device. */
function notificationsSupported(){
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}
function notifRowInnerHTML(){
  const rule='';
  const head='<div class="grow"><b>اعلان روی این دستگاه</b><div class="small muted">';
  const btn=(action,label,cls,disabled)=>'<button type="button" class="btn '+(cls||'ghost')+'" data-action="'+action+'"'+(disabled||NOTIF.busy?' disabled':'')+'>'+label+'</button>';
  switch(NOTIF.status){
    case 'unsupported':
      return head+'این مرورگر اعلان وب را پشتیبانی نمی‌کند؛ در آیفون از صفحهٔ اصلی بازش کنید. '+rule+'</div></div>';
    case 'unconfigured':
      return head+'اعلان روی سرور پیکربندی نشده است (متغیرهای VAPID). '+rule+'</div></div>';
    case 'denied':
      return head+'اجازهٔ اعلان در مرورگر رد شده است؛ از تنظیمات سایت فعالش کنید. '+rule+'</div></div>';
    case 'enabled':
      return head+'اعلان روی این دستگاه فعال است. '+rule+'</div></div>'+
        btn('notif-test','ارسال اعلان آزمایشی')+' '+btn('notif-disable','غیرفعال کردن','danger-ghost');
    case 'permission':
      return head+'اعلان روی این دستگاه هنوز فعال نشده است. '+rule+'</div></div>'+
        btn('notif-enable','فعال‌سازی اعلان','primary');
    case 'error':
      return head+'بررسی وضعیت اعلان ناموفق بود؛ اتصال را بررسی کنید. '+rule+'</div></div>'+
        btn('notif-enable','تلاش دوباره','primary');
    default:
      return head+'در حال بررسی وضعیت اعلان… '+rule+'</div></div>';
  }
}
function updateNotifRow(){
  const el=document.getElementById('notifRow');
  if(el)el.innerHTML=notifRowInnerHTML();
  syncSettingsChips();
}
/* ---- Google Calendar (one-way: own V5 blocks -> dedicated calendar) ---- */
function gcalRowInnerHTML(){
  const head='<div class="grow"><b>تقویم گوگل (اختیاری)</b>';
  const btn=(action,label,cls)=>'<button type="button" class="btn '+(cls||'ghost')+'" data-action="'+action+'"'+(GCAL.busy?' disabled':'')+'>'+label+'</button>';
  if(GCAL.status==='loading'){
    return head+'<div class="small muted">در حال بررسی وضعیت اتصال…</div></div>';
  }
  if(GCAL.status==='unconfigured'){
    const why=GCAL.configError==='app_origin_invalid'
      ?'تنظیم APP_ORIGIN روی سرور معتبر نیست؛ مدیر سرور باید آن را به مبدأ دقیق عمومی اصلاح کند.'
      :'تنظیمات گوگل روی سرور کامل نیست.';
    return head+'<div class="small muted">'+why+' بدون آن هم کارنما کامل کار می‌کند.</div></div>';
  }
  if(GCAL.status==='connected'){
    const last=GCAL.lastSyncAt
      ?'آخرین همگام‌سازی: '+new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'medium',timeStyle:'short',hourCycle:'h23'}).format(new Date(GCAL.lastSyncAt))
      :'هنوز همگام‌سازی نشده است.';
    const err=GCAL.lastError?'<div class="small" style="color:var(--danger)">آخرین تلاش ناموفق بود ('+esc(GCAL.lastError)+')؛ با «همگام‌سازی اکنون» دوباره تلاش کنید.</div>':'';
    return head+'<div class="small muted">متصل با '+(GCAL.email?esc(GCAL.email):'حساب گوگل')+'. رویدادهای همگام‌سازی‌شده یک‌طرفه به تقویم اختصاصی گوگل می‌روند. '+last+'</div>'+err+'</div>'+
      btn('gcal-sync','همگام‌سازی اکنون');
  }
  if(GCAL.status==='error'){
    return head+'<div class="small muted">بررسی وضعیت تقویم گوگل ناموفق بود؛ اتصال شبکه را بررسی کنید.</div></div>'+
      btn('gcal-refresh','تلاش دوباره');
  }
  return head+'<div class="small muted">رویدادهای تقویم یک‌طرفه به تقویم اختصاصی گوگل می‌روند؛ ورود با گوگل هرگز اجباری نیست.</div></div>'+
    btn('gcal-connect','اتصال به گوگل','primary');
}
function updateGcalRow(){
  const el=document.getElementById('gcalRow');
  if(el)el.innerHTML=gcalRowInnerHTML();
  syncSettingsChips();
}
async function refreshGcalStatus(){
  if(!CURRENT_USER?.id)return;
  try{
    const {status,data}=await api('/calendar/status');
    if(status!==200)throw new Error('status_'+status);
    GCAL.configError=data.configError||null;
    GCAL.email=data.email||null;
    GCAL.lastSyncAt=data.lastSyncAt||null;
    GCAL.lastError=data.lastError||null;
    GCAL.status=!data.configured?'unconfigured':data.connected?'connected':'disconnected';
  }catch(e){
    GCAL.status='error';
  }
  GCAL.stale=false;
  updateGcalRow();
}
async function connectGcal(){
  if(GCAL.busy)return;
  GCAL.busy=true;updateGcalRow();
  try{
    const {status,data}=await api('/calendar/google/start',{
      method:'POST',
      body:JSON.stringify({
        returnUrl:location.origin+'/#view=settings',
        timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Tehran',
      }),
    });
    if(status===200&&data.authUrl){location.href=data.authUrl;return;}
    toast(data.configError==='app_origin_invalid'
      ?'تنظیم APP_ORIGIN روی سرور معتبر نیست؛ اتصال گوگل ممکن نیست.'
      :'اتصال به گوگل ممکن نشد؛ تنظیمات سرور را بررسی کنید.');
  }catch(e){
    toast('اتصال به گوگل ناموفق بود؛ شبکه را بررسی کنید.');
  }
  GCAL.busy=false;
  refreshGcalStatus();
}
async function disconnectGcal(){
  if(GCAL.busy)return;
  GCAL.busy=true;updateGcalRow();
  try{
    const {status}=await api('/calendar/connection',{method:'DELETE'});
    toast(status===200?'اتصال تقویم گوگل قطع شد. رویدادهای قبلی در گوگل می‌مانند؛ تقویم اختصاصی را در گوگل می‌توانید حذف کنید.'
      :'قطع اتصال ناموفق بود.');
  }catch(e){
    toast('قطع اتصال ناموفق بود؛ شبکه را بررسی کنید.');
  }
  GCAL.busy=false;
  refreshGcalStatus();
}
async function syncGcalNow(){
  if(GCAL.busy)return;
  GCAL.busy=true;updateGcalRow();
  try{
    const {status,data}=await api('/calendar/sync-v5',{method:'POST',body:'{}'});
    toast(status===200?'برنامه‌ها با تقویم گوگل همگام شدند.'
      :'همگام‌سازی با گوگل ناموفق بود'+(data.error?' ('+data.error+')':'')+'.');
  }catch(e){
    toast('همگام‌سازی با گوگل ناموفق بود؛ شبکه را بررسی کنید.');
  }
  GCAL.busy=false;
  refreshGcalStatus();
}
function urlBase64ToUint8Array(base64String){
  const padding='='.repeat((4-base64String.length%4)%4);
  const base64=(base64String+padding).replace(/-/g,'+').replace(/_/g,'/');
  const raw=atob(base64);
  const out=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
  return out;
}
async function ensureServiceWorkerRegistration(){
  let reg=await navigator.serviceWorker.getRegistration();
  if(!reg)reg=await navigator.serviceWorker.register('/sw.js');
  return navigator.serviceWorker.ready;
}
async function registerPushSubscription(subscription){
  const {status,data}=await api('/api/v5/notifications/subscription',{
    method:'POST',
    body:JSON.stringify({subscription:subscription.toJSON?subscription.toJSON():subscription}),
  });
  return {status,data};
}
async function refreshNotificationStatus(){
  if(NOTIF.refreshing||!CURRENT_USER?.id)return;
  NOTIF.stale=false;
  if(!notificationsSupported()){NOTIF.status='unsupported';updateNotifRow();return;}
  NOTIF.refreshing=true;
  try{
    const {status,data}=await api('/api/v5/notifications/status');
    if(status!==200)throw new Error('status_'+status);
    NOTIF.serverConfigured=!!data.configured;
    if(!data.configured){NOTIF.status='unconfigured';return;}
    if(Notification.permission==='denied'){NOTIF.status='denied';return;}
    const reg=await navigator.serviceWorker.getRegistration();
    const sub=reg?await reg.pushManager.getSubscription():null;
    if(Notification.permission==='granted'&&sub){
      if(data.subscribed){NOTIF.status='enabled';}
      else{
        // Browser subscription exists but the server row is missing
        // (rotated endpoint, restored DB): re-register silently.
        const res=await registerPushSubscription(sub);
        NOTIF.status=res.status===200?'enabled':'permission';
      }
    }else{
      NOTIF.status='permission';
    }
  }catch(e){
    NOTIF.status='error';
  }finally{
    NOTIF.refreshing=false;
    updateNotifRow();
  }
}
async function enableNotifications(){
  if(NOTIF.busy)return;
  if(!notificationsSupported()){NOTIF.status='unsupported';updateNotifRow();return;}
  NOTIF.busy=true;updateNotifRow();
  try{
    // Permission request first, inside the click gesture (iOS requires it).
    const permission=await Notification.requestPermission();
    if(permission!=='granted'){
      NOTIF.status=permission==='denied'?'denied':'permission';
      toast(permission==='denied'
        ?'اجازهٔ اعلان رد شد؛ از تنظیمات مرورگر می‌توانید آن را فعال کنید.'
        :'برای فعال‌سازی، اجازهٔ اعلان لازم است.');
      return;
    }
    const keyRes=await api('/api/v5/notifications/key');
    if(keyRes.status===503){
      NOTIF.status='unconfigured';
      toast('اعلان روی سرور پیکربندی نشده است.');
      return;
    }
    if(keyRes.status!==200||!keyRes.data.publicKey)throw new Error('key_'+keyRes.status);
    const reg=await ensureServiceWorkerRegistration();
    let sub=await reg.pushManager.getSubscription();
    if(!sub){
      sub=await reg.pushManager.subscribe({
        userVisibleOnly:true,
        applicationServerKey:urlBase64ToUint8Array(keyRes.data.publicKey),
      });
    }
    const res=await registerPushSubscription(sub);
    if(res.status===503){
      NOTIF.status='unconfigured';
      toast('اعلان روی سرور پیکربندی نشده است.');
      return;
    }
    if(res.status!==200){
      // Do not leave an orphan browser subscription the server rejects.
      try{await sub.unsubscribe();}catch(e){}
      throw new Error('register_'+res.status);
    }
    NOTIF.status='enabled';
    toast('اعلان‌ها روی این دستگاه فعال شد.');
  }catch(e){
    NOTIF.status='error';
    toast('فعال‌سازی اعلان ناموفق بود؛ دوباره تلاش کنید.');
  }finally{
    NOTIF.busy=false;
    updateNotifRow();
  }
}
async function disableNotifications(){
  if(NOTIF.busy)return;
  NOTIF.busy=true;updateNotifRow();
  try{
    const reg=await navigator.serviceWorker.getRegistration();
    const sub=reg?await reg.pushManager.getSubscription():null;
    await api('/api/v5/notifications/subscription',{
      method:'DELETE',
      body:JSON.stringify({endpoint:sub?sub.endpoint:null}),
    });
    if(sub)await sub.unsubscribe();
    NOTIF.status='permission';
    toast('اعلان روی این دستگاه غیرفعال شد.');
  }catch(e){
    toast('غیرفعال کردن اعلان ناموفق بود؛ دوباره تلاش کنید.');
  }finally{
    NOTIF.busy=false;
    updateNotifRow();
  }
}
async function testNotification(){
  if(NOTIF.busy)return;
  NOTIF.busy=true;updateNotifRow();
  try{
    const {status}=await api('/api/v5/notifications/test',{method:'POST',body:'{}'});
    if(status===200)toast('اعلان آزمایشی ارسال شد.');
    else if(status===503){NOTIF.status='unconfigured';toast('اعلان روی سرور پیکربندی نشده است.');}
    else if(status===409||status===410){
      NOTIF.status='permission';
      toast('اشتراک اعلان این دستگاه معتبر نیست؛ اعلان را دوباره فعال کنید.');
    }
    else toast('ارسال اعلان آزمایشی ناموفق بود؛ دوباره تلاش کنید.');
  }catch(e){
    toast('ارسال اعلان آزمایشی ناموفق بود؛ اتصال را بررسی کنید.');
  }finally{
    NOTIF.busy=false;
    updateNotifRow();
  }
}
/* On sign-in, silently re-register an existing granted subscription
   (covers endpoint rotation the SW could not register, restored DBs).
   Never requests permission on its own. */
async function syncPushSubscription(){
  try{
    if(!CURRENT_USER?.id||!notificationsSupported())return;
    if(Notification.permission!=='granted')return;
    const reg=await navigator.serviceWorker.getRegistration();
    const sub=reg?await reg.pushManager.getSubscription():null;
    if(sub)await registerPushSubscription(sub);
    NOTIF.stale=true;
    if(ui.view==='settings')refreshNotificationStatus();
  }catch(e){/* next open retries */}
}
/* The sidebar status is hidden on mobile/tablet, so an error also goes to
   a fixed banner that is visible at every width until sync succeeds. */
function hasUnsyncedLocal(userId){
  const uid=userId||CURRENT_USER?.id;
  if(localChangeSeq>SERVER_SYNCED_SEQ)return true;
  if(PERSISTED_DIRTY)return true;
  if(hasPendingDeleted())return true;
  if(uid&&unappliedLocalDrafts(uid))return true;
  if(uid){
    const raw=lsGet(uid,'snapshot'),env=snapshotEnvelope(raw);
    if((raw!==LOCAL_RAW&&env?.dirty)||(!env&&lsGet(uid,'dirty')==='1'))return true;
  }
  return false;
}
function setSyncNotice(mode,title,msg,opts){
  const o=opts||{};
  const el=document.getElementById('syncStatus');
  if(el)el.textContent=o.statusText||(mode==='ok'?title:title+(msg?' — '+msg:''));
  const banner=document.getElementById('syncBanner');
  if(!banner)return;
  const titleEl=document.getElementById('syncBannerTitle');
  const msgEl=document.getElementById('syncBannerMsg');
  const retryEl=document.getElementById('syncRetry');
  const show=o.showBanner!==undefined?Boolean(o.showBanner):mode!=='ok';
  banner.dataset.mode=mode;
  banner.setAttribute('role',mode==='error'?'alert':'status');
  banner.setAttribute('aria-live',mode==='error'?'assertive':'polite');
  if(titleEl)titleEl.textContent=title||'';
  if(msgEl)msgEl.textContent=msg||'';
  if(retryEl){
    retryEl.hidden=!o.showRetry;
    retryEl.disabled=Boolean(o.retryBusy||SYNC_RETRY_BUSY);
  }
  banner.hidden=!show;
}
function renderSyncNotice(opts){
  const o=opts||{};
  const safe=!LOCAL_SAVE_FAILED&&!LOCAL_CACHE_CORRUPT&&!LOCAL_DRAFTS.length&&(LOCAL_SAFE_SEQ>=localChangeSeq);
  const synced=o.synced!==undefined?Boolean(o.synced):!hasUnsyncedLocal();
  const suffix=(LOCAL_SAVE_RETRY_FAILED&&!safe)?' تلاش دوباره ناموفق بود.':'';
  if(synced&&safe){
    setSyncNotice('ok','همگام شد','آخرین تغییرات روی این دستگاه و سرور ذخیره شد.',
      {showBanner:false,showRetry:false,statusText:'همگام شد ✓'});
  }else if(synced&&!safe){
    setSyncNotice('wait','روی سرور ذخیره شد',
      'نسخهٔ آفلاین به‌روز نیست. برای دسترسی بدون اینترنت، ذخیره روی دستگاه را دوباره امتحان کنید.'+suffix,
      {showBanner:true,showRetry:true,statusText:'روی سرور ذخیره شد — نسخهٔ آفلاین به‌روز نیست'});
  }else if(!synced&&safe){
    const onlinePending=lastSaveSilentPending&&(typeof navigator==='undefined'||navigator.onLine!==false)&&syncFailCount===0;
    setSyncNotice('wait','روی این دستگاه ذخیره شد',
      'با اتصال به اینترنت، تغییرات ارسال می‌شوند.',
      {showBanner:!onlinePending,showRetry:false,statusText:onlinePending?'در انتظار همگام‌سازی…':'روی این دستگاه ذخیره شد — در انتظار همگام‌سازی'});
  }else{
    setSyncNotice('error','ذخیرهٔ تغییرات کامل نشد',
      'این صفحه را نبندید و دوباره بارگذاری نکنید. فضای دستگاه را بررسی کنید یا به اینترنت وصل شوید.'+suffix,
      {showBanner:true,showRetry:true,statusText:'ذخیرهٔ تغییرات کامل نشد'});
  }
}
/* Compatibility helper for existing callers/tests: routes errors through
   the four approved states instead of overwriting local-save errors. */
function setSync(t,isError){
  if(LOCAL_SAVE_FAILED||LOCAL_CACHE_CORRUPT||LOCAL_DRAFTS.length){
    renderSyncNotice();
    return;
  }
  const el=document.getElementById('syncStatus');
  if(el)el.textContent=t;
  const banner=document.getElementById('syncBanner');
  if(banner){
    const titleEl=document.getElementById('syncBannerTitle');
    const msgEl=document.getElementById('syncBannerMsg');
    const retryEl=document.getElementById('syncRetry');
    if(isError){
      banner.dataset.mode='error';
      banner.setAttribute('role','alert');
      banner.setAttribute('aria-live','assertive');
      if(titleEl)titleEl.textContent=t;
      if(msgEl)msgEl.textContent='';
      if(retryEl)retryEl.hidden=true;
      banner.hidden=false;
    }else{
      banner.dataset.mode='ok';
      banner.setAttribute('role','status');
      banner.setAttribute('aria-live','polite');
      if(titleEl)titleEl.textContent='';
      if(msgEl)msgEl.textContent='';
      if(retryEl)retryEl.hidden=true;
      banner.hidden=true;
    }
  }
}
async function retrySaveOrSync(){
  if(SYNC_RETRY_BUSY)return;
  SYNC_RETRY_BUSY=true;
  LOCAL_RECOVERY_TRIES=0;
  const retryButton=document.getElementById('syncRetry');
  if(retryButton)retryButton.disabled=true;
  try{
    if(CURRENT_USER?.id&&(LOCAL_SAVE_FAILED||LOCAL_CACHE_CORRUPT||LOCAL_DRAFTS.length||LOCAL_SAFE_SEQ<localChangeSeq)){
      const res=await persistLocalSnapshot(CURRENT_USER.id,{
        dirty:hasUnsyncedLocal(),
        version:SYNC_VERSION>0?SYNC_VERSION:undefined,
        allowOverwriteCorrupt:false,
      });
      if(!res.ok){
        LOCAL_SAVE_RETRY_FAILED=true;
        renderSyncNotice();
        const rb=document.getElementById('syncRetry');
        if(rb&&!rb.hidden)rb.focus();
      }else{
        LOCAL_SAVE_RETRY_FAILED=false;
        renderSyncNotice();
      }
    }
    if(navigator.onLine&&CSRF&&CURRENT_USER?.id&&hasUnsyncedLocal()){
      await syncNow(true);
    }else if(CSRF&&CURRENT_USER?.id&&LOCAL_CACHE_CORRUPT){
      await loadState();
    }
  }finally{
    SYNC_RETRY_BUSY=false;
    const rb=document.getElementById('syncRetry');
    if(rb)rb.disabled=false;
  }
}
/* Repeated failure with an unchanged payload must not retry in a loop:
   after two consecutive failures auto-retry stops until the next local
   change (save() bumps localChangeSeq) or an explicit online retry. */
let syncFailCount=0;
let syncFailedSeq=-1;
let syncErrorToastAt=0;
let conflictWarnedVersion=0;
function noteSyncFailure(message,seq){
  syncFailCount+=1;
  syncFailedSeq=typeof seq==='number'?seq:localChangeSeq;
  setSync(message,true);
  const now=Date.now();
  if(now-syncErrorToastAt>30000){
    syncErrorToastAt=now;
    toast(message+' داده‌ها روی همین دستگاه حفظ شده‌اند.');
  }
}
function noteSyncSuccess(){
  syncFailCount=0;
  syncFailedSeq=-1;
}
/* Server warnings (Persian messages): dedupe within a session window and
   collapse into a single toast so a recurring warning cannot spam. */
const shownSyncWarnings=new Map();
function showSyncWarnings(warnings){
  if(!Array.isArray(warnings)||!warnings.length)return;
  const now=Date.now();
  const fresh=[];
  const seen=new Set();
  warnings.forEach(w=>{
    const msg=typeof w==='string'?w:(w&&w.message);
    if(!msg||seen.has(msg))return;
    seen.add(msg);
    const key=(w&&w.type?w.type:'')+':'+(w&&w.id?w.id:'')+':'+msg;
    if(now-(shownSyncWarnings.get(key)||0)<5*60*1000)return;
    shownSyncWarnings.set(key,now);
    fresh.push(msg);
  });
  if(shownSyncWarnings.size>100)shownSyncWarnings.clear();
  if(!fresh.length)return;
  const shown=fresh.slice(0,3);
  toast(shown.join(' ')+(fresh.length>shown.length?' و '+faNum(fresh.length-shown.length)+' مورد دیگر.':''));
}
function scheduleSync(){
  if(syncFailCount>=2&&localChangeSeq===syncFailedSeq){
    renderSyncNotice({synced:false});
    return;
  }
  if(!LOCAL_SAVE_FAILED&&!LOCAL_CACHE_CORRUPT){
    if(LOCAL_SAFE_SEQ>=localChangeSeq)renderSyncNotice({synced:false});
    else setSync('ذخیرهٔ محلی — در انتظار همگام‌سازی');
  }else{
    renderSyncNotice({synced:false});
  }
  clearTimeout(syncTimer);
  syncTimer=setTimeout(syncNow,700);
}
async function syncNow(force){
  if(!CSRF||!CURRENT_USER?.id)return;
  if(force){syncFailCount=0;syncFailedSeq=-1;}
  else if(syncFailCount>=2&&localChangeSeq===syncFailedSeq)return;
  if(syncing){clearTimeout(syncTimer);syncTimer=setTimeout(syncNow,350);return;}
  const lockUser=CURRENT_USER.id,lockEpoch=authEpoch;
  if(!navigator.locks?.request){noteLocalSaveFailure('blocked');return;}
  syncing=true;
  try{
    await navigator.locks.request(storagePrefix(lockUser)+':sync-lock',async()=>{
      if(lockEpoch!==authEpoch||CURRENT_USER?.id!==lockUser)return;
      await syncNowLocked(force);
    });
  }catch(e){
    if(lockEpoch===authEpoch){noteSyncFailure('همگام‌سازی ناموفق بود.');renderSyncNotice({synced:false});}
  }finally{if(lockEpoch===authEpoch)syncing=false;}
}
async function syncNowLocked(force){
  if(!CSRF||!CURRENT_USER?.id)return;
  const uid=CURRENT_USER.id,epoch=authEpoch;
  // Compact all same-account edits before checking the server; the sync lock
  // serializes network writers but never blocks the short local-save lock.
  let prepare=await snapshotLock(uid,()=>{
    if(!reconcileLocalSnapshot(uid))return {corrupt:true};
    if(!hasUnsyncedLocal(uid))return {idle:true};
    if((PERSISTED_DIRTY||hasLocalDrafts(uid))&&!snapshotAlreadyMatches(uid,true,SYNC_VERSION)){
      writeLocalSnapshot(uid,{dirty:true,version:SYNC_VERSION});
    }
    return {ready:true};
  });
  if(epoch!==authEpoch||CURRENT_USER?.id!==uid)return;
  if(prepare.corrupt&&LOCAL_CACHE_CORRUPT&&navigator.onLine){
    const badRaw=lsGet(uid,'snapshot');
    try{
      const {status,data}=await api('/api/v5/state');
      if(epoch!==authEpoch||CURRENT_USER?.id!==uid)return;
      if(status===200&&data?.state){
        prepare=await snapshotLock(uid,()=>{
          if(lsGet(uid,'snapshot')!==badRaw)return {ready:reconcileLocalSnapshot(uid)};
          // A dirty legacy mirror may contain edits absent from the corrupt
          // snapshot. Preserve the evidence rather than guess its base.
          if(lsGet(uid,'dirty')==='1')return {corrupt:true};
          const drafts=readLocalDrafts(uid);
          if(!drafts)return {corrupt:true};
          // Legacy fallback is for display only when the authoritative
          // snapshot is corrupt. A verified server projection plus explicitly
          // recorded local mutations is safe; never upload the fallback seed.
          DB=ensureShape(data.state);
          LOCAL_SERVER_BASE=localClone(DB);
          PENDING_DELETED=emptyDeleted();
          SYNC_VERSION=Number(data.version)||0;
          for(const d of drafts){
            DB=applyLocalDelta(DB,d.patch);
            PENDING_DELETED=applyDeletedDelta(PENDING_DELETED,d.before,d.after);
          }
          for(const k of Object.keys(PENDING_DELETED)){
            const gone=new Set(PENDING_DELETED[k]);
            if(Array.isArray(DB[k]))DB[k]=DB[k].filter(x=>!gone.has(x.id));
          }
          LOCAL_APPLIED=drafts.map(d=>d.id);
          const dirty=drafts.length>0;
          PERSISTED_DIRTY=dirty;
          if(dirty)localChangeSeq=Math.max(localChangeSeq,SERVER_SYNCED_SEQ+1);
          else SERVER_SYNCED_SEQ=localChangeSeq;
          const res=writeLocalSnapshot(uid,{dirty,version:SYNC_VERSION,allowOverwriteCorrupt:true});
          return dirty?{ready:res.atomicOk}:{idle:true};
        });
        refreshLocalView();
      }
    }catch(e){/* retain corrupt bytes and drafts until a verified recovery */}
  }
  if(prepare.corrupt||!prepare.ready){
    if(prepare.idle)renderSyncNotice();
    else renderSyncNotice({synced:false});
    return;
  }
  if(!LOCAL_SAVE_FAILED&&!LOCAL_CACHE_CORRUPT)setSync('در حال همگام‌سازی…');
  // Rebase only actual device edits on the latest server projection.
  // The final POST also checks baseVersion transactionally, closing the
  // GET -> POST race with another device or MCP writer.
  if(SYNC_VERSION>0){
    try{
      const chk=await api('/api/v5/state?since='+encodeURIComponent(SYNC_VERSION));
      if(epoch!==authEpoch||CURRENT_USER?.id!==uid)return;
      if(chk.status===200&&chk.data?.state&&Number(chk.data.version)>SYNC_VERSION){
        const rebase=await snapshotLock(uid,()=>{
          if(!reconcileLocalSnapshot(uid))return {blocked:true};
          if(Number(chk.data.version)<=SYNC_VERSION)return {ok:true};
          if(!LOCAL_SERVER_BASE)return {legacy:true};
          const remote=ensureShape(localClone(chk.data.state));
          const patch=localDelta(LOCAL_SERVER_BASE,DB);
          const conflicts=rebaseConflicts(LOCAL_SERVER_BASE,remote,patch);
          if(conflicts)return {conflicts};
          updateLocalRecord(DB,ensureShape(applyLocalDelta(remote,patch)));
          for(const k of Object.keys(PENDING_DELETED)){
            const gone=new Set(PENDING_DELETED[k]);
            if(Array.isArray(DB[k]))DB[k]=DB[k].filter(x=>!gone.has(x.id));
          }
          LOCAL_SERVER_BASE=remote;
          SYNC_VERSION=Number(chk.data.version);
          const persisted=writeLocalSnapshot(uid,{dirty:true,version:SYNC_VERSION});
          return {ok:persisted.atomicOk,blocked:!persisted.atomicOk};
        });
        if(epoch!==authEpoch||CURRENT_USER?.id!==uid)return;
        if(rebase.legacy||rebase.conflicts){
          const msg=rebase.legacy?'نسخهٔ محلی قدیمی است و مبنای ادغام ندارد؛ تغییرات محلی حفظ شد.':'تعارض همگام‌سازی: یک مورد هم روی سرور و هم روی دستگاه تغییر کرده است؛ تغییرات محلی حفظ شد.';
          noteSyncFailure(msg);
          // Do not send a conflicting full snapshot or falsely acknowledge it.
          return;
        }
        if(!rebase.ok)return;
        refreshLocalView();
      }
    }catch(e){/* offline: the guarded POST reports network failure */}
  }
  if(epoch!==authEpoch||CURRENT_USER?.id!==uid)return;
  const packet=await snapshotLock(uid,()=>{
    if(!reconcileLocalSnapshot(uid))return null;
    if(!hasUnsyncedLocal(uid))return null;
    // A save may have arrived while the version precheck was in flight.
    // Never rewrite an identical already-dirty snapshot: redundant writes
    // race with peer tabs whose localStorage commit may still be in flight.
    if(!snapshotAlreadyMatches(uid,true,SYNC_VERSION)){
      writeLocalSnapshot(uid,{dirty:true,version:SYNC_VERSION});
    }
    return {seq:localChangeSeq,deleted:cloneDeleted(PENDING_DELETED),
      state:localClone(DB),raw:LOCAL_RAW,version:SYNC_VERSION};
  });
  if(epoch!==authEpoch||CURRENT_USER?.id!==uid||!packet?.state)return;
  const sentEpoch=epoch;
  const sentUserId=uid;
  const sentSeq=packet.seq;
  const sentDeleted=packet.deleted;
  const sentState=normalizeSyncState(localClone(packet.state));
  const controller=typeof AbortController!=='undefined'?new AbortController():null;
  activeSyncAbort=controller;
  try{
    const {status,data}=await api('/api/v5/sync',{
      method:'POST',
      signal:controller?controller.signal:undefined,
      body:JSON.stringify({baseVersion:packet.version,requireBaseVersion:packet.version>0,state:sentState,deleted:sentDeleted}),
    });
    if(sentEpoch!==authEpoch||CURRENT_USER?.id!==sentUserId)return;
    if(status===200){
      noteSyncSuccess();
      /* Stale overwrite: the server accepted this device's old snapshot
         over newer changes and says what was lost. Toast it once, here:
         SYNC_VERSION advances to the response version below, so the
         next sync is no longer stale and this cannot loop. The same
         warning also rides in data.warnings for older clients; drop
         that copy so it is not shown twice. The response state adopted
         below is the fresh server state either way. */
      const staleMsg=staleOverwriteMessage(data);
      showSyncWarnings(staleMsg&&Array.isArray(data.warnings)
        ?data.warnings.filter(w=>!w||w.type!=='stale_overwrite')
        :data.warnings);
      if(staleMsg)toast(staleMsg);
      const ack=await snapshotLock(sentUserId,()=>{
        if(!reconcileLocalSnapshot(sentUserId))return {pending:true};
        const newer=!localEqual(packet.state,DB)||!localEqual(sentDeleted,PENDING_DELETED);
        const tail=localDelta(packet.state,DB);
        const pending=cloneDeleted(PENDING_DELETED);
        SYNC_VERSION=data.version||SYNC_VERSION;
        subtractDeleted(sentDeleted);
        if(data.state){
          const server=ensureShape(data.state);
          LOCAL_SERVER_BASE=localClone(server);
          updateLocalRecord(DB,newer?ensureShape(applyLocalDelta(server,tail)):server);
        }
        if(newer){
          // Sent deletion IDs are acknowledged; newly recorded ones remain.
          for(const k of Object.keys(PENDING_DELETED)){
            const old=new Set(sentDeleted[k]);
            PENDING_DELETED[k]=pending[k].filter(id=>!old.has(id));
          }
          PERSISTED_DIRTY=true;
          localChangeSeq=Math.max(localChangeSeq,sentSeq+1);
        }else{
          SERVER_SYNCED_SEQ=localChangeSeq;
          PERSISTED_DIRTY=false;
        }
        const res=writeLocalSnapshot(sentUserId,{dirty:newer,version:SYNC_VERSION,allowOverwriteCorrupt:Boolean(data.state)});
        return {pending:newer,ok:res.ok};
      });
      if(sentEpoch!==authEpoch||CURRENT_USER?.id!==sentUserId)return;
      renderSyncNotice({synced:!ack.pending&&!hasUnsyncedLocal(sentUserId)});
      refreshLocalView();
      if(ack.pending||hasUnsyncedLocal(sentUserId)){
        clearTimeout(syncTimer);
        syncTimer=setTimeout(syncNow,150);
      }
    }else if(status===409&&data?.error==='sync_base_conflict'){
      noteSyncFailure('نسخهٔ سرور تغییر کرد؛ تلاش برای ادغام دوباره.',sentSeq);
      if(syncFailCount<2){clearTimeout(syncTimer);syncTimer=setTimeout(syncNow,250);}
    }else if(status===429){
      const retrySec=Math.max(5,Math.min(120,Number(data?.retryAfter)||30));
      noteSyncFailure('درخواست‌های همگام‌سازی زیاد شده است؛ کمی صبر کنید و دوباره تلاش می‌شود.',sentSeq);
      renderSyncNotice({synced:false});
      clearTimeout(syncTimer);
      syncTimer=setTimeout(()=>syncNow(true),retrySec*1000);
    }else if(status===401){
      resetInMemorySession();
      setSync('نشست منقضی شده — دوباره وارد شوید',true);
      render();
      showAuth(true,true);
    }else{
      noteSyncFailure('همگام‌سازی ناموفق بود.',sentSeq);
      renderSyncNotice({synced:false});
    }
  }catch(e){
    if(sentEpoch===authEpoch&&e?.name!=='AbortError'){
      noteSyncFailure('آفلاین هستید؛ همگام‌سازی انجام نشد.',sentSeq);
      renderSyncNotice({synced:false});
    }
  }finally{
    if(activeSyncAbort===controller)activeSyncAbort=null;
  }
}
window.addEventListener('online',()=>{
  // Booted offline from cache: revalidate the session first (a 401 in
  // loadState drops to the auth screen); dirty/in-memory edits for the
  // same account are preserved and synced via loadState -> syncNow(true).
  if(OFFLINE_BOOT){loadState();return;}
  if(CURRENT_USER?.id&&hasUnsyncedLocal(CURRENT_USER.id))syncNow(true);
  else pullState();
});
window.addEventListener('storage',e=>{
  const uid=CURRENT_USER?.id;
  if(!uid||!e?.key)return;
  if(e.key!==storagePrefix(uid)+':snapshot'&&!e.key.startsWith(draftPrefix(uid)))return;
  if(e.key.startsWith(draftPrefix(uid))&&!e.newValue)return; // compaction cleanup
  const epoch=authEpoch;
  snapshotLock(uid,()=>{
    const before=localClone(DB);
    if(!reconcileLocalSnapshot(uid))return {ok:false};
    // Only compact outstanding mutations; never rewrite an already-persisted
    // snapshot with zero unapplied drafts.
    if(LOCAL_DRAFTS.length||unappliedLocalDrafts(uid)){
      writeLocalSnapshot(uid,{dirty:hasUnsyncedLocal(uid),version:SYNC_VERSION});
    }
    return {ok:true,changed:!localEqual(before,DB)};
  }).then(res=>{
    if(epoch!==authEpoch)return;
    renderSyncNotice();
    // Snapshot metadata or a repeated journal notification alone must not
    // replace the active navigation, focus or actionable task controls.
    if(res.changed)refreshLocalView();
    if(res.ok&&hasUnsyncedLocal(uid)&&navigator.onLine&&CSRF&&!syncing)scheduleSync();
  });
});
let pulling=false;
function acceptServerSnapshot(uid,data,expectedRaw,expectedSeq){
  return snapshotLock(uid,()=>{
    // A newer local snapshot or journal always wins over an older GET.
    if(lsGet(uid,'snapshot')!==expectedRaw||localChangeSeq!==expectedSeq||hasUnsyncedLocal(uid)){
      reconcileLocalSnapshot(uid);
      return {superseded:true};
    }
    updateLocalRecord(DB,ensureShape(data.state));
    SYNC_VERSION=data.version||SYNC_VERSION;
    PERSISTED_DIRTY=false;
    SERVER_SYNCED_SEQ=localChangeSeq;
    return writeLocalSnapshot(uid,{dirty:false,version:SYNC_VERSION,allowOverwriteCorrupt:true});
  });
}
async function pullState(){
  if(!CSRF||!CURRENT_USER?.id||syncing||pulling)return;
  if(document.visibilityState!=='visible')return;
  if(hasUnsyncedLocal(CURRENT_USER.id)||LOCAL_SAVE_FAILED)return;
  const dlg=document.getElementById('dialogWrap');
  if(dlg&&dlg.classList.contains('open'))return;
  const ae=document.activeElement;
  if(ae&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName))return;
  pulling=true;
  const myEpoch=authEpoch,myUser=CURRENT_USER.id,mySeq=localChangeSeq,myRaw=lsGet(myUser,'snapshot');
  try{
    const {status,data}=await api('/api/v5/state?since='+encodeURIComponent(SYNC_VERSION||0));
    if(myEpoch!==authEpoch||CURRENT_USER?.id!==myUser)return;
    if(status===401){resetInMemorySession();render();showAuth(true,true);return;}
    if(status===429){setSync('درخواست‌های همگام‌سازی زیاد شده است؛ کمی صبر کنید.',true);return;}
    if(status===200&&data.state&&!data.unchanged){
      if(localChangeSeq!==mySeq||hasUnsyncedLocal(myUser)||LOCAL_SAVE_FAILED)return;
      const pullRes=await acceptServerSnapshot(myUser,data,myRaw,mySeq);
      if(myEpoch!==authEpoch||CURRENT_USER?.id!==myUser||pullRes.superseded)return;
      if(!ui.room||!DB.workspaces.some(w=>w.id===ui.room))ui.room=(personalWs()||DB.workspaces[0]||{}).id;
      DB.workspaces.forEach(w=>{if(ui.calVisible[w.id]===undefined)ui.calVisible[w.id]=true;});
      roomMembersCache={wsId:null,list:null,loading:false,failed:false};
      if(pullRes.ok)LOCAL_CACHE_CORRUPT=false;
      renderSyncNotice({synced:true});
      render();
    }
  }catch(e){/* offline: next tick retries */}
  finally{pulling=false;}
}
// Live updates: one SSE stream per tab. The server pushes the new sync
// version after each committed change; we pull state once per change.
// A slow 60s check remains only as a safety net if the stream drops
// silently (proxy timeout, sleep/wake), plus focus/visibility pulls.
let eventSource=null;
let lastSseEventAt=0;
let sseWatchdog=null;
function startLiveUpdates(){
  if(eventSource||!CURRENT_USER?.id||typeof EventSource==='undefined')return;
  try{
    eventSource=new EventSource('/api/v5/events');
    lastSseEventAt=Date.now();
    const onEvent=e=>{
      lastSseEventAt=Date.now();
      try{
        const v=JSON.parse(e.data).version;
        if(v>SYNC_VERSION)pullState();
      }catch(err){}
    };
    eventSource.addEventListener('version',onEvent);
    eventSource.addEventListener('ping',onEvent);
    eventSource.onerror=()=>{/* watchdog below handles silent death */};
    if(!sseWatchdog){
      // If a proxy silently buffers/kills the stream, no event (not even
      // the 20s ping) arrives: pull once and force a fresh connection.
      sseWatchdog=setInterval(()=>{
        if(!CURRENT_USER?.id||document.visibilityState!=='visible')return;
        if(Date.now()-lastSseEventAt>45000){
          lastSseEventAt=Date.now();
          pullState();
          stopLiveUpdates();
          startLiveUpdates();
        }
      },15000);
    }
  }catch(e){eventSource=null;}
}
function stopLiveUpdates(){
  if(eventSource){try{eventSource.close();}catch(e){} eventSource=null;}
  if(sseWatchdog){clearInterval(sseWatchdog);sseWatchdog=null;}
}
setInterval(pullState,60000);
setInterval(rolloverCheck,30000);
/* Now/next bar must age with the clock, not only at midnight: re-render
   once a minute while Today is open and no dialog/typing would be lost. */
setInterval(()=>{
  const before=NOW_MIN;
  if(syncClock()){render();pullState();return;}
  if(NOW_MIN===before||ui.view!=='today')return;
  const dlg=document.getElementById('dialogWrap');
  if(dlg&&dlg.classList.contains('open'))return;
  const ae=document.activeElement;
  if(ae&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName))return;
  render();
},20000);
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible'){rolloverCheck();pullState();}
});
window.addEventListener('focus',()=>{rolloverCheck();pullState();});
function inviteLink(token){return location.origin+'/#invite='+encodeURIComponent(token);}
function joinLink(token){return location.origin+'/#join='+encodeURIComponent(token);}
function pairLink(code){return location.origin+'/#pair='+encodeURIComponent(code);}
function qrSvg(text){
  try{
    const qr=qrcode(0,'M');qr.addData(text);qr.make();
    return qr.createSvgTag({cellSize:5,margin:12,scalable:true});
  }catch(e){return '';}
}
async function copyText(text,btn){
  try{await navigator.clipboard.writeText(text);if(btn)btn.textContent='کپی شد ✓';}
  catch(e){toast('کپی خودکار ممکن نشد؛ متن را دستی انتخاب و کپی کنید.');}
}
document.addEventListener('click',e=>{
  const c=e.target.closest('[data-copy]');
  if(c)copyText(c.dataset.copy,c);
});
async function generateRecoveryCode(){
  if(!confirm('کد بازیابی تازه ساخته شود؟ اگر قبلاً کدی ساخته‌اید، کد قبلی باطل می‌شود و فقط کد تازه کار می‌کند.'))return;
  try{
    const {status,data}=await api('/auth/recovery-code',{method:'POST',body:'{}'});
    if(status>=300||!data.recoveryCode){toast('ساخت کد بازیابی ناموفق بود؛ دوباره تلاش کنید.');return;}
    const code=String(data.recoveryCode);
    if(CURRENT_USER)CURRENT_USER.hasRecoveryCode=true;
    openDialog(closeX+'<h2>کد بازیابی حساب</h2>'+
    '<p class="small muted">این کد فقط همین یک بار نمایش داده می‌شود و بعداً قابل مشاهده نیست. اگر همهٔ دستگاه‌ها را از دست بدهید، با همین کد دوباره وارد حساب‌تان می‌شوید.</p>'+
    '<div class="field" style="margin-top:14px"><label class="f" for="recoveryCodeOut">کد بازیابی شما</label>'+
    '<input type="text" id="recoveryCodeOut" readonly dir="ltr" value="'+esc(code)+'" onclick="this.select()" style="text-align:center;font-size:19px;letter-spacing:2px;font-weight:800"></div>'+
    '<div class="shared-notice">'+ic('alert','sm')+'<span>کد را همین حالا در جای امنی نگه دارید. هر کس این کد را داشته باشد می‌تواند وارد حساب شما شود؛ آن را با کسی به اشتراک نگذارید.</span></div>'+
    '<div class="dialog-actions"><button type="button" class="btn primary" data-copy="'+esc(code)+'">کپی کد بازیابی</button>'+
    '<button type="button" class="btn ghost" data-action="close-dialog">بستن</button></div>');
  }catch(e){
    toast('ساخت کد بازیابی ناموفق بود؛ اتصال را بررسی کنید.');
  }
}
async function refreshDevices(){
  if(!CURRENT_USER?.id||DEVICES.loading)return;
  const myId=CURRENT_USER.id,myEpoch=authEpoch;
  DEVICES.loading=true;
  try{
    const {status,data}=await api('/workspace/devices');
    if(myEpoch!==authEpoch||CURRENT_USER?.id!==myId)return;
    if(status===200){DEVICES.list=data.devices||[];DEVICES.failed=false;}
    else DEVICES.failed=true;
  }catch(e){
    if(myEpoch!==authEpoch)return;
    DEVICES.failed=true;
  }
  DEVICES.loading=false;
  DEVICES.stale=false;
  if(ui.view==='settings'&&document.activeElement?.id!=='settingsSearch')render();
  else syncSettingsChips();
}
async function showDevices(){
  const {status,data}=await api('/workspace/devices');
  if(status!==200){toast('دریافت دستگاه‌ها ناموفق بود.');return;}
  openDialog('<h2>دستگاه‌های متصل</h2>'+(data.devices||[]).map(d=>'<div class="set-row"><span class="grow"><b>'+esc(d.displayName)+'</b><br><span class="small muted">'+(d.status==='active'?'فعال':'لغوشده')+(d.isCurrent?' · دستگاه فعلی':'')+'</span></span>'+(d.isCurrent||d.status!=='active'?'':'<button type="button" class="btn danger-ghost sm" data-revoke-device="'+esc(d.id)+'" data-name="'+esc(d.displayName)+'">لغو دسترسی</button>')+'</div>').join('')+'<div class="dialog-actions"><button type="button" class="btn ghost" data-action="pair-device">جفت‌سازی دستگاه جدید</button><button type="button" class="btn primary" data-action="close-dialog">بستن</button></div>','dialog-wide');
}
async function createInvite(wsId){
  const shared=DB.workspaces.filter(w=>w.shared);
  const target=shared.find(w=>w.id===wsId)||shared[0];
  if(!target){toast('اول یک فضای کاری مشترک بسازید؛ دعوت عضو داخل همان فضا انجام می‌شود.');ui.view='workspace';render();return;}
  const {status,data}=await api('/workspace/invitations',{method:'POST',body:JSON.stringify({workspaceId:target.id})});
  if(status>=300){toast(status===403?'ساخت دعوت با مالک این فضاست.':'ساخت دعوت ناموفق بود؛ دوباره تلاش کنید.');return;}
  const link=inviteLink(data.token||'');
  openDialog('<h2>دعوت عضو به «'+esc(target.name)+'»</h2>'+
  '<p class="small muted">لینک دعوت را برای عضو بفرستید؛ با باز کردن آن مستقیم به فرم ورود می‌رسد و فقط نامش را وارد می‌کند. لینک و کد را فقط به عضو مورد اعتماد بدهید.</p>'+
  '<div class="field"><label class="f">لینک دعوت</label><input type="text" readonly dir="ltr" value="'+esc(link)+'" onclick="this.select()"></div>'+
  '<div class="field"><label class="f">کد دعوت (دستی)</label><input type="text" readonly dir="ltr" value="'+esc(data.token||'')+'" onclick="this.select()"></div>'+
  '<div class="dialog-actions"><button type="button" class="btn primary" data-copy="'+esc(link)+'">کپی لینک دعوت</button>'+
  '<button type="button" class="btn ghost" data-copy="'+esc(data.token||'')+'">کپی کد</button>'+
  '<button type="button" class="btn ghost" data-action="close-dialog">بستن</button></div>');
}
async function showInvitations(wsId){
  const room=wsById(wsId);
  const {status,data}=await api('/workspace/invitations?workspaceId='+encodeURIComponent(wsId));
  if(status!==200){toast('دریافت دعوت‌ها ناموفق بود؛ شاید مدیر این فضا نیستید.');return;}
  const list=data.invitations||[];
  openDialog(closeX+'<h2>دعوت‌های فعال «'+esc(room.name)+'»</h2>'+
  '<p class="small muted">هر دعوت یک‌بارمصرف است. دعوتی را که دیگر لازم نیست لغو کنید تا لینک و کدش بی‌اعتبار شود.</p>'+
  (list.length?list.map(inv=>'<div class="set-row"><span class="grow"><b>دعوت فعال</b><br><span class="small muted">ساخته‌شده: '+esc(new Date(inv.createdAt).toLocaleDateString('fa-IR-u-ca-persian'))+' · انقضا: '+esc(new Date(inv.expiresAt).toLocaleDateString('fa-IR-u-ca-persian'))+'</span></span>'+
    '<button type="button" class="btn danger-ghost sm" data-revoke-invite="'+esc(inv.id)+'" data-ws="'+esc(wsId)+'">لغو دعوت</button></div>').join('')
    :'<p class="small muted">دعوت فعالی وجود ندارد.</p>')+
  '<div class="dialog-actions"><button type="button" class="btn primary" data-action="close-dialog">بستن</button></div>');
}
/* ---- Site owner admin («دعوت به کارنما») ---- */
async function refreshSiteAdmin(){
  if(!CURRENT_USER?.isSiteOwner||SITE_ADMIN.loading)return;
  const myId=CURRENT_USER.id,myEpoch=authEpoch;
  SITE_ADMIN.loading=true;
  try{
    const [inv,usr,bak]=await Promise.all([api('/site/invitations'),api('/site/users'),api('/site/backup-status')]);
    // Account switched mid-fetch: resetInMemorySession already cleared
    // SITE_ADMIN (stale=true); do not touch its flags from here.
    if(myEpoch!==authEpoch||CURRENT_USER?.id!==myId)return;
    if(inv.status===200&&usr.status===200){
      SITE_ADMIN.invitations=inv.data.invitations||[];
      SITE_ADMIN.users=usr.data.users||[];
      SITE_ADMIN.backup=bak.status===200?(bak.data.backup||null):null;
      SITE_ADMIN.failed=false;
    }else SITE_ADMIN.failed=true;
  }catch(e){
    if(myEpoch!==authEpoch)return;
    SITE_ADMIN.failed=true;
  }
  SITE_ADMIN.loading=false;
  SITE_ADMIN.stale=false;
  if(ui.view==='settings')render();
}
async function createSiteInvite(){
  const {status,data}=await api('/site/invitations',{method:'POST',body:'{}'});
  if(status===429){toast('دعوت فعال زیادی دارید؛ اول چند دعوت را لغو کنید.');return;}
  if(status>=300||!data.token){toast('ساخت لینک دعوت ناموفق بود؛ دوباره تلاش کنید.');return;}
  const link=joinLink(data.token);
  SITE_ADMIN.stale=true;
  refreshSiteAdmin();
  openDialog(closeX+'<h2>دعوت به کارنما</h2>'+
  '<p class="small muted">لینک دعوت را برای شخص بفرستید؛ با باز کردن آن فقط نامش را وارد می‌کند و حساب مستقل خودش با فضای شخصی خودش ساخته می‌شود و به فضاهای کاری شما دسترسی نخواهد داشت. لینک یک‌بارمصرف است و ۷ روز اعتبار دارد؛ آن را فقط به شخص مورد اعتماد بدهید.</p>'+
  '<div class="field"><label class="f">لینک دعوت به کارنما</label><input type="text" readonly dir="ltr" value="'+esc(link)+'" onclick="this.select()"></div>'+
  '<div class="dialog-actions"><button type="button" class="btn primary" data-copy="'+esc(link)+'">کپی لینک دعوت</button>'+
  '<button type="button" class="btn ghost" data-action="close-dialog">بستن</button></div>');
}
async function revokeSiteInvite(id){
  const {status}=await api('/site/invitations/'+encodeURIComponent(id),{method:'DELETE'});
  if(status===200){toast('دعوت لغو شد.');SITE_ADMIN.stale=true;refreshSiteAdmin();}
  else toast('لغو دعوت ناموفق بود.');
}
async function issueSiteUserRecovery(id,name){
  if(!confirm('برای «'+name+'» کد بازیابی تازه صادر شود؟ کد قبلی‌اش (اگر داشته باشد) باطل می‌شود و کد تازه فقط یک بار اینجا نشان داده می‌شود تا خودتان به او برسانید.'))return;
  const {status,data}=await api('/site/users/'+encodeURIComponent(id)+'/recovery-code',{method:'POST',body:'{}'});
  if(status!==200||!data.recoveryCode){toast('صدور کد بازیابی ناموفق بود.');return;}
  openDialog('<h2>کد بازیابی «'+esc(name)+'»</h2>'+
    '<p class="small muted">این کد فقط همین یک بار نمایش داده می‌شود؛ آن را از راهی امن به خود کاربر برسانید. با این کد در صفحهٔ ورود، «بازیابی حساب» را می‌زند و دوباره وارد می‌شود.</p>'+
    '<div class="field" style="margin-top:14px"><label class="f" for="siteRecoveryOut">کد بازیابی</label>'+
    '<input type="text" id="siteRecoveryOut" readonly dir="ltr" value="'+esc(data.recoveryCode)+'" onclick="this.select()" style="text-align:center;font-size:19px;letter-spacing:2px;font-weight:800"></div>'+
    '<div class="dialog-actions"><button type="button" class="btn primary" data-copy="'+esc(data.recoveryCode)+'">کپی کد</button>'+
    '<button type="button" class="btn ghost" data-action="close-dialog">بستن</button></div>');
  SITE_ADMIN.stale=true;refreshSiteAdmin();
}
async function toggleSiteUser(id,disabled,name){
  if(disabled&&!confirm('حساب «'+name+'» غیرفعال شود؟ نشست‌ها و دستگاه‌هایش همان لحظه قطع می‌شوند و تا وقتی دوباره فعالش نکنید نمی‌تواند وارد شود؛ داده‌هایش حذف نمی‌شود. بعد از فعال‌سازی، برگشتش با کد بازیابی خودش است یا کدی که شما از همین بخش برایش صادر می‌کنید.'))return;
  const {status}=await api('/site/users/'+encodeURIComponent(id)+'/'+(disabled?'disable':'enable'),{method:'POST',body:'{}'});
  if(status===200){
    toast(disabled?'حساب «'+name+'» غیرفعال شد.':'حساب «'+name+'» فعال شد.');
    SITE_ADMIN.stale=true;refreshSiteAdmin();
  }else toast(disabled?'غیرفعال کردن حساب ناموفق بود.':'فعال کردن حساب ناموفق بود.');
}
function resetInMemorySession(){
  stopLiveUpdates();
  if(typeof dnStopVoice==='function')dnStopVoice(false);
  if(typeof dnUI==='object'&&dnUI)dnUI.syncedOnce=false;
  authEpoch+=1;
  clearTimeout(syncTimer);syncTimer=null;
  if(activeSyncAbort){try{activeSyncAbort.abort();}catch(e){} activeSyncAbort=null;}
  syncing=false;
  syncFailCount=0;
  syncFailedSeq=-1;
  roomMembersCache={wsId:null,list:null,loading:false,failed:false};
  CSRF=null;
  CURRENT_USER=null;
  SYNC_VERSION=0;
  localChangeSeq=0;
  LOCAL_SAVE_FAILED=false;
  LOCAL_SAVE_ERROR=null;
  LOCAL_CACHE_CORRUPT=false;
  LOCAL_SAFE_SEQ=0;
  SERVER_SYNCED_SEQ=0;
  PERSISTED_DIRTY=false;
  LOCAL_SAVE_RETRY_FAILED=false;
  SYNC_RETRY_BUSY=false;
  conflictWarnedVersion=0;
  resetLocalCoordination();
  DB=seed();
  PENDING_DELETED=emptyDeleted();
  const _sb=document.getElementById('syncBanner');
  if(_sb){_sb.hidden=true;}
  ui.detailId=null;ui.taskId=null;ui.view='today';ui.prevView='today';
  ui.closeWarnTaskId=null;ui.editingSubtaskId=null;ui.reportDraft='';ui.subtaskDraft='';ui.followUpDraft='';
  ui.room=null;ui.calVisible={};
  NOTIF.status='loading';NOTIF.stale=true;NOTIF.busy=false;
  GCAL.status='loading';GCAL.stale=true;GCAL.busy=false;GCAL.email=null;
  SITE_ADMIN.invitations=null;SITE_ADMIN.users=null;SITE_ADMIN.loading=false;SITE_ADMIN.failed=false;SITE_ADMIN.stale=true;
  DEVICES.list=null;DEVICES.loading=false;DEVICES.failed=false;DEVICES.stale=true;
  ui.settingsSection=null;ui.settingsQuery='';
  authDialogLocked=false;
  closeDialog(true);
}
async function doLogout(){
  // Stop version events before server-side logout can trigger a stale pull.
  stopLiveUpdates();
  const hadUser=CURRENT_USER?.id;
  // Preserve identity-scoped pending changes under hadUser's own key, then clear active memory.
  if(hadUser&&hasUnsyncedLocal(hadUser)){
    await persistLocalSnapshot(hadUser,{dirty:true});
  }
  try{await api('/workspace/logout',{method:'POST',body:'{}'});}catch(e){}
  clearSessionHint();
  resetInMemorySession();
  setSync('خارج شدید');
  render();
  showAuth(true,true);
}
let LANDING=null;
function landingParams(){
  if(LANDING)return LANDING;
  try{
    // Fragment first (never sent to server/logs); query kept only for
    // backward compatibility with previously shared links.
    const h=new URLSearchParams(location.hash.replace(/^#\/?/,''));
    const q=new URLSearchParams(location.search);
    LANDING={invite:h.get('invite')||q.get('invite')||'',join:h.get('join')||q.get('join')||'',pair:h.get('pair')||q.get('pair')||'',
      view:h.get('view')||q.get('view')||'',tab:h.get('tab')||q.get('tab')||'',
      gcal:q.get('gcal')||'',gcalReason:q.get('reason')||''};
  }catch(e){LANDING={invite:'',join:'',pair:'',view:'',tab:'',gcal:'',gcalReason:''};}
  // Clear token/code from the URL immediately, whatever the auth state.
  try{
    const hash=location.hash;
    // Keep only known non-secret navigation routes. Invite/pair tokens and
    // unexpected query parameters must still be stripped before any auth flow.
    const safeRoute=/^#\/(?:today|tasks(?:\/[a-zA-Z0-9_%:.-]+|\?tab=(?:mine|inbox|delegated))?|calendar(?:\?view=(?:day|week|month))?|habits|projects|spaces|workspaces|review|settings)?$/;
    const route=!LANDING.invite&&!LANDING.join&&!LANDING.pair&&safeRoute.test(hash)?hash:'';
    history.replaceState(null,'',location.pathname+route);
  }catch(e){}
  return LANDING;
}
function clearLandingParams(){
  LANDING={invite:'',join:'',pair:'',view:'',tab:'',gcal:'',gcalReason:''};
  try{history.replaceState(null,'',location.pathname);}catch(e){}
}
/* ================= full-page auth (login redesign) =================
   Replaces the locked modal over the empty app with a branded full-page
   entry. Security behavior is unchanged: fragment tokens were already
   cleared from the URL by landingParams(), the app behind stays covered
   (and inert) until authenticated, endpoints/rate limits/generic errors
   are the server's, exactly as before. */
/* == auth screen builders (pure, tested) == */
function authBrandHTML(){
  return '<aside class="auth-brand">'+
    '<div class="auth-brand-row"><img class="auth-mark" src="/logo-karnama.png" alt="لوگوی کارنما" width="52" height="52">'+
    '<span><span class="auth-wordmark">کارنما</span><span class="auth-tagline">کابین شخصی شما</span></span></div>'+
    '<p class="auth-lead">کارها، زمان و عادت‌ها؛<br><span class="lime">همه در یک کابین آرام.</span></p>'+
    '<p class="auth-sub">بدون رمز عبور و بدون حساب گوگل. هر دستگاه با کد خودش وصل می‌شود و برنامهٔ خصوصی شما همیشه خصوصی می‌ماند.</p>'+
    '<ul class="auth-cabin">'+
    '<li><span class="ci">'+ic('tasks')+'</span><span><b>کارها و پروژه‌ها</b><span>شخصی یا مشترک، با زیرکار و گزارش پیشرفت</span></span></li>'+
    '<li><span class="ci">'+ic('cal')+'</span><span><b>تقویم یکپارچهٔ کارها</b><span>روزتان را پیش از شروعش ببینید</span></span></li>'+
    '<li><span class="ci">'+ic('habit')+'</span><span><b>عادت‌ها و مرور هفتگی</b><span>پیشرفت آرام، بدون بازی و امتیاز</span></span></li>'+
    '</ul>'+
    '<p class="auth-foot">'+ic('shield','sm')+'داده‌های شما روی سرور خودتان می‌ماند.</p>'+
  '</aside>';
}
function authShellHTML(card,under){
  return '<div class="auth-entry">'+authBrandHTML()+
    '<main class="auth-col"><section class="auth-panel">'+card+
    (under?'<p class="auth-under">'+under+'</p>':'')+
    '</section></main></div>';
}
function authErrHTML(id){
  return '<p class="auth-err" id="'+id+'" role="alert"></p>';
}
function authEyeHTML(targetId,label){
  return '<button type="button" class="auth-eye" data-auth-eye="'+targetId+'" aria-label="نمایش '+label+'">'+ic('eye')+'</button>';
}
function authLoginHTML(){
  return authShellHTML(
  '<div class="auth-card"><h1>خوش برگشتید</h1>'+
  '<p class="lede">برای ورود به کارنما، یکی از دو کد را وارد کنید.</p>'+
  '<div class="auth-seg" role="tablist" aria-label="روش ورود">'+
    '<button type="button" role="tab" data-auth-method="pair" aria-selected="true">'+ic('phone','sm')+'کد جفت‌سازی</button>'+
    '<button type="button" role="tab" data-auth-method="invite" aria-selected="false">'+ic('link','sm')+'کد دعوت</button>'+
  '</div>'+
  '<form id="authForm" data-auth-kind="login-pair" novalidate>'+
    '<div class="field"><label for="authPairCode">کد جفت‌سازی</label>'+
    '<input class="auth-code" id="authPairCode" name="pairCode" type="text" dir="ltr" maxlength="17" placeholder="XXXX-XXXX-XXXX" autocomplete="one-time-code" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-describedby="authPairHint authPairErr">'+
    '<p class="auth-hint" id="authPairHint">کد ۱۲ نویسه‌ای را از دستگاه اصلی بگیرید: تنظیمات ← دستگاه‌ها ← جفت‌سازی دستگاه جدید. <span class="count" id="authPairCount"></span></p>'+
    authErrHTML('authPairErr')+'</div>'+
    '<button class="auth-btn-primary" type="submit" data-loading="در حال بررسی کد…">ورود به کارنما</button>'+
  '</form>'+
  '<form id="authFormInvite" data-auth-kind="login-invite" novalidate hidden>'+
    '<div class="field"><label for="authInviteName">نام نمایشی شما</label>'+
    '<input id="authInviteName" name="displayName" type="text" maxlength="60" autocomplete="name" placeholder="مثلاً: سارا محمدی" aria-describedby="authInviteNameErr">'+
    authErrHTML('authInviteNameErr')+'</div>'+
    '<div class="field"><label for="authInviteToken">کد دعوت</label>'+
    '<div class="auth-input-wrap has-eye"><input class="auth-token" id="authInviteToken" name="token" type="password" dir="ltr" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="کد دعوت را اینجا بچسبانید" aria-describedby="authInviteHint authInviteTokenErr">'+
    authEyeHTML('authInviteToken','کد دعوت')+'</div>'+
    '<p class="auth-hint" id="authInviteHint">اگر لینک دعوت دارید، همان لینک را باز کنید؛ دیگر نیازی به وارد کردن کد نیست.</p>'+
    authErrHTML('authInviteTokenErr')+'</div>'+
    '<button class="auth-btn-primary" type="submit" data-loading="در حال بررسی دعوت…">ورود به کارنما</button>'+
  '</form>'+
  '<div class="auth-or" aria-hidden="true">دستگاه‌تان را از دست داده‌اید؟</div>'+
  '<button type="button" class="auth-quiet" data-action="auth-recovery">'+ic('lock','sm')+'بازیابی حساب با کد بازیابی</button>'+
  '</div>',
  'کارنما رمز عبور ندارد؛ همین کد یک‌بارمصرف، این دستگاه را به حساب شما وصل می‌کند.');
}
function authInviteHTML(token){
  return authShellHTML(
  '<div class="auth-card"><h1>دعوت به فضای کاری</h1>'+
  '<p class="lede">فقط نام نمایشی‌تان را وارد کنید تا به این فضا بپیوندید.</p>'+
  '<div id="authInviteState"><p class="auth-checking"><span class="auth-spinner on-dark" aria-hidden="true"></span>در حال بررسی دعوت…</p>'+
  '<div class="auth-skel" aria-hidden="true"><i></i><i></i></div></div>'+
  '<form id="authForm" data-auth-kind="invite" novalidate hidden>'+
    '<input type="hidden" name="token" value="'+esc(token)+'">'+
    '<div class="field"><label for="authName">نام نمایشی شما</label>'+
    '<input id="authName" name="displayName" type="text" maxlength="60" autocomplete="name" placeholder="مثلاً: سارا محمدی" aria-describedby="authNameHint authNameErr">'+
    '<p class="auth-hint" id="authNameHint">همین نام را اعضای فضا روی کارها و گزارش‌ها می‌بینند.</p>'+
    authErrHTML('authNameErr')+'</div>'+
    '<button class="auth-btn-primary" type="submit" id="inviteSubmit" data-loading="در حال پیوستن…">پیوستن به فضا</button>'+
  '</form>'+
  '<ul class="auth-assure"><li>'+ic('lock','sm')+'<span>برنامه، یادداشت و فضای شخصی شما <b>هرگز برای اعضای فضا دیده نمی‌شود</b>.</span></li></ul>'+
  '</div>',
  'این لینک یک‌بارمصرف است و بعد از پیوستن شما دیگر کار نمی‌کند.');
}
function authJoinExistingHTML(token,userName){
  return authShellHTML(
  '<div class="auth-card"><h1>پیوستن به فضای کاری</h1>'+
  '<p class="lede">شما با حساب فعلی‌تان'+(userName?' («'+esc(userName)+'»)':'')+' وارد شده‌اید؛ با تأیید، همین حساب عضو این فضا می‌شود و حساب تازه‌ای ساخته نمی‌شود.</p>'+
  '<div id="authInviteState"><p class="auth-checking"><span class="auth-spinner on-dark" aria-hidden="true"></span>در حال بررسی دعوت…</p>'+
  '<div class="auth-skel" aria-hidden="true"><i></i><i></i></div></div>'+
  '<form id="authForm" data-auth-kind="join-existing" novalidate hidden>'+
    '<input type="hidden" name="token" value="'+esc(token)+'">'+
    authErrHTML('authJoinErr')+
    '<button class="auth-btn-primary" type="submit" data-loading="در حال پیوستن…">پیوستن به فضا</button>'+
  '</form>'+
  '<button type="button" class="auth-quiet" data-action="join-existing-cancel" style="margin-top:8px">انصراف و ورود به برنامه</button>'+
  '<ul class="auth-assure"><li>'+ic('lock','sm')+'<span>برنامه، یادداشت و فضای شخصی شما <b>هرگز برای اعضای فضا دیده نمی‌شود</b>.</span></li></ul>'+
  '</div>',
  'این لینک یک‌بارمصرف است و بعد از پیوستن شما دیگر کار نمی‌کند.');
}
function authJoinHTML(token){
  return authShellHTML(
  '<div class="auth-card"><h1>به کارنما دعوت شده‌اید</h1>'+
  '<p class="lede" id="authJoinLede">فقط نام نمایشی‌تان را وارد کنید.</p>'+
  '<div id="authJoinState"><p class="auth-checking"><span class="auth-spinner on-dark" aria-hidden="true"></span>در حال بررسی دعوت…</p>'+
  '<div class="auth-skel" aria-hidden="true"><i></i><i></i></div></div>'+
  '<form id="authForm" data-auth-kind="join" novalidate hidden>'+
    '<input type="hidden" name="joinToken" value="'+esc(token)+'">'+
    '<div class="field"><label for="authName">نام نمایشی شما</label>'+
    '<input id="authName" name="displayName" type="text" maxlength="60" autocomplete="name" placeholder="مثلاً: سارا محمدی" aria-describedby="authNameErr">'+
    authErrHTML('authNameErr')+'</div>'+
    '<button class="auth-btn-primary" type="submit" id="joinSubmit" data-loading="در حال ساخت حساب…">ساخت حساب و ورود</button>'+
  '</form>'+
  '<ul class="auth-assure">'+
  '<li>'+ic('check','sm')+'<span><b>بدون رمز عبور و بدون ایمیل</b>؛ همین دستگاه، کلید ورود شماست.</span></li>'+
  '<li>'+ic('lock','sm')+'<span>داده‌هایتان را <b>هیچ‌کس دیگری نمی‌بیند</b>، حتی دعوت‌کننده.</span></li>'+
  '</ul></div>',
  'بعد از ورود، از تنظیمات یک کد بازیابی بسازید تا اگر این دستگاه را از دست دادید، راه برگشت داشته باشید.');
}
function authPairHTML(code){
  return authShellHTML(
  '<div class="auth-card"><h1>افزودن این دستگاه</h1>'+
  '<p class="lede">این دستگاه به حساب کارنمأ شما اضافه می‌شود و از این پس بدون کد وارد می‌شوید.</p>'+
  '<div class="auth-who"><span class="avatar lime-a" aria-hidden="true">'+ic('phone')+'</span>'+
  '<span><b>این دستگاه</b><span class="sub">کد جفت‌سازی از لینک خوانده شد</span><br>'+
  '<span class="auth-chip"><span class="dot lime"></span>آمادهٔ اتصال</span></span></div>'+
  '<form id="authForm" data-auth-kind="pair" novalidate>'+
    '<input type="hidden" name="pairCode" value="'+esc(code)+'">'+
    authErrHTML('authPairErr')+
    '<button class="auth-btn-primary" type="submit" data-loading="در حال افزودن دستگاه…">افزودن این دستگاه</button>'+
  '</form>'+
  '<button type="button" class="auth-quiet" data-action="auth-cancel-landing" style="margin-top:8px">این من نیستم؛ انصراف</button>'+
  '<ul class="auth-assure"><li>'+ic('shield','sm')+'<span>فقط وقتی ادامه دهید که <b>خودتان</b> این کد را از دستگاه اصلی ساخته‌اید. هر وقت خواستید، از تنظیمات این دستگاه را قطع می‌کنید.</span></li></ul>'+
  '</div>',
  'کد جفت‌سازی یک‌بارمصرف است و چند دقیقه بیشتر اعتبار ندارد.');
}
function authRecoveryHTML(){
  return authShellHTML(
  '<div class="auth-card">'+
  '<button type="button" class="auth-back" data-action="auth-back">'+ic('chevR','sm')+'بازگشت به ورود</button>'+
  '<h1>بازیابی حساب</h1>'+
  '<p class="lede">کد بازیابی‌ای را که قبلاً از تنظیمات ساخته‌اید وارد کنید تا این دستگاه به حساب شما وصل شود.</p>'+
  '<form id="recoveryForm" data-auth-kind="recovery" novalidate>'+
    '<div class="field"><label for="authRecoveryCode">کد بازیابی</label>'+
    '<div class="auth-input-wrap has-eye"><input class="auth-code" id="authRecoveryCode" name="code" type="password" dir="ltr" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-describedby="authRecoveryHint authRecoveryErr">'+
    authEyeHTML('authRecoveryCode','کد بازیابی')+'</div>'+
    '<p class="auth-hint" id="authRecoveryHint">کد ۲۰ نویسه است و در پنج گروه چهارتایی نوشته می‌شود. خط تیره‌ها مهم نیستند؛ همان‌طور که ذخیره‌اش کرده‌اید بچسبانید.</p>'+
    authErrHTML('authRecoveryErr')+'</div>'+
    '<button class="auth-btn-primary" type="submit" data-loading="در حال بررسی کد…">بازیابی و ورود</button>'+
  '</form>'+
  '<ul class="auth-assure"><li>'+ic('key','sm')+'<span>بعد از ورود، از تنظیمات <b>کد بازیابی تازه</b> بسازید؛ ساخت کد تازه، کد قبلی را باطل می‌کند.</span></li></ul>'+
  '</div>',
  'کد بازیابی را با کسی به اشتراک نگذارید؛ هر کس آن را داشته باشد وارد حساب شما می‌شود.');
}
function authBootstrapHTML(){
  return authShellHTML(
  '<div class="auth-card"><h1>راه‌اندازی کارنما</h1>'+
  '<p class="lede">حساب مالک را بسازید. فقط فضای شخصی خصوصی شما ساخته می‌شود؛ فضای مشترک را هر وقت خواستید خودتان می‌سازید. رمز راه‌اندازی در فایل محیط سرور شما تعریف شده است.</p>'+
  '<form id="authForm" data-auth-kind="bootstrap" novalidate>'+
    '<div class="field"><label for="authName">نام شما</label>'+
    '<input id="authName" name="displayName" type="text" maxlength="60" autocomplete="name" placeholder="مثلاً: ابوالفضل" aria-describedby="authNameErr">'+
    authErrHTML('authNameErr')+'</div>'+
    '<div class="field"><label for="authBootstrapSecret">رمز راه‌اندازی</label>'+
    '<div class="auth-input-wrap has-eye"><input id="authBootstrapSecret" name="bootstrapSecret" type="password" dir="ltr" autocomplete="off" aria-describedby="authSecretErr">'+
    authEyeHTML('authBootstrapSecret','رمز راه‌اندازی')+'</div>'+
    authErrHTML('authSecretErr')+'</div>'+
    '<button class="auth-btn-primary" type="submit" data-loading="در حال ساخت حساب…">ساخت حساب مالک</button>'+
  '</form></div>',
  'این صفحه فقط یک بار، هنگام راه‌اندازی نخست، دیده می‌شود.');
}
/* == end auth screen builders == */
function mountAuth(html){
  authDialogLocked=true;
  const wrap=$('#authWrap');
  wrap.innerHTML=html;
  wrap.hidden=false;
  document.querySelector('.app')?.setAttribute('inert','');
  document.querySelector('.bottomnav')?.setAttribute('inert','');
  wireAuthCommon();
  const first=wrap.querySelector('form:not([hidden]) input:not([type=hidden])');
  if(first&&window.matchMedia('(min-width:861px)').matches)first.focus();
}
function unmountAuth(){
  authDialogLocked=false;
  const wrap=$('#authWrap');
  wrap.hidden=true;
  wrap.innerHTML='';
  document.querySelector('.app')?.removeAttribute('inert');
  document.querySelector('.bottomnav')?.removeAttribute('inert');
}
function setAuthFieldError(input,errId,msg){
  const err=document.getElementById(errId);
  if(!err)return !msg;
  if(msg){
    err.innerHTML=ic('alert','sm')+'<span></span>';
    err.querySelector('span').textContent=msg;
    err.classList.add('show');
    if(input)input.setAttribute('aria-invalid','true');
  }else{
    err.classList.remove('show');
    err.textContent='';
    if(input)input.removeAttribute('aria-invalid');
  }
  return !msg;
}
function setAuthLoading(form,loading){
  const btn=form.querySelector('[type="submit"]');
  form.querySelectorAll('input,button').forEach(el=>{el.disabled=loading;});
  if(!btn)return;
  if(loading){
    btn.dataset.label=btn.textContent;
    btn.setAttribute('aria-busy','true');
    btn.innerHTML='<span class="auth-spinner" aria-hidden="true"></span><span></span>';
    btn.querySelector('span:last-child').textContent=btn.dataset.loading||'در حال بررسی…';
  }else{
    btn.removeAttribute('aria-busy');
    if(btn.dataset.label)btn.textContent=btn.dataset.label;
  }
}
function wireAuthCommon(){
  const wrap=$('#authWrap');
  wrap.querySelectorAll('[data-auth-eye]').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const input=document.getElementById(btn.dataset.authEye);
      if(!input)return;
      const show=input.type==='password';
      input.type=show?'text':'password';
      btn.innerHTML=ic(show?'eyeOff':'eye');
      btn.setAttribute('aria-label',(show?'پنهان کردن ':'نمایش ')+
        (input.id==='authRecoveryCode'?'کد بازیابی':input.id==='authBootstrapSecret'?'رمز راه‌اندازی':'کد دعوت'));
      input.focus();
    });
  });
  wrap.querySelectorAll('[data-auth-method]').forEach(btn=>{
    btn.addEventListener('click',()=>{
      wrap.querySelectorAll('[data-auth-method]').forEach(x=>
        x.setAttribute('aria-selected',String(x===btn)));
      const pair=btn.dataset.authMethod==='pair';
      document.getElementById('authForm').hidden=!pair;
      document.getElementById('authFormInvite').hidden=pair;
      const f=document.getElementById(pair?'authPairCode':'authInviteName');
      if(f&&window.matchMedia('(min-width:861px)').matches)f.focus();
    });
  });
  const pair=document.getElementById('authPairCode');
  if(pair){
    pair.addEventListener('input',()=>{
      const raw=pair.value.replace(/[^0-9A-Za-z]/g,'').toUpperCase().slice(0,12);
      pair.value=raw.replace(/(.{4})(?=.)/g,'$1-');
      const count=document.getElementById('authPairCount');
      if(count){
        count.textContent=raw.length?'· '+faNum(raw.length)+' از '+faNum(12)+' نویسه':'';
        count.classList.toggle('ok',raw.length===12);
      }
      if(raw.length===12)setAuthFieldError(pair,'authPairErr','');
    });
  }
  wrap.querySelectorAll('input:not([type=hidden])').forEach(input=>{
    input.addEventListener('input',()=>{
      if(!input.value.trim())return;
      const errId=(input.getAttribute('aria-describedby')||'').split(' ')
        .find(id=>/Err$/.test(id));
      if(errId)setAuthFieldError(input,errId,'');
    });
  });
}
async function finishAuth(res){
  resetInMemorySession();
  CSRF=res.data.csrfToken||null;
  clearLandingParams();
  unmountAuth();
  closeDialog(true);
  await loadState();
}
function authNameValid(input,errId){
  const v=input.value.trim();
  if(!v)return setAuthFieldError(input,errId,'نام نمایشی‌تان را وارد کنید.');
  if(v.length<2)return setAuthFieldError(input,errId,'نام کمی کوتاه است؛ همان نامی را بنویسید که دیگران شما را با آن می‌شناسند.');
  return setAuthFieldError(input,errId,'');
}
function wireAuthForm(form,bootstrapped){
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const kind=form.dataset.authKind;
    const fd=new FormData(form);
    const landing=landingParams();
    // Client-side validation only mirrors the server's; the server stays
    // authoritative and its errors remain generic.
    if(kind==='login-pair'){
      const input=document.getElementById('authPairCode');
      const raw=input.value.replace(/[^0-9A-Za-z]/g,'');
      if(!raw){setAuthFieldError(input,'authPairErr','کد جفت‌سازی را وارد کنید.');input.focus();return;}
      if(raw.length<12){setAuthFieldError(input,'authPairErr','کد جفت‌سازی ۱۲ نویسه است؛ کاملش کنید.');input.focus();return;}
    }
    if(kind==='login-invite'){
      const name=document.getElementById('authInviteName');
      const token=document.getElementById('authInviteToken');
      if(!authNameValid(name,'authInviteNameErr')){name.focus();return;}
      if(!token.value.trim()){setAuthFieldError(token,'authInviteTokenErr','کد دعوت را وارد کنید.');token.focus();return;}
    }
    if(kind==='invite'||kind==='join'||kind==='bootstrap'){
      const name=document.getElementById('authName');
      if(!authNameValid(name,'authNameErr')){name.focus();return;}
    }
    if(kind==='bootstrap'){
      const secret=document.getElementById('authBootstrapSecret');
      if(!secret.value){setAuthFieldError(secret,'authSecretErr','رمز راه‌اندازی را وارد کنید.');secret.focus();return;}
    }
    if(kind==='recovery'){
      const code=document.getElementById('authRecoveryCode');
      if(!code.value.trim()){setAuthFieldError(code,'authRecoveryErr','کد بازیابی را وارد کنید.');code.focus();return;}
    }
    setAuthLoading(form,true);
    let res;
    try{
      if(kind==='bootstrap')res=await api('/workspace/bootstrap',{method:'POST',body:JSON.stringify({displayName:fd.get('displayName'),bootstrapSecret:fd.get('bootstrapSecret'),deviceName:navigator.userAgent.slice(0,60)})});
      else if(kind==='join')res=await api('/site/invitations/redeem',{method:'POST',body:JSON.stringify({token:String(fd.get('joinToken')||'').trim(),displayName:fd.get('displayName'),deviceName:navigator.userAgent.slice(0,60)})});
      else if(kind==='pair'||kind==='login-pair')res=await api('/workspace/devices/pair/redeem',{method:'POST',body:JSON.stringify({code:String(fd.get('pairCode')||'').replace(/[^0-9A-Za-z]/g,'').toUpperCase(),deviceName:navigator.userAgent.slice(0,60)})});
      else if(kind==='recovery')res=await api('/auth/recover',{method:'POST',body:JSON.stringify({code:String(fd.get('code')||'').trim(),deviceName:navigator.userAgent.slice(0,60)})});
      else if(kind==='join-existing')res=await api('/workspace/invitations/join',{method:'POST',body:JSON.stringify({token:String(fd.get('token')||'').trim()})});
      else res=await api('/workspace/invitations/redeem',{method:'POST',body:JSON.stringify({token:String(fd.get('token')||'').trim(),displayName:fd.get('displayName'),deviceName:navigator.userAgent.slice(0,60)})});
    }catch(err){
      setAuthLoading(form,false);
      const target={recovery:['authRecoveryCode','authRecoveryErr'],'login-pair':['authPairCode','authPairErr'],
        'login-invite':['authInviteToken','authInviteTokenErr'],pair:[null,'authPairErr'],
        invite:['authName','authNameErr'],join:['authName','authNameErr'],'join-existing':[null,'authJoinErr'],
        bootstrap:['authBootstrapSecret','authSecretErr']}[kind]||[null,'authNameErr'];
      setAuthFieldError(target[0]?document.getElementById(target[0]):null,target[1],
        'اتصال برقرار نشد؛ اینترنت را بررسی و دوباره تلاش کنید. چیزی که وارد کرده‌اید سر جایش می‌ماند.');
      return;
    }
    if(res.status>=300){
      setAuthLoading(form,false);
      const code=res.data&&res.data.error;
      const show=(inputId,errId,msg)=>{
        const input=inputId?document.getElementById(inputId):null;
        setAuthFieldError(input,errId,msg);
        if(input)input.focus();
      };
      if(code==='pairing_locked'||res.status===429&&kind!=='recovery')
        show(kind==='login-pair'?'authPairCode':null,'authPairErr','تلاش‌های ناموفق زیاد بوده است؛ چند دقیقه صبر کنید و دوباره تلاش کنید.');
      else if(kind==='recovery')
        show('authRecoveryCode','authRecoveryErr',res.status===429
          ?'تلاش‌های زیادی انجام شده است؛ چند دقیقه بعد دوباره تلاش کنید.'
          :code==='invalid_recovery_code'||res.status===400
            ?'کد بازیابی معتبر نیست؛ کد را بررسی کنید و دوباره وارد کنید.'
            :'بازیابی ناموفق بود؛ دوباره تلاش کنید.');
      else if(code==='already_bootstrapped')
        show('authBootstrapSecret','authSecretErr','حساب مالک قبلاً ساخته شده است؛ با کد دعوت یا کد جفت‌سازی دستگاه وارد شوید.');
      else if(code==='legacy_migration_required')
        show('authBootstrapSecret','authSecretErr','حساب قبلی در سرور وجود دارد و راه‌اندازی دوباره ممکن نیست؛ با مدیر سرور تماس بگیرید.');
      else if(kind==='join')
        show('authName','authNameErr','ساخت حساب ناموفق بود؛ این دعوت معتبر نیست یا منقضی شده است. از دعوت‌کننده لینک تازه بخواهید.');
      else if(kind==='join-existing'&&code==='already_member')
        show(null,'authJoinErr','شما هم‌اکنون عضو این فضا هستید؛ دعوت مصرف نشد. با «انصراف و ورود به برنامه» وارد شوید.');
      else if(kind==='join-existing')
        show(null,'authJoinErr','پیوستن ناموفق بود؛ این دعوت معتبر نیست یا منقضی شده است. از دعوت‌کننده لینک تازه بخواهید.');
      else if(kind==='invite')
        show('authName','authNameErr','پیوستن ناموفق بود؛ این دعوت معتبر نیست یا منقضی شده است. از دعوت‌کننده لینک تازه بخواهید.');
      else if(kind==='pair')
        show(null,'authPairErr','افزودن دستگاه ناموفق بود؛ کد جفت‌سازی منقضی شده است، از دستگاه اصلی کد تازه بگیرید.');
      else if(kind==='login-pair')
        show('authPairCode','authPairErr','ورود ناموفق بود؛ کد را بررسی کنید. کد جفت‌سازی یک‌بارمصرف است و زود منقضی می‌شود؛ از دستگاه اصلی کد تازه بگیرید.');
      else if(kind==='login-invite')
        show('authInviteToken','authInviteTokenErr','ورود ناموفق بود؛ کد دعوت را بررسی کنید، یا اگر لینک دعوت دارید همان لینک را باز کنید.');
      else
        show('authName','authNameErr','ورود ناموفق بود؛ کد یا رمز را بررسی کنید.');
      return;
    }
    if(kind==='join-existing'){
      const wsId=res.data&&res.data.workspaceId;
      const wsName=res.data&&res.data.workspaceName;
      clearLandingParams();unmountAuth();
      if(wsId){ui.view='workspace';ui.room=wsId;}
      await loadState();
      toast('به فضای «'+(wsName||'کاری')+'» پیوستید.');
      return;
    }
    await finishAuth(res);
  });
}
function showRecoveryForm(){
  mountAuth(authRecoveryHTML());
  wireAuthForm(document.getElementById('recoveryForm'),true);
}
function authInviteStateHTML(kind,status,data){
  if(status===200&&kind==='invite'&&data.workspaceName){
    return '<div class="auth-who"><span class="avatar" aria-hidden="true">'+esc(String(data.workspaceName).trim()[0]||'؟')+'</span>'+
      '<span><b>'+esc(data.workspaceName)+'</b>'+
      '<span class="sub">'+(data.inviterName?'دعوت از طرف '+esc(data.inviterName):'دعوت به فضای مشترک')+'</span><br>'+
      '<span class="auth-chip"><span class="dot"></span>فضای مشترک</span></span></div>';
  }
  if(status===200&&kind==='join'){
    return '<div class="auth-who"><span class="avatar lime-a" aria-hidden="true">'+ic('user')+'</span>'+
      '<span><b>حساب مستقل خودتان</b><span class="sub">با فضای شخصی خصوصی، جدا از همه</span><br>'+
      '<span class="auth-chip"><span class="dot lime"></span>دعوت به کارنما</span></span></div>';
  }
  const msg=status===429
    ?'تلاش‌های زیادی انجام شده است؛ چند دقیقه بعد دوباره لینک را باز کنید.'
    :'این لینک دعوت معتبر نیست یا منقضی و لغو شده است. از دعوت‌کننده لینک تازه بخواهید.';
  return '<div class="auth-alert" role="alert">'+ic('alert','sm')+'<span><b>این لینک دیگر کار نمی‌کند</b><br>'+msg+'</span></div>'+
    '<button type="button" class="auth-quiet" data-action="auth-cancel-landing" style="margin-top:8px">رفتن به صفحهٔ ورود</button>';
}
function showJoinExisting(token){
  mountAuth(authJoinExistingHTML(token,CURRENT_USER&&CURRENT_USER.displayName));
  wireAuthForm(document.getElementById('authForm'),true);
  api('/workspace/invitations/info',{method:'POST',body:JSON.stringify({token})})
    .then(({status,data})=>{
      const state=document.getElementById('authInviteState');
      const form=document.getElementById('authForm');
      if(!state||!form)return;
      state.innerHTML=authInviteStateHTML('invite',status,data||{});
      const back=state.querySelector('[data-action="auth-cancel-landing"]');
      if(back){back.dataset.action='join-existing-cancel';back.textContent='ورود به برنامه';}
      if(status===200&&data.workspaceName)form.hidden=false;
    })
    .catch(()=>{
      const state=document.getElementById('authInviteState');
      const form=document.getElementById('authForm');
      if(!state||!form)return;
      state.innerHTML='<div class="auth-who"><span class="avatar" aria-hidden="true">؟</span>'+
        '<span><b>فضای کاری</b><span class="sub">دعوت به فضای مشترک</span><br>'+
        '<span class="auth-chip"><span class="dot"></span>فضای مشترک</span></span></div>';
      form.hidden=false;
    });
}
function showAuth(bootstrapped,force){
  const landing=landingParams();
  if(bootstrapped&&landing.join){
    mountAuth(authJoinHTML(landing.join));
    wireAuthForm(document.getElementById('authForm'),bootstrapped);
    api('/site/invitations/info',{method:'POST',body:JSON.stringify({token:landing.join})})
      .then(({status,data})=>{
        const state=document.getElementById('authJoinState');
        const form=document.getElementById('authForm');
        if(!state||!form)return;
        state.innerHTML=authInviteStateHTML('join',status,data||{});
        if(status===200){
          const lede=document.getElementById('authJoinLede');
          if(lede&&data.inviterName)lede.textContent=data.inviterName+' شما را به کارنما دعوت کرده است. فقط نام نمایشی‌تان را وارد کنید.';
          form.hidden=false;
          const name=document.getElementById('authName');
          if(name&&window.matchMedia('(min-width:861px)').matches)name.focus();
        }
      })
      .catch(()=>{
        const state=document.getElementById('authJoinState');
        const form=document.getElementById('authForm');
        if(!state||!form)return;
        state.innerHTML=authInviteStateHTML('join',200,{});
        form.hidden=false;
      });
  }else if(bootstrapped&&landing.invite){
    mountAuth(authInviteHTML(landing.invite));
    wireAuthForm(document.getElementById('authForm'),bootstrapped);
    api('/workspace/invitations/info',{method:'POST',body:JSON.stringify({token:landing.invite})})
      .then(({status,data})=>{
        const state=document.getElementById('authInviteState');
        const form=document.getElementById('authForm');
        if(!state||!form)return;
        state.innerHTML=authInviteStateHTML('invite',status,data||{});
        if(status===200&&data.workspaceName){
          form.hidden=false;
          const name=document.getElementById('authName');
          if(name&&window.matchMedia('(min-width:861px)').matches)name.focus();
        }
      })
      .catch(()=>{
        const state=document.getElementById('authInviteState');
        const form=document.getElementById('authForm');
        if(!state||!form)return;
        state.innerHTML='<div class="auth-who"><span class="avatar" aria-hidden="true">؟</span>'+
          '<span><b>فضای کاری</b><span class="sub">دعوت به فضای مشترک</span><br>'+
          '<span class="auth-chip"><span class="dot"></span>فضای مشترک</span></span></div>';
        form.hidden=false;
      });
  }else if(bootstrapped&&landing.pair){
    mountAuth(authPairHTML(landing.pair));
    wireAuthForm(document.getElementById('authForm'),bootstrapped);
  }else if(bootstrapped){
    mountAuth(authLoginHTML());
    wireAuthForm(document.getElementById('authForm'),bootstrapped);
    wireAuthForm(document.getElementById('authFormInvite'),bootstrapped);
  }else{
    mountAuth(authBootstrapHTML());
    wireAuthForm(document.getElementById('authForm'),bootstrapped);
  }
}
/* Notification deep links: /#view=tasks&tab=inbox, /#view=today,
   /#view=habits, /#view=settings (see sw.js showV5Notification). */
function applyDeepLink(view,tab){
  if(view&&VIEWS[view])ui.view=view;
  if(tab==='inbox'){ui.view='tasks';ui.taskTab='inbox';}
  else if(tab==='mine'){ui.taskTab='mine';}
}
function applyLandingView(){
  const landing=landingParams();
  if(landing.view||landing.tab)applyDeepLink(landing.view,landing.tab);
  if(landing.gcal){
    // Return from the Google OAuth callback: land in Settings with the
    // real outcome, and force a fresh status read.
    ui.view='settings';
    ui.settingsSection='google';ui.settingsQuery='';
    GCAL.stale=true;
    const msg=landing.gcal==='connected'
      ?'تقویم گوگل متصل شد و برنامه‌ها در حال همگام‌سازی است.'
      :landing.gcal==='cancelled'
        ?'اتصال به گوگل لغو شد.'
        :'اتصال به گوگل ناموفق بود'+(landing.gcalReason?' ('+landing.gcalReason+')':'')+'.';
    queueMicrotask(()=>toast(msg));
  }
}
if('serviceWorker' in navigator&&navigator.serviceWorker.addEventListener){
  navigator.serviceWorker.addEventListener('message',e=>{
    const msg=e.data||{};
    if(msg.type==='karnama-navigate'){
      try{
        const hash=String(msg.url||'').split('#')[1]||'';
        const params=new URLSearchParams(hash.replace(/^\/?/,''));
        applyDeepLink(params.get('view'),params.get('tab'));
      }catch(err){}
      render();
      pullState();
    }else if(msg.type==='karnama-push'){
      pullState();
    }
  });
}
const TRASH_KIND_FA={tasks:'کار',blocks:'بلوک زمانی',habits:'عادت',projects:'پروژه',subtasks:'زیرکار',reports:'گزارش پیشرفت'};
async function showTrash(){
  openDialog('<h2>سطل بازیابی</h2><p class="small muted">در حال دریافت حذف‌شده‌ها…</p>','dialog-wide');
  try{
    const {status,data}=await api('/api/v5/trash');
    if(status!==200||!Array.isArray(data.items))throw new Error('trash failed');
    const items=data.items;
    openDialog('<h2>سطل بازیابی</h2>'+
      '<p class="small muted">موارد حذف‌شده تا '+faNum(data.retentionDays||30)+' روز اینجا می‌مانند و بعد برای همیشه پاک می‌شوند.</p>'+
      (items.length?'<div class="link-list">'+items.map(i=>{
        const d=new Date(i.deletedAt);
        const when=Number.isNaN(d.getTime())?'':d.toLocaleDateString('fa-IR-u-ca-persian');
        const sub=[TRASH_KIND_FA[i.kind]||i.kind,i.workspaceName,i.parentTitle?'در کار «'+i.parentTitle+'»':'',when?'حذف: '+when:''].filter(Boolean).join(' · ');
        return '<div class="set-row"><span class="grow"><b>'+esc(i.title)+'</b><br><span class="small muted">'+esc(sub)+'</span></span>'+
          (i.parentDeleted?'<span class="tiny muted">کار والد حذف شده است</span>'
            :'<button type="button" class="btn ghost sm" data-action="trash-restore" data-kind="'+esc(i.kind)+'" data-id="'+esc(i.id)+'">بازگردانی</button>')+
          '<button type="button" class="btn danger-ghost sm" data-action="trash-purge" data-kind="'+esc(i.kind)+'" data-id="'+esc(i.id)+'" data-title="'+esc(i.title)+'">حذف همیشگی</button></div>';
      }).join('')+'</div>'
      :'<p class="small muted">سطل بازیابی خالی است.</p>')+
      '<div class="dialog-actions"><button type="button" class="btn primary" data-action="close-dialog">بستن</button></div>');
  }catch(e){
    openDialog('<h2>سطل بازیابی</h2><p class="small muted">دریافت حذف‌شده‌ها ناموفق بود؛ اتصال را بررسی کنید.</p>'+
      '<div class="dialog-actions"><button type="button" class="btn primary" data-action="close-dialog">بستن</button></div>','dialog-wide');
  }
}
async function trashAction(action,kind,id,title){
  if(action==='purge'&&!confirm('«'+title+'» برای همیشه حذف شود؟ این کار برگشت‌پذیر نیست.'))return;
  try{
    const {status,data}=await api('/api/v5/trash/'+action,{method:'POST',body:JSON.stringify({kind:kind,id:id})});
    if(status!==200){
      toast(data&&data.error==='parent_deleted'?'اول کار والد را بازگردانی کنید.':'انجام نشد؛ دوباره تلاش کنید.');
      return;
    }
    toast(action==='restore'?'بازگردانی شد.':'برای همیشه حذف شد.');
    await loadState();
    showTrash();
  }catch(e){toast('اتصال برقرار نشد؛ دوباره تلاش کنید.');}
}
async function exportDataFile(){
  try{
    const {status,data}=await api('/api/v5/export');
    if(status!==200||!data||data.format!=='karnama-export')throw new Error('export failed');
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const aEl=document.createElement('a');aEl.href=url;
    aEl.download='karnama-export-'+dstr(0)+'.json';
    document.body.appendChild(aEl);aEl.click();aEl.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
    toast('فایل JSON داده‌ها دانلود شد.');
  }catch(e){toast('برون‌بری ناموفق بود؛ اتصال را بررسی و دوباره تلاش کنید.');}
}
async function importDataFile(file){
  let payload;
  try{payload=JSON.parse(await file.text());}
  catch(e){toast('فایل JSON معتبر نیست.');return;}
  if(!confirm('این فایل با داده‌های فعلی شما ادغام می‌شود؛ چیزی حذف یا بازنویسی نمی‌شود. ادامه می‌دهید؟'))return;
  try{
    const {status,data}=await api('/api/v5/import',{method:'POST',body:JSON.stringify(payload)});
    if(status!==200||!data||!data.report){toast('وارد کردن ناموفق بود؛ فایل را بررسی کنید.');return;}
    const r=data.report;
    const rows=[
      ['فضای مشترک تازه',r.workspaces],['تیم',r.teams],['پروژه',r.projects],
      ['کار',r.tasks],['زیرکار',r.subtasks],['گزارش پیشرفت',r.reports],
      ['بلوک زمانی',r.blocks],['عادت',r.habits],['ثبت روزانهٔ عادت',r.habitEntries],
    ].filter(x=>x[1]>0);
    const skipped=[];
    if(r.skipped?.teamMembers)skipped.push(faNum(r.skipped.teamMembers)+' عضو تیم (فقط خودتان به تیم‌های واردشده اضافه شدید)');
    if(r.skipped?.assignees)skipped.push(faNum(r.skipped.assignees)+' واگذاری به دیگران (کارها به خودتان برگشت)');
    if(r.skipped?.entities)skipped.push(faNum(r.skipped.entities)+' مورد ناقص');
    openDialog('<h2>گزارش ادغام داده‌ها</h2>'+
      '<p class="small muted">ادغام انجام شد؛ داده‌های قبلی شما دست‌نخورده ماند.</p>'+
      (rows.length?'<div class="link-list">'+rows.map(x=>'<div class="set-row"><span class="grow">'+x[0]+'</span><b>'+faNum(x[1])+'</b></div>').join('')+'</div>'
        :'<p class="small muted">مورد تازه‌ای وارد نشد.</p>')+
      (skipped.length?'<p class="small" style="margin-top:10px">ردشده‌ها: '+esc(skipped.join('؛ '))+'</p>':'')+
      '<div class="dialog-actions"><button type="button" class="btn primary" data-action="close-dialog">بستن</button></div>');
    await loadState();
  }catch(e){toast('وارد کردن ناموفق بود؛ اتصال را بررسی و دوباره تلاش کنید.');}
}
async function loadState(){
  const myEpoch=authEpoch;
  let st;
  try{
    st=await api('/workspace/status');
  }catch(e){
    // Network down at boot: if this device has a cached session + state,
    // open the app on the last synced copy with a clear offline banner
    // instead of trapping the user on the auth screen. Edits persist as
    // dirty and sync after reconnect revalidates the session.
    if(myEpoch!==authEpoch)return;
    const hint=cachedSessionHint();
    if(hint&&!landingParams().invite&&!landingParams().join&&!landingParams().pair){
      const keepOffline=String(CURRENT_USER?.id)===String(hint.id)&&(hasUnsyncedLocal(hint.id)||LOCAL_SAVE_FAILED);
      CURRENT_USER=hint;
      OFFLINE_BOOT=true;
      if(!keepOffline)loadUserCache(hint.id);
      const ai=document.getElementById('accountInfo');
      if(ai)ai.textContent=accountRoleLabel();
      if(!ui.room||!DB.workspaces.some(w=>w.id===ui.room))ui.room=(personalWs()||DB.workspaces[0]||{}).id;
      DB.workspaces.forEach(w=>{if(ui.calVisible[w.id]===undefined)ui.calVisible[w.id]=true;});
      unmountAuth();
      render();
      if(LOCAL_CACHE_CORRUPT||LOCAL_SAVE_FAILED)renderSyncNotice({synced:false});
      else setSync('آفلاین — نمایش آخرین نسخهٔ همگام‌شده',true);
      return;
    }
    showAuth(true);
    render();
    setSync('اتصال به سرور برقرار نشد؛ اینترنت را بررسی کنید.',true);
    return;
  }
  if(myEpoch!==authEpoch)return;
  OFFLINE_BOOT=false;
  if(st.data.csrfToken)CSRF=st.data.csrfToken;
  if(!st.data.authenticated||!st.data.user){
    // Server confirms no session: the cached hint must not resurrect it.
    clearSessionHint();
    resetInMemorySession();
    showAuth(st.data.bootstrapped);
    render();
    return;
  }
  const prevUserId=CURRENT_USER?.id;
  const sameUser=Boolean(prevUserId&&String(prevUserId)===String(st.data.user.id));
  const keepInMemory=sameUser&&(hasUnsyncedLocal(prevUserId)||LOCAL_SAVE_FAILED);
  if(prevUserId&&!sameUser){
    resetLocalCoordination();
    DB=seed();
    PENDING_DELETED=emptyDeleted();
    SYNC_VERSION=0;
    localChangeSeq=0;
    LOCAL_SAVE_FAILED=false;
    LOCAL_SAVE_ERROR=null;
    LOCAL_CACHE_CORRUPT=false;
    LOCAL_SAFE_SEQ=0;
    SERVER_SYNCED_SEQ=0;
    PERSISTED_DIRTY=false;
    LOCAL_SAVE_RETRY_FAILED=false;
    conflictWarnedVersion=0;
  }
  CURRENT_USER=st.data.user;
  rememberSessionHint(CURRENT_USER);
  startLiveUpdates();
  // Invite link opened while logged in: join with this account instead
  // of silently ignoring the link (or forcing a second account).
  if(landingParams().invite)showJoinExisting(landingParams().invite);
  else if(landingParams().join){
    clearLandingParams();
    queueMicrotask(()=>toast('شما وارد حساب‌تان هستید؛ لینک دعوت به کارنما برای ساخت حساب تازه است و مصرف نشد.'));
  }else if(landingParams().pair){
    clearLandingParams();
    queueMicrotask(()=>toast('شما وارد حساب‌تان هستید؛ لینک جفت‌سازی برای دستگاه تازه است و مصرف نشد. برای افزودن دستگاه از تنظیمات ← دستگاه‌ها اقدام کنید.'));
  }
  syncPushSubscription();
  if(!keepInMemory)loadUserCache(CURRENT_USER.id);
  const ai=document.getElementById('accountInfo');
  if(ai)ai.textContent=accountRoleLabel();
  if(keepInMemory||hasUnsyncedLocal(CURRENT_USER.id)){
    if(!ui.room||!DB.workspaces.some(w=>w.id===ui.room))ui.room=(personalWs()||DB.workspaces[0]||{}).id;
    DB.workspaces.forEach(w=>{if(ui.calVisible[w.id]===undefined)ui.calVisible[w.id]=true;});
    render();
    await syncNow(true);
    return;
  }
  const stateReqSeq=localChangeSeq,stateReqRaw=lsGet(CURRENT_USER.id,'snapshot');
  const {status,data}=await api('/api/v5/state');
  if(myEpoch!==authEpoch||CURRENT_USER?.id!==st.data.user.id)return;
  if(localChangeSeq!==stateReqSeq||hasUnsyncedLocal(CURRENT_USER.id)){
    if(!ui.room||!DB.workspaces.some(w=>w.id===ui.room))ui.room=(personalWs()||DB.workspaces[0]||{}).id;
    DB.workspaces.forEach(w=>{if(ui.calVisible[w.id]===undefined)ui.calVisible[w.id]=true;});
    render();
    await syncNow(true);
    return;
  }
  if(status===200&&data.state){
    const loadRes=await acceptServerSnapshot(CURRENT_USER.id,data,stateReqRaw,stateReqSeq);
    if(myEpoch!==authEpoch||CURRENT_USER?.id!==st.data.user.id)return;
    if(loadRes.superseded&&hasUnsyncedLocal(CURRENT_USER.id)){
      await syncNow(true);
      return;
    }
    if(loadRes.ok){
      LOCAL_CACHE_CORRUPT=false;
      renderSyncNotice({synced:true});
    }else{
      renderSyncNotice({synced:true});
    }
  }else{
    setSync('دریافت داده از سرور ناموفق — نسخهٔ محلی نمایش داده می‌شود',true);
  }
  if(!ui.room||!DB.workspaces.some(w=>w.id===ui.room))ui.room=(personalWs()||DB.workspaces[0]||{}).id;
  DB.workspaces.forEach(w=>{if(ui.calVisible[w.id]===undefined)ui.calVisible[w.id]=true;});
  render();
}
document.addEventListener('change',e=>{
  if(e.target.matches&&e.target.matches('[data-invite-ws]')){ui.inviteWs=e.target.value;return;}
  if(e.target.id==='importFile'&&e.target.files[0]){
    const file=e.target.files[0];
    e.target.value='';
    importDataFile(file);
  }
});
document.addEventListener('click',async e=>{
  const rev=e.target.closest('[data-revoke-device]');
  if(rev){
    if(!confirm('دسترسی «'+(rev.dataset.name||'این دستگاه')+'» لغو شود؟ آن دستگاه بلافاصله بیرون می‌افتد و برای برگشت باید دوباره جفت شود.'))return;
    await api('/workspace/devices/'+encodeURIComponent(rev.dataset.revokeDevice),{method:'DELETE'});
    DEVICES.stale=true;
    if(ui.view==='settings')refreshDevices();else showDevices();
    return;
  }
  const revInv=e.target.closest('[data-revoke-invite]');
  if(revInv){
    if(!confirm('این لینک دعوت لغو شود؟ دیگر کسی با آن وارد نمی‌شود.'))return;
    const {status}=await api('/workspace/invitations/'+encodeURIComponent(revInv.dataset.revokeInvite),{method:'DELETE'});
    if(status===200){toast('دعوت لغو شد.');showInvitations(revInv.dataset.ws);}
    else toast('لغو دعوت ناموفق بود.');
    return;
  }
  if(e.target.closest('[data-action="pair-device"]')){
    const {status,data}=await api('/workspace/devices/pair',{method:'POST',body:JSON.stringify({deviceName:'دستگاه جدید'})});
    if(status<300){
      const code=(data.pairing&&data.pairing.code)||'';
      const link=pairLink(code);
      openDialog('<h2>افزودن دستگاه جدید</h2>'+
      '<p class="small muted">با دوربین گوشی کد QR را اسکن کنید، یا کد را در دستگاه جدید وارد کنید. هر دو کوتاه‌عمرند و ساخت کد تازه، کد قبلی را باطل می‌کند.</p>'+
      '<div style="display:flex;justify-content:center;margin:14px 0"><div style="background:#fff;padding:10px;border-radius:14px;width:min(240px,70vw)">'+qrSvg(link)+'</div></div>'+
      '<div class="field"><label class="f">کد جفت‌سازی</label><input type="text" readonly dir="ltr" value="'+esc(code)+'" onclick="this.select()" style="text-align:center;font-size:20px;letter-spacing:3px;font-weight:800"></div>'+
      '<div class="field"><label class="f">لینک جفت‌سازی</label><input type="text" readonly dir="ltr" value="'+esc(link)+'" onclick="this.select()"></div>'+
      '<div class="dialog-actions"><button type="button" class="btn primary" data-copy="'+esc(link)+'">کپی لینک</button>'+
      '<button type="button" class="btn ghost" data-copy="'+esc(code)+'">کپی کد</button>'+
      '<button type="button" class="btn ghost" data-action="close-dialog">بستن</button></div>');
    }
  }
  const dnOpen=e.target.closest('[data-dn-open-date]');
  if(dnOpen){dnUI.date=dnOpen.dataset.dnOpenDate;go('report');return;}
  if(e.target.closest('[data-action="close-dialog"]'))closeDialog();
});

landingParams();
applyLandingView();
applyRouteFromLocation();
render();
loadState();
if('serviceWorker' in navigator){
  window.addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js').catch(()=>{});});
}
})();
