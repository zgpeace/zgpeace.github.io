(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  // 原有系列阅读器负责页码、目录、浏览器历史和打印。讲者备注跟随当前页。
  const sync = () => {
    const page = document.querySelector('.slide.active')?.dataset.slide;
    const note = document.querySelector('[data-note="' + page + '"]');
    $('notes').hidden = !note;
    for(const p of document.querySelectorAll('[data-note]')) p.hidden = p !== note;
  };
  new MutationObserver(sync).observe($('reader'), {subtree:true, attributes:true, attributeFilter:['class']});
  sync();
  function mode(on) {
    document.body.classList.toggle('present', on);
    $('mode').textContent = on ? '退出演示' : '演示模式';
    $('mode').setAttribute('aria-pressed', String(on));
    window.scrollTo(0,0);
  }
  $('mode').onclick = () => mode(!document.body.classList.contains('present'));
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape') {
      if($('toc').open) $('toc').open = false;
      else if(document.body.classList.contains('present')) mode(false);
    }
    // 点击翻页后焦点仍在按钮上，也允许继续用方向键翻页。
    if(!e.metaKey && !e.altKey && !e.ctrlKey && !e.shiftKey &&
       e.target.tagName === 'BUTTON' && ['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();
      $(e.key === 'ArrowLeft' ? 'prev' : 'next').click();
    }
  });
  document.addEventListener('click', e => { if(!$('toc').contains(e.target)) $('toc').open = false; });
  // 全部证据来自页面内的合成场景，不读取也不发送工单。
  const cases = {
    repeat: ['green','告警 A40 和主事件属于同一环境、服务、原因码和时间窗。等级未变，无新增影响。','关联已有主单','保留 A40 的时间和证据，累加次数，保留最高等级。无需额外呼叫，主单仍由当班 SRE 跟进。'],
    money: ['red',$('eventInfo').textContent,$('resultHead').textContent,$('resultBody').textContent],
    gap: ['hold','区域监控中断，无法核实影响范围。没有新证据证明问题已恢复。','暂停合并，转人工核实','保留原始通知，SRE 用独立探针核对。若同时无法确认资金状态，立即通知支付值班员。'],
    escalate: ['red','错误从单一区域扩展到多个区域，同一原因码的告警由 P2 升到 P1。','立即重发升级通知','保留主事件及最高等级。通知 SRE 和事件负责人，未确认接手时按值班表通知备援。']
  };
  const choices = document.querySelectorAll('[data-signal]');
  function choose(key) {
    const [level, input, verdict, summary] = cases[key];
    document.querySelector('.signal').dataset.level = level;
    $('eventInfo').textContent = input; $('resultHead').textContent = verdict; $('resultBody').textContent = summary;
    choices.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.signal === key)));
  }
  choices.forEach(b => b.onclick = () => choose(b.dataset.signal));
  $('copyBrief').onclick = async () => {
    try { await navigator.clipboard.writeText($('brief').innerText); $('copied').textContent='已复制'; }
    catch {
      const selection = window.getSelection();
      const range = document.createRange();range.selectNodeContents($('brief'));
      selection.removeAllRanges();selection.addRange(range);$('copied').textContent='已选中，请手动复制';
    }
  };
  // 目标两类原本用时 80 小时，其他八类保持 20 小时。
  const ids = ['dup','pass','extra'];
  function calc() {
    const [a,b,c] = ids.map(id => Number($(id).value));
    const left = 360*a/60, right = 120*b/60, net = 80-left-right-c;
    $('dupOut').textContent=a+' 分钟/单'; $('passOut').textContent=b+' 分钟/单'; $('extraOut').textContent=c+' 小时';
    $('netLabel').textContent = net<0 ? '四周额外耗时' : '四周净节省';
    $('netHours').textContent = Math.abs(net)+' 小时';
    document.querySelector('.score').classList.toggle('minus',net<0);
    $('eq').textContent = '80 − '+left+' − '+right+' − '+c+' = '+net+' 小时';
    $('whole').textContent = '其余 20 小时不变，'+(net===0 ? '总工时仍为 100 小时。' : '总工时从 100 '+(net>0?'降':'升')+'至 '+(100-net)+' 小时。');
  }
  ids.forEach(id => $(id).addEventListener('input',calc));
  $('resetCalc').onclick = () => { ids.forEach(id => $(id).value=$(id).defaultValue); calc(); };
  calc();
  // 打印保留当前工时测算，同时给出全部分流分支的简明对照。
  const summary = document.createElement('table');
  summary.className='matrix branchPrint';
  summary.innerHTML='<thead><tr><th>新增证据</th><th>分流决定</th><th>后续动作</th></tr></thead><tbody></tbody>';
  for(const btn of choices) {
    const [, , verdict, next] = cases[btn.dataset.signal];
    const tr=summary.tBodies[0].insertRow();
    for(const txt of [btn.textContent,verdict,next]) tr.insertCell().textContent=txt;
  }
  document.querySelector('.exercise').after(summary);
})();

(() => {
  'use strict';
  // 直接读取表中的合成数据。禁用脚本时，初始表格仍可阅读。
  const root = document.querySelector('.pareto');
  if (!root) return;
  const rows = Array.from(root.querySelectorAll('tbody tr'), tr => {
    const count = Number(tr.cells[1].textContent);
    return { tr, count, time: count * Number(tr.cells[2].textContent) };
  });
  const totals = rows.reduce((s, r) => ({ time: s.time + r.time, count: s.count + r.count }), { time: 0, count: 0 });
  const buttons = root.querySelectorAll('[data-sort]');
  // 按原始分钟数或单量排序，累计占比在相加后才四舍五入。
  const fmt = x => String(Math.round(x * 10) / 10);
  function draw(key) {
    const isTime = key === 'time';
    const unit = isTime ? '工时' : '单量';
    const ranked = [...rows].sort((a, b) => b[key] - a[key]);
    const top = ranked.slice(0, 2);
    const sum = name => top[0][name] + top[1][name];
    const pct = x => fmt(100 * x / totals[key]) + '%';
    const strong = document.createElement('strong');
    strong.textContent = pct(sum(key)) + ' ' + unit;
    root.querySelector('.pt-result').replaceChildren('前两类占 ', strong, '，共 ' + fmt(sum('time') / 60) + ' 小时、' + sum('count') + ' 单。');
    root.querySelector('table').setAttribute('aria-label', '四周工单分布，按' + unit + '降序排列');
    root.querySelector('thead [aria-sort]')?.removeAttribute('aria-sort');
    root.querySelector(isTime ? '.pt-hours' : '.pt-count').setAttribute('aria-sort', 'descending');
    root.querySelector('thead .pt-share').textContent = unit + '占比';
    let cumulative = 0;
    for (const item of ranked) {
      cumulative += item[key];
      item.tr.querySelector('i').style.width = (100 * item[key] / totals[key]) + '%';
      item.tr.querySelector('b').textContent = pct(item[key]);
      item.tr.cells[5].textContent = pct(cumulative);
      root.querySelector('tbody').append(item.tr);
    }
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sort === key)));
  }
  let mode = 'time';
  buttons.forEach(b => b.addEventListener('click', () => {
    mode = b.dataset.sort;
    draw(mode);
  }));
  // 统一打印工时版，退出预览后恢复读者的排序选择。
  window.addEventListener('beforeprint', () => draw('time'));
  window.addEventListener('afterprint', () => draw(mode));
})();
