
// 阅读器只读取 HTML，目录、页数及搜索内容随正文自动更新。
const el=id=>document.getElementById(id), num=n=>String(n).padStart(2,'0');
const cards=Array.from(el('native').children);
const pages=cards.map(card=>[card.dataset.title,card.dataset.note,
 (card.dataset.index||'')+card.textContent]);
el('total').textContent=pages.length;
let page=1;
function menu(){
 if(el('toc').hidden)return;
 const q=el('find').value.trim().toLowerCase(), list=el('list');
 list.replaceChildren();
 pages.forEach(([title,note,body=""],i)=>{
  if(!(num(i+1)+title+note+body).toLowerCase().includes(q))return;
  const b=document.createElement('button'),s=document.createElement('span');
  s.textContent=num(i+1);b.append(s,title);
  b.onclick=()=>{
   show(i+1);
   if(window.matchMedia('(max-width:800px)').matches)setDirectory(false);
   el('reader').scrollIntoView();
  };
  list.append(b);if(i+1===page)b.setAttribute('aria-current','page');
 });
 if(!list.children.length)list.textContent='未匹配到导读，试试其他关键词。';
 const current=list.querySelector('[aria-current]');
 if(current)list.scrollTop+=current.getBoundingClientRect().top-list.getBoundingClientRect().top-64;
}
// 分享链接携带页码，翻页只请求当前图片。
function show(n,update=true){
 page=Math.min(pages.length,Math.max(n,1));
 const [title,note]=pages[page-1];
 el('title').textContent=title;el('caption').textContent=note;
 const originalPage=page>=6?page-4:page;
 el('part').textContent=(page>=2&&page<=5)?'01 / AGENT 规模与协作':(originalPage===2||originalPage===3)?'01 / TOKEN 与人机协作':originalPage<=10?'01 / 模型基础':originalPage<=20?'02 / 算法对照':originalPage<=27?'03 / 训练工程':originalPage<=36?'04 / 推理与前沿':originalPage<=41?'04 / 提示词与验证':originalPage<=49?'05 / AGENT 与 HARNESS　·　架构图解':originalPage<=53?'06 / ONTOLOGY　·　起源与演进':originalPage<=59?'06 / ONTOLOGY　·　建模与应用':originalPage<=63?'06 / ONTOLOGY　·　金融案例':originalPage===64?'06 / ONTOLOGY　·　未来展望':originalPage<=69?'07 / AI 的发展与边界':'07 / 个人与公司的选择';
 // 原稿和架构图共用放大入口，浏览器按需加载图片。
 cards.forEach((card,i)=>card.hidden=i!==page-1);
 const image=cards[page-1].querySelector('img');
 el('full').hidden=!image;
 if(image)el('full').href=image.src;
 el('count').textContent=num(page)+' / '+pages.length;
 el('prev').disabled=page===1;el('next').disabled=page===pages.length;
 if(update)history.replaceState(null,'','?slide='+page+'&edition=76#reader');
 menu();
}
// 展开后重新定位当前页。收起时保留本次搜索，刷新页面则恢复收起状态。
function setDirectory(open){
 const toggle=el('tocToggle');
 el('toc').hidden=!open;
 el('reader').classList.toggle('compact',!open);
 toggle.setAttribute('aria-expanded',String(open));
 toggle.textContent=open?'收起目录':'展开目录';
 if(open){
  menu();
  if(window.matchMedia('(max-width:800px)').matches)el('reader').scrollIntoView();
  el('find').focus({preventScroll:true});
 }else toggle.focus({preventScroll:true});
}
el('tocToggle').onclick=()=>setDirectory(el('toc').hidden);
el('tocClose').onclick=()=>setDirectory(false);
el('reader').addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!el('toc').hidden)setDirectory(false);
});
el('find').oninput=menu;
el('prev').onclick=()=>show(page-1);el('next').onclick=()=>show(page+1);
document.addEventListener('keydown',e=>{
 if(e.target.matches('input,textarea,select')||e.altKey||e.metaKey||el('reader').getBoundingClientRect().bottom<100)return;
 if(e.key==='ArrowLeft')show(page-1);
 if(e.key==='ArrowRight')show(page+1);
});
// 旧版链接使用 p，保留原来的内容定位。
const query=new URLSearchParams(location.search),legacy=parseInt(query.get('p'))||1;
const previous=parseInt(query.get('page'))||(legacy>1?legacy+2:legacy);
const requestedSlide=parseInt(query.get('slide'));
const oldSlide=requestedSlide||(previous>36?previous+5:previous);
// 旧版分享链接继续定位原内容，新版页码通过 edition=76 区分。
show(requestedSlide&&query.get('edition')==='76'?requestedSlide:oldSlide>1?oldSlide+4:oldSlide,false);
function togglePDF(open){
 el('pdfPanel').hidden=!open;
 el('pdfToggle').setAttribute('aria-expanded',String(open));
}
el('pdfToggle').onclick=()=>togglePDF(el('pdfPanel').hidden);
if(location.hash==='#pdfPanel'){togglePDF(true);el('pdfPanel').scrollIntoView()}
document.querySelectorAll('.copyPrompt').forEach(btn=>{
 btn.onclick=async()=>{
  const part=btn.previousElementSibling;
  const prompt=[part.querySelector('h3').textContent,...Array.from(part.querySelectorAll('p'),p=>p.textContent)].join('\n');
  const original=btn.textContent;
  try{await navigator.clipboard.writeText(prompt);btn.textContent='已复制'}
  catch{const range=document.createRange();range.selectNodeContents(part);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);btn.textContent='已选中，请手动复制'}
  setTimeout(()=>btn.textContent=original,2300);
 };
});
// 练习区的选择仅触发本地反馈，不触发真实发布。
const reasons=[
 '会误发。昨日缓存不符合当日抓取要求，译文再准确也不能补救。',
 '正确。只重试失败来源，检查新数据的日期、译文和链接，通过后发布。',
 '可以避免误发，但错过了一次可恢复的交付机会。预算用尽仍失败时再停止。'
];
Array.from(el('choices').children).forEach((button,i)=>{
 button.onclick=()=>{el('feedback').textContent=reasons[i]};
});
// 教学口径限定为同一报告日、同币种、每份合同一条余额。冲突时不输出确认值。
function reconcile(){
 const group=el('scope').value==='group', copy=Number(el('copyAmount').value);
 const principal=600+(group?400:0);
 const raw=(principal+copy).toLocaleString('en-US');
 el('balance').textContent='直接相加 '+raw+' 万元。'+(copy!==600?
  'L1 同键金额相差 '+Math.abs(copy-600)+' 万元，暂停汇总，核对来源和时点。':
  '排除 L1 副本，'+(group?'集团 G 为 600 + 400 = 1,000 万元。':'法人 A 为 600 万元。'));
}
el('scope').onchange=el('copyAmount').onchange=reconcile;
reconcile();
// 模拟验收和重试，不调用外部接口。
el('simulate').onclick=()=>{
 const n=el('scenario').selectedIndex, again=el('retry').checked;
 let log=['两源抓取成功 → 日期、译文、链接检查通过','HN 超时','发现空译文','链接与来源不符，立即拦截'][n];
 if(again&&n===1)log+=' → 重试抓取成功，复核通过';
 if(again&&n===2)log+=' → 重译后仍为空';
 el('result').textContent=log+((n===0||n===1&&again)?' → 发布今日版。':' → 停止发布，保留上次版本。');
};
// 自测记录与打卡进度使用不同的存储键。
document.querySelectorAll('textarea').forEach((box,i)=>{
 // 新版第 4、5 题单独保存，旧题答案不被覆盖。
 const key=(i===3||i===4?'post-training-bank-v2-':'post-training-v1-')+i;
 function warn(){el('saved').textContent='本机存储不可用，请自行复制答案。'}
 try{box.value=localStorage.getItem(key)||''}catch{warn()}
 box.oninput=()=>{try{localStorage.setItem(key,box.value)}catch{warn()}};
});

// 理想化的独立步骤模型，仅在本机演示成功率随流程长度的变化。
function updateReliability(){
 const p=Number(el('prob').value), n=Number(el('steps').value);
 const result=100*Math.pow(p/100,n);
 el('probText').textContent=p+'%';
 el('stepsText').textContent=n;
 el('overall').textContent=result<0.01?'< 0.01%':result.toFixed(2)+'%';
 el('successBar').value=result;
}
el('prob').oninput=el('steps').oninput=updateReliability;
updateReliability();
