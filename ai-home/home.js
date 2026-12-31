(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const preference = matchMedia('(prefers-color-scheme: dark)');
  const library = $('library');
  const nav = $('nav');
  const query = $('query');
  const slides = '/ai-decks/post-training/';
  const plan = '/ai-infra/';
  const reader = n => slides + '?slide=' + n + '#reader';

  function applyTheme() {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : preference.matches;
    root.classList.toggle('night', dark);
    $('theme').setAttribute('aria-label', dark ? '切换浅色模式' : '切换深色模式');
    window.dispatchEvent(new Event('home-theme'));
  }
  $('theme').onclick = () => {
    root.dataset.theme = root.classList.contains('night') ? 'light' : 'dark';
    try { localStorage.setItem('zgpeace.home.theme',root.dataset.theme) } catch {}
    applyTheme();
  };
  preference.addEventListener('change', applyTheme);
  applyTheme();

  function menu(open) {
    nav.classList.toggle('open',open);
    $('menu').setAttribute('aria-expanded',String(open));
  }
  $('menu').onclick = () => menu(!nav.classList.contains('open'));
  document.addEventListener('click', event => {
    if (!event.target.closest('#menu')) menu(false);
  });
  document.addEventListener('focusin', event => {
    if (!event.target.closest('.bar')) menu(false);
  });
  function indicateSection() {
    const atNews = $('briefing').getBoundingClientRect().top < innerHeight * .55 ||
      Math.ceil(scrollY + innerHeight) >= root.scrollHeight - 1;
    const active = atNews ? '#briefing' : '#top';
    for (const a of nav.querySelectorAll('a')) {
      if (a.getAttribute('href') === active) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll',indicateSection,{passive:true});

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function link(text,href,className) {
    const a = element('a', text, className);
    a.href = href;
    if (href.startsWith('https://')) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    return a;
  }
  function icon(id) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('aria-hidden','true');
    const use = document.createElementNS(svg.namespaceURI,'use');
    use.setAttribute('href','#'+id);
    svg.append(use);
    return svg;
  }
  async function request(path) {
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),10000);
    try {
      const res = await fetch(path,{cache:'no-cache',signal:controller.signal});
      if (!res.ok) throw Error('Failed to load ' + path);
      return await res.text();
    } finally { clearTimeout(timer) }
  }

  // The published course and reader remain the source of truth for individual titles.
  const series = {name:'AI 趋势与应对',entries:[
    {tag:'第 02 册',title:'Agent 规模化生产力',note:'让一个人有效管理更多智能体 安全 防御 Agent AI Infra 效率',url:'/ai-decks/agent-productivity/'},
    {tag:'第 03 册',title:'AI 时代的安全风险与防御',note:'理解攻击面扩张，控制风险与影响半径 安全 防御 Agent AI Infra 效率',url:'/ai-decks/agent-security/'},
    {tag:'第 04 册',title:'Agent Control Plane',note:'把高效协作和安全治理统一成工程系统 安全 防御 Agent AI Infra 效率',url:'/ai-decks/agent-control-plane/'},
    {tag:'第 05 册',title:'AI 参与 API 运维，谁来踩刹车？',note:'AI 与 API 值班减负 ITSO SRE 告警 工单 疲于救火 二八法则 帕累托 智能复利 曾鸣 安全 验收 人机共创',url:'/ai-decks/api-ops/'}
  ]};
  const notes = {name:'博客', entries:[
    {tag:'博客',title:'全部文章',note:'文章列表 归档 iOS Swift Git 开发工具',url:'/articles/'},
    {tag:'课程笔记',title:'Agentic AI 中文复习笔记',note:'智能体 工具调用 反思 评估 规划',url:'/ai-decks/agentic-ai/'},
    {tag:'第 2 章',title:'大模型写一封邮件，为什么把 Subject 拆成了两个数字？',note:'图解大模型 Phi-3 token 词元 分词器 嵌入 Embedding Word2Vec 歌曲推荐 Colab',url:'/articles/llm-02/'},
    {tag:'第 1 章',title:'大模型怎么讲出一个笑话？',note:'图解大模型 Hands-On Large Language Models Phi-3 Colab 词元 嵌入 注意力 BERT GPT 大语言模型',url:'/articles/llm-01/'}
  ]};
  const business = {name:'商业研究', entries:[
    {tag:'图解',title:'图解商业帝国 · 企业图鉴',note:'企业 商业帝国 公司 故事 亚马逊 AWS 苹果 星巴克 竞争 商业模式',url:'/business-empires/#companies'},
    {tag:'产品',title:'重量级产品成长史',note:'AWS S3 EC2 Lambda iPhone CUDA 产品选择 SMART',url:'/business-empires/#products'},
    {tag:'图解',title:'图解阅读室',note:'商业飞轮 竞争 图表 时间轴 企业机制',url:'/business-empires/#gallery'},
    {tag:'数据',title:'企业公开数据对照',note:'中美 薪酬 晋升 工作强度 商业地位 产业',url:'/business-empires/#data'}
  ]};
  const topics = [notes,series,business,
    {name:'AI 实验课', entries:[
      [1,'推理、队列与调度'], [31,'多 Agent 编排'], [61,'评测与可观测性'],
      [91,'身份、权限与隔离'], [121,'AI 防御与恢复'], [151,'Agent Control Plane']
    ].map(([n,title],i) => ({tag:'阶段 '+(i+1),title,url:plan+'#D'+String(n).padStart(3,'0')}))},
    {name:'LLM 后训练进化指南',entries:[
      [1,'模型基础'],[15,'后训练算法'],[25,'训练工程'],[32,'推理模型'],[41,'提示词与验证'],
      [46,'Agent 与 Harness'],[54,'Ontology 本体'],[64,'智能体与银行对账'],[69,'AI 的极限与职业']
    ].map(([n,title]) => ({tag:'P'+String(n).padStart(2,'0'),title,url:reader(n)}))}
  ];
  let experiments = [], pages = [], headlines = [], indexing = false;
  async function loadLessons() {
    const text = await request(plan+'plan.js');
    // Read the array literal as JSON without executing the course script.
    const months = JSON.parse(text.match(/^window\.infraPlan\s*=\s*(.+);\s*$/m)[1]);
    experiments = months.flatMap(md => Array.from(md.matchAll(/^- \[.\] (D\d{3}) · [\d-]+ · (.+)$/gm),
      ([,tag,title])=>({tag,title,url:plan+'materials.html#'+tag})));
  }
  async function loadPages() {
    const template = element('template');
    template.innerHTML = await request(slides);
    pages = Array.from(template.content.querySelectorAll('#native > [data-title]'), (slide,i)=>({
      tag:'P'+String(i+1).padStart(2,'0'), title:slide.dataset.title,
      note:slide.dataset.note, url:reader(i+1)
    }));
  }
  async function index() {
    if (indexing || (experiments.length && pages.length)) return;
    indexing = true;
    await Promise.allSettled([experiments.length || loadLessons(),pages.length || loadPages()]);
    indexing = false;
    if (library.open && query.value) results();
  }
  function results() {
    const term = query.value.trim().toLowerCase();
    const groups = term ? [
      notes, series, business, {name:'AI 实验课',entries:experiments}, {name:'课件',entries:pages},
      {name:'AI 早报',entries:headlines}
    ] : topics;
    const list = $('results');
    list.replaceChildren();
    for (const {name,entries} of groups) {
      const found = entries.filter(row=>!term ||
        [row.tag,row.title,row.note].join(' ').toLowerCase().includes(term));
      if (!found.length) continue;
      list.append(element('h3',name+' · '+found.length));
      for (const {tag,title,url} of found) {
        const a = link('',url);
        a.append(element('span',tag),title,icon(url.startsWith('/')?'chevron':'arrow'));
        list.append(a);
      }
    }
    if (term && indexing) list.append(element('p','正在读取课程目录…'));
    else if (term && (!experiments.length || !pages.length)) {
      list.append(element('p','部分索引加载失败，请清空搜索框按专题浏览。'));
    }
    if (!list.firstChild) list.append(element('p','没有找到相关内容。试试「注意力」、PPO、D001 或「商业帝国」。'));
    list.scrollTop = 0;
  }
  function openLibrary(search) {
    menu(false);
    $('dialog-title').textContent = search ? '搜索专题' : '全部专题';
    query.value = '';
    results();
    library.showModal();
    (search ? query : $('close')).focus({preventScroll:true});
    index();
  }
  $('all').onclick = () => openLibrary(false);
  $('search').onclick = () => openLibrary(true);
  $('close').onclick = () => library.close();
  library.onclick = e => {
    if (e.target === library || e.target.closest('a')) library.close();
  };
  query.oninput = results;
  query.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing && query.value.trim()) $('results').querySelector('a')?.click();
  };
  document.addEventListener('keydown',e=>{
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      menu(false);
      $('menu').focus();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='k') {
      e.preventDefault();
      if (library.open) query.focus();
      else openLibrary(true);
    }
  });

  // Only accept the two curated feeds used by the AI Infra page.
  const sources = [['github','GitHub Trending'],['hn','Hacker News']];
  function valid(item,key) {
    if (!item || ![item.name,item.summary,item.title,item.url].every(v=>typeof v==='string' && v.trim())) return false;
    try {
      const url = new URL(item.url);
      if (url.protocol !== 'https:' || url.username || url.password) return false;
      return key === 'github' ? url.hostname === 'github.com' :
        /^https:\/\/news\.ycombinator\.com\/item\?id=\d+$/.test(item.discussion);
    } catch { return false }
  }
  function article(item,key) {
    const card = element('article');
    const title = link(item.title,item.url,'story');
    title.append(icon('arrow'));
    const meta = element('div','','meta');
    meta.append(element('span',item.name));
    if (key === 'hn' && item.url !== item.discussion) meta.append(link('讨论',item.discussion));
    const details = element('details');
    const summary = element('summary','摘要');
    summary.setAttribute('aria-label','摘要 · '+item.title);
    details.append(summary,element('p',item.summary));
    card.append(title,meta,details);
    return card;
  }
  let lastData, lastFetch = 0;
  async function refresh() {
    if (document.hidden || Date.now()-lastFetch < 60000) return;
    lastFetch=Date.now();
    try {
      const raw = await request(plan+'daily.json');
      if (raw === lastData) { $('edition').textContent = $('edition').dataset.date; return }
      const data = JSON.parse(raw);
      const groups = sources.map(([key,name])=>{
        const feed = data[key];
        if (!/^\d{4}-\d{2}-\d{2}$/.test(feed?.date) || !Array.isArray(feed.items)) return null;
        const items = feed.items.filter(item=>valid(item,key)).slice(0,6);
        return items.length ? {key,name,items,date:feed.date} : null;
      }).filter(Boolean);
      if (!groups.length) throw Error('Empty briefing');
      const same = groups.length === 2 && groups[0].date === groups[1].date;
      const stories = $('stories');
      const columns = [], searchEntries = [];
      for (const {name,items,key,date} of groups) {
        const col = element('section','','source');
        const head = element('h3');
        const logo = key === 'github' ? icon('github-icon') : element('span','Y','hn');
        logo.setAttribute('aria-hidden','true');
        head.append(logo,name);
        if (!same) head.append(element('small',date));
        col.append(head);
        for (const item of items) {
          col.append(article(item,key));
          searchEntries.push({tag:key==='github'?'GitHub':'HN',title:item.title,note:item.name,url:item.url});
        }
        columns.push(col);
      }
      headlines = searchEntries;
      stories.replaceChildren(...columns);
      const edition = same ? groups[0].date.replace(/-/g,' / ') : groups.length===1?'部分来源暂不可用':'';
      $('edition').textContent = $('edition').dataset.date = edition;
      lastData = raw;
      if (library.open && query.value) results();
      indicateSection();
    } catch {
      $('edition').textContent = lastData ? '暂未更新' : '加载失败';
      if (!lastData && !$('retry')) {
        const retry = element('button','重新加载','more');
        retry.id='retry';
        retry.onclick=()=>{lastFetch=0;refresh()};
        $('stories').append(retry);
      }
    }
  }
  refresh();
  document.addEventListener('visibilitychange',refresh);
  window.setInterval(refresh,15*60*1000);
})();

