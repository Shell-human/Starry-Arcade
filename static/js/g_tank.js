(()=>{
  'use strict';
  const {H,esc,cue,reducedMotion,setText,fieldScales,editing,stopArcade,setCleanup,respawnLabel,
    isTouchDevice,touchToggleBtnHtml,makeFx,bindJoystick,bindHoldButton,lerp,lerpAngle,arcadeSettings,
    presentReport,variants}=ArcadeKit;
  const tape=ArcadeKit.recorder(8000,56);
  const tau=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const kits={scout:['游骑','高速转场'],rover:['先锋','装填最快'],anvil:['重锤','穿箱双反弹']};
  const grounds={
    grove:['松林哨所','#254d41','#213d3a','#719299','#11312d','#6fa754','#9eeb83','#b9ff9c'],
    mesa:['日落矿场','#72483a','#5b3832','#bf8770','#401f23','#9a6c42','#ffcb65','#ffda88'],
    port:['潮汐码头','#18546b','#163f56','#7896b0','#0b2238','#368e80','#69ffd4','#8af5e4'],
    frost:['极光前哨','#294e71','#22385d','#8da9d2','#192141','#5387bc','#b6f0ff','#b5eaff']
  };
  let snap,before,painted,fx,lastNews,localAim,stopHands,cellLayer,foliage,specs,scars;
  const paper=(w,h=w)=>{
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv;
  };
  function dot(c,x,y,r,tone){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=tone;c.fill();
  }
  function box(c,x,y,w,h,r,tone){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=tone;c.fill();
  }
  function stroke(c,ink,w){c.strokeStyle=ink;c.lineWidth=w;c.stroke()}
  function line(c,pts,ink="#fff",w=2){
    c.beginPath();
    for(const p of pts)c.lineTo(...p);
    if(w)stroke(c,ink,w);
    else{c.closePath();c.fillStyle=ink;c.fill()}
  }
  function gradient(c,y0,y1,...colors){
    const fill=c.createLinearGradient(0,y0,0,y1);
    colors.forEach((tone,i)=>fill.addColorStop(i/(colors.length-1),tone));
    return fill;
  }
  function glow(c,x,y,r,ink){
    const fill=c.createRadialGradient(x,y,0,x,y,r);
    fill.addColorStop(0,ink+'ab');fill.addColorStop(1,ink+'00');c.fillStyle=fill;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function steel(c,scheme,n){
    box(c,0,2,40,38,3,scheme[4]);
    box(c,.7,.4,38.6,36,3,gradient(c,0,36,scheme[3],scheme[4]));stroke(c,'#020d2466',1.3);
    box(c,3,3,34,30,4,scheme[3]);stroke(c,'#c4e7ff45',1.2);
    box(c,6,6,28,23.5,3,'#11203554');
    for(const x of [5,35])for(const y of [5,31]){
      dot(c,x,y,1.8,'#07172e84');dot(c,x,y-.6,.92,'#c1edffab');
    }
    if(n%3===0){
      for(let i=0;i<3;i++)line(c,[[10+i*7,23],[16+i*7,13]],'#ffdf8bba',3.75);
    }else{
      line(c,[[9,12],[31,12]],'#dfefff40',1.4);
      for(let y=16;y<25;y+=4)line(c,[[12,y],[28,y]],'#0814276d',1.6);
    }
  }
  function crate(c,n){
    box(c,1,2,38,38,5,'#392226');
    box(c,2,1,36,35,3,'#c46c3e');stroke(c,'#562d29',1.8);
    box(c,4,3,32,30,2,'#96532b');stroke(c,'#ffe09d',1.6);
    for(let i=0;i<3;i++){
      box(c,6+9.65*i,5,8.6,26,1,i%2?'#b76637':'#ce8144');
      box(c,7.4+9.65*i,7,1,9+(i+1)*3,1,'#f6b65e85');
    }
    for(const d of [1,-1]){
      const pts=[[20+14*d,5],[20-14*d,31]];
      line(c,pts,'#7e462f',6.7);line(c,pts,'#eeab60',4.6);
    }
    for(const x of [6,34])for(const y of [5,32])dot(c,x,y,1.43,'#77352b');
    if(n%4===0)box(c,17,15,6,6,1,'#eedaac');
  }
  function bushes(scheme){
    const cv=paper(92),c=cv.getContext('2d');c.scale(2,2);c.translate(23,23);
    box(c,-19,-19,38,38,7,scheme[4]+'c9');
    for(let i=0;i<18;i++){
      const x=(i*23%31)-15,y=(i*19%31)-15;
      c.save();c.translate(x,y);c.rotate(i*1.572);
      c.beginPath();c.moveTo(-7,4);c.quadraticCurveTo(-4,-9,8,-6);c.quadraticCurveTo(6,7,-7,4);
      c.fillStyle=gradient(c,-6,6,i%2?scheme[6]:scheme[5],scheme[5],scheme[4]);c.fill();
      stroke(c,scheme[4]+'97',.7);
      line(c,[[-5,3],[4,-3]],scheme[6]+'99',.95);c.restore();
    }
    return cv;
  }
  function scene(s){
    const key=s.arena+'|'+s.map.map(r=>r.join('')).join('');
    if(cellLayer?.dataset.key===key)return cellLayer;
    cellLayer=paper(1600,1120);
    cellLayer.dataset.key=key;
    const scheme=grounds[s.arena],g=cellLayer.getContext('2d');
    foliage=bushes(scheme);
    g.scale(2,2);
    g.fillStyle=gradient(g,0,560,scheme[1],scheme[2],scheme[1]);g.fillRect(0,0,800,560);
    for(let r=0;r<14;r++)for(let c=0;c<20;c++){
      const n=r*37+c*53+r*c*41,kind=s.map[r][c];
      g.save();g.translate(c*40,r*40);
      if(!kind||kind===3){
        if((r+c)%2===0){g.fillStyle='#d6eaff05';g.fillRect(0,0,40,40)}
        if(s.arena==='port'){
          g.strokeStyle='#8cccfa26';g.lineWidth=.8;g.strokeRect(0,0,40,40);
          dot(g,4,4,1.4,'#95dce646');
        }else{
          for(let j=0;j<5;j++)dot(g,(n+j*17)%38,(n*n+31*j)%38,1.1+j*.23,j%2?'#ffffff0f':'#010b2133');
          if(n%3===1){
            for(let j=0;j<3;j++)line(g,[[15+j*4,22],[11+j*7,17-(n+j)%5]],scheme[6]+'40',1.7);
          }
        }
        if([6,7].includes(r)||[9,10].includes(c)){
          g.fillStyle=scheme[7]+'0f';g.fillRect(0,0,40,40);
          if((r+c)%4===1)line(g,[[16,16],[20,20],[16,24]],'#eee4cd30',3.2);
        }
        if(kind===3)box(g,0,0,40,40,3,scheme[5]+'69');
      }else if(kind===1)steel(g,scheme,n);
      else crate(g,n);
      g.restore();
    }
    return cellLayer;
  }
  function wheel(c,shadow){
    box(c,-16,-5,32,10,3,shadow?'#081024':'#172136');
    if(shadow)return;
    for(let i=-14;i<=14;i+=4){
      box(c,i,-4.3,2.55,8.6,1,'#64748d');
      box(c,i,-4,2.2,1.5,.7,'#a1b2c7');
    }
  }
  function rover(c,p,t){
    const {x,y,kit,color,angle,hull,recoil,driving}=p;
    const big=kit==='anvil',light=kit==='scout';
    c.save();c.translate(x,y);
    c.lineJoin='round';c.lineCap='round';
    c.save();c.translate(0,3);c.rotate(hull);
    box(c,-17,-17,34,34,8,'#02081eb8');c.restore();
    c.save();c.rotate(hull);
    if(p.speed&&driving){
      for(const d of [-11,11])line(c,[[-16,d],[-26-Math.sin(t*.027+d)*5,d]],'#94f8ffae',3.6);
    }
    for(const d of [-1,1]){
      c.save();c.translate(0,d*11.45);wheel(c,false);
      if(driving)box(c,-13+(t*.065%23),-4.1,3,8,1,'#ffd480');
      c.restore();
    }
    box(c,-14.5,-11,30,22,light?7:3,gradient(c,-12,13,'#f6ffff',color,color,'#09132a'));
    stroke(c,'#071329',1.9);
    if(big)for(const d of [-1,1]){
      box(c,-18,d*9-3.5,7,7,1,'#ffcf76');stroke(c,'#13192e',1.25);
      box(c,10,d*9-3.5,6,7,1,color);stroke(c,'#13192e',1.25);
    }
    for(const d of [-1,1]){
      dot(c,13,6*d,1.9,'#ffffd6');dot(c,-12,6*d,1.6,'#ff775f');
    }
    if(light)line(c,[[-9,-9],[-6,0],[-9,9]],'#fff3d2',1.9);
    c.restore();c.rotate(angle);
    const length=big?26:light?21:23;
    const barrel=length-(recoil||0)*5;
    box(c,0,-4.5,barrel,9,1.6,'#080e22');
    box(c,0,-2.8,barrel,5.6,1.5,gradient(c,-3,3,'#f4ffff','#8297b3','#2f4057'));
    if(!light){
      box(c,barrel-5.5,-5.4,7,10.8,1.45,big?'#ffc563':'#8faaca');stroke(c,'#1b2940',1.8);
    }
    const coat=gradient(c,-11,11,'#fff',color,color,'#14243b');
    if(big){box(c,-11,-10,19,20,3,coat);stroke(c,'#0a1125',2)}
    else{dot(c,-1.5,0,light?8.5:10,coat);stroke(c,'#0a1125',1.9)}
    if(light)line(c,[[-4,-4],[2,0],[-4,4]],'#fff',2.4);
    else if(big)line(c,[[-5,0],[1,0]],'#ffe2a5',3);
    else{dot(c,-2,0,4.8,'#314969');dot(c,-3,-1,2.8,'#a6e9ff')}
    if(p.triple){
      for(const d of [-1,1])line(c,[[8,5*d],[16,8*d]],'#ffa55b',3);
    }
    if(recoil>.8){
      glow(c,barrel+4,0,14,'#ffb083');dot(c,barrel+4,0,5.8,'#fffbc7');
    }
    c.restore();
  }


  function core(c,x,y,t,factor=1){
    c.save();c.translate(x,y+Math.cos(t*.005)*2.4);c.scale(factor,factor);
    c.lineJoin='round';glow(c,0,0,43,'#ffe397');
    line(c,[[0,-18],[14,-2],[0,17],[-14,-2]],'#ff9946',0);stroke(c,'#fffbc0',2.4);
    line(c,[[0,-15],[0,13],[11,-2]],'#ffe773',0);
    line(c,[[0,-15],[-11,-2],[-2,-5]],'#fff7d3',0);dot(c,1,-2,4,'#fff8b2');
    c.restore();
  }

  function objective(c,s,t,you){
    if(s.zone){
      const {x,y,r,owner,contested,target}=s.zone;
      const a=s.tanks.find(p=>p.id===owner);
      const ink=contested?'#ffac79':a?.color||'#95ffe8';
      c.save();c.translate(x,y);c.rotate(t*.00037);
      dot(c,0,0,r,ink+'28');stroke(c,ink+'89',5);
      c.beginPath();c.setLineDash([14,8]);c.arc(0,0,r-6,0,tau);stroke(c,ink,2.5);
      c.setLineDash([]);c.restore();
      if(a){
        c.beginPath();c.arc(x,y,r,-tau*.25,-tau*.25+tau*a.points/target);stroke(c,'#fff7c7',5);
      }
      c.save();c.translate(x,y);
      if(c.canvas.dataset.upright==='true')c.rotate(-Math.PI/2);
      box(c,-23,-12,46,24,12,'#0b2335bf');
      c.textAlign='center';c.fillStyle='#edffff';c.font='800 14px system-ui';
      c.fillText(contested?'争夺':a?String(a.points):'据点',0,5);c.restore();
    }
    if(!s.core)return;
    const f=s.core,ours=you===f.carrier;
    for(const [x,y] of f.pads){
      const ink=ours?'#ffdf8b':'#91fff2';
      c.save();c.translate(x,y);
      glow(c,0,0,56,ink);
      dot(c,0,0,35,'#11354ad6');stroke(c,ink,3);
      c.beginPath();c.arc(0,0,28,0,tau);c.setLineDash([9,6]);c.lineDashOffset=-t*.02;stroke(c,ink,2);c.setLineDash([]);
      for(let i=0;i<2;i++)line(c,[[-11,-12+i*10],[0,-4+i*10],[11,-12+i*10]],ink,3.3);
      line(c,[[-14,8],[-14,14],[14,14],[14,8]],ink,3.8);
      c.restore();
    }
    if(ours){
      const d=([u,v])=>Math.hypot(u-f.x,v-f.y);
      const to=d(f.pads[0])<d(f.pads[1])?f.pads[0]:f.pads[1];
      c.save();c.setLineDash([4,8]);c.lineDashOffset=-t*.026;
      line(c,[[f.x,f.y],to],'#ffe38ac4',3);c.restore();
    }
    if(!f.carrier){
      if(f.delay){
        dot(c,400,280,19,'#0b223cba');c.fillStyle='#fff2bc';c.textAlign='center';
        c.font='bold 18px system-ui';c.fillText(Math.ceil(f.delay),400,286);
      }else core(c,f.x,f.y,t);
    }
  }
  function prize(c,item,t){
    const k=item.k,color={triple:'#ffaf74',speed:'#9ff5ab',shield:'#9af7ff'}[k];
    c.save();c.translate(item.x,item.y+Math.sin(t/176)*1.8);glow(c,0,0,27,color);
    box(c,-13,-13,26,26,7,'#12233a');stroke(c,color,2.5);
    if(k==='triple'){
      for(let i=-1;i<=1;i++){
        c.save();c.rotate(i*.48);line(c,[[0,-9],[-2,-5],[-2,6],[2,6],[2,-5]],color,0);c.restore();
      }
    }else if(k==='speed')line(c,[[1,-10],[-7,2],[0,2],[-2,10],[7,-2],[1,-2]],color,0);
    else line(c,[[0,-9],[-8,-6],[-6,4],[0,9],[6,4],[8,-6]],color,0);
    c.restore();
  }
  let aimGuide;
  function guide(s,p){
    const a=Number.isFinite(localAim)?localAim:p.angle;
    if(aimGuide&&aimGuide.map===s.map&&aimGuide.x===p.x&&aimGuide.y===p.y&&
      aimGuide.a===a&&aimGuide.kit===p.kit&&aimGuide.triple===p.triple)return aimGuide;
    const rays=TankPath.preview(s.map,s.tile,specs[p.kit],p.x,p.y,a,p.triple);
    return aimGuide={map:s.map,x:p.x,y:p.y,a,kit:p.kit,triple:p.triple,rays,risk:rays.some(r=>r.risk)};
  }
  function sight(c,s,p){
    const {rays,risk}=guide(s,p);
    c.save();c.lineCap='round';
    for(const {points:pts,side,risk:danger} of rays){
      c.setLineDash(side?[3,6]:[7,6]);
      let ink=side?'#ffe4b4':'#ffdf93',returning=false;
      for(let i=1;i<pts.length;i++){
        const {x,y,type}=pts[i],from=pts[i-1];
        const warn=returning&&danger;
        c.beginPath();c.moveTo(from.x,from.y);c.lineTo(x,y);
        stroke(c,warn?'#ff7184ed':ink+(side?'94':'cd'),warn?3.2:side?1.7:2.4);
        if(type==='end')continue;
        if(type==='ricochet')returning=true;
        ink=type==='brick'?'#aefaff':'#ff977d';
        dot(c,x,y,side?3:4,'#071328');dot(c,x,y,side?2:2.8,ink);
        if(returning&&danger&&type==='ricochet'){
          c.save();c.setLineDash([]);c.beginPath();c.arc(x,y,6.5,0,tau);stroke(c,'#ff8798',2.2);c.restore();
        }
      }
    }
    if(risk){
      c.setLineDash([]);
      for(const a of [0,tau/2]){
        c.beginPath();c.arc(p.x,p.y,26,a-.54,a+.54);stroke(c,'#ff758aff',3.2);
      }
    }
    c.restore();
  }
  function draw(cv,s,you,now,pointer=null,review=false){
    const c=cv.getContext('2d'),t=reducedMotion.matches?0:now;
    const upright=cv.dataset.upright==='true';
    c.save();c.scale(2,2);
    if(upright){c.translate(560,0);c.rotate(Math.PI*.5)}
    const me=s.tanks.find(a=>a.id===you);
    c.drawImage(scene(s),0,0,800,560);
    if(!review){
      fx.applyShake(c);
      if(scars.length){
        scars=scars.filter(p=>now-p.at<5500);
        for(const p of scars){
          c.save();c.globalAlpha=Math.min(1,1.6-(now-p.at)/3500);
          if(p.dust){
            c.translate(p.x,p.y);c.rotate(p.a);
            box(c,-14,-12,6,4,1,'#020a1b52');box(c,-14,8,6,4,1,'#020a1b52');
          }else{
            dot(c,p.x,p.y,16,'#070e2159');
            for(let a=0;a<tau;a+=.78){
              const r=16+6*Math.sin(a*5);
              dot(c,p.x+Math.cos(a)*r,p.y+Math.sin(a)*r,5,'#070d1a40');
            }
          }
          c.restore();
        }
      }
    }
    objective(c,s,t,you);
    for(const item of s.items)prize(c,item,t);
    const mix=review?1:clamp((now-painted)/33,0,1);
    const units=s.tanks.filter(p=>p.alive&&(!p.in_bush||p.id===you)).map(a=>{
      const b=mix<1&&before?.tanks.find(b=>a.id===b.id&&b.alive&&Number.isFinite(b.x)&&b.deaths===a.deaths);
      const data=b?{...a,x:lerp(b.x,a.x,mix),y:lerp(b.y,a.y,mix),angle:lerpAngle(b.angle,a.angle,mix),hull:lerpAngle(b.hull,a.hull,mix)}:{...a};
      if(a.id===you&&!review&&Number.isFinite(localAim))data.angle=localAim;
      return data;
    });
    const mine=units.find(a=>a.id===you);
    for(let r=1;r<13;r++)for(let col=1;col<19;col++)if(s.map[r][col]===3){
      if(mine?.in_bush&&Math.hypot(mine.x-(col+.5)*40,mine.y-(r+.5)*40)<55)c.globalAlpha=.45;
      c.drawImage(foliage,col*40-3,r*40-3,46,46);c.globalAlpha=1;
    }
    if(mine&&!review)sight(c,s,mine);
    for(const p of units){
      const {x,y,shield}=p;
      if(shield){
        dot(c,x,y,25.4,'#75f2f224');stroke(c,'#97fbff',2.25);
        c.save();c.setLineDash([13,12]);c.lineDashOffset=t*.015;
        c.beginPath();c.arc(x,y,29,0,tau);stroke(c,'#aeffffb0',1.5);c.restore();
      }
      rover(c,p,t);
      if(p.id===s.core?.carrier){
        c.beginPath();c.arc(x,y,23,0,tau);stroke(c,'#ffdf78',3.65);
        core(c,x,y-23,t,.62);
      }
      if(p.id===you&&!review){
        const progress=clamp(1-p.cd/specs[p.kit].reload,0,1);
        if(progress<1){
          c.beginPath();c.arc(x,y,21.4,-tau*.25,-tau*.25+tau*progress);stroke(c,'#ffdd87',3);
        }
      }
    }
    const tags=upright?units.map(p=>({...p,x:560-p.y,y:p.x})):units;
    const maxX=upright?560:800,maxY=upright?800:560;
    c.save();
    if(upright)c.setTransform(2,0,0,2,0,0);
    const size=clamp(5.7*(fieldScales.get(cv)||3.3),13,27);
    const taken=[];
    c.font='800 '+size+'px system-ui';c.textBaseline='middle';c.textAlign='center';
    for(const a of tags.slice().sort((a,b)=>Number(b.id===you)-Number(a.id===you))){
      const self=a.id===you,carrier=s.core?.carrier===a.id;
      const v=s.zone||s.core?a.points:a.kills;
      const tag=(self?a.in_bush?'潜伏':'我':Array.from(a.name).slice(0,size>21?2:4).join(''))+' '+v;
      const w=c.measureText(tag).width+11,h=size+6;
      const x=clamp(a.x,w/2+3,maxX-3-w*.5);
      const candidate=[a.y-(carrier?37:24)-h/2,a.y+24+h/2];
      const y=candidate.find(y=>y>h*.5&&y<maxY-h*.5&&!taken.some(p=>Math.abs(x-p.x)<.5*(p.w+w)&&Math.abs(y-p.y)<h+1)&&
        !tags.some(p=>Math.abs(x-p.x)<w*.5+16&&Math.abs(y-p.y)<h*.5+16));
      if(!y)continue;
      taken.push({x,y,w});
      box(c,x-w*.5,y-h*.5,w,h,8,self?'#ffe394':'#09142dd9');
      c.fillStyle=self?'#251831':'#fff';c.fillText(tag,x,y+.25);
    }
    c.restore();
    for(const b of s.bullets){
      const x=lerp(b.px,b.x,mix),y=lerp(b.py,b.y,mix);
      line(c,[[b.px,b.py],[x,y]],b.c+'be',6.5);
      dot(c,x,y,5.6,'#0b142b');dot(c,x,y,4.5,b.ric?'#ffb88b':'#fff69c');
      dot(c,x-1,y-1,2.4,'#fff');
    }
    if(!review)fx.draw(c);
    if(pointer&&!review&&me?.alive){
      const [x,y]=pointer;
      c.beginPath();c.arc(x,y,10,0,tau);stroke(c,'#fff5c3c4',2);dot(c,x,y,2.5,'#ffda8b');
    }
    c.restore();
  }


  function lobby(el,S,h){
    const {options:o,kits:picks,fields}=S.game;
    const you=S.players.find(p=>p.id===S.you);
    const chosen=picks[S.you]||'rover';
    const routes=['random',...Object.keys(fields)];
    const extra=`<div class="tk-garage">${arcadeSettings(S,h)}
      ${S.players.some(p=>p.is_ai)?`<div class="ax-option"><strong>电脑</strong>${['club','pro'].map(k=>
        `<button class="sec sm" data-level="${k}" aria-pressed="${o.level===k}" ${h?'':'disabled'}>${k==='pro'?'挑战':'休闲'}</button>`).join('')}</div>`:''}
      <div class="tk-rule"><b>场地</b><small>最长 3 分钟</small></div>
      <div class="tk-fields">${routes.map(k=>`<button class="sec" data-field="${k}" aria-pressed="${o.arena===k}" ${h?'':'disabled'}>
      ${k==='random'?'<span aria-hidden="true">⤨</span>':'<canvas width="100" height="70"></canvas>'}${k==='random'?'轮换':fields[k][0]}</button>`).join('')}</div>
      <div class="tk-rule"><b>我的战车</b><small>每人可单独选车</small></div>
      <div class="tk-options">${Object.entries(kits).map(([key,[name,tip]])=>`<button class="sec" data-kit="${key}" aria-pressed="${key===chosen}">
        <canvas width="202" height="124"></canvas><b>${name}</b><small>${tip}</small></button>`).join('')}</div>
      <div class="tk-kit-note">车速 ${specs[chosen].speed}　·　装填 ${specs[chosen].reload.toFixed(2)} 秒　·　反弹 ${specs[chosen].bounce} 次</div></div>`;
    el.innerHTML=H.renderLobbyPanel('坦克大战','移动和瞄准可以分开操作。开炮后会暂时暴露位置，草丛里适合等对手露头。',extra,h,S);
    el.querySelectorAll('[data-field]').forEach(btn=>{
      const key=btn.dataset.field;
      if(h)btn.onclick=()=>H.sendAction('set_options',{arena:key});
      if(key==='random')return;
      const g=btn.firstElementChild.getContext('2d'),[name,a,b,c,d,e,f]=grounds[key];
      for(const [r,row] of fields[key][1].entries())for(const [col,kind] of row.entries()){
        g.fillStyle=[b,c,'#e5956d',f][kind];
        g.fillRect(col*5,r*5,5,5);
      }
      if(o.mode!=='classic')dot(g,50,35,o.mode==='control'?8:4,'#ffe797');
    });
    el.querySelectorAll('[data-kit]').forEach(btn=>{
      const c=btn.firstElementChild.getContext('2d'),kit=btn.dataset.kit;
      c.scale(2.78,2.78);
      rover(c,{x:34,y:22,color:you?.color||'#ff9c81',angle:-.42,hull:-.13,kit},0);
      btn.onclick=()=>H.sendAction('kit',{key:kit});
    });
    if(h)el.querySelectorAll('.tk-garage [data-level]').forEach(btn=>btn.onclick=()=>H.sendAction('set_options',{level:btn.dataset.level}));
  }
  function status(s,me){
    if(!me)return;
    const elapsed=s.left;
    setText('tk-timer',Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0'));
    document.getElementById('tk-timer')?.classList.toggle('urgent',elapsed<=15);
    const score=s.core||s.zone?'points':'kills';
    setText('tk-kills',me[score]);
    const notes=me.buff_time.map((v,i)=>v?['盾','三发','加速'][i]+v+'s':'').filter(Boolean);
    setText('tk-buffs',notes.join(' ')||kits[me.kit][0]);
    const name=id=>id===me.id?'我':Array.from(s.tanks.find(p=>p.id===id)?.name||'').slice(0,4).join('');
    let text='橙线是反弹路径';
    if(s.core){
      const f=s.core;
      if(f.carrier)text=f.carrier===me.id?'开到亮起的接收站':name(f.carrier)+' 正在护送';
      else if(f.delay)text='能量核 '+Math.ceil(f.delay)+' 秒后出现';
      else if(f.return_in)text='地上的能量核 '+Math.ceil(f.return_in)+'s 后归位';
      else text='拾取中央能量核';
    }else if(s.zone){
      text=s.zone.contested?'争夺中 · 暂停计分':s.zone.owner?name(s.zone.owner)+' 占领据点':'进入中央圆环';
    }
    setText('tk-feed',s.tick-lastNews<60?s.kill_feed.at(-1)||text:text);
    const danger=me.alive&&guide(s,me).risk;
    const label=!me.alive?respawnLabel(me):danger?'当心回弹':me.in_bush?'潜伏 · 开炮显形':me.cd?'装填中':'炮弹就绪';
    document.getElementById('tk-status')?.classList.toggle('tk-risk',danger);
    setText('tk-status',label);
    const bar=document.querySelector('#tk-gauge i');
    if(bar)bar.style.transform=`scaleX(${me.alive?clamp(1-me.cd/specs[me.kit].reload,0,1):0})`;
    const list=document.getElementById('tk-scores');
    const order=s.tanks.slice().sort((a,b)=>b[score]-a[score]);
    const key=order.map(p=>[p.id,p[score],p.alive]).join('_');
    if(list&&list.dataset.scores!==key){
      list.dataset.scores=key;
      const lead=order[0][score]>0&&order[0][score]>order[1]?.[score];
      list.innerHTML=order.map((p,i)=>`<span class="${p===me?'us':''}${p.alive?'':' dead'}${i===0&&lead?' ahead':''}" title="${esc(p.name)} · ${p[score]}" aria-label="${esc(p.name)} ${p[score]}">
        <i style="background:${p.color}"></i><bdi>${p===me?'我':esc(p.name)}</bdi><b>${p[score]}</b></span>`).join('');
    }
  }
  function mount(el,g,id){
    const cv=el.querySelector('#tk-cv'),me=()=>snap.tanks.find(t=>t.id===id);
    const view=el.querySelector('#tk-view');
    let upright=false,preference=null;
    const layout=()=>{
      const portrait=innerWidth<innerHeight&&innerWidth<620;
      upright=portrait&&(preference??(innerHeight>innerWidth*1.59));
      cv.width=upright?1120:1600;cv.height=upright?1600:1120;
      cv.dataset.upright=String(upright);
      view.textContent=upright?'横图':'竖图';
      view.hidden=!portrait;
    };
    layout();
    view.onclick=()=>{stopHands();preference=!upright;layout();view.blur()};
    let aim=me()?.angle||0,last=-3e3,dirty=false,locked=false,hold=null,pointer=null,raf=0;
    const pressed=new Set(),firing=new Set(),move={dx:0,dy:0};
    const send=(fire=false,force=false)=>{
      const now=performance.now();
      if(!force&&!fire&&now-last<31){dirty=true;return}
      last=now;dirty=false;
      H.sendRaw({type:'tk_input',round:g.round,...move,aim,fire,held:firing.size>0});
    };
    const trigger=(source,down)=>{
      const previous=firing.size;
      if(down)firing.add(source);else firing.delete(source);
      if(!previous&&firing.size)send(true,true);
      if(previous&&!firing.size)send(false,true);
    };
    const setAngle=a=>{
      if(!Number.isFinite(a))return;
      if(Math.abs(a-aim)>.002)dirty=true;
      localAim=aim=a;
    };
    const link=el.querySelector('#tk-link');
    function aimMode(fixed){
      if(locked===fixed)return;
      locked=fixed;
      link.setAttribute('aria-pressed',String(!locked));
      link.textContent=locked?'定向':'随动';
      link.title=locked?'炮塔独立瞄准，点按恢复随车头转动':'炮塔跟随车头，点按固定朝向';
    }
    function followHull(){
      pointer=null;aimMode(false);
      const {dx,dy}=move;
      setAngle(dx||dy?Math.atan2(dy,dx):me()?.hull);
      send(false,true);
    }
    link.onclick=()=>{
      if(locked)followHull();
      else aimMode(true);
      link.blur();
    };
    const updateAim=()=>{
      if(!pointer)return;
      const p=me();
      if(!p?.alive)return;
      const x=pointer[0]-p.x,y=pointer[1]-p.y;
      if(x*x+y*y>25)setAngle(Math.atan2(y,x));
    };
    const track=e=>{
      if(hold!==null&&e.pointerId!==hold||e.pointerType==='touch'&&hold===null)return;
      const b=cv.getBoundingClientRect();
      const x=(e.clientX-b.x)/b.width,y=(e.clientY-b.y)/b.height;
      pointer=upright?[y*800,(1-x)*560]:[x*800,y*560];
      aimMode(true);updateAim();
    };
    cv.onpointermove=track;
    cv.onpointerdown=e=>{
      if(hold!==null||e.button!==0)return;
      e.preventDefault();hold=e.pointerId;cv.setPointerCapture(hold);
      track(e);trigger('pointer',true);
    };
    cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{
      if(hold!==e.pointerId)return;
      if(e.pointerType==='touch'||e.type==='pointercancel')pointer=null;
      hold=null;trigger('pointer',false);
    };
    cv.onpointerleave=()=>{if(hold===null)pointer=null};
    function drive(dx,dy){
      if(upright)[dx,dy]=[dy,-dx];
      if(Math.abs(dx)<.32*Math.abs(dy))dx=0;
      if(Math.abs(dy)<.32*Math.abs(dx))dy=0;
      move.dx=dx;move.dy=dy;
      if(!locked&&(dx||dy))setAngle(Math.atan2(dy,dx));
      send(false,!dx&&!dy);
    }
    function compute(){
      drive(Number(pressed.has('KeyD')||pressed.has('ArrowRight'))-Number(pressed.has('KeyA')||pressed.has('ArrowLeft')),
          Number(pressed.has('KeyS')||pressed.has('ArrowDown'))-Number(pressed.has('KeyW')||pressed.has('ArrowUp')));
    }
    const down=e=>{
      if(editing(e))return;
      if(e.code==='Space'){e.preventDefault();if(!e.repeat)trigger('key',true);return}
      if(e.code==='KeyR'){
        e.preventDefault();if(!e.repeat)followHull();return;
      }
      if(!['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.code))return;
      e.preventDefault();if(!e.repeat){pressed.add(e.code);compute()}
    };
    const up=e=>{
      if(e.code==='Space')trigger('key',false);
      if(pressed.delete(e.code))compute();
    };
    stopHands=()=>{
      localAim=pointer=hold=null;firing.clear();pressed.clear();
      aim=me()?.angle||0;aimMode(false);compute();
    };
    const shape=()=>innerWidth>innerHeight?'wide':innerWidth<620?'narrow':'tablet';
    let wide=shape();
    const orient=()=>{
      if(wide===shape())return;
      wide=shape();stopHands();layout();
      requestAnimationFrame(()=>{if(cv.isConnected)ArcadeKit.fitStage(el)});
    };
    const hidden=()=>{if(document.hidden)stopHands()};
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);
    window.addEventListener('blur',stopHands);window.addEventListener('resize',orient);
    document.addEventListener('visibilitychange',hidden);
    const go=bindJoystick(el.querySelector('#tk-move-joy'),drive);
    const turn=bindJoystick(el.querySelector('#tk-aim-joy'),(dx,dy,on)=>{
      if(on){pointer=null;aimMode(true);setAngle(Math.atan2(dy,dx)-(upright?Math.PI/2:0))}
      trigger('stick',on);
    });
    const fire=bindHoldButton(el.querySelector('#tk-fire-btn'),()=>trigger('button',true),()=>trigger('button',false));
    let prev=performance.now();
    function loop(now){
      if(!cv.isConnected)return;
      updateAim();
      if(dirty||((move.dx||move.dy||firing.size)&&now-last>175))send();
      fx.step(clamp((now-prev)*.001,0,.05));prev=now;
      draw(cv,snap,id,now,pointer);
      raf=requestAnimationFrame(loop);
    }
    raf=requestAnimationFrame(loop);
    setCleanup(()=>{
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);
      window.removeEventListener('blur',stopHands);window.removeEventListener('resize',orient);
      document.removeEventListener('visibilitychange',hidden);
      go();turn();fire();stopHands=null;
    });
  }


  function end(el,S,h){
    const g=S.game,s=g.snap;
    if(el.querySelector('#tk-final')?.dataset.end===s.round+String(h))return;
    stopArcade();
    if(s.round!==snap?.round)tape.clear();
    tape.push(s,true);presentReport(el,S,h);
    const row=el.querySelector('.ax-results');
    row.insertAdjacentHTML('beforebegin',`<div class="tk-reel"><canvas id="tk-final" data-end="${s.round+String(h)}"
      width="1600" height="1120"></canvas><div id="tk-replay"></div></div>`);
    row.insertAdjacentHTML('beforeend','<button type="button" data-tank-print class="gold">保存战报</button>');
    const cv=el.querySelector('#tk-final');
    fieldScales.set(cv,1600/Math.max(238,cv.clientWidth));
    tape.show(el.querySelector('#tk-replay'),(frame,now)=>draw(cv,frame,S.you,now,null,true));
    el.querySelector('[data-tank-print]').onclick=()=>{
      const {open,text,dot,block}=HallPrints;
      const p=s.tanks.find(t=>t.id===S.you);
      const name=variants.tank.find(a=>a[0]===g.options.mode)[1];
      const score=s.core||s.zone?'points':'kills';
      const order=s.tanks.slice().sort((a,b)=>b[score]-a[score]);
      const win=g.winner?.ids||[];
      let result='本局完成';
      if(!win.length)result=g.winner?.cancelled?'本局不计分':'本局中止';
      else if(win.includes(p.id))result=win.length>1?'并列第一':'本局获胜';
      const accent=grounds[s.arena][7];
      open({key:'tank',accent,info:()=>({
        frame:grounds[s.arena][0],label:name+' · '+Math.ceil(s.tick/30)+' 秒',
        result,
        detail:kits[p.kit][0]+' · 击毁 '+p.kills+' · 反弹击毁 '+p.banked+' · '+(s.core?'交付 '+p.runs+' 次':'破箱 '+p.boxes+' 个')}),
        draw(c,w,height,names){
          c.save();c.translate(146,0);c.scale(3.1,3.1);
          rover(c,{x:26,y:23,kit:p.kit,angle:-.46,hull:-.08,color:p.color},0);c.restore();
          const line=Math.min(60,242/order.length);
          order.forEach((a,i)=>{
            const y=151+i*line,mid=y+(line-5)*.5;
            block(c,10,y,w-20,line-5,7,a===p?'#254660':'#182439');
            dot(c,25,mid,5.5,a.color);
            text(c,names?a.name:a===p?'我':'玩家 '+(i+1),42,mid,17,720,'#fff','left',165);
            text(c,kits[a.kit][0],242,mid,15,650,'#c9dfec','center');
            text(c,a[score]+(score==='kills'?' 次击毁':' 分'),w-26,mid,17,800,accent,'right');
          });
        }});
    };
  }
  window.GameRenderers.tank={
    cleanup(){stopArcade();tape.clear();snap=before=fx=scars=cellLayer=foliage=null},
    onReconnect(){stopHands?.();stopArcade();tape.clear()},
    render(el,S,h){
      const g=S.game;
      specs=g.spec;
      if(g.phase==='lobby'){
        stopArcade();tape.clear();snap=null;lobby(el,S,h);return;
      }
      if(g.phase==='ended'){end(el,S,h);return}
      if(ArcadeKit.mounted==='tank'&&snap?.round===g.round&&el.querySelector('#tk-cv'))return;
      stopArcade();tape.clear();ArcadeKit.mounted='tank';
      document.activeElement?.blur?.();
      snap=g.snap;before=localAim=null;painted=performance.now();fx=makeFx();scars=[];lastNews=-100;
      const field=grounds[snap.arena],objective=snap.zone||snap.core;
      el.innerHTML=`<div class="tk-match" style="--field-ink:${field[7]}">
       <div class="tk-head"><strong>${field[0]}</strong>
       <span>${objective?'得分':'击毁'} <b id="tk-kills">0</b>/${objective?objective.target:g.options.target_kills}</span>
       <b id="tk-timer">3:00</b><button id="tk-link" class="sm sec" type="button" aria-label="炮塔跟随车头" title="炮塔跟随车头，点按固定朝向" aria-pressed="true">随动</button><button id="tk-view" class="sm sec" type="button" hidden>横图</button>${touchToggleBtnHtml('tk-touch')}</div>
       <canvas id="tk-cv" class="game-cv" width="1600" height="1120" aria-label="战场，按住目标瞄准并射击"></canvas>
       <div class="tk-caption"><span id="tk-status"></span><b id="tk-buffs"></b>
         <div id="tk-gauge"><i></i></div>
       </div>
       <div id="tk-scores"></div><div id="tk-feed"></div>
       <div id="tk-touch" class="arcade-controls ${isTouchDevice()?'show':''}">
         <div class="touch-bar">
           <div class="joy-base" id="tk-move-joy" data-legend="移动"><div class="joy-knob"></div></div>
           <button type="button" class="action-btn" id="tk-fire-btn">
             <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
               stroke="currentColor" stroke-width="2" stroke-linecap="round">
             <circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/>
             <path d="M1 12h5m12 0h5M12 1v5m0 12v5"/></svg>开炮</button>
           <div class="joy-base joy-aim" id="tk-aim-joy" data-legend="瞄准连射"><div class="joy-knob"></div></div>
         </div>
       </div>
       <div class="pc-hint">WASD / 方向键移动　·　鼠标瞄准　·　按住左键或空格连射　·　R 恢复跟随车头</div>
      </div>`;
      tape.push(snap);
      status(snap,snap.tanks.find(p=>p.id===S.you));
      mount(el,g,S.you);
    },
    onEvent(m){
      if(m.type!=='tk_tick'||ArcadeKit.mounted!=='tank'||m.state?.round!==snap?.round||m.state.tick<=snap.tick)return;
      before=snap;snap=m.state;painted=performance.now();tape.push(snap);
      const id=H.getState()?.you;
      const me=snap.tanks.find(p=>p.id===id);
      if(!me)return;
      if(before.tanks.find(p=>p.id===id)?.alive!==me.alive)stopHands?.();
      if(me.alive&&snap.zone?.owner===id&&before.zone?.owner!==id)cue('checkpoint',1400);
      if(!reducedMotion.matches&&snap.tick%4===0){
        for(const p of snap.tanks)if(p.alive&&!p.in_bush&&p.driving){
          scars.push({at:painted,x:p.x,y:p.y,a:p.hull,dust:true});
        }
        if(scars.length>182)scars.splice(0,scars.length-182);
      }
      for(const e of snap.events){
        if(e.k==='shoot'){
          fx.burst(e.x,e.y,'#ffd87a',6,110,3.6,.19);
          if(e.pid===id)cue('shot',110);else cue('shoot',440);
        }else if(e.k==='ricochet'||e.k==='spark'){
          fx.burst(e.x,e.y,'#ffe18b',9,146,3.4,.26);
          if(e.k==='ricochet')cue('ricochet',215);
        }else if(e.k==='brick'){
          cue('impact',220);fx.burst(e.x,e.y,'#e79359',14,167,4.5,.44);
        }else if(e.k==='boom'){
          fx.burst(e.x,e.y,e.color,30,240,5,.54);fx.ring(e.x,e.y,'#ffc271',48,.35);
          fx.burst(e.x,e.y,'#ffab56',18,170,4.8,.39);
          if(e.pid===id)fx.shake(8);
          cue('boom',250);scars.push({x:e.x,y:e.y,at:painted});lastNews=snap.tick;
        }else if(e.k==='pickup'&&e.pid===id){
          fx.popup(e.x,e.y-23,({shield:'护盾',triple:'三发',speed:'加速'})[e.item],'#8cfbe6');cue('pickup');
        }else if(e.k==='carry'||e.k==='deliver'){
          lastNews=snap.tick;fx.ring(e.x,e.y,'#fff2a4',58,.5);if(e.pid===id)cue('checkpoint');
        }
      }
      status(snap,me);
    },
  };
})();
