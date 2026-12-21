(()=>{
 'use strict';
 const slides=[...document.querySelectorAll('.slide')], count=slides.length;
 if(!count)return;
 const $=id=>document.getElementById(id);
 let selected=1;
 document.documentElement.classList.add('js');
 function fromURL(){let n=Number(new URL(location.href).searchParams.get('slide'));return Number.isInteger(n)&&n>=1&&n<=count?n:1}
 function render(n,update=false){
  selected=Math.max(1,Math.min(count,n));slides.forEach((s,i)=>s.classList.toggle('active',i+1===selected));
  for(const a of document.querySelectorAll('[data-go]')){if(Number(a.dataset.go)===selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
  $('count').textContent=selected+' / '+count;$('progress').value=selected;$('prev').disabled=selected===1;$('next').disabled=selected===count;
  if(update){const u=new URL(location.href);u.searchParams.set('slide',selected);u.hash='reader';history.pushState(null,'',u);$('reader').scrollIntoView({block:'start',behavior:'instant'});}
 }
 $('prev').onclick=()=>render(selected-1,true);$('next').onclick=()=>render(selected+1,true);
 $('toc').addEventListener('click',e=>{const a=e.target.closest('[data-go]');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();$('toc').open=false;render(Number(a.dataset.go),true)});
 addEventListener('popstate',()=>render(fromURL()));
 document.addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||/INPUT|TEXTAREA|BUTTON|SELECT|SUMMARY|A/.test(e.target.tagName)||e.target.isContentEditable)return;if(e.key==='ArrowLeft'&&selected>1){e.preventDefault();render(selected-1,true)}else if(e.key==='ArrowRight'&&selected<count){e.preventDefault();render(selected+1,true)}});
 $('pdf').onclick=()=>window.print();
 render(fromURL());
 const review=$('review');
 if(review){const simulate=()=>{const r=Number(review.value);$('reviewValue').value=String(r);const rows=[1,3,5].map(k=>{let t=0,done=0;for(let i=1;i<=15;i++){t=Math.max(t,6*Math.ceil(i/k))+r;if(t<=90)done++}return [k,6*Math.ceil(15/k),t,done,15*r]});
 $('simulation').innerHTML='<div class="tablewrap"><table><thead><tr><th>Agent 数</th><th>机器完成 (min)</th><th>验收完成 (min)</th><th>90 min 内合格数</th><th>人工 (min)</th></tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';};review.addEventListener('input',simulate);simulate();}
})();
