/* Shared Jalali date and 24-hour time dialogs for v5 and the legacy UI.
   Only confirmed values cross the boundary; storage stays ISO/HH:mm. */
(function(){
'use strict';
const q=(root,sel)=>root.querySelector(sel);
const digits=v=>String(v).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c));
const icon=(key)=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+({x:'<path d="m6 6 12 12M18 6 6 18"/>',prev:'<path d="m9 6 6 6-6 6"/>',next:'<path d="m15 6-6 6 6 6"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>'}[key]||'')+'</svg>';
let active=null;
function create(title,body,footer,trigger,onCommit,kind){
  if(active?.open)active.close();
  const dialog=document.createElement('dialog');dialog.className='kp-dialog'+(kind==='date'?' kp-date-dialog':'');dialog.id='karnama-picker';
  dialog.setAttribute('aria-labelledby','kp-title');dialog.dir='rtl';dialog.lang='fa';
  const selection='<h2 id="kp-title">'+esc(title)+'</h2><div class="kp-summary" aria-live="polite"></div><p class="kp-sub"></p>';
  const close='<button type="button" class="kp-close" aria-label="بستن">'+icon('x')+'</button>';
  const header=kind==='date'?'<div class="kp-head-row"><div class="kp-title-group">'+selection+'</div><button type="button" class="kp-manual-link" aria-expanded="false">ورود دستی</button>'+close+'</div>':'<div class="kp-head-row"><h2 id="kp-title">'+esc(title)+'</h2>'+close+'</div><div class="kp-summary" aria-live="polite"></div><p class="kp-sub"></p>';
  dialog.innerHTML='<header class="kp-head">'+header+'</header><div class="kp-scroll">'+body+'</div><footer class="kp-actions"><button type="button" class="kp-btn kp-ghost" data-kp-cancel>انصراف</button>'+footer+'</footer>';
  document.body.append(dialog);active=dialog;
  let committed=false;
  function finish(value,confirm){
    if(committed)return;committed=true;
    dialog.close();
    if(confirm)onCommit(value);
    if(trigger?.isConnected)trigger.focus();
  }
  q(dialog,'.kp-close').onclick=q(dialog,'[data-kp-cancel]').onclick=()=>finish(null,false);
  dialog.addEventListener('cancel',e=>{e.preventDefault();finish(null,false)});
  // Native focus containment/top layer; never let the parent sheet's Escape,
  // Tab trap or keyboard shortcuts intercept the child calendar.
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('close',()=>{dialog.remove();if(active===dialog)active=null;});
  dialog.showModal();
  return {dialog,finish};
}
function full(v){const p=jparts(v);return WD[wdIndex(v)]+'، '+fa(p.d)+' '+JM[p.m-1]+' '+fa(p.y)}
function openDate(options){
  const today=options.today||TODAY(), original=options.value||null;
  const fallback=options.minimum&&today<options.minimum?options.minimum:today;
  let draft=original,anchor=original||fallback,focusDate=anchor;
  let {y,m}=jparts(anchor);const current=jparts(today).y;
  const minY=Math.min(current-10,y),maxY=Math.max(current+25,y);
  const min=options.minimum||null,max=options.maximum||null;
  const allowed=v=>!!v&&(!min||v>=min)&&(!max||v<=max)&&jparts(v).y>=minY&&jparts(v).y<=maxY;
  const clear=options.clear!==false,empty=options.empty||'بدون تاریخ';
  const quick=options.quick==='end'?[[null,empty]]:options.quick==='none'?[]:
    [[today,'امروز'],[addDays(today,1),'فردا'],...(options.quick==='plan'?[[addDays(today,2),'پس‌فردا'],[addDays(today,7),'هفتهٔ بعد']]:[]),[addDays(weekStart(today),6),'آخر این هفته'],[addDays(weekStart(today),7),'شنبه آینده']];
  const headings=['ش','ی','د','س','چ','پ','ج'].map((s,i)=>'<th scope="col" abbr="'+WD[i]+'">'+s+'</th>').join('');
  const {dialog,finish}=create(options.title||'انتخاب تاریخ',
    '<div class="kp-calendar-view"><div class="kp-month-head"><button type="button" class="kp-nav" data-kp-month="-1" aria-label="ماه قبل">'+icon('prev')+'</button><div class="kp-jump"><select id="kp-month" aria-label="ماه">'+JM.map((n,i)=>'<option value="'+(i+1)+'">'+n+'</option>').join('')+'</select><select id="kp-year" aria-label="سال">'+kDateOptions(maxY-minY+1,minY,y)+'</select></div><button type="button" class="kp-nav" data-kp-month="1" aria-label="ماه بعد">'+icon('next')+'</button></div>'+
    '<table class="kp-cal" aria-label="تقویم شمسی"><thead><tr>'+headings+'</tr></thead><tbody></tbody></table>'+
    '<div class="kp-quick"></div></div><div class="kp-manual" hidden><label for="kp-manual-date">تاریخ شمسی را وارد کنید</label><input id="kp-manual-date" dir="ltr" inputmode="numeric" type="text" placeholder="۱۴۰۵/۱۰/۰۲" aria-label="تاریخ شمسی به شکل سال ماه روز"><button type="button" class="kp-btn kp-secondary" data-kp-manual>بررسی</button><div class="kp-error" aria-live="polite"></div></div>',
    (clear?'<button type="button" class="kp-btn kp-ghost" data-kp-clear>'+esc(empty)+'</button>':'')+'<button type="button" class="kp-btn kp-primary" data-kp-confirm>تأیید تاریخ</button>',options.trigger,options.onCommit,'date');
  const el=s=>q(dialog,s);
  function setView(v){const p=jparts(v);y=p.y;m=p.m;focusDate=v;}
  function select(v,move=true){if(v&&!allowed(v)||!v&&!clear)return;draft=v;if(v&&move)setView(v);draw();}
  function focus(v){const b=el('[data-kp-date="'+v+'"]');if(b&&!b.disabled)b.focus({preventScroll:true});else el('#kp-month').focus();}
  function draw(){
    const p=draft?jparts(draft):null;el('.kp-summary').textContent=p?fa(p.d)+' '+JM[p.m-1]+' '+fa(p.y):empty;
    el('.kp-sub').textContent=draft===today?'امروز':draft===addDays(today,-1)?'دیروز':draft===addDays(today,1)?'فردا':draft?'تاریخ انتخاب‌شده':'بدون تاریخ مشخص';
    el('#kp-month').value=m;el('#kp-year').value=y;
    el('[data-kp-month="-1"]').disabled=y===minY&&m===1;el('[data-kp-month="1"]').disabled=y===maxY&&m===12;
    el('.kp-quick').innerHTML=quick.map(([v,label])=>'<button type="button" class="kp-chip" data-kp-quick="'+(v||'')+'" aria-pressed="'+(draft===v)+'"'+(v&&!allowed(v)?' disabled':'')+'>'+label+'</button>').join('');
    el('.kp-quick').hidden=quick.length===0;el('.kp-quick').classList.toggle('kp-quick-six',quick.length>4);el('.kp-quick').classList.toggle('kp-quick-one',quick.length===1);
    const first=kDateISO(y,m,1),gridStart=addDays(first,-wdIndex(first)),rows=Math.ceil((wdIndex(first)+kDateDays(y,m))/7);
    if(focusDate<gridStart||focusDate>addDays(gridStart,rows*7-1))focusDate=first;
    if(!allowed(focusDate)){
      focusDate=Array.from({length:rows*7},(_,i)=>addDays(gridStart,i)).find(allowed)||first;
    }
    let html='';
    for(let w=0;w<rows;w++){
      html+='<tr>';
      for(let c=0;c<7;c++){
        const v=addDays(gridStart,w*7+c),p=jparts(v),selected=v===draft;
        html+='<td><button type="button" class="kp-day'+(p.m!==m?' kp-other':'')+(c===6?' kp-friday':'')+(v===today?' kp-today':'')+'" data-kp-date="'+v+'" tabindex="'+(v===focusDate?0:-1)+'" aria-label="'+esc(full(v)+(v===today?'، امروز':''))+'" aria-pressed="'+selected+'"'+(v===today?' aria-current="date"':'')+(allowed(v)?'':' disabled')+'><span>'+fa(p.d)+'</span></button></td>';
      }
      html+='</tr>';
    }
    el('tbody').innerHTML=html;
    el('[data-kp-confirm]').disabled=draft?!allowed(draft):!clear;
    el('[data-kp-confirm]').textContent=draft?'تأیید تاریخ':(options.quick==='end'?'تأیید بدون پایان':'تأیید بدون تاریخ');
  }
  function move(delta){let mo=m+delta,yr=y;if(mo<1){mo=12;yr--}if(mo>12){mo=1;yr++}if(yr<minY||yr>maxY)return;y=yr;m=mo;focusDate=kDateISO(y,m,1);draw();}
  el('#kp-month').onchange=()=>{m=+el('#kp-month').value;focusDate=kDateISO(y,m,1);draw()};
  el('#kp-year').onchange=()=>{y=+el('#kp-year').value;focusDate=kDateISO(y,m,1);draw()};
  el('[data-kp-month="-1"]').onclick=()=>move(-1);el('[data-kp-month="1"]').onclick=()=>move(1);
  el('tbody').addEventListener('click',e=>{const b=e.target.closest('[data-kp-date]');if(!b||b.disabled)return;select(b.dataset.kpDate);focus(b.dataset.kpDate)});
  el('tbody').addEventListener('keydown',e=>{const b=e.target.closest('[data-kp-date]');if(!b)return;const v=b.dataset.kpDate,delta={ArrowLeft:1,ArrowRight:-1,ArrowDown:7,ArrowUp:-7,Home:-wdIndex(v),End:6-wdIndex(v)}[e.key];if(delta==null)return;e.preventDefault();const n=addDays(v,delta);if(!allowed(n))return;setView(n);draw();focus(n)});
  el('.kp-quick').addEventListener('click',e=>{const b=e.target.closest('[data-kp-quick]');if(!b||b.disabled)return;const v=b.dataset.kpQuick||null;select(v);if(v)focus(v);else el('[data-kp-confirm]').focus()});
  if(clear)el('[data-kp-clear]').onclick=()=>{select(null,false);el('[data-kp-confirm]').focus()};
  el('[data-kp-confirm]').onclick=()=>{if(draft?allowed(draft):clear)finish(draft,true)};
  function manualMode(on){el('.kp-manual').hidden=!on;el('.kp-calendar-view').hidden=on;const button=el('.kp-manual-link');button.textContent=on?'نمای تقویم':'ورود دستی';button.setAttribute('aria-expanded',String(on));}
  el('.kp-manual-link').onclick=()=>{const on=el('.kp-manual').hidden;manualMode(on);if(on){if(draft){const p=jparts(draft);el('#kp-manual-date').value=fa(p.y+'/'+String(p.m).padStart(2,'0')+'/'+String(p.d).padStart(2,'0'))}el('#kp-manual-date').focus()}else focus(focusDate)};
  function manual(){const raw=digits(el('#kp-manual-date').value.trim()),v=raw.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/)||raw.match(/^(\d{4})(\d{2})(\d{2})$/);const err=el('.kp-error');
    if(!v){err.textContent='تاریخ را به صورت سال/ماه/روز یا هشت رقم وارد کنید.';return}
    const yr=+v[1],mo=+v[2],day=+v[3];
    if(yr<minY||yr>maxY||mo<1||mo>12||day<1||day>kDateDays(yr,mo)){err.textContent='این تاریخ شمسی معتبر نیست.';return}
    const selected=kDateISO(yr,mo,day);if(!allowed(selected)){err.textContent='این تاریخ در بازهٔ مجاز نیست.';return}
    err.textContent='';select(selected);manualMode(false);focus(selected);
  }
  el('[data-kp-manual]').onclick=manual;el('#kp-manual-date').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();manual()}};
  draw();focus(focusDate);
}
function openTime(options){
  const clear=options.clear!==false;
  const {dialog,finish}=create(options.title||'ساعت یادآور',
    '<div class="kp-clock"><div class="kp-time-unit"><label for="kp-hour">ساعت</label><button type="button" data-kp-step="h" data-kp-delta="1" aria-label="ساعت بیشتر">⌃</button><input id="kp-hour" inputmode="numeric" maxlength="2"><button type="button" data-kp-step="h" data-kp-delta="-1" aria-label="ساعت کمتر">⌄</button></div><span class="kp-colon">:</span><div class="kp-time-unit"><label for="kp-minute">دقیقه</label><button type="button" data-kp-step="m" data-kp-delta="5" aria-label="دقیقه بیشتر">⌃</button><input id="kp-minute" inputmode="numeric" maxlength="2"><button type="button" data-kp-step="m" data-kp-delta="-5" aria-label="دقیقه کمتر">⌄</button></div></div><div class="kp-time-quick">'+['09:00','12:00','15:00','18:00'].map(v=>'<button type="button" class="kp-chip" data-kp-time="'+v+'">'+fa(v)+'</button>').join('')+'</div><p class="kp-error" aria-live="polite"></p>',
    (clear?'<button type="button" class="kp-btn kp-ghost" data-kp-clear>بدون ساعت</button>':'')+'<button type="button" class="kp-btn kp-primary" data-kp-confirm>تأیید ساعت</button>',options.trigger,options.onCommit);
  const el=s=>q(dialog,s);el('.kp-summary').hidden=true;el('.kp-sub').textContent='قالب ۲۴ ساعته'+(clear?'؛ ساعت اختیاری':'');
  function show(h,m){el('#kp-hour').value=fa(String(h).padStart(2,'0'));el('#kp-minute').value=fa(String(m).padStart(2,'0'));el('.kp-error').textContent=''}
  function read(){const h=digits(el('#kp-hour').value),m=digits(el('#kp-minute').value);return /^\d{1,2}$/.test(h)&&/^\d{1,2}$/.test(m)&&+h<24&&+m<60?{h:+h,m:+m}:null}
  const initial=digits(options.value||'09:00').match(/^(\d{1,2}):(\d{2})$/);show(initial?+initial[1]:9,initial?+initial[2]:0);
  dialog.querySelectorAll('[data-kp-step]').forEach(b=>b.onclick=()=>{const v=read()||{h:9,m:0},key=b.dataset.kpStep,lim=key==='h'?24:60;v[key]=(v[key]+Number(b.dataset.kpDelta)+lim)%lim;show(v.h,v.m)});
  dialog.querySelectorAll('[data-kp-time]').forEach(b=>b.onclick=()=>{const [h,m]=b.dataset.kpTime.split(':').map(Number);show(h,m)});
  if(clear)el('[data-kp-clear]').onclick=()=>finish(null,true);
  el('[data-kp-confirm]').onclick=()=>{const v=read();if(!v){el('.kp-error').textContent='ساعت باید بین ۰۰ تا ۲۳ و دقیقه بین ۰۰ تا ۵۹ باشد.';return}finish(String(v.h).padStart(2,'0')+':'+String(v.m).padStart(2,'0'),true)};
}
// Keep the canonical value on the original field for FormData and legacy handlers.
window.kClock=function(id,label,mode='optional'){
  const field=document.getElementById(id);
  const optional=mode==='optional', end=mode==='end';
  const box=document.createElement('span');
  box.className='kc-box';
  box.innerHTML='<span class="kc-pair" dir="ltr"><input type="text" inputmode="numeric" maxlength="2" placeholder="ــ"><span>:</span><input type="text" inputmode="numeric" maxlength="2" placeholder="ــ"></span>'+
    (optional?'<button type="button" class="kc-clear">بدون ساعت</button>':'')+
    '<small role="status"></small>';
  field.after(box);
  const inputs=[...box.querySelectorAll('input')], status=box.querySelector('small');
  status.id=id+'-message';
  const fa=s=>s.replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[+d]);
  const parts=digits(field.value).split(':');
  function sync(){
    const [h,m]=inputs.map(i=>digits(i.value));
    const empty=optional&&!h&&!m;
    const valid=empty||(/^\d{1,2}$/.test(h)&&/^\d{1,2}$/.test(m)&&+m<60&&(+h<24||(end&&+h===24&&+m===0)));
    const message=valid?'':end?'پایان تا ۲۴:۰۰ مجاز است.':'ساعت ۰۰ تا ۲۳ و دقیقه ۰۰ تا ۵۹';
    status.textContent=message;
    inputs.forEach(i=>{i.setCustomValidity(message);i.setAttribute('aria-invalid',String(!valid))});
    if(valid){
      const value=empty?'':h.padStart(2,'0')+':'+m.padStart(2,'0');
      if(field.value!==value){
        field.value=value;
        field.dispatchEvent(new Event('change',{bubbles:true}));
      }
    }
    return valid;
  }
  inputs.forEach((input,i)=>{
    input.id=id+(i?'-minute':'-hour');
    input.setAttribute('aria-label',label+(i?'، دقیقه':'، ساعت'));
    input.setAttribute('aria-describedby',status.id);
    input.required=!optional;
    input.value=fa(parts[i]||'');
    input.onfocus=()=>input.select();
    input.oninput=()=>{input.value=fa(digits(input.value));sync()};
    input.onblur=()=>{
      if(/^\d$/.test(digits(input.value)))input.value='۰'+input.value;
      sync();
    };
  });
  if(optional)box.querySelector('button').onclick=()=>{inputs.forEach(i=>i.value='');sync();inputs[0].focus()};
  field.clockValid=()=>sync()||inputs[0].reportValidity();
  sync();
  return {inputs,minutes:()=>inputs.some(i=>!i.validity.valid)?NaN:+digits(inputs[0].value)*60+ +digits(inputs[1].value)};
};
window.kOpenDate=openDate;window.kOpenTime=openTime;
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-kp-field]');if(!b||b.disabled)return;
  const field=document.getElementById(b.dataset.kpField);if(!field)return;
  openDate({value:field.value,title:b.dataset.kpTitle,clear:b.dataset.kpClear==='true',empty:b.dataset.kpEmpty,quick:b.dataset.kpQuick||undefined,minimum:b.dataset.kpMin||null,trigger:b,onCommit:v=>{if(!field.isConnected)return;kSetDateField(field.id,v);field.dispatchEvent(new Event('change',{bubbles:true}))}});
});
})();
