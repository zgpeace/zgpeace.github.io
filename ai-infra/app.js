// 打卡页与每日资料页共享同一份课程和编号解析逻辑。
'use strict';
const $=id=>document.getElementById(id);
const base='https://github.com/zgpeace/AgentToybox/', docs=base+'blob/main/AI-Infra/', tree=base+'tree/main/AI-Infra/';
const length=180, ms=86400000, epoch=Date.UTC(2026,11,14);
const pad=(n,k=2)=>String(n).padStart(k,'0'), code=n=>'D'+pad(n,3);
// 任务日期按 UTC 整日换算，避免夏令时造成一天不足或超过 24 小时。
// “今天”取设备的本地年月日，D001 对应起始日，日序号从 1 开始。
const day=n=>new Date(epoch+(n-1)*ms).toISOString().slice(0,10);
function local(){const d=new Date();return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')}
const idFor=s=>1+(Date.parse(s+'T00:00:00Z')-epoch)/ms;
const current=()=>Math.max(1,Math.min(length,idFor(local())));
const monthIndex=n=>{const s=day(n);return (+s.slice(0,4)-2026)*12+Number(s.slice(5,7))-12};
const labels=window.coursePhases;
// 逐行解析阶段文件。每条任务继承最近的周标题、主题和资料链接。
function parse(md,q){
 let w=0,name='',url='',items=[];
 for(const l of md.split(/\r?\n/)){
  const week=l.match(/^## W(\d+)/), ref=l.match(/^\*\*(.+?)\*\* · \[.*?\]\((.+)\)$/);
  if(week)w=Number(week[1]);
  if(ref){name=ref[1];url=ref[2].startsWith('../')?docs+ref[2].slice(3):ref[2]}
  // 每阶段最后两天归入验收组，用 0 区别于常规单元。
  if(l==='## 收尾'){name=labels[q-1]+' · 作品验收';url=docs+'plan/M'+q+'.md#收尾';w=0}
  const d=l.match(/^- \[.\] D(\d{3}) · (\d{4}-\d{2}-\d{2}) · (.+)$/);
  if(!d)continue;
  const n=+d[1];
  // 整阶段通过编号、日期、周次和资料链接校验后才能替换页面中的课程。
  if(n!==(q-1)*30+items.length+1||d[2]!==day(n)||!name||w!==(items.length>=28?0:(q-1)*4+1+Math.floor(items.length/7))||!url.startsWith('https://'))throw Error('plan');
  items.push({n,q,w,name,url,task:d[3]})
 }
 // 每阶段含四个七天单元和两个验收日。
 if(items.length!==30)throw Error('length');
 return items;
}
// 第 0 项占位，让 plan[1] 直接对应 D001。
const plan=[null,...window.infraPlan.flatMap((md,i)=>parse(md,i+1))];

// 资料页只读取课程，不初始化打卡表单、计时器或个人记录。
if (!$('sheet')) {
// 学习打卡页。先解析随页面发布的课程，再按阶段刷新。个人记录仅写入当前浏览器。
'use strict';
// 一年版保留整周，半年版按题筛选。source 中的 0 表示新题，不能继承旧打卡。
const oldWeeks=[1, 2, 3, 6, 4, 7, 8, 11, 66, 76, 75, 12, 13, 14, 15, 16, 23, 17, 18, 19, 20, 24, 25, 27, 30, 26, 67, 68, 70, 71, 53, 55, 56, 57, 62, 63, 69, 77, 78, 40, 41, 43, 49, 50, 51, 93, 94, 95, 96, 98, 84, 99];
const source=[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 36, 37, 38, 39, 43, 44, 45, 526, 527, 528, 529, 519, 520, 521, 0, 0, 99, 100, 101, 102, 103, 104, 105, 113, 114, 115, 116, 117, 118, 119, 127, 128, 129, 130, 131, 132, 133, 162, 163, 164, 165, 169, 170, 171, 0, 0, 183, 184, 185, 186, 187, 188, 189, 204, 205, 206, 207, 208, 209, 210, 218, 219, 220, 221, 222, 223, 224, 232, 233, 234, 235, 236, 237, 238, 0, 0, 274, 275, 276, 277, 278, 279, 280, 281, 282, 283, 284, 285, 286, 287, 295, 296, 297, 298, 299, 300, 301, 337, 338, 339, 340, 341, 342, 343, 0, 0, 344, 345, 346, 347, 348, 349, 350, 351, 352, 353, 354, 355, 356, 357, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 365, 366, 367, 368, 369, 0, 0, 379, 380, 381, 386, 387, 388, 389, 470, 471, 472, 435, 436, 437, 438, 582, 583, 584, 585, 687, 688, 689, 0, 0];
const version='infra180-v1',legacyKey='ai-infra.study.v1',annualKey='ai-infra.study.v2';
// 新记录独立保存，两个旧版本只读，允许分别备份。
const K='ai-infra.study.v3';
let selected=current(), month=monthIndex(selected), records={}, useStorage=true, notice,loaded=new Set(),attempted=new Set();
function warn(s){$('warning').hidden=false;$('warning').textContent=s}
function toast(s){clearTimeout(notice);$('toast').textContent=s;$('toast').hidden=false;notice=setTimeout(()=>$('toast').hidden=true,3300)}
// 校验实际打卡日期和耗时。旧记录缺失分钟数时保留 null，以区分未填和 0 分钟。
function validate(r){
 if(!r||!Number.isInteger(r.day)||r.day<1||r.day>length||typeof r.date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(r.date)||!isFinite(idFor(r.date))||day(idFor(r.date))!==r.date||r.date>local()||typeof r.note!=='string'||r.note.length>5000)throw Error('record');
 if(r.minutes!=null&&(!Number.isInteger(r.minutes)||r.minutes<0||r.minutes>1440))throw Error('time');
 return {plan:version,day:r.day,date:r.date,minutes:r.minutes??null,note:r.note};
}
// 同时支持网页导出的 JSON 数组、单条对象和命令行逐行追加的 JSONL。
function decode(s){
 let rows;
 try {let j=JSON.parse(s);rows=Array.isArray(j)?j:j.records??[j]}
 catch{rows=s.trim().split(/\r?\n/).filter(x=>x.trim()).map(x=>JSON.parse(x))}
 if(!Array.isArray(rows)||!rows.length||rows.length>1276)throw Error('file');
 const o={},seen=new Set(),priority={};
 for(const item of rows){
  let n=item.day;
  if(!Number.isInteger(n)||n<1||n>731)throw Error('day');
  // 两种旧版都先还原到最初的题号，再查找相同题目在新计划中的位置。
  if(item.plan!==version){
   if(item.plan==='infra365-v1'){
    if(n>365)throw Error('annual day');
    if(n===365)continue;
    n=(oldWeeks[Math.floor((n-1)/7)]-1)*7+(n-1)%7+1;
   }else if(item.plan!==undefined)throw Error('version');
   n=source.indexOf(n)+1;
   if(!n)continue;
  }
  // 同一版本内的重复记录视为异常。跨版本遇到同一题时优先保留新版记录。
  const id=(item.plan||'old')+':'+n;
  if(seen.has(id))throw Error('duplicate');
  seen.add(id);
  const r=validate({...item,day:n});
  const rank=item.plan===version?3:item.plan==='infra365-v1'?2:1;
  if(!o[n]||rank>priority[n]){o[n]=r;priority[n]=rank}
 }
 return o
}
// 仅首次读取时迁移旧进度。即使新进度为空，也不能再次恢复用户已经撤销的打卡。
function read(){
 try{const raw=localStorage.getItem(K);
  if(raw!=null){records=raw==='[]'?{}:decode(raw);return}
  const old=localStorage.getItem(annualKey)??localStorage.getItem(legacyKey);
  if(old){records=old==="[]"?{}:decode(old);localStorage.setItem(K,JSON.stringify(Object.values(records)));warn('已按原题迁移 '+Object.keys(records).length+' 条。旧记录可在记录管理中单独导出。')}}
 catch{useStorage=false;warn('浏览器存储不可用或旧记录无法读取。本次更改仅在当前页面有效，请及时导出备份。')}
}
read();
// 优先更新内存。浏览器存储失败时仍可在当前页导出备份。
function save(o){records=o;
 if(useStorage)try{if(Object.keys(o).length)localStorage.setItem(K,JSON.stringify(Object.values(o)));else localStorage.setItem(K,'[]')}
 catch{useStorage=false;warn('存储空间不足，请在关闭页面前导出备份。')}
 render()
}
// 其他标签页写入进度后关闭旧表单，避免过时的数据覆盖新记录。
window.addEventListener('storage',e=>{if(e.key===K&&useStorage){read();$('modal').close();render()}});
// 完成数按任务统计，连续天数按实际日期去重。今天还没打卡时从昨天开始回溯。
function stats(){
 const all=Object.values(records), dates=new Set(all.map(r=>r.date));let n=idFor(local()), streak=0;
 if(!dates.has(day(n)))n--;
 while(dates.has(day(n--)))streak++;
 const total=all.reduce((s,r)=>s+(r.minutes||0),0);
 return {count:all.length,streak,hours:Number((total/60).toFixed(2)),unknown:all.filter(r=>r.minutes==null).length}
}
// 根据当前选择同步任务、周列表、阶段进度和月历，避免跳转后显示旧状态。
function render(){
 if(window.renderLesson && $("workshop"))renderLesson(plan[selected]);
 const {n,q,w,name,task,url}=plan[selected],r=records[n],s=stats(), pct=s.count/length*100;
 $('day').textContent=code(n);$('stage').textContent='M'+q+' · '+(w===0?'收尾':'W'+pad(w,3));
 $('date').textContent=(day(n)===local()?'今天 · ':'')+day(n)+' · 周'+'日一二三四五六'[new Date(day(n)).getUTCDay()];
 $('subtitle').textContent=labels[q-1]+'  /  '+(w===0?'收尾':'第 '+w+' 单元');
 $('topic').textContent=task;$('task').textContent=labs[n].goal;// 资料入口随当天编号变化。共用文档只在资料页内作为延伸阅读。
 for(const id of ['ref','material']){
  $(id).href='materials.html#'+code(n);
  $(id).textContent=code(n)+(id==='ref'?' 图解与代码 ↗':' 独立学习页 ↗');
 }
 $('finish').textContent=r?'✓ 本日已有记录 · 编辑':'✓ 完成打卡';$('finish').classList.toggle('checked',!!r);
 $('evidence').hidden=!r;$('evidence').textContent=r?'按天保留历史记录，旧题记录不代表新版代码已完成。\n'+r.date+' · '+(r.minutes===null?'时长未记录':r.minutes+' 分钟')+(r.note?'\n'+r.note:''):'';
 $('prev').disabled=n<=1;$('next').disabled=n>=length;
 $('count').textContent=s.count;$('streak').textContent=s.streak;$('hours').textContent=s.hours;
 $('storage').textContent=(useStorage?'仅保存在当前浏览器 · 换设备前请导出':'本次仅在内存中 · 请导出')+(s.unknown?' · '+s.unknown+' 项无时长':'');
 $('fill').style.width=pct+'%';$('pct').textContent=Number(pct.toFixed(2))+'%';
 $('phase').textContent='M'+q+' 已完成 '+plan.slice(1).filter(i=>i.q===q&&records[i.n]).length+' / '+30;
 $('weekname').textContent=w===0?'验收任务':'第 '+w+' 单元任务';
 $('weeklink').href=docs+'plan/M'+q+'.md'+(w===0?'#收尾':'#w'+pad(w,3));
 const list=$('weeklist');list.replaceChildren();
 // 只显示同阶段同单元，避免六组验收日互相混入。
 for(let i=(q-1)*30+1;i<=q*30;i++){
  if(plan[i].w!==w)continue;
  const el=document.createElement('button');el.className='weekrow'+(records[i]?' ok':'')+(i===n?' focus':'');
  el.innerHTML='<span class="badge"></span><span><b></b><small></small></span><span></span><em>›</em>';
  el.firstChild.textContent=records[i]?'✓':'';el.querySelector('b').textContent=code(i);
  el.querySelector('small').textContent=day(i).slice(5);el.children[2].textContent=plan[i].task;
  el.onclick=()=>select(i,true);list.append(el)
 }
 calendar();$('origin').textContent=loaded.has(q)?'已读取 GitHub · M'+q:'内置计划 · M'+q;
}
// 月份偏移从 2026 年 12 月开始，跨年后仍连续计数。计划外的日期不可选。
function calendar(){
 const y=2026+Math.floor((month+11)/12),m=(month+11)%12;
 const grid=$('cal');grid.replaceChildren();$('month').textContent=y+' 年 '+(m+1)+' 月';
 $('pm').disabled=month<=0;$('nm').disabled=month>=monthIndex(length);
 for(const ch of '一二三四五六日'){const el=document.createElement('small');el.textContent=ch;grid.append(el)}
 const start=Date.UTC(y,m,1),offset=(new Date(start).getUTCDay()+6)%7;
 for(let j=0;j<offset;j++)grid.append(document.createElement('span'));
 let count=0,done=0;
 for(let i=1;i<=new Date(Date.UTC(y,m+1,0)).getUTCDate();i++){
  const n=(start-epoch)/ms+i,btn=document.createElement('button');btn.textContent=i;
  if(n<1||n>length)btn.disabled=true;
  else{count++;if(records[n]){done++;btn.classList.add('ok')}
   if(day(n)===local())btn.classList.add('now');
   if(n===selected)btn.classList.add('focus');
   btn.setAttribute('aria-label',day(n)+' '+code(n)+' '+plan[n].name+(records[n]?' 已完成':''));btn.onclick=()=>select(n,true)}
  grid.append(btn)
 }
 $('summary').textContent='本月任务 '+done+'/'+count;
}
// 每个阶段在本次打开期间最多请求一次。网络失败或课程版本不匹配时沿用内置快照。
async function refresh(q){
 if(attempted.has(q)||location.protocol==='file:')return;attempted.add(q);
 try{
  const res=await fetch('https://raw.githubusercontent.com/zgpeace/AgentToybox/main/AI-Infra/plan/M'+q+'.md',{credentials:'omit',referrerPolicy:'no-referrer'});
  if(!res.ok)throw Error('offline');
  const md=await res.text();if(!md.startsWith('# M'+q+' · '+labels[q-1]+'\n'))throw Error('revision');const items=parse(md,q);if(items.some(i=>i.task!==labs[i.n].title||i.name!==plan[i.n].name||i.url!==plan[i.n].url))throw Error("lesson revision");for(const item of items)plan[item.n]=item;
  // 请求返回时用户可能已经切换阶段，只有当前阶段仍匹配时才刷新界面。
  loaded.add(q);if(plan[selected].q===q)render()
 }catch{/* The embedded snapshot stays usable. */}
}
// 所有日期跳转共用这个入口，保证选中的任务与月历同步。
function select(n,detail=false,fromHash=false){
 if(!plan[n])return;
 selected=n;month=monthIndex(n);$('modal').close();render();refresh(plan[n].q);
 if(!fromHash)history.pushState(null,'','#'+code(n));
 if(detail && $('lesson')){
  $('lesson').focus({preventScroll:true});
  $('lesson').scrollIntoView({block:'start'});
 }else window.scrollTo({top:0,behavior:'instant'})
}
function popup(title,html){$('title').textContent=title;$('body').innerHTML=html;if(!$('modal').open)$('modal').showModal()}
$('close').onclick=()=>$('modal').close();
$('prev').onclick=()=>select(selected-1);$('next').onclick=()=>select(selected+1);$('today').onclick=()=>select(current());
$('pm').onclick=()=>{month--;calendar()};$('nm').onclick=()=>{month++;calendar()};
$('resume').onclick=()=>{const x=plan.slice(1).find(i=>!records[i.n]);if(x)select(x.n,true);else toast('180 项任务已完成！')};
// 每阶段固定 30 天，编号从 1 起算。
$('browse').onclick=()=>{
 popup('多 Agent 协作与安全','<p>180 天 · 每天 60 分钟。选择阶段查看单元与作品，或直接输入任务编号。D011 起为新版课程，原记录按编号保留。</p><form class="row" id="jump"><input aria-label="任务编号" id="jumpn" type="number" inputmode="numeric" min="1" max="180" required placeholder="1 – 180"><button class="pill">前往</button></form><div id="phases"></div>');
 $('jump').onsubmit=e=>{e.preventDefault();select(Number($('jumpn').value),true)};
 labels.forEach((title,i)=>{
  const group=labNode('details','phaseGroup'), begin=i*30+1, end=begin+29;
  const head=labNode('summary','');
  head.append(labNode('strong','','M'+(i+1)+'　'+title),labNode('small','',code(begin)+'–'+code(end)));
  group.append(head,labNode('p','',window.courseOutcomes[i]));
  for(let j=0;j<5;j++){
    const n=begin+j*7, last=Math.min(n+6,end), item=plan[n];
    const b=labNode('button','unitJump');
    b.type='button';
    b.append(labNode('small','',code(n)+'–'+code(last)),labNode('span','',j===4?'作品验收':item.name));
    if(n<=selected&&selected<=last)b.classList.add('inUnit');
    b.onclick=()=>select(n,true);group.append(b)
  }
  $('phases').append(group)
 })
};
// 编辑的是当前任务，实际打卡日期可以与计划日期不同。
$('finish').onclick=()=>{
 const n=selected,r=records[n];
 popup((r?'编辑记录':'完成打卡')+' · '+code(n),'<p id="caption"></p><form id="entry"><label>实际打卡日期<input id="when" type="date" required></label><label>实际分钟数（可修改）<input id="mins" type="number" inputmode="numeric" min="0" max="1440" required></label><label>今天的证据或疑问（选填）<textarea maxlength="5000" id="note" placeholder="写下函数、输入、测试结果和一次意外发现。"></textarea></label><button type="button" class="link" id="addLog">插入实验记录模板</button><br><small>只保存在当前浏览器，不会自动发到 GitHub。</small><div class="end"><button type="button" class="danger" id="undo">撤销打卡</button><button class="primary">保存记录</button></div></form>');
 $('caption').textContent=plan[n].task+' · '+labs[n].check;$('when').max=local();$('when').value=r?.date||local();$('mins').value=r?r.minutes??'':60;$('note').value=r?.note||'';
 $('addLog').onclick=()=>{
  const field=$('note'), d=labs[n];
  const template=code(n)+' · '+d.title+'\n环境与版本（模拟 / 实测）\n输入与预测\n实际输出与断言\n一个失败边界\n明天第一步';
  if(field.value.includes(template))return;
  const next=(field.value?field.value+'\n\n':'')+template;
  if(next.length>5000)return toast('当前笔记太长，请先导出备份。');
  field.value=next;field.focus()
 };
 $('undo').hidden=!r;$('undo').onclick=()=>{if(confirm('只移除 '+code(n)+' 这条打卡记录？')){let o={...records};delete o[n];save(o);$('modal').close();toast('已撤销 '+code(n))}};
 $('entry').onsubmit=e=>{e.preventDefault();const val=validate({day:n,date:$('when').value,minutes:Number($('mins').value),note:$('note').value.trim()});save({...records,[n]:val});$('modal').close();toast(code(n)+(useStorage?' 打卡已保存':' 仅保存在当前页面'))}
};
// JSON 方便整份备份，JSONL 每行一条，便于和命令行日志交换。
function download(cli){
 const rows=Object.values(records);if(!rows.length)return toast('还没有记录');
 const data=cli?rows.map(x=>JSON.stringify(x)).join('\n')+'\n':JSON.stringify(rows,null,2);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));a.download='ai-infra-'+local()+(cli?'.jsonl':'.json');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
// 记录管理允许单独导出迁移前的原始数据，包括新版未选入的题目。
$('sync').onclick=()=>{
 popup('记录管理','<p>记录保存在当前浏览器。换设备、清除网站数据或退出无痕模式前，请先导出。两台设备间没有自动同步。</p><div class="row"><button class="pill" id="json">导出 JSON</button><button class="pill" id="jsonl">导出 JSONL</button><button id="oldExport" class="pill" hidden>导出两年版</button><button id="annualExport" class="pill" hidden>导出一年版</button></div><div class="rule"></div><label>导入网页备份或 study.py 的 checkins.jsonl<input id="file" type="file" accept=".json,.jsonl,.txt"></label><p id="preview" role="status">半年版与旧版记录按原题匹配，未入选题跳过。已有记录优先。旧版脚本未记录分钟的项目不计时长。</p><div class="end"><button class="primary" disabled id="merge">导入新记录</button></div>');
 $('json').onclick=()=>download(false);$('jsonl').onclick=()=>download(true);
 const merge=$('merge'),input=$('file'),preview=$('preview');
 try{
 // 保留每一版的原始 JSON，未纳入半年主线的笔记也能取回。
 for(const [key,id,days] of [[legacyKey,'oldExport',731],[annualKey,'annualExport',365]]){
  const old=localStorage.getItem(key);
  if(!old)continue;
  $(id).hidden=false;
  $(id).onclick=()=>{
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([old],{type:'application/json'}));
   a.download='infra-'+days+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
  }
 }
 }catch{}
 merge.disabled=!Object.keys(records).length;$('json').disabled=$('jsonl').disabled=merge.disabled;merge.disabled=true;
 // 先预览再合并。异步读取结束后检查文件是否仍被选中，避免导入上一次的选择。
 input.onchange=async()=>{
  merge.disabled=true;const f=input.files[0];if(!f)return;
  try{if(f.size>20000000)throw Error();const o=decode(await f.text());if(f!==input.files[0])return;
  const added=Object.keys(o).filter(k=>!records[k]).length;
  preview.textContent='可新增 '+added+' 条，跳过已有 '+(Object.keys(o).length-added)+' 条。';merge.disabled=!added;
  // 已有记录在后展开，遇到同一任务时保留本机内容。
  merge.onclick=()=>{save({...o,...records});$('modal').close();toast('已合并 '+added+' 条记录')}
  }catch{preview.textContent='无法导入。请检查编号、实际日期、重复记录或文件格式。原记录未改动。'}
 }
};
// end 是截止时间戳（毫秒），left 是剩余秒数。暂停时保留剩余时间。
let end=0,left=3600,handle;
// 按当前时间重新计算倒计时，避免后台标签页降低定时器频率后产生累计误差。
function tick(){
 if(end)left=Math.max(0,Math.ceil((end-Date.now())/1000));
 if(!left){clearInterval(handle);end=0;left=3600;toast('一小时到了，请记录今天的收获。')}
 $('timer').textContent=(end?'Ⅱ ':left===3600?'▷ 计时 ':'▷ 继续 ')+pad(Math.floor(left/60))+':'+pad(left%60);
 $('mode').textContent=left===3600&&!end?'60 min':left>3000?'阅读':left>900?'动手实践':left>300?'验证':'记录';
}
$('timer').onclick=()=>{if(end){tick();end=0;clearInterval(handle)}else{end=Date.now()+left*1000;handle=setInterval(tick,500)}tick()};
// 学习资料和共建入口统一指向课程仓库，打卡数据不会随链接发送。
$('news').href=tree+'radar';$('git').href=tree;
for(const [name,href] of [['课件 · Agent 规模化生产力','/ai-decks/agent-productivity/'],['课件 · AI 安全风险与防御','/ai-decks/agent-security/'],['课件 · Agent Control Plane','/ai-decks/agent-control-plane/'],['课件 · AI 与 API 值班减负','/ai-decks/api-ops/'],['GitHub · 完整学习路线',tree],['项目 · 1、3、5 个 Agent 对照',docs+'PROJECT.md'],['选修 · GPU、分布式与强化学习',docs+'RESOURCES.md#选修'],['课程、论文与源码',docs+'RESOURCES.md'],['公开打卡与讨论',docs+'CHECKIN.md'],['推荐资源与认领专题',docs+'CONTRIBUTING.md']]){
 const a=document.createElement('a');a.textContent=name;a.href=href;a.target='_blank';a.rel='noopener';const arrow=document.createElement('span');arrow.textContent='↗';a.append(arrow);$('links').append(a)
}
render();refresh(plan[selected].q);


// 同一个编号也可重复点击。浏览器前进、后退和外部直达链接共用同一入口。
if($('lesson')){
 const openHash=()=>{
  const match=location.hash.match(/^#D(\d{3})$/i);
  if(match && plan[+match[1]])select(+match[1],true,true);
  else if(!location.hash)select(current(),false,true);
 };
 for(const id of ['day','task'])$(id).onclick=e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();select(selected,true,location.hash==='#'+code(selected));
 };
 $('logLesson').onclick=()=>$('finish').click();
 window.addEventListener('hashchange',openHash);
 if(location.hash)openHash();
}


}
