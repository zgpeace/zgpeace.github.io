'use strict';
// The diagram and all controls below read only the bundled, versioned lesson data.
function labNode(tag, cls, text) {
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(text!==undefined) node.textContent=text;
  return node;
}
function paintExperiment(w){
  const c=infraViz.charts[w-1], slider=$('parameter');
  $('chartName').textContent=c.title;
  $('knob').textContent=c.knob;
  $('chartNote').textContent=c.note;
  slider.min=c.min;
  slider.max=c.max;
  slider.value=c.start;
  // Preserve the visual scale while sliding so an unchanged value stays still.
  const peak=Math.max(...Array.from({length:c.max-c.min+1},(_,i)=>
    Math.max(...c.calc(c.min+i).map(r=>r[1]))));
  function draw(){
    const x=Number(slider.value);
    $('parameterValue').textContent=x;
    $('bars').replaceChildren(...c.calc(x).map(([name,value])=>{
      const row=labNode('div','vizRow');
      const track=labNode('div','vizTrack');
      const bar=labNode('div','vizBar');
      bar.style.width=(value/peak*100)+'%';
      track.append(bar);
      row.append(labNode('span','',name),track,labNode('strong','',Number(value.toFixed(3))+(c.unit?' '+c.unit:'')));
      return row;
    }));
  }
  slider.oninput=draw;
  $('resetViz').onclick=()=>{slider.value=c.start;draw()};
  draw();
}
function renderLesson(item){
  const {n,q,w}=item, key=code(n), d=labs[n], unitNumber=w||q*4, u=units[unitNumber-1];
  if($('day')){
    $('day').href=$('task').href='#'+key;
    $('lessonTitle').textContent=key+' · '+d.title;
  }
  if($('workshop').dataset.day===key)return;
  $('workshop').dataset.day=key;
  $('level').textContent='M'+q+'  /  '+(w?'W'+pad(w,3):'阶段作品')+'  ·  '+d.level;
  $('objective').textContent=d.goal;
  $('why').textContent=d.why;
  $('diagramName').textContent=d.fig[0];
  $('diagram').replaceChildren(...d.fig.slice(1).map((s,i)=>{
    const box=labNode('div','frame');
    box.append(labNode('span','number','0'+(i+1)),labNode('span','',s));
    return box;
  }));
  $('prompt').textContent=d.task;
  $('stretch').textContent=d.stretch;
  $('proof').textContent=d.check;
  $('colab').href=d.url;
  $('colab').textContent='在 Colab 写 '+key+' ↗';
  $('notebook').href=docs+'notebooks/M'+q+'.ipynb';
  $('githubDay').href=docs+'plan/M'+q+'.md#'+key.toLowerCase();
  const exercise='# '+key+' · '+d.title+'\n# '+d.task+'\n\n'+d.starter+'\n\n'+d.tests+'\nprint("基础断言通过，请补一个边界测试。")\n';
  $('skeleton').textContent=exercise;
  $('answer').textContent=d.code+'\n\n'+d.tests+'\nprint("参考解通过")';
  $('copyStatus').textContent='';
  $('copyStarter').onclick=async()=>{
    try{
      await navigator.clipboard.writeText(exercise);
      $('copyStatus').textContent='已复制题目、函数骨架和测试。';
    }catch{
      $('workBox').open=true;
      const range=document.createRange();
      range.selectNodeContents($('skeleton'));
      const selection=window.getSelection();
      selection.removeAllRanges();selection.addRange(range);
      $('copyStatus').textContent='已选中代码，请使用系统复制功能。';
    }
  };
  $('getPython').onclick=()=>{
    const a=labNode('a');
    a.href=URL.createObjectURL(new Blob([exercise],{type:'text/plain;charset=utf-8'}));
    a.download=key+'.py';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  };
  $('weekSource').textContent=u.source+' ↗';
  $('weekSource').href=u.url;
  $('tryit').textContent=u.tryit;
  $('weekTag').textContent='W'+pad(unitNumber,3)+' · 参数实验 · 教学模拟';
  $('workBox').open=false;$('answerBox').open=false;
  $('challengeBox').open=false;
  $('projectTitle').textContent='M'+q+' 阶段作品 · '+window.coursePhases[q-1];
  $('outcome').textContent=window.courseOutcomes[q-1];
  $('replayLab').href=d.url.split('#')[0]+'#scrollTo=project-replay';
  $('projectBox').open=!w;
  paintExperiment(unitNumber);
}

