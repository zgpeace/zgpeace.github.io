// Render once per size or theme. All control points are in the design coordinate space.
(() => {
  const wave = document.getElementById('wave');
  const knot = document.getElementById('knot');
  const tau = 2 * Math.PI;
  const mix = (a,b,t) => a + (b-a)*t;
  const {sin,cos} = Math;

  function paint(canvas, width, height) {
    const ctx = canvas.getContext('2d');
    const scale = Math.min(devicePixelRatio || 1, 2, 3000/canvas.clientWidth);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    ctx.setTransform(canvas.width/width, 0, 0, canvas.height/height, 0, 0);
    return ctx;
  }
  function glow(ctx, x,y, rx,ry, color) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(rx,ry);
    const halo = ctx.createRadialGradient(0,0,0,0,0,1);
    halo.addColorStop(0, color);
    halo.addColorStop(.56, color.slice(0,7) + Math.round(parseInt(color.slice(7),16)*.35).toString(16).padStart(2,'0'));
    halo.addColorStop(1, color.slice(0,7)+'00');
    ctx.fillStyle = halo;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  function drawWave() {
    const dark = document.documentElement.classList.contains('night');
    const ratio = wave.clientWidth / wave.clientHeight;
    const ctx = paint(wave,1440,540);
    if (!ctx) return;
    // Lower the two crests on narrow screens to keep the title area clear.
    const narrow = Math.max(0,Math.min(1,(2.4-ratio)/1.54));
    ctx.translate(0,207*narrow);
    ctx.scale(1,1-.395*narrow);
    const gradient = ctx.createLinearGradient(0,0,1440,0);
    const colors = ['#008aff','#06b9ff','#236afa','#5142f5','#7f53ff','#aa4bff','#ec4eca','#ff6c70','#ff9a47'];
    colors.forEach((color,i)=>gradient.addColorStop(i/8,color));
    glow(ctx,120,290,490,260,'#37c5ff46');
    glow(ctx,410,394,430,147,'#4235ff40');
    glow(ctx,910,416,420,120,'#ac38ff39');
    glow(ctx,1190,300,380,250,'#ff5ed836');
    glow(ctx,1450,263,300,260,'#ffa0414d');
    if (dark) ctx.globalCompositeOperation='lighter';

    // Each pair of cubic splines defines the edges of a twisted sheet.
    function silk(a,b,opacity,curvature,weight=1) {
      const lines=125;
      for (let i=0;i<=lines;i++) {
        const t=i/lines;
        ctx.beginPath();
        const c=a.map((v,j)=>mix(v,b[j],t)+
          (j%2 ? curvature : 0)*Math.sin(Math.PI*t)*cos(j*.7));
        ctx.moveTo(c[0],c[1]);
        for(let j=2;j<c.length;j+=6) ctx.bezierCurveTo(...c.slice(j,j+6));
        ctx.strokeStyle=gradient;
        ctx.globalAlpha=(.32+.68*Math.pow(Math.abs(2*t-1),2)) * opacity * (dark?.54:1);
        ctx.lineWidth=(i%6===0?.98:.58)*weight;
        ctx.stroke();
      }
    }
    silk([-20,124, 250,80, 260,466, 733,450, 1120,437, 1140,104, 1460,121],
         [-20,322, 280,425, 422,373, 741,431, 1131,513, 1205,425, 1460,306], .36,21);
    silk([-20,261, 224,322, 292,478, 648,444, 1032,399, 1120,363, 1460,193],
         [-20,146, 278,41, 306,512, 676,466, 1094,412, 1135,169, 1460,269], .52,22);
    silk([-20,195, 194,141, 340,421, 582,441, 1050,485, 1150,131, 1460,185],
         [-20,391, 215,478, 404,337, 673,406, 1002,490, 1146,454, 1460,258], .48,26);
    silk([-20,213, 212,73, 317,532, 743,452, 1135,379, 1112,105, 1460,203],
         [-20,313, 248,564, 416,300, 766,422, 1176,564, 1246,239, 1460,317], .37,-12);
    silk([-20,322, 230,550, 426,332, 739,412, 1123,509, 1136,300, 1460,373],
         [-20,401, 217,515, 472,389, 748,438, 1030,508, 1180,451, 1460,245], .3,12);
    // Pinpoints follow the flow, with repeatable scattering around its edges.
    let seed=932;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    ctx.globalCompositeOperation='source-over';
    for(let i=0;i<5500;i++) {
      const x=1440*random(), t=Math.abs(x/720-1);
      const width=48+135*t;
      const y=445 - 228*t*t +(random()+random()+random()-1.5)*width;
      const light=random()<.65;
      ctx.fillStyle=light?'white':gradient;
      ctx.globalAlpha=light?.85*random():.48*random();
      ctx.beginPath();
      ctx.arc(x,y, (.35+random()**3*1.35)*(1+narrow*.5),0,tau);
      ctx.fill();
    }
    ctx.globalAlpha=1;
  }

  // A family of closed filaments around a trefoil, projected into the card.
  function drawKnot() {
    const ctx=paint(knot,400,300);
    if (!ctx) return;
    glow(ctx,207,169,196,138,'#692aff78');
    glow(ctx,152,96,126,104,'#3433f674');
    ctx.globalCompositeOperation='lighter';
    const colors=ctx.createLinearGradient(-138,-88,137,100);
    ['#265dff','#7952ff','#e15aff','#8e48ff'].forEach((color,i)=>colors.addColorStop(i/3,color));
    ctx.strokeStyle=colors;
    ctx.fillStyle='white';
    ctx.translate(203,160);
    ctx.rotate(.38);
    for(let k=0;k<143;k++) {
      const s=k*tau/143;
      ctx.beginPath();
      for(let j=0;j<=500;j++) {
        const t=tau*j/500, u=s+3*t;
        const dx = cos(t)+4*cos(2*t), dy = -sin(t)+4*sin(2*t);
        const offset = (27*cos(u)+5*sin(3*t))/Math.hypot(dx,dy);
        const x = 44*(sin(t)+2*sin(2*t)) + dy*offset;
        const y = 37*(cos(t)-2*cos(2*t)) - dx*offset + 9*sin(u);
        ctx.lineTo(x,y);
        if((k*21+j*7)%59===0) {
          ctx.globalAlpha=.16+cos(u)**8*.42;
          ctx.fillRect(x,y,.85,.85);
        }
      }
      ctx.lineWidth=.54;
      ctx.globalAlpha=.23+.17*sin(s*8);
      ctx.stroke();
    }
  }
  let frame;
  function schedule() {
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{ drawWave();drawKnot() });
  }
  new ResizeObserver(schedule).observe(wave);
  window.addEventListener('resize',schedule);
  window.addEventListener('home-theme',schedule);
})();
