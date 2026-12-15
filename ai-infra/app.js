// 学习打卡页。先解析随页面发布的课程，再按季度刷新。个人记录仅写入当前浏览器。
'use strict';
const $=id=>document.getElementById(id);
const base='https://github.com/zgpeace/AgentToybox/', docs=base+'blob/main/AI-Infra/', tree=base+'tree/main/AI-Infra/';
// oldWeeks 的下标是新周次减 1，值是原周次。与 study.py 的 WEEKS 保持一致。
const oldWeeks=[1, 2, 3, 6, 4, 7, 8, 11, 66, 76, 75, 12, 13, 14, 15, 16, 23, 17, 18, 19, 20, 24, 25, 27, 30, 26, 67, 68, 70, 71, 53, 55, 56, 57, 62, 63, 69, 77, 78, 40, 41, 43, 49, 50, 51, 93, 94, 95, 96, 98, 84, 99],version='infra365-v1',legacyKey='ai-infra.study.v1';
// K 保存一年版进度，legacyKey 保留旧版备份，两者分开以免迁移时改写原记录。
const K='ai-infra.study.v2', length=365, ms=86400000, epoch=Date.UTC(2026,11,14);
const pad=(n,k=2)=>String(n).padStart(k,'0'), code=n=>'D'+pad(n,3);
// 任务日期按 UTC 整日换算，避免夏令时造成一天不足或超过 24 小时。
// “今天”取设备的本地年月日，D001 对应起始日，日序号从 1 开始。
const day=n=>new Date(epoch+(n-1)*ms).toISOString().slice(0,10);
function local(){const d=new Date();return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')}
const idFor=s=>1+(Date.parse(s+'T00:00:00Z')-epoch)/ms;
const current=()=>Math.max(1,Math.min(length,idFor(local())));
const monthIndex=n=>{const s=day(n);return (+s.slice(0,4)-2026)*12+Number(s.slice(5,7))-12};
const labels=['推理压测、质量与成本', '推理引擎与 GPU 性能', '部署、监控与故障恢复', '分布式训练、GRPO 与综合项目'];
// 逐行解析季度文件。每条任务继承最近的周标题、主题和资料链接。
function parse(md,q){
 let w=0,name='',url='',items=[];
 for(const l of md.split(/\r?\n/)){
  const week=l.match(/^## W(\d+)/), ref=l.match(/^\*\*(.+?)\*\* · \[.*?\]\((.+)\)$/);
  if(week)w=Number(week[1]);
  if(ref){name=ref[1];url=ref[2].startsWith('../')?docs+ref[2].slice(3):ref[2]}
  // 52 周共 364 天，最后的复验日单独分组，避免混入第 52 周。
  if(l==='## 收尾'){name='年度复验';url=tree;w=53}
  const d=l.match(/^- \[.\] D(\d{3}) · (\d{4}-\d{2}-\d{2}) · (.+)$/);
  if(!d)continue;
  const n=+d[1];
  // 整季通过编号、日期、周次和资料链接校验后才能替换页面中的课程。
  if(n!==(q-1)*91+items.length+1||d[2]!==day(n)||!name||w!==Math.ceil(n/7)||!url.startsWith('https://'))throw Error('plan');
  items.push({n,q,w,name,url,task:d[3]})
 }
 // 每季 13 周，第四季额外包括年度复验日。
 if(items.length!==(q===4?92:91))throw Error('length');
 return items;
}
// 第 0 项占位，让 plan[1] 直接对应 D001。
const plan=[null,...window.infraPlan.flatMap((md,i)=>parse(md,i+1))];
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
 if(!Array.isArray(rows)||!rows.length||rows.length>1100)throw Error('file');
 const o={},seen=new Set();
 for(const item of rows){
  let n=item.day;
  if(!Number.isInteger(n)||n<1||n>731)throw Error('day');
  // 无版本标记的旧记录按周次迁移，保留周内偏移。原第 75 周的 D519 对应新版 D071。
  if(item.plan===undefined){
   const idx=oldWeeks.indexOf(Math.ceil(n/7));
   if(idx<0)continue;
   n=idx*7+(n-1)%7+1;
  }else if(item.plan!==version)throw Error('version');
  // 同一版本内的重复记录视为异常。跨版本遇到同一题时优先保留新版记录。
  const id=(item.plan||'old')+':'+n;
  if(seen.has(id))throw Error('duplicate');
  seen.add(id);
  const r=validate({...item,day:n});
  if(!o[n]||item.plan===version)o[n]=r;
 }
 return o
}
// 仅首次读取时迁移旧进度。即使新进度为空，也不能再次恢复用户已经撤销的打卡。
function read(){
 try{const raw=localStorage.getItem(K);
  if(raw!=null){records=raw==='[]'?{}:decode(raw);return}
  const old=localStorage.getItem(legacyKey);
  if(old){records=decode(old);localStorage.setItem(K,JSON.stringify(Object.values(records)));warn('已按原题迁移 '+Object.keys(records).length+' 条。旧记录可在记录管理中单独导出。')}}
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
// 根据当前选择同步任务、周列表、季度进度和月历，避免跳转后显示旧状态。
function render(){
 const {n,q,w,name,task,url}=plan[selected],r=records[n],s=stats(), pct=s.count/length*100;
 $('day').textContent=code(n);$('stage').textContent='Q'+q+' · '+(w===53?'收尾':'W'+pad(w,3));
 $('date').textContent=(day(n)===local()?'今天 · ':'')+day(n)+' · 周'+'日一二三四五六'[new Date(day(n)).getUTCDay()];
 $('subtitle').textContent=labels[q-1]+'  /  '+(w===53?'收尾':'第 '+w+' 周');
 $('topic').textContent=name;$('task').textContent=task;$('ref').href=url;
 $('finish').textContent=r?'✓ 已打卡 · 编辑':'✓ 完成打卡';$('finish').classList.toggle('checked',!!r);
 $('evidence').hidden=!r;$('evidence').textContent=r?r.date+' · '+(r.minutes===null?'时长未记录':r.minutes+' 分钟')+(r.note?'\n'+r.note:''):'';
 $('prev').disabled=n<=1;$('next').disabled=n>=length;
 $('count').textContent=s.count;$('streak').textContent=s.streak;$('hours').textContent=s.hours;
 $('storage').textContent=(useStorage?'仅保存在当前浏览器 · 换设备前请导出':'本次仅在内存中 · 请导出')+(s.unknown?' · '+s.unknown+' 项无时长':'');
 $('fill').style.width=pct+'%';$('pct').textContent=Number(pct.toFixed(2))+'%';
 $('phase').textContent='Q'+q+' 已完成 '+plan.slice(1).filter(i=>i.q===q&&records[i.n]).length+' / '+(q===4?92:91);
 $('weekname').textContent=w===53?'收尾任务':'第 '+w+' 周任务';
 $('weeklink').href=docs+'plan/Q'+q+'.md'+(w===53?'':'#w'+pad(w,3));
 const list=$('weeklist');list.replaceChildren();
 for(let i=(w-1)*7+1;i<=Math.min(w*7,length);i++){
  const el=document.createElement('button');el.className='weekrow'+(records[i]?' ok':'')+(i===n?' focus':'');
  el.innerHTML='<span class="badge"></span><span><b></b><small></small></span><span></span><em>›</em>';
  el.firstChild.textContent=records[i]?'✓':'';el.querySelector('b').textContent=code(i);
  el.querySelector('small').textContent=day(i).slice(5);el.children[2].textContent=plan[i].task;
  el.onclick=()=>select(i);list.append(el)
 }
 calendar();$('origin').textContent=loaded.has(q)?'已读取 GitHub · Q'+q:'内置计划 · Q'+q;
}
// 月份偏移从 2026 年 12 月开始，跨年后仍连续计数。计划外的日期不可选。
function calendar(){
 const y=2026+Math.floor((month+11)/12),m=(month+11)%12;
 const grid=$('cal');grid.replaceChildren();$('month').textContent=y+' 年 '+(m+1)+' 月';
 $('pm').disabled=month<=0;$('nm').disabled=month>=12;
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
   btn.setAttribute('aria-label',day(n)+' '+code(n)+' '+plan[n].name+(records[n]?' 已完成':''));btn.onclick=()=>select(n)}
  grid.append(btn)
 }
 $('summary').textContent='本月任务 '+done+'/'+count;
}
// 每个季度在本次打开期间最多请求一次。网络失败或课程版本不匹配时沿用内置快照。
async function refresh(q){
 if(attempted.has(q)||location.protocol==='file:')return;attempted.add(q);
 try{
  const res=await fetch('https://raw.githubusercontent.com/zgpeace/AgentToybox/main/AI-Infra/plan/Q'+q+'.md',{credentials:'omit',referrerPolicy:'no-referrer'});
  if(!res.ok)throw Error('offline');
  const md=await res.text();if(!md.startsWith('# Q'+q+' · '+labels[q-1]+'\n'))throw Error('revision');const items=parse(md,q);for(const item of items)plan[item.n]=item;
  // 请求返回时用户可能已经切换季度，只有当前季度仍匹配时才刷新界面。
  loaded.add(q);if(plan[selected].q===q)render()
 }catch{/* The embedded snapshot stays usable. */}
}
// 所有日期跳转共用这个入口，保证选中的任务与月历同步。
function select(n){
 if(!plan[n])return;
 selected=n;month=monthIndex(n);$('modal').close();render();refresh(plan[n].q);
 window.scrollTo({top:0,behavior:'instant'})
}
function popup(title,html){$('title').textContent=title;$('body').innerHTML=html;if(!$('modal').open)$('modal').showModal()}
$('close').onclick=()=>$('modal').close();
$('prev').onclick=()=>select(selected-1);$('next').onclick=()=>select(selected+1);$('today').onclick=()=>select(current());
$('pm').onclick=()=>{month--;calendar()};$('nm').onclick=()=>{month++;calendar()};
$('resume').onclick=()=>{const x=plan.slice(1).find(i=>!records[i.n]);if(x)select(x.n);else toast('365 项任务已完成！')};
// 季度入口由起始编号计算，最后一个季度覆盖到 D365。
$('browse').onclick=()=>{
 popup('学习路线 · 365 天','<p>选择阶段，或输入任务编号跳转。</p><form class="row" id="jump"><input aria-label="任务编号" id="jumpn" type="number" inputmode="numeric" min="1" max="365" required placeholder="1 – 365"><button class="pill">前往</button></form><div id="phases"></div>');
 $('jump').onsubmit=e=>{e.preventDefault();select(Number($('jumpn').value))};
 labels.forEach((title,i)=>{
  const b=document.createElement('button'),begin=i*91+1,end=i===3?365:begin+90;b.className='phase spread';
  b.innerHTML='<span>Q'+(i+1)+'　'+title+'</span><small>'+code(begin)+' – '+code(end)+'</small>';b.onclick=()=>select(begin);$('phases').append(b)
 })
};
// 编辑的是当前任务，实际打卡日期可以与计划日期不同。
$('finish').onclick=()=>{
 const n=selected,r=records[n];
 popup((r?'编辑记录':'完成打卡')+' · '+code(n),'<p id="caption"></p><form id="entry"><label>实际打卡日期<input id="when" type="date" required></label><label>实际分钟数（可修改）<input id="mins" type="number" inputmode="numeric" min="0" max="1440" required></label><label>今天的证据或疑问（选填）<textarea maxlength="5000" id="note" placeholder="例：第 2 个请求排队 50 ms，执行 8 ms。"></textarea></label><small>只保存在当前浏览器，不会自动发到 GitHub。</small><div class="end"><button type="button" class="danger" id="undo">撤销打卡</button><button class="primary">保存记录</button></div></form>');
 $('caption').textContent=plan[n].task;$('when').max=local();$('when').value=r?.date||local();$('mins').value=r?r.minutes??'':60;$('note').value=r?.note||'';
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
 popup('记录管理','<p>记录保存在当前浏览器。换设备、清除网站数据或退出无痕模式前，请先导出。两台设备间没有自动同步。</p><div class="row"><button class="pill" id="json">导出 JSON</button><button class="pill" id="jsonl">导出 JSONL</button><button id="oldExport" class="pill" hidden>导出旧版备份</button></div><div class="rule"></div><label>导入网页备份或 study.py 的 checkins.jsonl<input id="file" type="file" accept=".json,.jsonl,.txt"></label><p id="preview" role="status">无版本号的旧记录按原题匹配，未入选题跳过。已有记录优先。旧版脚本未记录分钟的项目不计时长。</p><div class="end"><button class="primary" disabled id="merge">导入新记录</button></div>');
 $('json').onclick=()=>download(false);$('jsonl').onclick=()=>download(true);
 const merge=$('merge'),input=$('file'),preview=$('preview');
 try{
 const old=localStorage.getItem(legacyKey);
 if(old){$('oldExport').hidden=false;$('oldExport').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([old],{type:'application/json'}));a.download='infra-legacy.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}}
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
for(const [name,href] of [['GitHub · 完整学习路线',tree],['课程、论文与源码',docs+'RESOURCES.md'],['公开打卡与讨论',docs+'CHECKIN.md'],['推荐资源与认领专题',docs+'CONTRIBUTING.md']]){
 const a=document.createElement('a');a.textContent=name;a.href=href;a.target='_blank';a.rel='noopener';const arrow=document.createElement('span');arrow.textContent='↗';a.append(arrow);$('links').append(a)
}
render();refresh(plan[selected].q);
