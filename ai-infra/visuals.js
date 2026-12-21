// Run "node labs/visuals.js" from AI-Infra to regenerate the 24 GitHub charts.
// The same functions drive the interactive experiments on the check-in site.
(function (root) {
'use strict';
const ceil = Math.ceil, round = x => Number(x.toFixed(3));
const chart = (title, knob, min, max, start, unit, calc, note) =>
  ({title,knob,min,max,start,unit,calc,note});
const charts = [
  chart('注意力会把多少权重给第一个词？','第一个分数',-4,4,1,'%',x=>{
    const p = 100/(1+Math.exp(-x));
    return [['词 A',p],['词 B',100-p]];
  },'只看两个词，B 的分数固定为 0。分数相等时权重各半。给两项同时加 10 会怎样？'),
  chart('20 条请求里，P95 何时跳变？','慢请求数',0,12,1,'ms',x=>
    [['P50',x>10?60:8],['P95',x>1?60:8],['最大值',x?60:8]],
    '直接使用 8 和 60 ms 的延迟样本，按最近秩取第 19 项。这里没有排队。把慢请求从 1 条改成 2 条试试。'),
  chart('限流后，最后一批何时启动？','每秒启动上限',1,8,3,'秒',x=>[
    ['首批启动',0],['末批启动',ceil(8/x)-1],['末批结束',ceil(8/x)]],
    '8 个任务同时到达，按固定的 1 秒窗口发放名额。第 0 秒启动首批，每项恰好花 1 秒，假设执行槽充足。'),
  chart('多开 Worker 会减少待审工单吗？','Worker 数',1,5,3,'单',x=>[
    ['机器产出',4*x],['复核完成',Math.min(4*x,10)],['待复核',Math.max(0,4*x-10)]],
    '有 20 单，每个 Worker 一小时处理 4 单。假设产出已备齐，再给一名复核人 60 分钟，每单 6 分钟。试试加到 5 个 Worker。'),
  chart('哪些工作可以并行？','开发耗时（分钟）',1,10,5,'分钟',x=>[
    ['完全串行',7+x],['分两路',3+Math.max(x,4)]],
    '需求确认 2 分钟，测试设计 4 分钟，联调 1 分钟。开发可与测试设计并行，联调要等两边都完成。'),
  chart('预留输出后，还能放入多少证据？','输出预留',8,96,40,'词元',x=>[
    ['证据容量',104-x],['完整片段占用',Math.floor((104-x)/16)*16],['零散空位',(104-x)%16]],
    '窗口长度为 128，固定指令占 24。每个证据片段长 16 个词元，不可截断。试着让容量只差 1 个词元。'),
  chart('一页能放多少个工具？','每页工具数',1,10,4,'个',x=>[
    ['第一页',x],['最后一页',17-(ceil(17/x)-1)*x],['末页空位',ceil(17/x)*x-17]],
    '共有 17 个工具。先预测需请求几页，再看最后一页的空位。真实服务还需根据返回的游标判断是否读完。'),
  chart('积压多少单需要人工干预？','待复核单数',0,30,14,'单',x=>[
    ['完成',Math.min(x,10)],['留待处理',Math.max(0,x-10)]],
    '每单复核 6 分钟，单人有 60 分钟。把 14 单调到 20 单，预测清空所需的总工时。'),
  chart('评分门槛如何改变误放与误拦？','及格分数',50,100,80,'单',x=>{
    const rows=[[95,1],[85,0],[75,1],[55,0]];
    return [['自动通过',rows.filter(([s])=>s>=x).length],['误放',rows.filter(([s,y])=>s>=x&&!y).length],['误拦',rows.filter(([s,y])=>s<x&&y).length]];
  },'四张工单得分为 95、85、75、55，人工认定第 1 和第 3 张合格。得分达到门槛即通过。能否仅移动门槛消除两种错误？'),
  chart('并行时谁决定总耗时？','校验耗时（ms）',1,10,4,'ms',x=>[
    ['读取',6],['校验',x],['端到端',4+Math.max(6,x)]],
    '协调和汇总各 2 ms，中间同时读取和校验。将校验从 4 ms 降至 1 ms，观察端到端耗时。'),
  chart('一小时能复核多少张工单？','每单复核分钟',1,10,6,'单',x=>{
    const done=Math.min(12,Math.floor(60/x));return [['复核完成',done],['未完成',12-done]];
  },'12 张工单在整点就绪。只有一人复核，不拆单。把每单复核时间从 6 分钟缩短到 5 分钟会怎样？'),
  chart('成本约束下哪组吞吐最高？','合格件成本上限（分）',2,7,4,'件/h',x=>[
    ['1 个 Agent',x>=3?8:0],['3 个 Agent',x>=4?12:0],['5 个 Agent',x>=6?13.5:0]],
    '同一批 10 单，三组分别合格 8、9、9 单，耗时 60、45、40 分钟，总成本 24、36、54 分。超预算的方案按 0 展示。'),
  chart('授权中有多少用不上？','已授予权限数',2,8,5,'项',x=>[
    ['实际需要',2],['多余权限',x-2]],
    '处理工单只需读取输入和保存草稿两项权限，且均已授予。删去多余权限后，原任务能否继续？'),
  chart('到期的瞬间还可以使用吗？','有效期（分钟）',1,10,6,'次',x=>[
    ['允许',x>6?1:0],['拒绝',x<=6?1:0]],
    '授权从第 0 分钟生效，到期时立即失效。固定在第 6 分钟发出一次请求。对照有效期 6 和 7 分钟。'),
  chart('内存预算还能接几项任务？','同时提交任务数',1,8,5,'项',x=>[
    ['接纳',Math.min(4,x)],['排队',Math.max(0,x-4)]],
    '总预算 512 MiB，每个隔离任务预留 128 MiB。这里只模拟准入计数，实际资源隔离由运行环境执行。'),
  chart('独立复核票数达标了吗？','独立赞成票',0,3,1,'票',x=>[
    ['已有',x],['还缺',Math.max(0,2-x)]],
    '三名独立复核人，至少两票赞成。只统计有效且不同的身份，票数达标后仍要核对版本、范围和时效。'),
  chart('有多少资料依然有效？','有效期（分钟）',1,12,5,'条',x=>{
    const kept=[2,5,9].filter(a=>a<x).length;return [['可用',kept],['过期',3-kept]];
  },'三条已核验来源的资料分别来自 2、5、9 分钟前。达到有效期即过期。延长时限不能替代来源核查。'),
  chart('小组人数太少时隐藏哪些统计？','最低组人数',1,8,4,'人',x=>{
    const n=[2,4,7].filter(a=>a>=x).reduce((s,v)=>s+v,0);return [['纳入统计',n],['未纳入',13-n]];
  },'三个互不重叠的小组有 2、4、7 人。只显示人数达标的小组统计。仅有这项措施无法保证匿名。'),
  chart('复核预算能覆盖几项告警？','可用分钟',0,10,7,'项',x=>{
    const done=[4,7,9,10].filter(t=>t<=x).length;return [['完成',done],['尚未完成',4-done]];
  },'按优先级固定顺序处理 4、3、2、1 分钟的四项告警。时间不足时停止，不能跳过前一项。'),
  chart('何时暂停处理？','连续异常次数',1,4,2,'条',x=>{
    let run=0, seen=0;
    for(const bad of [1,0,1,1,1,0]){seen++;run=bad?run+1:0;if(run>=x)break}
    return [['已检查',seen],['暂停后待查',6-seen]];
  },'按异常、正常、异常、异常、异常、正常的顺序回放。连续计数每遇到正常即清零。门槛为 4 时看完全部记录也不会暂停。'),
  chart('有多少执行槽能同时工作？','可用执行槽',1,6,4,'分钟',x=>[
    ['串行',36],['并行完工',3*ceil(12/x)]],
    '12 张独立工单同时就绪，每单占用一个槽 3 分钟。忽略分配开销，比较 4 个与 5 个槽。'),
  chart('预留费用如何限制接单数？','输出上限（分）',1,10,4,'分',x=>[
    ['预留总额',Math.floor(30/(2+x))*(2+x)],['余款',30%(2+x)]],
    '总预算 30 分，每单输入固定 2 分，输出按上限预留。可接单数等于总预算除以每单预留额再向下取整。'),
  chart('灰度发布会多出多少失败？','新版本流量（%）',0,100,10,'单',x=>[
    ['额外失败期望',x],['若全部切换',100]],
    '共 1000 单，旧版失败率为 0，新版为 10%。估计值可能与实际次数不同。只看混合失败率会掩盖什么？'),
  chart('增加 Agent 能缩短交付时间吗？','Agent 数量',1,5,3,'分钟',x=>{
    let t=0;
    for(let i=1;i<=15;i++)t=Math.max(t,6*ceil(i/x))+2;
    return [['机器完工',6*ceil(15/x)],['全数复核',t],['人审工时',30]];
  },'15 单同时到达，每单占用 Agent 6 分钟。一人按完成顺序逐单复核，每单 2 分钟。依次试 1、3、5 个 Agent，找出瓶颈。')
];
function svg(w,x) {
  const c=charts[w-1], rows=c.calc(x), peak=Math.max(1,...rows.map(r=>r[1]));
  const h=68+rows.length*46;
  const bars=rows.map(([name,v],i)=>{
    const y=69+i*46, color=['#5165d8','#048979','#c06a21'][i];
    return '<g transform="translate(0 '+y+')"><text x="18" y="13" font-size="16">'+name+'</text>'+
    '<rect x="136" width="294" height="15" rx="4" fill="#e4eaf4"/>'+
    '<rect x="136" width="'+round(v/peak*294)+'" height="15" rx="4" fill="'+color+'"/>'+
    '<text x="574" y="13" text-anchor="end" font-size="17" font-weight="650">'+round(v)+' '+c.unit+'</text></g>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 592 '+h+'" width="592" height="'+h+'" role="img" aria-label="'+c.title+' '+c.knob+' '+x+'" font-family="system-ui, sans-serif" fill="#18284a">'+
    '<rect width="592" height="'+h+'" rx="13" fill="#f4f7fc"/><text x="18" y="34" font-weight="650" font-size="18">'+c.title+'</text>'+
    '<text x="572" y="34" text-anchor="end" font-size="14" fill="#465575">'+c.knob+' = '+x+'</text>'+bars+'</svg>';
}
if(typeof module!=='undefined' && module.exports) {
  const fs=require('node:fs'); fs.mkdirSync('figures',{recursive:true});
  charts.forEach((c,i)=>{
    for(let x=c.min;x<=c.max;x++) if(c.calc(x).some(r=>!Number.isFinite(r[1])||r[1]<0))throw Error('chart '+i);
    fs.writeFileSync('figures/W'+String(i+1).padStart(3,'0')+'.svg',svg(i+1,c.start)+'\n');
  });
} else root.infraViz={charts,svg};
})(globalThis);
