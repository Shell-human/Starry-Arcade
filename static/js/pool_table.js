/* Table coordinates (840 × 420), camera, cue guides and replay. The
   authoritative stroke is always evaluated by the server-side worker. */
(function(host){
  'use strict';
  const pi=Math.PI,tau=2*pi,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const balls=['#fff9e9','#ffb418','#2564ee','#eb3a4b','#8651dc','#ff7223','#11a376','#a52144','#171e34',
    '#ffb418','#2564ee','#eb3a4b','#8651dc','#ff7223','#11a376','#a52144','#ffde2f','#21c571','#a6532b','#2584fa','#ff8ebe','#12172b'];
  const palettes={
    pine:['松石绿','#179480','#0b786b','#06423f','#0c6657','#174336','#ac6843','#693329','#2b1620','#e7b970'],
    lake:['湖水蓝','#219dca','#1677a5','#0b3b67','#136497','#213968','#96765c','#493d45','#151526','#c7e6f4'],
    wine:['酒红','#bb405b','#942944','#5e1231','#80213f','#4c1738','#b57c42','#774126','#3d1722','#f5cc87']
  };
  const pockets=[0,420,840].flatMap(x=>[[x,0],[x,420]]);
  const object=(pieces,n)=>pieces.find(p=>p[0]===n);
  const tint=(n,snooker)=>snooker&&n&&n<16?'#f32849':balls[n];
  function valid(pieces,x,y){
    return x>=10&&x<=830&&y>=10&&y<=410&&
      !pieces.some(([n,u,v])=>n&&Math.hypot(x-u,y-v)<20.05)&&
      !pockets.some(([u,v])=>Math.hypot(x-u,y-v)<25);
  }
  function cast(pieces,x,y,dx,dy,ignore=-1){
    const h=dx>0?(830-x)/dx:dx<0?(10-x)/dx:Infinity;
    const v=dy>0?(410-y)/dy:dy<0?(10-y)/dy:Infinity;
    let best=Math.min(h,v),ball,pocket;
    for(const piece of pieces){
      const [n,u,w]=piece;
      if(!n||n===ignore)continue;
      const px=u-x,py=w-y;
      const span=dx*px+dy*py;
      if(span<=0)continue;
      const q=400-(dx*py-dy*px)**2;
      if(q<=0)continue;
      const dist=Math.max(0,span-Math.sqrt(q));
      if(dist<best){best=dist;ball=piece}
    }
    for(const p of pockets){
      const px=p[0]-x,py=p[1]-y,span=dx*px+dy*py;
      if(span<=0)continue;
      const q=(p[0]===420?18.5:22.5)**2-(dx*py-dy*px)**2;
      if(q<=0)continue;
      const dist=Math.max(0,span-Math.sqrt(q));
      if(dist<best){best=dist;pocket=p;ball=null}
    }
    return {x:x+dx*best,y:y+dy*best,ball,pocket,wall:h<v?'x':'y',distance:best};
  }
  function analyze(pieces,angle,allowed,guide='full'){
    const white=object(pieces,0);
    if(!white)return;
    const [,cx,cy]=white;
    let dx=Math.cos(angle),dy=Math.sin(angle);
    const line=[[cx,cy]];
    let h=cast(pieces,cx,cy,dx,dy);
    if(guide==='short'&&h.distance>147)return {line:[line[0],[cx+dx*147,cy+dy*147]],short:true};
    line.push([h.x,h.y]);
    if(!h.ball&&!h.pocket&&guide==='full'){
      if(h.wall==='x')dx*=-.78;else dy*=-.78;
      const mag=Math.hypot(dx,dy);dx/=mag;dy/=mag;
      h=cast(pieces,h.x,h.y,dx,dy);
      line.push([h.x,h.y]);
    }
    const result={line,pocket:h.pocket||null,ball:h.ball?.[0]||0,bad:!!h.pocket};
    if(h.ball){
      const [n,x,y]=h.ball;
      result.bad=!allowed.includes(n);
      if(guide!=='full')return result;
      const dx0=x-h.x,dy0=y-h.y,len=Math.hypot(dx0,dy0)||1;
      const ax=dx0/len,ay=dy0/len;
      const tip=cast(pieces,x,y,ax,ay,n);
      result.object=[[x,y],[tip.x,tip.y]];
      result.destination=tip.pocket;
      const dot=ax*dx+ay*dy,tx=dx-ax*dot,ty=dy-ay*dot;
      if(Math.hypot(tx,ty)>.072){
        const m=Math.hypot(tx,ty),bound=cast(pieces,h.x,h.y,tx/m,ty/m,n);
        const span=Math.min(162,Math.max(0,(bound.distance-1)/m));
        result.deflect=[[h.x,h.y],[h.x+tx*span,h.y+ty*span]];
      }
    }
    return result;
  }
  function expand(motion){
    const pieces=new Map(),frames=[],spin=new Map();
    for(const entries of motion.frames){
      for(const p of entries){
        const [n,x,y]=p;
        if(x===undefined){pieces.delete(n);continue}
        const before=pieces.get(n);
        if(before){
          const dx=x-before[1],dy=y-before[2];
          const [a,b]=spin.get(n)||[0,0];
          spin.set(n,[a+dx/10,b+dy/10]);
        }
        pieces.set(n,[n,x,y,...spin.get(n)||[0,0]]);
      }
      frames.push([...pieces.values()]);
    }
    const events=[];
    for(const [j,a,b,x,y,force] of motion.hits)events.push({k:'impact',pos:j/motion.interval,x,y,force});
    for(const [,j,x,y,force] of motion.rails)events.push({k:'rail',pos:j/motion.interval,x,y,force});
    for(const [n,j,x,y] of motion.drops)events.push({k:'pocket',n,pos:j/motion.interval,x,y});
    events.sort((a,b)=>a.pos-b.pos);
    return {...motion,frames,events,total:(frames.length-1)*1000/motion.fps+220};
  }
  function sample(motion,ms){
    const k=clamp(ms*motion.fps/1000,0,motion.frames.length-1);
    const i=Math.floor(k),frac=k-i;
    const left=motion.frames[i],right=motion.frames[i+1];
    const roll=left.map(p=>{
      const [n,x,y,u,v]=p;
      const dest=right&&object(right,n);
      if(!dest){
        if(!right)return [n,x,y,0,0];
        const aim=motion.drops.find(d=>d[0]===n);
        return [n,x+(aim[2]-x)*frac,y+(aim[3]-y)*frac,0,0,1-.82*frac];
      }
      const dx=dest[1]-x,dy=dest[2]-y;
      const speed=clamp(Math.hypot(dx,dy)/1.9);
      return [n,x+dx*frac,y+dy*frac,Math.sin(u+dx*frac/10)*speed,Math.sin(v+dy*frac/10)*speed];
    });
    return {pieces:roll,k,flash:motion.events.filter(e=>e.pos<=k&&k-e.pos<10)};
  }
  function projection(cam,angle,cx,cy){
    const dx=Math.cos(angle),dy=Math.sin(angle),pitch=.311;
    const c=Math.cos(pitch),s=Math.sin(pitch);
    function proj(x,y,h=0){
      if(!cam)return [60+x,60+y,1];
      const a=(x-cx)*dx+(y-cy)*dy+315,u=-(x-cx)*dy+(y-cy)*dx;
      const v=172-h;
      const scale=750/Math.max(20,a*c+v*s);
      return [480+u*scale,270+(v*c-a*s)*scale,scale];
    }
    function project(pts,h=0){
      if(!cam)return pts.map(([x,y])=>[x+60,y+60]);
      // Near-plane clipping in table space keeps corners behind the camera
      // out of the projected felt and rail polygons.
      const reach=([x,y])=>(x-cx)*dx+(y-cy)*dy+272;
      const output=[];
      for(let i=0;i<pts.length;i++){
        const p=pts[i],q=pts[(i+1)%pts.length],a=reach(p),b=reach(q);
        if(a>=0)output.push(proj(...p,h));
        if((b>=0)!==(a>=0)){
          const k=a/(a-b);
          output.push(proj(p[0]+k*(q[0]-p[0]),p[1]+k*(q[1]-p[1]),h));
        }
      }
      return output;
    }
    return {cam,proj,project,dx,dy};
  }

  const cache=new Map();
  function path(c,pts,ink,width=0){
    if(pts.length<2)return;
    c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);
    if(width){c.lineWidth=width;c.strokeStyle=ink;c.stroke()}
    else{c.closePath();c.fillStyle=ink;c.fill()}
  }
  function dot(c,x,y,r,col){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill();
  }
  function rim(c,color,line=1){
    c.strokeStyle=color;c.lineWidth=line;c.stroke();
  }
  function gradient(c,y1,y2,...tones){
    const d=c.createLinearGradient(0,y1,0,y2);
    tones.forEach((col,i)=>d.addColorStop(i/(tones.length-1),col));return d;
  }
  function radial(c,x,y,r,...tones){
    const d=c.createRadialGradient(x,y,0,x,y,r);
    tones.forEach((col,i)=>d.addColorStop(i/(tones.length-1),col));return d;
  }
  function pocket(c,P,x,y,border){
    const r=x===420?18.5:22.5;
    const [u,v,s]=P.proj(x,y,1);
    if(s>5||u<-120||u>1080||v>665)return;
    c.save();c.translate(u,v);
    c.scale(s,P.cam?s*clamp(s*.24,.17,.98):s);
    const brass=gradient(c,-r-3,r+3,border,'#57382c',border,'#fae5b6','#5c3326');
    dot(c,0,0,r+5.15,brass);rim(c,'#130e19',1);
    dot(c,0,0,r+2.8,'#3f2926');
    dot(c,0,0,r,radial(c,0,-4,r+4,'#030716','#050813','#121827','#090914'));
    rim(c,'#170d17');
    c.beginPath();c.arc(0,0,r-3,.41,pi-.41);rim(c,'#eca0673e',1.5);
    c.restore();
  }
  function night(c,angle){
    c.fillStyle=gradient(c,0,320,'#070e1e','#152439','#11182a','#100f1a');c.fillRect(0,0,960,540);
    const dx=160*(angle*6/pi%1);
    for(let j=-1;j<=7;j++){
      const x=j*160-dx;
      c.fillStyle='#111c2e';c.fillRect(x,0,12,291);
      c.fillStyle='#94c6ef20';c.fillRect(x+1,0,2,240);
      c.fillStyle=gradient(c,0,167,'#172740','#253152','#192c49');c.fillRect(x+26,0,119,170);
      for(let k=0;k<6;k++){
        const a=x+28+k*19,h=22+Math.cos(k*4)*17;
        c.fillStyle='#0e1e30';c.fillRect(a,70-h,20,110+h);
        for(let n=0;n<4;n++)if((k*3+n)%3){
          c.fillStyle=n%2?'#ffcb8b76':'#b8e6fa94';
          c.fillRect(a+3+(k*n)%10,74-h+n*10,3.7,3);
        }
      }
      const light=radial(c,x+6,54,62,'#ffd693ce','#f7bd603f','#d8994500');
      c.fillStyle=light;c.fillRect(x-58,-8,128,128);
      c.fillStyle='#ffedc5';c.fillRect(x+2,41,8,28);
      c.fillStyle='#8b6342';c.fillRect(x,38,12,4);c.fillRect(x,70,12,3);
    }
    c.fillStyle=gradient(c,80,214,'#09152b00','#09152baa','#090f1d');c.fillRect(0,70,960,470);
    c.fillStyle='#efab6c4d';c.fillRect(0,102,960,2);
  }

  function paintTable(c,P,palette,snooker,angle){
    const t=palettes[palette],[,center,mid,side,cushion,cut,wood,rail,shade,border]=t;
    if(P.cam)night(c,angle);
    const plane=(pts,h,ink,width=0)=>path(c,P.project(pts,h),ink,width);
    const top=(pad,h,col,ir=16)=>{
      const r=ir,l=-pad,k=840+pad,b=420+pad;
      plane([[l+r,l],[k-r,l],[k,l+r],[k,b-r],[k-r,b],[l+r,b],[l,b-r],[l,l+r]],h,col);
    };
    c.lineCap=c.lineJoin='round';
    if(!P.cam){
      c.save();c.shadowColor='#030b1f';c.shadowBlur=42;c.shadowOffsetY=13;
      top(47,-18,'#090b16');c.restore();
    }
    top(46,-20,'#080d17');
    top(45,-13,shade);
    top(44,1,border);
    top(43,5,gradient(c,13,525,wood,rail,shade,wood,rail,shade));
    if(!P.cam){
      // End grain follows each of the four rails.
      c.save();c.clip();
      for(let j=0;j<4;j++){
        c.save();c.translate(480,270);c.rotate(j*pi/2);
        const end=j%2?210:420,dy=j%2?-420:-210;
        for(let i=0;i<37;i++){
          const y=dy-43+i*.82;
          c.beginPath();c.moveTo(-end-42,y);
          for(let x=-end-42;x<=end+48;x+=13)c.lineTo(x,y+Math.sin(x*.028+i*.17)*1.18+Math.cos(x*.012)*.87);
          rim(c,i%2?'#16102327':'#ffdda820',.5+i%3*.75);
        }
        c.restore();
      }
      c.restore();
    }
    top(40,6,'#ffdab040');
    top(38.2,6,gradient(c,14,516,rail,wood,shade,rail,shade));
    top(22.5,7,border);top(20.5,7,shade);top(17,6,side);
    const cloth=radial(c,429,P.cam?357:238,P.cam?895:544,center,mid,side);
    top(0,0,cloth,0);
    c.save();c.clip();
    if(!P.cam){
      let seed=4687;
      const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
      for(const f of ['#caffff10','#03122615']){
        c.fillStyle=f;
        for(let n=0;n<15600;n++)c.fillRect(next()*840+60,next()*420+60,.5+next(),.35+next()*.65);
      }
    }
    const x=snooker?166:207;
    path(c,[P.proj(x,0),P.proj(x,420)],'#ecffea6b',1.16);
    if(snooker){
      const d=[];
      for(let i=0;i<=45;i++)d.push(P.proj(166-93*Math.sin(i*pi/45),210+93*Math.cos(i*pi/45)));
      path(c,d,'#ecffea74',1.24);
    }
    for(const px of snooker?[166,420,575,765]:[207,608]){
      const [x,y,s]=P.proj(px,210);dot(c,x,y,2.4*s,'#f1ffe873');
    }
    if(!P.cam){
      const v=c.createLinearGradient(0,57,0,81);
      v.addColorStop(0,'#00091eb8');v.addColorStop(1,'#00091e00');
      c.fillStyle=v;c.fillRect(60,60,840,22);
      const d=c.createLinearGradient(0,459,0,481);
      d.addColorStop(0,'#00091e00');d.addColorStop(1,'#00091e9c');
      c.fillStyle=d;c.fillRect(60,459,840,22);
    }
    c.restore();
    for(const [x0,y0,dx,dy,l] of [[0,0,1,0,840],[840,0,0,1,420],[840,420,-1,0,840],[0,420,0,-1,420]]){
      const at=(a,b)=>[x0+a*dx+b*dy,y0+a*dy-b*dx];
      const rails=l===840?[[26,396],[444,814]]:[[26,394]];
      for(const [a,b] of rails){
        plane([at(a,0),at(b,0),at(b+12,18),at(a-12,18)],.5,cut);
        plane([at(a+1,0),at(b-1,0),at(b+10,16),at(a-10,16)],7,cushion);
        plane([at(a,0),at(b,0),at(b+1,2),at(a-1,2)],7,'#aff4dd47');
        plane([at(a-4,6),at(b+4,6),at(b+5,8),at(a-5,8)],7,'#fbfffc15');
        plane([at(a-8,13),at(b+8,13),at(b+9,16),at(a-9,16)],8,'#020f305b');
        for(const [s,r] of [[a,-1],[b,1]]){
          plane([at(s,0),at(s+12*r,18),at(s+15*r,18),at(s+4*r,-.6)],7,shade);
        }
      }
      for(let i=105;i<l;i+=105){
        if(i===420)continue;
        plane([at(i-3.4,30),at(i,25),at(i+3.4,30),at(i,35)],10,'#fff1cc');
      }
      for(const [s,r] of [[0,1],[l,-1]]){
        plane([at(s,23),at(s+28*r,24),at(s+35*r,42),at(s-24*r,42)],9,gradient(c,0,523,wood,border,rail,border));
        plane([at(s+3*r,22),at(s+24*r,23),at(s+29*r,41),at(s-20*r,41)],9,shade);
      }
    }
    for(const [x,y] of pockets)pocket(c,P,x,y,border);
  }
  function surface(c,P,palette,snooker,angle){
    if(P.cam){paintTable(c,P,palette,snooker,angle);return}
    const key=palette+Number(snooker);
    if(!cache.has(key)){
      if(cache.size>=2)cache.delete(cache.keys().next().value);
      const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;
      const b=cv.getContext('2d');b.scale(2,2);
      paintTable(b,P,palette,snooker,angle);cache.set(key,cv);
    }
    c.drawImage(cache.get(key),0,0,960,540);
  }
  function sphere(c,n,x,y,r,snooker=false,rot=0,spinA=0,spinB=0){
    if(!r||r<=0)return;
    const stripe=n>8&&n<=15,col=tint(n,snooker);
    c.save();c.translate(x,y);c.scale(r,r);
    dot(c,0,0,1,stripe?'#fff6e8':col);
    c.clip();
    c.save();c.rotate(rot);
    if(stripe){
      c.save();c.rotate(spinA*.7);
      const off=spinB*.46;
      c.beginPath();c.moveTo(-1.2,-.57);c.quadraticCurveTo(0,-.65+off*2,1.2,-.57);
      c.lineTo(1.2,.57);c.quadraticCurveTo(0,.65+off*2,-1.2,.57);c.closePath();
      c.fillStyle=col;c.fill();c.restore();
    }
    if(n&&!snooker){
      c.translate(spinA*.39,spinB*.39);
      c.rotate(spinA*1.52+spinB*1.33);
      dot(c,0,0,.575,'#fff9e9');
      c.fillStyle='#050f23';c.font='900 '+(n>9?.785:.927)+'px Arial, sans-serif';
      c.textBaseline='middle';c.textAlign='center';c.fillText(n,0,.052);
    }else if(!n&&(spinA||spinB)){
      dot(c,spinA*.69,spinB*.69,.115,'#cb4a37b9');
    }
    c.restore();
    const gl=c.createRadialGradient(-.37,-.43,.04,-.04,-.08,1.12);
    gl.addColorStop(0,'#fffffe9a');gl.addColorStop(.14,'#fffaf145');gl.addColorStop(.38,'#fff5ed00');
    gl.addColorStop(.68,'#06112214');gl.addColorStop(.91,'#03081681');gl.addColorStop(1,'#141930dd');
    dot(c,0,0,1,gl);
    c.beginPath();c.arc(0,0,.76,3.75,4.79);rim(c,'#ffffffa7',.12);
    c.beginPath();c.arc(0,0,.88,.35,1.88);rim(c,'#fefeff2d',.076);
    dot(c,-.34,-.63,.109,'#fffffcf4');
    c.restore();
  }
  function spin(cv,offset){
    const c=cv.getContext('2d'),s=cv.width/64;c.setTransform(s,0,0,s,0,0);c.clearRect(0,0,64,64);
    c.lineJoin=c.lineCap='round';
    sphere(c,0,32,32,30);path(c,[[32,9],[32,55]],'#49648686',1);
    path(c,[[9,32],[55,32]],'#49648686',1);
    c.beginPath();c.arc(32,32,22,0,tau);rim(c,'#52749370',1);
    dot(c,32+offset[0]*48,32-offset[1]*48,5,'#d83748');rim(c,'#922535',1);
  }
  function cue(c,P,white,power,shift=0){
    const [,x,y]=white;
    const back=19+power*26-shift;
    const tip=(length,w=0)=>[x-P.dx*(length+back)-P.dy*w,y-P.dy*(length+back)+P.dx*w];
    const segments=[
      [0,3.3,3.1,3.2,'#6dcee7'],[3.3,16,3.2,3.45,'#fff6db'],[16,185,3.45,5,'#e7b774'],
      [185,190,5,5,'#fff1ba'],[190,255,5,5.6,'#512727'],[255,262,5.6,5.6,'#ffe3a2'],[262,305,5.6,6.1,'#1d1823']
    ];
    for(const [a,b,r,s,col] of segments){
      const pts=[tip(a,-r),tip(a,r),tip(b,s),tip(b,-s)];
      path(c,P.project(pts.map(([x,y])=>[x+2,y+6]),0),'#080f2565');
      path(c,P.project(pts,12),col);
      path(c,P.project([tip(a,0),tip(a,r),tip(b,s),tip(b,0)],12),'#260b263b');
      path(c,P.project([tip(a,-r*.8),tip(a,-r*.45),tip(b,-s*.45),tip(b,-s*.8)],12),'#fffffd63');
    }
  }
  function guide(c,P,aim){
    if(!aim)return;
    const ink=aim.bad?'#ff998f':'#fff7dc';
    const points=arr=>arr.map(p=>P.proj(...p,10));
    const pts=points(aim.line),[x,y,s]=pts.at(-1);
    c.save();
    c.setLineDash([8,7]);
    path(c,pts,ink,2.22);
    c.setLineDash([]);
    if(!aim.short){
      dot(c,x,y,10*s,'#fdffff33');rim(c,ink,1.97);
      if(pts.length>2){
        const [x0,y0]=pts[1];dot(c,x0,y0,4,'#ffe8ad');
      }
    }
    if(aim.object){
      const ray=points(aim.object);
      path(c,ray,aim.bad?'#ff797b':'#edff8a',2.18);
      const [a,b,z]=ray[0];c.beginPath();c.arc(a,b,z*13.8,0,tau);rim(c,aim.bad?'#ff9981':'#edff97',2.18);
      if(aim.destination||aim.suggested){
        const [x,y,s]=P.proj(...(aim.destination||aim.suggested),3);
        // A shallow practice line may reach the cushion first. Mark the
        // intended pocket separately so the guide does not promise a pot.
        if(!aim.destination)c.setLineDash([6,5]);
        c.beginPath();c.arc(x,y,s*24.9,0,tau);rim(c,'#fbff91',3);
        c.setLineDash([]);
      }
      if(aim.deflect){c.setLineDash([2,6]);path(c,points(aim.deflect),'#d4ffffc2',2.3)}
    }
    c.restore();
  }

  function draw(cv,o){
    const {pieces,origin=pieces,snooker=false,tall=false,cam=false,palette='pine',angle=0,
      power=.69,show=false,aim,ghost,flash=[],step=0,recoil=0,lens=false}=o;
    const c=cv.getContext('2d');
    const w=tall?540:o.crop||960,h=tall?960:540;
    if(cv.width!==w*2){cv.width=w*2;cv.height=h*2}
    c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,w,h);
    c.lineCap=c.lineJoin='round';
    c.save();
    if(tall){c.translate(0,960);c.rotate(-pi/2)}
    else if(cam&&w<960)c.translate((w-960)*.5,0);
    const white=object(origin,0)||[0,210,210];
    const P=projection(cam,angle,white[1],white[2]);
    surface(c,P,palette,snooker,angle);
    if(show&&!ghost)guide(c,P,aim);
    const order=pieces.map(([n,x,y,u,v,size=1])=>[n,...P.proj(x,y,10),u,v,size,...P.proj(x,y,0)])
      .filter(([,x,y,s])=>s<6&&x>-86&&x<1046&&y>-70&&y<620).sort((a,b)=>a[3]-b[3]);
    for(const [n,,,s,,,size,x,y] of order){
      const r=16*s*size;
      if(!r)continue;
      c.save();
      c.translate(x+1.6*s,y+(cam?1.8:3)*s);c.scale(1,cam?.53:.86);
      dot(c,0,0,r,radial(c,0,0,r,'#041026b9','#04102673','#04102600'));c.restore();
    }
    if(show&&!ghost)cue(c,P,white,power,recoil);
    for(const [n,x,y,s,u,v,size] of order){
      c.save();if(ghost&&!n)c.globalAlpha=.38;
      sphere(c,n,x,y,10*s*size,snooker,tall?pi/2:0,u,v);
      c.restore();
    }
    for(const event of flash){
      const [x,y,s]=P.proj(event.x,event.y,5);
      if(s>4)continue;
      const t=clamp((step-event.pos)/10);
      c.save();c.globalAlpha=1-t;
      if(event.k==='pocket'){
        c.beginPath();c.arc(x,y,(16+t*21)*s,0,tau);
        rim(c,event.n?'#ffd689':'#ff756d',3.2*(1-t));
        for(let i=0;i<8;i++){
          const a=i*pi/4,r=(20+t*21)*s;
          dot(c,x+Math.cos(a)*r,y+Math.sin(a)*r,2*s,'#fff2bf');
        }
      }else if(event.force>50&&t<.5){
        c.beginPath();c.arc(x,y,3+21*t*s,0,tau);rim(c,'#eeffef87',1.6);
      }
      c.restore();
    }
    if(ghost){
      const [x,y]=P.proj(...ghost,10),ok=valid(pieces,...ghost);
      sphere(c,0,x,y,10);c.beginPath();c.arc(x,y,17,0,tau);rim(c,ok?'#9affcb':'#ff6b79',3);
      if(!ok){
        path(c,[[x-8,y-8],[x+8,y+8]],'#ed3e42',3);path(c,[[x-8,y+8],[x+8,y-8]],'#ed3e42',3);
      }
    }
    c.restore();
    if(lens&&!cam&&(aim||ghost)){
      const [x,y]=P.proj(...(ghost||aim.line.at(-1)),10),tx=tall?y:x,ty=tall?960-x:y;
      const r=tall?116:105,cx=tx>w/2?r+30:w-r-30,cy=ty<h*.42?h-r-30:r+30;
      c.save();
      dot(c,cx,cy,r,'#07192b');
      c.clip();
      const half=r/2.5;
      c.drawImage(cv,(tx-half)*2,(ty-half)*2,half*4,half*4,cx-r,cy-r,2*r,2*r);
      c.restore();
      c.beginPath();c.arc(cx,cy,r,0,tau);rim(c,'#bdd9ecf0',4.3);
    }
  }
  function world(cv,event,tall){
    const r=cv.getBoundingClientRect(),x=(event.clientX-r.left)/r.width,y=(event.clientY-r.top)/r.height;
    if(tall)return [(1-y)*960-60,x*540-60];
    return [x*960-60,y*540-60];
  }
  const api={valid,analyze,expand,sample,projection,draw,sphere,spin,object,tint,palettes,world,clamp,
    clear:()=>cache.clear()};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else host.PoolTable=api;
})(globalThis);
