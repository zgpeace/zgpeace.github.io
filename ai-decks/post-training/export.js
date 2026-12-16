// 本地逐页编码，复用一张画布，避免同时解码所有页面。
(function(){
const W=1600,H=1000,navy='#122345',ink='#172541',muted='#455978',teal='#107463';
const one=(node,s)=>node.querySelector(s),all=(node,s)=>Array.from(node.querySelectorAll(s));
const content=(node,s)=>one(node,s)?.textContent.trim()||'';
function paint(ctx,card,pageNo,total,picture){
 const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
 function label(value,x,y,width,height,size,color=ink,bold=false){
  if(!value)return;
  let lines=[];
  for(;size>=13;size--){
   ctx.font=(bold?'bold ':'')+size+'px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
   let line='';lines=[];
   for(const word of value.match(/[a-zA-Z0-9_.%+ⁿ-]+|./gu)||[]){
    if(line&&ctx.measureText(line+word).width>width){lines.push(line);line=''}
    line+=line?word:word.trimStart();
   }
   if(line)lines.push(line);
   if(lines.length*size*1.4<=height)break;
  }
  ctx.fillStyle=color;ctx.textBaseline='top';
  lines.forEach((l,i)=>ctx.fillText(l,x,y+i*size*1.4,width));
 }
 box(0,0,W,H,'#ffffff');
 label(card.dataset.title,56,28,1330,65,41,navy,true);
 label(String(pageNo).padStart(2,'0')+' / '+total,1410,36,155,54,29,teal,true);
 box(56,98,1488,3,'#cdd9ea');
 if(picture){
  const ratio=Math.min(1488/picture.width,750/picture.height);
  const w=picture.width*ratio,h=picture.height*ratio;
  ctx.drawImage(picture,(W-w)/2,111+(750-h)/2,w,h);
 }else if(one(card,'table')){
  label(all(card,'.pay6 strong').map(a=>a.textContent+' · '+a.nextElementSibling.textContent).join('     /     '),56,124,1488,54,32,teal,true);
  label(content(card,'.pay6 p')+' '+content(card,'.scope6'),56,183,1488,90,25);
  const widths=[204,157,279,312,536];
  all(card,'tr').forEach((row,i)=>{
   let x=56,y=i?346+(i-1)*102:282;
   box(x,y,1488,i?101:64,i?(i%2?'#eef3fa':'#f8fafd'):navy);
   Array.from(row.children).forEach((cell,k)=>{
    let w=widths[k];
    if(i&&k===0){
     label(cell.firstChild.textContent,x+14,y+14,w-28,42,26,ink,true);
     label(content(cell,'span'),x+14,y+56,w-28,37,21,muted);
    }else label(cell.textContent,x+14,y+13,w-28,i?78:42,24,i?ink:'#fff',!i);
    x+=w;
   });
  });
 }else if(one(card,'figure')){
  label(content(card,'.lesson small'),56,145,1460,60,28,teal,true);
  label(content(card,'h3'),56,222,1480,100,46,navy,true);
  all(card,'figure div').forEach((row,i)=>{
   const y=360+i*126;
   label(content(row,'span'),56,y,260,70,34,ink,true);
   box(340,y,parseFloat(one(row,'i').style.width)*10,54,i?teal:'#4964bb');
   label(content(row,'strong'),1370,y,145,67,37,navy,true);
  });
  label(content(card,'figcaption'),56,600,1470,60,28,muted);
  label(content(card,'.take'),56,689,1470,66,34,teal,true);
  label(content(card,'.take + p'),56,763,1470,102,30);
 }else{
  label(content(card,'h3'),56,142,1460,136,44,navy,true);
  all(card,'.blocks > div').forEach((block,i)=>{
   let x=56+i*506;
   box(x,303,454,6,[teal,'#4b54b7','#986127'][i]);
   label(content(block,'small')+'   '+content(block,'b'),x,343,462,91,32,navy,true);
   label(content(block,'p'),x,440,455,240,30);
  });
  label(content(card,'.take'),56,708,1488,105,32,teal,true);
  if(one(card,'.experiment'))label('单步成功率 '+content(card,'#probText')+'    步骤数 '+content(card,'#stepsText')+'    全部成功 '+content(card,'#overall'),56,816,1488,48,25,navy);
 }
 const note=card.dataset.note+(one(card,'.reconcile')?'   当前试算：'+content(card,'#balance'):'');
 label(note,56,876,1488,69,24,muted);
 const credit=content(card,'.credit');
 label((credit.includes('→')||credit.includes('↓')?'':credit)||'AI 狂人日记    /    LLM 后训练进化指南',56,958,1488,36,19,muted);
}
// PDF 1.4。只把本地 JPEG 字节写入流，偏移量按字节计算。
function pdfWriter(count){
 const pieces=[],offsets=[0];let bytes=0;
 function append(x){pieces.push(x);bytes+=typeof x==='string'?x.length:x.size}
 function obj(n,s){offsets[n]=bytes;append(n+' 0 obj\n'+s)}
 append('%PDF-1.4\n');
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
 obj(2,'<< /Type /Pages /Count '+count+' /Kids ['+Array.from({length:count},(_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>\nendobj\n');
 return {
  add(i,jpeg){
   const id=3+i*3,draw='q 960 0 0 600 0 0 cm /Pic Do Q\n';
   obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 960 600] /Resources << /XObject << /Pic '+(id+2)+' 0 R >> >> /Contents '+(id+1)+' 0 R >>\nendobj\n');
   obj(id+1,'<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream\nendobj\n');
   obj(id+2,'<< /Type /XObject /Subtype /Image /Width '+W+' /Height '+H+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.size+' >>\nstream\n');
   append(jpeg);append('\nendstream\nendobj\n');
  },
  finish(){
   const start=bytes;
   append('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
   offsets.slice(1).forEach(pos=>append(String(pos).padStart(10,'0')+' 00000 n \n'));
   append('trailer\n<< /Root 1 0 R /Size '+offsets.length+' >>\nstartxref\n'+start+'\n%%EOF\n');
   return new Blob(pieces,{type:'application/pdf'});
  }
 };
}
async function generate(cards,indices,report){
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d'),pdf=pdfWriter(indices.length);
 try{
  for(const [j,index] of indices.entries()){
   report(j+1,index+1);
   const card=cards[index],source=one(card,'img');
   let img=null;
   if(source){
    img=new Image();img.src=source.src;
    await img.decode();
   }
   paint(ctx,card,index+1,cards.length,img);
   const data=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.93));
   if(data?.type!=='image/jpeg')throw Error('JPEG');
   pdf.add(j,data);
  }
  return pdf.finish();
 }finally{canvas.width=canvas.height=1}
}
const panel=document.getElementById('pdfPanel'),link=document.getElementById('pdfLink'),status=document.getElementById('pdfStatus');
const actions=all(panel,'button');
let currentUrl='';
async function download(single){
 let current=1;
 const deck=Array.from(document.getElementById('native').children);
 const indices=single?[deck.findIndex(c=>!c.hidden)]:deck.map((_,i)=>i);
 actions.forEach(b=>b.disabled=true);link.hidden=true;
 if(currentUrl)URL.revokeObjectURL(currentUrl);
 try{
  const blob=await generate(deck,indices,(i,n)=>{current=n;status.textContent='正在生成 '+i+' / '+indices.length+' 页…'});
  currentUrl=URL.createObjectURL(blob);link.href=currentUrl;
  link.download='LLM-Post-Training-'+(single?'p'+current:deck.length+'p')+'.pdf';
  link.hidden=false;status.textContent='PDF 已生成。如未自动下载，请点击右侧链接。';
  link.click();
 }catch(err){status.textContent='第 '+current+' 页生成失败，请检查网络后重试。';console.error(err)}
 finally{actions.forEach(b=>b.disabled=false)}
}
actions[0].onclick=()=>download(false);actions[1].onclick=()=>download(true);
})();
