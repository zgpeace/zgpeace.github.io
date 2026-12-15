// 资讯与打卡进度分开加载。两个来源各自保留最近一次成功更新的日期。
(()=>{
  const root=document.getElementById('daily'), panels=root.querySelector('.daily-columns');
  const toggle=root.querySelector('button'), status=root.querySelector('[role=status]');
  const sources=[['github','GitHub Trending','https://github.com/trending'],['hn','Hacker News','https://news.ycombinator.com/']];
  const cache='ai-infra.daily.zh.v1';
  const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
  let latest={},last=0,loading=false;
  function element(tag,txt){
    const node=document.createElement(tag);
    node.textContent=txt;
    return node;
  }
  // 外部文本只以纯文字呈现，原文链接只接受 HTTPS。
  function link(txt,url){
    const a=element('a',txt);
    a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    return a;
  }
  function valid(source,key){
    return source && /^\d{4}-\d{2}-\d{2}$/.test(source.date) && source.date<=today() &&
      Array.isArray(source.items) && source.items.length<=6 && source.items.every(row=>{
        try{
          const url=new URL(row.url);
          return url.protocol==='https:' && !url.username && !url.password &&
            [row.name,row.title,row.summary].every(s=>typeof s==='string'&&s.trim()) &&
            (key==='github'?url.hostname==='github.com':/^https:\/\/news\.ycombinator\.com\/item\?id=\d+$/.test(row.discussion));
        }catch{return false}
      });
  }
  function merge(data){
    for(const [key] of sources){
      const src=data?.[key];
      if(valid(src,key)&&(!latest[key]||latest[key].date<=src.date))latest[key]=src;
    }
  }
  function render(){
    panels.replaceChildren();
    for(const [key,title,url] of sources){
      const col=document.createElement('section'), group=latest[key];
      const head=element('h3','');
      head.append(link(title+' ↗',url),element('small',group?group.date+(group.date!==today()?' · 上期':''):'暂未更新'));
      col.append(head);
      if(!group?.items.length)col.append(element('p',group?'当天未筛选到相关资讯。':'尚未加载，点击来源查看榜单。'));
      for(const row of group?.items||[]){
        const entry=document.createElement('article'), meta=element('div',row.name);
        if(key==='hn'&&row.discussion!==row.url)meta.append(' · ',link('讨论 ↗',row.discussion));
        entry.append(link(row.title,row.url),element('p',row.summary),meta);
        col.append(entry);
      }
      panels.append(col);
    }
    toggle.hidden=!panels.querySelector('article');
    toggle.textContent=root.classList.contains('expanded')?'收起资讯 ↑':'展开全部 ↓';
  }
  toggle.onclick=()=>{
    const on=root.classList.toggle('expanded');
    toggle.setAttribute('aria-expanded',String(on));
    toggle.textContent=on?'收起资讯 ↑':'展开全部 ↓';
  };
  // 打开、切回标签页或页面长时间停留时检查更新。失败不清空上次内容。
  async function refresh(){
    if(loading||document.hidden||Date.now()-last<60000)return;
    loading=true;last=Date.now();
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
    try{
      const res=await fetch('./daily.json',{cache:'no-store',signal:ctrl.signal});
      if(!res.ok)throw Error();
      const data=await res.json();
      merge(data);
      status.textContent=sources.every(([k])=>valid(data[k],k))?'':'部分来源未能刷新';
      try{localStorage.setItem(cache,JSON.stringify(latest))}catch{}
    }catch{status.textContent='加载失败，请稍后刷新'}
    finally{clearTimeout(timer);loading=false;render()}
  }
  try{merge(JSON.parse(localStorage.getItem(cache)))}catch{}
  render();refresh();
  document.addEventListener('visibilitychange',refresh);
  setInterval(refresh,15*60*1000);
})();
