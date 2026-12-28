(()=>{
  'use strict';
  const {H,esc,cue,reducedMotion,setText,fieldScales,editing,stopArcade,setCleanup,respawnLabel,
         isTouchDevice,touchToggleBtnHtml,makeFx,bindJoystick,bindHoldButton,lerp,lerpAngle,
         arcadeSettings,presentReport,variants}=ArcadeKit;
  const tau=Math.PI*2, looks=['金鳞','飞羽','浮灯','海角'], tape=ArcadeKit.recorder(8000,55);
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  const modes={classic:['#113756','#07172e','#68ecd0'],comet:['#393668','#150f37','#ffca77'],bank:['#12485a','#081b39','#6bf4e5']};
  let snSnap, prev, drawnAt, effectAt, fx, trail, base, scene, guide, release, camera;
  const palette=new Map();
  // Each tick carries the entire field. The initial room state is ordinary
  // JSON and uses the same renderer as reconstructed network frames.
  function unpack(frame){
    if(!frame.palette)return frame;
    return {...frame,
      foods:frame.foods.map(n=>({x:(n>>>16)*.5,y:(n>>>5&2047)*.5,v:1+(n>>>4&1),c:frame.palette[n&15]})),
      snakes:frame.snakes.map(s=>{
        if(!s.alive)return s;
        let [x,y,str]=s.segs;
        const segs=[[x*.5,y*.5]];
        for(let j=0;j<str.length;j+=2){
          x+=str.charCodeAt(j)-65;y+=str.charCodeAt(j+1)-65;
          segs.push([x*.5,y*.5]);
        }
        return {...s,segs};
      })};
  }

  function dot(ctx,x,y,r,ink){
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=ink;ctx.fill();
  }
  function path(ctx,points,ink,width=1){
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    if(width){ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.stroke()}
    else{ctx.closePath();ctx.fillStyle=ink;ctx.fill()}
  }
  function four(ctx,x,y,k,ink){
    ctx.save();ctx.translate(x,y);ctx.scale(k,k);
    ctx.beginPath();ctx.moveTo(0,-1);
    for(let i=0;i<4;i++){
      ctx.bezierCurveTo(.09,-.19,.19,-.09,1,0);ctx.rotate(Math.PI*.5);
    }
    ctx.fillStyle=ink;ctx.fill();ctx.restore();
  }
  function aura(ctx,x,y,k,tone,alpha='60'){
    const glow=ctx.createRadialGradient(x,y,0,x,y,k);
    glow.addColorStop(0,tone+alpha);glow.addColorStop(1,tone+'00');
    ctx.fillStyle=glow;ctx.fillRect(x-k,y-k,2*k,2*k);
  }
  function wave(ctx,width,offset,k,ink){
    ctx.beginPath();ctx.moveTo(0,0);
    for(let i=0;i<=width;i+=10){
      const u=i*.012+k;
      ctx.lineTo(i,offset+16*Math.sin(u)+32*Math.cos(.71*u+k*.2));
    }
    ctx.lineTo(width,0);ctx.closePath();ctx.fillStyle=ink;ctx.fill();
  }
  // Draw the seabed once. No layout reads, gradients, noise or scene redraws in
  // the main loop unless something actually changes.
  function field(mode){
    if(base?.dataset.mode===mode)return base;
    const cv=base=document.createElement('canvas'),g=cv.getContext('2d');
    cv.width=1100;cv.height=700;cv.dataset.mode=mode;
    const [light,dark,ink]=modes[mode];
    const glow=g.createRadialGradient(445,265,0,551,350,669);
    glow.addColorStop(0,light);glow.addColorStop(1,dark);
    g.fillStyle=glow;g.fillRect(0,0,1100,700);
    const star=mode==='comet';
    for(let i=0;i<2;i++){
      g.save();
      if(i){g.translate(1100,700);g.scale(-1,-1)}
      if(!star){
        wave(g,1100,91,i*5,'#0a123122');
        wave(g,1100,56,i*8+1,'#07102d42');
        wave(g,1100,27,7,'#070f285a');
      }else aura(g,220,26,347,i?'#b24592':'#755aff','35');
      g.restore();
    }
    g.save();
    for(let x=50;x<1100;x+=50)for(let y=50;y<700;y+=50){
      if(x%100===0&&y%100===0){
        g.fillStyle=ink+'32';g.fillRect(x-3,y-.7,6,1.4);g.fillRect(x-.7,y-3,1.4,6);
      }else dot(g,x,y,.94,ink+'29');
    }
    for(let i=0;i<250;i++){
      const x=24+((i*757)%1052),y=24+((i*i*47+117*i)%652);
      if(i%17===0&&star)four(g,x,y,5,'#b1cbff87');
      else dot(g,x,y,i%11===0?1.7:.85,'#a6caff4a');
    }
    g.setLineDash([9,11]);
    if(star){
      g.strokeStyle='#c1b5ee4a';g.lineWidth=2;g.beginPath();
      for(let j=0;j<=200;j++){
        const k=j*tau/200;
        g.lineTo(550+290*Math.sin(k),350+130*Math.sin(2*k));
      }
      g.stroke();
    }else if(mode==='bank'){
      g.strokeStyle='#a8f7ed42';g.lineWidth=2;
      g.beginPath();g.ellipse(550,350,329,202,0,0,tau);g.stroke();
    }else{
      g.translate(550,350);
      for(let i=0;i<2;i++){
        g.strokeStyle='#c8e6fb1b';g.lineWidth=1.4;
        g.beginPath();g.arc(0,0,105+9*i,0,tau);g.stroke();
      }
      g.setLineDash([]);
      for(let i=0;i<8;i++){
        g.rotate(tau*.125);
        path(g,[[-7,21],[0,89],[7,21],[0,13]],'#b8ebff0f',0);
        g.beginPath();g.moveTo(0,20);g.lineTo(0,96);g.stroke();
      }
      g.beginPath();g.arc(0,0,12,0,tau);g.stroke();
    }
    g.restore();
    for(const [w,c] of [[29,'#db3c6630'],[14,'#ce426b52'],[5,'#ff717fc9']]){
      g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.roundRect(6,6,1088,688,17);g.stroke();
    }
    g.strokeStyle='#ffc4ac8f';g.lineWidth=2;g.setLineDash([10,16]);g.stroke();g.setLineDash([]);
    return cv;
  }

  function pearl(g,f,now){
    const key=f.v+f.c;
    let img=palette.get(key);
    if(!img){
      img=document.createElement('canvas');img.width=img.height=64;
      const ctx=img.getContext('2d');
      ctx.translate(32,32);
      const h=f.v>1?11.5:7;
      aura(ctx,0,0,29,f.c,'80');
      const fill=ctx.createLinearGradient(0,-h,0,1.7*h);
      fill.addColorStop(0,'#ffffff');fill.addColorStop(.41,f.c);fill.addColorStop(1,'#272953');
      if(f.v>1){
        path(ctx,[[0,-14],[10,0],[0,14],[-10,0]],fill,0);ctx.strokeStyle='#ffe7b8';ctx.lineWidth=1.5;ctx.stroke();
        path(ctx,[[0,-11],[0,10],[-8,0]],'#ffffff61',0);
      }else dot(ctx,0,0,h,fill);
      dot(ctx,-2,-2,2.25,'#fffffff1');
      palette.set(key,img);
    }
    const r=now?31+Math.sin(now*.004+f.x)*3:31;
    g.drawImage(img,f.x-r,f.y-r,r*2,r*2);
  }

  function depot(g,x,y,now,full){
    const c=full?'#ffe19f':'#80f9ec';
    g.save();g.translate(x,y);
    aura(g,0,0,72,c,'60');
    dot(g,0,0,45,'#14556374');g.strokeStyle=c;g.lineWidth=2;g.stroke();
    g.save();g.rotate(now*.00065);g.setLineDash([11,14]);
    g.beginPath();g.arc(0,0,51,0,tau);g.stroke();g.restore();
    g.save();g.translate(0,14);g.rotate(-.91);
    for(let i=0;i<7;i++){
      g.beginPath();g.ellipse(0,-19,7,21,0,0,tau);
      g.fillStyle=i%2?'#ffb39f':'#ffdec2';g.fill();
      g.strokeStyle='#ab567e';g.lineWidth=1.5;g.stroke();
      g.rotate(.306);
    }
    g.restore();
    dot(g,0,8,11,'#a16d8c');dot(g,0,6,10.4,'#fbf6ff');dot(g,-3,3,4,'#c6e8ff');
    g.fillStyle='#ffaf9b';g.beginPath();g.ellipse(0,16,19,5,0,0,tau);g.fill();
    g.strokeStyle='#fff3d9';g.lineWidth=2;g.stroke();
    four(g,22,-14,5.25,c);g.restore();
  }
  function comet(g,{x,y},now,points){
    g.save();
    points.forEach((p,i)=>dot(g,p.x,p.y,.8+i*.72,`rgba(255,188,107,${.18*i/points.length})`));
    g.translate(x,y);aura(g,0,0,71,'#ffb451','cd');g.rotate(now*.0011);
    g.lineWidth=2.5;g.strokeStyle='#ffdb8da5';g.setLineDash([15,8]);
    g.beginPath();g.arc(0,0,31,0,tau);g.stroke();g.setLineDash([]);
    g.beginPath();
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,r=i%2?11:25;
      g.lineTo(r*Math.cos(a),r*Math.sin(a));
    }
    g.closePath();g.fillStyle='#ffbd49';g.fill();
    g.strokeStyle='#fffbd5';g.lineWidth=3;g.stroke();four(g,0,0,9,'#ffffd6');
    g.restore();
  }


  function mascot(g,s,now,mine,preview=false){
    const {look,angle,color,segs,shield}=s, fast=s.boost||s.surge>0;
    const [hx,hy]=segs[0],gold='#ffde94',edge='#061127';
    g.save();g.lineCap='round';g.lineJoin='round';
    const [tx,ty]=segs.at(-1),[x,y]=segs.at(-3);
    g.save();g.translate(tx,ty);g.rotate(Math.atan2(ty-y,tx-x)+Math.sin(now*.009)*.18);
    for(const d of [-1,1]){
      g.beginPath();g.moveTo(-2,0);g.quadraticCurveTo(7,0,16,11*d);g.quadraticCurveTo(1,12*d,-2,0);
      g.fillStyle=look===0||look===3?gold:'#c2edff';g.fill();g.strokeStyle=edge;g.lineWidth=1.3;g.stroke();
    }
    g.restore();
    if(fast)path(g,segs,s.surge>0?'#ffd166b3':'#9bffeb7f',29);
    path(g,segs,edge+'ec',21.1);g.strokeStyle=color;g.lineWidth=17.5;g.stroke();
    g.save();g.translate(0,2.8);path(g,segs,'#15104930',11);g.restore();
    g.save();g.translate(0,-2.1);path(g,segs,'#ffffff25',9);g.restore();
    for(let i=segs.length-2;i>=2;i-=look===3?3:2){
      const [x,y]=segs[i];
      const light=Math.max(0,Math.sin(i*.48-now*(s.boost?.016:.006)));
      const ink=`rgba(255,255,255,${.28+light*.42})`;
      if(look===0){
        const [a,b]=segs[i-1];
        g.save();g.translate(x,y);g.rotate(Math.atan2(b-y,a-x));
        g.beginPath();g.arc(3,0,6,1.94,4.34);g.lineWidth=2.15;g.strokeStyle=ink;g.stroke();
        dot(g,1,-2,1.5,gold);g.restore();
      }else if(look===1){
        const [a,b]=segs[i-1];
        g.save();g.translate(x,y);g.rotate(Math.atan2(b-y,a-x));
        path(g,[[-3,-5],[2,0],[-3,5]],ink,2.5);g.restore();
      }else if(look===2){
        dot(g,x,y,4.35,ink);dot(g,x-1,y-1,2.2,'#ffe697');
      }else four(g,x,y,6.4,ink);
    }
    g.translate(hx,hy);
    if(shield){
      g.beginPath();g.arc(0,0,26,0,tau);g.fillStyle='#77fdef36';g.fill();g.lineWidth=1.7;g.strokeStyle='#a6eafba8';g.stroke();
      g.beginPath();g.arc(0,0,26,-Math.PI*.5,-Math.PI*.5+tau*Math.min(1,shield/2.34));
      g.lineWidth=3.4;g.strokeStyle='#9bfff4';g.stroke();
    }
    g.rotate(angle);
    if(s.boost){
      for(const d of [-1,1])path(g,[[1,d*19],[-14,d*17],[-37,d*15]],'#fffadaaf',1.9);
    }
    // Four silhouettes. Use the same geometry in the fitting room and the game.
    for(const d of [-1,1]){
      g.save();g.scale(1,d);g.beginPath();g.moveTo(-4,-9);
      if(look===0){
        g.quadraticCurveTo(-8,-16,-24,-17);
        g.quadraticCurveTo(-19,-8,-9,-5);
      }else if(look===1){
        g.lineTo(-9,-17);g.lineTo(-10,-14);g.lineTo(-24,-21);g.quadraticCurveTo(-22,-9,-9,-6);
      }else if(look===2){
        g.bezierCurveTo(-7,-25,-22,-16,-12,-6);
      }else{
        g.lineTo(-13,-15);g.lineTo(-13,-18);g.lineTo(-18,-15);g.lineTo(-22,-16);g.lineTo(-17,-10);g.lineTo(-9,-6);
      }
      g.closePath();g.fillStyle=look%2?'#d2f0ff':gold;g.fill();
      g.strokeStyle=edge;g.lineWidth=1.65;g.stroke();
      if(look===0&&preview){
        g.beginPath();g.moveTo(7,-9);g.quadraticCurveTo(11,-21,-4,-18);g.strokeStyle=gold;g.lineWidth=2;g.stroke();
      }
      g.restore();
    }
    dot(g,0,0,13,mine?gold:edge);
    dot(g,0,0,11.6,color);
    for(const d of [-1,1]){
      const blink=now&&(now*.001+look*1.34)%3.8<.09;
      const y=d*5;
      if(blink)path(g,[[2,y],[8,y]],edge,1.7);
      else{
        dot(g,4,y,4.5,'#fffff7');dot(g,5,y,2.84,edge);dot(g,5.7,y-1.1,1,'#ffffff');
      }
      dot(g,-3,d*7.7,1.75,'#ffcbb3');
    }
    if(look===2){
      g.beginPath();g.moveTo(-4,0);g.quadraticCurveTo(-8,-13,10,-17);g.strokeStyle=edge;g.lineWidth=2.5;g.stroke();
      dot(g,10,-17,4.5,'#ffe48d');dot(g,10,-17,2,'#fff');
    }else if(look===3)four(g,-6,0,5,'#fff');
    else dot(g,-6,0,2,'#ffffff99');
    if(mine&&!preview)path(g,[[18,-5],[26,0],[18,5],[20,0]],gold,0);
    g.restore();
  }

  function plates(ctx,heads,me,cam,ratio,leader,guidePin){
    const prior=guidePin?[guidePin]:[];
    const size=clamp(10.7*ratio,13.5,29);
    const h=size+6,pad=6;
    ctx.save();ctx.font=`750 ${size}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';
    for(const {p,x,y} of heads.slice().reverse()){
      const self=p.id===me;
      const label=(p.id===leader?'♛ ':'')+(self?'我':Array.from(p.name).slice(0,size>=21?3:5).join(''));
      const w=ctx.measureText(label).width+pad*2;
      const u=clamp(x,cam.x+w/2+3,cam.x+cam.w-w/2-3);
      let v;
      for(const at of [y-22-h*.5,y+22+h*.5]){
        if(at<cam.y+h/2+2||at>cam.y+cam.h-h/2-2)continue;
        if(prior.some(a=>Math.abs(a.u-u)<(w+a.w)/2+1&&Math.abs(a.v-at)<(h+(a.h||h))/2+2))continue;
        if(heads.some(b=>Math.abs(b.x-u)<w*.5+15&&Math.abs(b.y-at)<h*.5+18))continue;
        v=at;break;
      }
      if(v==null)continue;
      ctx.fillStyle=self?'#ffe3a0':'#03132bcc';ctx.beginPath();ctx.roundRect(u-w/2,v-h/2,w,h,h*.45);ctx.fill();
      ctx.fillStyle=self?'#251810':'#f1f7ff';ctx.fillText(label,u,v+1);
      prior.push({u,v,w});
    }
    ctx.restore();
  }

  function preview(ctx,color,look){
    const segs=Array.from({length:16},(_,i)=>[122-6.5*i,43+Math.sin(i*.34)*10]);
    ctx.save();ctx.scale(2,2);
    mascot(ctx,{look,angle:-.12,color,segs},0,true,true);
    ctx.restore();
  }
  function lobby(el,S,isHost){
    const slot=S.players.findIndex(p=>p.id===S.you);
    const sel=S.game.looks?.[S.you]??(slot%4);
    const line=`<div class="sn-style" role="group" aria-label="我的外观">
      ${looks.map((name,i)=>`<button type="button" class="sec" data-look="${i}" aria-pressed="${sel===i}"><canvas aria-hidden="true" width="308" height="166"></canvas>${name}</button>`).join('')}</div>`;
    const cpu=S.players.some(p=>p.is_ai)?`<div class="ax-option"><strong>电脑</strong>${['休闲','挑战'].map((title,i)=>
      `<button type="button" class="sm sec" data-skill="${i}" aria-pressed="${i===S.game.options.cpu}" ${isHost?'':'disabled'}>${title}</button>`).join('')}</div>`:'';
    el.innerHTML=H.renderLobbyPanel('贪吃蛇','吃光点变长，按住冲刺键加速。拦住对手得 80 分，时间到时积分最高的人获胜。',arcadeSettings(S,isHost)+cpu+line,isHost,S);
    el.querySelectorAll('.ax-option [data-skill]').forEach(btn=>btn.onclick=()=>H.sendAction('set_options',{cpu:+btn.dataset.skill}));
    el.querySelectorAll('[data-look]').forEach((btn,i)=>{
      preview(btn.firstElementChild.getContext('2d'),S.players[slot]?.color||'#ffa866',i);
      btn.onclick=()=>H.sendAction('look',{n:i});
    });
  }


  function viewFor(s,cv,me,focus,dt){
    if(!focus||!me)return {x:0,y:0,w:s.w,h:s.h};
    const k=cv.width/cv.height;
    const w=k<1.3?640:744,h=w/k;
    if(!me.alive&&camera?.w===w)return camera;
    const [px,py]=me.alive?me.segs[0]:[550,350];
    const x=clamp(px+Math.cos(me.angle)*44-.5*w,0,s.w-w),y=clamp(py+Math.sin(me.angle)*44-.5*h,0,s.h-h);
    if(!camera||camera.w!==w||!dt||Math.hypot(camera.x-x,camera.y-y)>250||reducedMotion.matches)return {x,y,w,h};
    const alpha=1-Math.exp(-dt*13);
    return {x:lerp(camera.x,x,alpha),y:lerp(camera.y,y,alpha),w,h};
  }

  // Keep a moving goal visible when it crosses the camera edge. Hit testing
  // and the steering target stay in world coordinates at every zoom level.
  function edgePin(g,cam,ratio,x,y,tx,ty,star){
    const dx=tx-x,dy=ty-y;
    const r=clamp(ratio*12,14,26),m=r*1.72;
    const scale=Math.min(
      dx>0?(cam.x+cam.w-m-x)/dx:dx<0?(cam.x+m-x)/dx:Infinity,
      dy>0?(cam.y+cam.h-m-y)/dy:dy<0?(cam.y+m-y)/dy:Infinity);
    if(!(scale>0&&scale<1))return null;
    const u=x+dx*scale,v=y+dy*scale;
    if(Math.hypot(u-x,v-y)<55)return null;
    const ink=star?'#ffe093':'#73fff1';
    g.save();g.translate(u,v);g.scale(r,r);
    dot(g,0,0,1.04,'#081931f5');
    g.strokeStyle=ink;g.lineWidth=.1;g.stroke();
    g.save();g.rotate(Math.atan2(dy,dx));
    path(g,[[1.13,-.42],[1.57,0],[1.13,.42]],ink,0);
    g.restore();
    const k=star?.025:.016;
    g.scale(k,k);
    if(star)comet(g,{x:0,y:0},0,[]);
    else depot(g,0,0,0,false);
    g.restore();
    return {u,v,w:r*2.4,h:r*2.4};
  }

  function radar(cv,s,cam,me){
    const g=cv.getContext('2d'),k=cv.width/s.w;
    g.save();g.scale(k,k);g.fillStyle='#06142b';g.fillRect(0,0,s.w,s.h);
    for(const a of s.snakes){
      if(!a.alive)continue;
      path(g,a.segs,a.color,22);
      const [x,y]=a.segs[0];
      if(a===me)dot(g,x,y,40,'#ffe09a');
      dot(g,x,y,23,a.color);
    }
    for(const [x,y] of s.depots)dot(g,x,y,45,'#a6fff6');
    if(s.comet)four(g,s.comet.x,s.comet.y,55,'#ffd657');
    g.lineWidth=11;g.strokeStyle='#b7d1f3ba';g.strokeRect(cam.x,cam.y,cam.w,cam.h);g.restore();
  }

  function draw(cv,s,id,now,dt,focus=false,map=null,pointer=null,replay=false){
    const g=cv.getContext('2d');
    const t=reducedMotion.matches?0:now;
    const me=s.snakes.find(a=>a.id===id);
    const a=me?.alive;
    const cam=viewFor(s,cv,me,focus,dt);
    if(!replay)camera=cam;
    const ratio=cam.w/cv.width*(fieldScales.get(cv)||1.6);
    const mix=replay?1:clamp((now-drawnAt)/33,0,1);
    g.save();g.scale(cv.width/cam.w,cv.height/cam.h);g.translate(-cam.x,-cam.y);
    g.drawImage(field(scene),0,0);
    if(!replay)fx.applyShake(g);
    for(const f of s.foods){
      if(f.x>=cam.x-20&&f.y>=cam.y-20&&f.x<=cam.x+cam.w+20&&f.y<=cam.y+cam.h+20)pearl(g,f,t);
    }
    if(s.comet)comet(g,s.comet,t,replay?[]:trail);
    for(const [x,y] of s.depots)depot(g,x,y,t,me?.load>=10);
    let guidePin=null;
    if(a&&!replay){
      const [x,y]=me.segs[0];
      const danger=Math.min(x,s.w-x,y,s.h-y);
      if(danger<122&&!me.shield){
        const f=1-danger/132;
        g.save();g.globalAlpha=f;
        g.strokeStyle='#ff6574';g.lineWidth=12;
        g.beginPath();g.roundRect(6,6,s.w-12,s.h-12,17);g.stroke();
        g.beginPath();g.arc(x,y,34,0,tau);g.lineWidth=3.5;g.stroke();
        g.restore();
      }
      const target=s.depots.length&&me.load? s.depots.reduce((a,b)=>Math.hypot(x-a[0],y-a[1])<Math.hypot(x-b[0],y-b[1])?a:b)
        :s.comet?[s.comet.x,s.comet.y]:null;
      if(target){
        const [u,v]=target;
        const distance=Math.hypot(u-x,v-y);
        const outside=cam.w<s.w&&(u<cam.x||u>=cam.x+cam.w||v<cam.y||v>=cam.y+cam.h);
        if(distance>112&&(me.load>=6||outside)){
          g.save();g.translate(x,y);g.rotate(Math.atan2(v-y,u-x));
          g.setLineDash([6,10]);g.lineDashOffset=-t*.035;
          path(g,[[49,0],[distance-52,0]],'#fff5a2a6',2.45);
          g.setLineDash([]);path(g,[[50,-6],[58,0],[50,6]],'#fff2ad',3.5);
          g.restore();
          if(outside)guidePin=edgePin(g,cam,ratio,x,y,u,v,!!s.comet);
        }
      }
    }
    const ordered=s.snakes.filter(p=>p.alive).sort((a,b)=>Number(a.id===id)-Number(b.id===id));
    const heads=[];
    const high=Math.max(...s.snakes.map(p=>p.score)),first=s.snakes.filter(p=>p.score===high);
    for(const p of ordered){
      const before=mix<1&&prev?.snakes.find(o=>o.id===p.id&&o.alive&&p.deaths===o.deaths);
      const current=!before?p:{...p,angle:lerpAngle(before.angle,p.angle,mix),segs:p.segs.map(([x,y],i)=>{
        const a=before.segs[i];
        return a?[lerp(a[0],x,mix),lerp(a[1],y,mix)]:[x,y];
      })};
      mascot(g,current,t,p.id===id);
      const [x,y]=current.segs[0];
      if(x>cam.x&&y>cam.y&&x<cam.x+cam.w&&y<cam.y+cam.h)heads.push({p,x,y});
    }
    if(pointer&&!replay){
      const [x,y]=pointer;
      g.beginPath();g.arc(x,y,11,0,tau);g.lineWidth=2;g.strokeStyle='#ffe59fa6';g.stroke();dot(g,x,y,2.4,'#ffe59f');
    }
    if(!replay)fx.draw(g);
    plates(g,heads,id,cam,ratio,high>0&&first.length===1?first[0].id:'',guidePin);
    g.restore();
    if(map&&!replay)radar(map,s,cam,me);
  }

  function hud(s,me){
    if(!me)return;
    const seconds=s.time_left;
    const spare=Math.max(0,me.length-12);
    const order=s.snakes.slice().sort((a,b)=>b.score-a.score);
    setText('sn-my',me.score);
    setText('sn-rank',`${1+order.filter(a=>a.score>me.score).length}/${order.length}`);
    setText('sn-num',scene==='comet'?me.stars:scene==='bank'?me.load+'/10':me.kills);
    setText('sn-tl',seconds+'s');
    document.getElementById('sn-tl')?.classList.toggle('urgent',seconds<=10);
    const note=!me.alive?respawnLabel(me):me.steered===false?'转向后开始计分':me.surge?
      `免费冲刺 ${me.surge.toFixed(1)}s`:me.shield>0?`保护 ${me.shield.toFixed(1)}s`:
      me.boost?`冲刺 · ${spare} 节`:spare?`可用 ${spare} 节`:'吃光点补充';
    const turn=me.load>=10?'满载，去贝壳站':guide;
    setText('sn-status',note);
    setText('sn-feed',!me.alive?'避开蛇头和边墙':effectAt&&performance.now()-effectAt<1840?s.kill_feed.at(-1)||turn:
      scene==='comet'&&s.comet_wait?'星核刷新 '+s.comet_wait+'s':turn);
    const energy=document.querySelector('#sn-energy i');
    if(energy){
      const f=me.alive?(me.surge?me.surge/3:Math.min(1,spare/15)):0;
      energy.style.transform=`scaleX(${f})`;
      energy.classList.toggle('free',me.surge>0);
    }
    const btn=document.getElementById('sn-boost-btn');
    if(btn){
      btn.classList.toggle('empty',!me.alive||!spare&&!me.surge);
      btn.classList.toggle('charged',me.surge>0);
      setText('sn-caption',me.surge?'免费':!me.alive?'等待':spare?'冲刺':'补充');
    }
    const list=document.getElementById('sn-ranking');
    if(list&&list.dataset.top!==order.map(p=>p.score+','+p.alive+','+p.id).join('_')){
      list.dataset.top=order.map(p=>p.score+','+p.alive+','+p.id).join('_');
      list.innerHTML=order.map(p=>`<span class="${p===me?'me':''}${p.alive?'':' dead'}">
        <i style="background:${esc(p.color)}"></i><bdi>${p===me?'我':esc(p.name)}</bdi><b>${p.score}</b></span>`).join('');
    }
  }


  function controls(el,g,id){
    const cv=el.querySelector('#sn-cv'),map=el.querySelector('#sn-radar'),zoom=el.querySelector('#sn-view');
    const keys=new Set(),thrust=new Set();
    let follow=false,custom=null,rafId=0,prior=performance.now(),last=-1000,lastAim=null,aim=null,changing=0;
    let pointer=null,relative=null,held=null,active=false,radarAt=-Infinity,ping=null;
    function setView(){
      const tall=innerWidth<innerHeight&&innerWidth<=850;
      follow=custom??(tall&&!reducedMotion.matches);
      el.querySelector('.sn-play').classList.toggle('follow',follow);
      zoom.setAttribute('aria-pressed',String(follow));zoom.title=follow?'切到全景':'切到跟随';
      zoom.textContent=follow?'全景':'跟随';
      cv.width=1100;cv.height=tall&&follow?1100:700;
      camera=viewFor(snSnap,cv,snSnap.snakes.find(a=>a.id===id),follow,0);
      pointer=relative=ping=null;radarAt=-Infinity;
    }
    setView();
    zoom.onclick=()=>{custom=!follow;setView();zoom.blur()};
    const dispatch=(angle=aim,force=false)=>{
      const now=performance.now();
      if(!force&&(now-last<31||((angle==null||lastAim!=null&&Math.abs(angleDiff(angle,lastAim))<.011)&&
          (!thrust.size||now-last<215))))return;
      last=now;
      const msg={type:'sn_input',round:g.round,boost:!!thrust.size};
      if(Number.isFinite(angle)){msg.angle=angle;lastAim=angle}
      H.sendRaw(msg);
    };
    const boost=(source,add)=>{
      const was=thrust.size>0;
      if(add)thrust.add(source);else thrust.delete(source);
      if(was!==(thrust.size>0))dispatch(aim,true);
    };
    const update=(e)=>{
      if(active||held!==null&&e.pointerId!==held||e.pointerType==='touch'&&held===null)return;
      const r=cv.getBoundingClientRect();
      relative=[(e.clientX-r.x)/r.width,(e.clientY-r.y)/r.height];
    };
    const pointAt=me=>{
      if(!relative||active||!me?.alive)return false;
      pointer=[camera.x+camera.w*relative[0],camera.y+camera.h*relative[1]];
      const x=pointer[0]-me.segs[0][0],y=pointer[1]-me.segs[0][1];
      if(x*x+y*y<=18**2)return false;
      aim=Math.atan2(y,x);return true;
    };
    cv.onpointerdown=e=>{
      if(e.button!==0||held!==null)return;
      e.preventDefault();held=e.pointerId;cv.setPointerCapture(held);update(e);
      // Short touches can begin and end before the next animation frame.
      const ready=pointAt(snSnap.snakes.find(a=>a.id===id));
      if(e.pointerType!=='touch')boost('mouse',true);
      else if(ready){
        dispatch(aim,true);
        ping={at:pointer,until:performance.now()+225};
      }
    };
    cv.onpointermove=update;
    cv.onpointerleave=()=>{if(held===null)relative=pointer=null};
    cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{
      if(held!==e.pointerId)return;
      held=null;
      if(e.pointerType==='touch'||e.type==='pointercancel')relative=pointer=null;
      boost('mouse',false);
    };
    const arrows=['ArrowLeft','ArrowUp','ArrowRight','ArrowDown','KeyA','KeyW','KeyS','KeyD'];
    const powers=['Space','ShiftLeft','ShiftRight'];
    const read=()=>{
      const x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
      const y=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
      if(x||y){relative=pointer=null;aim=Math.atan2(y,x);dispatch(aim,true)}
    };
    const down=e=>{
      if(editing(e))return;
      if(e.code==='KeyV'&&!e.repeat){zoom.click();return}
      if(!powers.includes(e.code)&&!arrows.includes(e.code))return;
      e.preventDefault();
      if(e.repeat)return;
      if(powers.includes(e.code)){boost(e.code,true);return}
      keys.add(e.code);read();
    };
    const up=e=>{
      if(powers.includes(e.code))boost(e.code,false);
      if(keys.delete(e.code))read();
    };
    release=()=>{
      keys.clear();thrust.clear();pointer=relative=aim=lastAim=held=ping=null;active=false;
      dispatch(null,true);
    };
    const hide=()=>{if(document.hidden)release()};
    const resize=()=>{
      const tall=innerWidth<innerHeight&&innerWidth<=850;
      const k=tall?1:2;
      if(k===changing)return;
      const initial=!changing;
      changing=k;
      if(!initial){
        release();setView();
        requestAnimationFrame(()=>{if(cv.isConnected)ArcadeKit.fitStage(el)});
      }
    };
    resize();
    const stick=bindJoystick(el.querySelector('#sn-joy'),(x,y,on)=>{
      active=on;
      if(on){pointer=relative=null;aim=Math.atan2(y,x);dispatch()}
    });
    const trigger=bindHoldButton(el.querySelector('#sn-boost-btn'),()=>boost('button',true),()=>boost('button',false));
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);
    window.addEventListener('blur',release);window.addEventListener('resize',resize);
    document.addEventListener('visibilitychange',hide);
    function loop(now){
      if(!cv.isConnected)return;
      const dt=clamp((now-prior)*.001,0,.06);prior=now;
      const me=snSnap.snakes.find(o=>o.id===id);
      pointAt(me);
      if(me?.alive)dispatch();
      if(ping&&now>=ping.until)ping=null;
      const radarDue=now-radarAt>=82;
      if(radarDue)radarAt=now;
      fx.step(dt);draw(cv,snSnap,id,now,dt,follow,radarDue?map:null,pointer||ping?.at);
      rafId=requestAnimationFrame(loop);
    }
    rafId=requestAnimationFrame(loop);
    setCleanup(()=>{
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);
      window.removeEventListener('blur',release);window.removeEventListener('resize',resize);
      document.removeEventListener('visibilitychange',hide);
      trigger();stick();release=null;
    });
  }
  function finish(el,S,host){
    const g=S.game,s=g.snap;
    if(el.querySelector('#sn-final')?.dataset.end===s.round+String(host))return;
    stopArcade();
    scene=g.options.mode;
    if(snSnap?.round!==s.round)tape.clear();
    tape.push(s,true);
    presentReport(el,S,host);
    const body=el.querySelector('.ax-results');
    body.insertAdjacentHTML('beforeend',`<button type="button" class="gold" data-pearl-print>保存战报</button>`);
    body.insertAdjacentHTML('beforebegin',`<div class="sn-reel"><canvas id="sn-final" data-end="${s.round+String(host)}" width="1100" height="700"></canvas><div id="sn-replay"></div></div>`);
    const cv=el.querySelector('#sn-final');
    fieldScales.set(cv,1100/Math.max(230,cv.clientWidth));
    tape.show(el.querySelector('#sn-replay'),(frame,at)=>draw(cv,frame,S.you,at,0,false,null,null,true));
    el.querySelector('[data-pearl-print]').onclick=()=>{
      const {open,block,dot,text}=HallPrints;
      const me=s.snakes.find(p=>p.id===S.you),sorted=s.snakes.slice().sort((a,b)=>b.score-a.score);
      const k=sorted.filter(a=>a.score>me.score).length+1;
      const ink=modes[scene][2];
      open({key:'snake',accent:ink,info:()=>({
        frame:looks[me.look]+' · '+me.score+' 分',
        label:variants.snake.find(a=>a[0]===scene)[1]+' · '+g.options.duration+' 秒',
        result:g.winner?.cancelled?'本局不计分':'第 '+k+' 名',detail:'拦截 '+me.kills+' 次 · 最长 '+me.longest+' 节 · '+
          (scene==='bank'?'交付 '+me.delivered+' 颗':scene==='comet'?'星核 '+me.stars+' 颗':'收集 '+me.food+' 点')}),
        draw(c,w,height,names){
          const data=Array.from({length:40},(_,i)=>[323-6.5*i,54-24*Math.sin(.194*i)]);
          c.save();c.translate(230,62);c.scale(1.35,1.35);c.translate(-196,-54);
          mascot(c,{look:me.look,angle:.44,color:me.color,segs:data},0,true,true);c.restore();
          const line=Math.min(51,274/sorted.length);
          sorted.forEach((a,i)=>{
            const y=122+line*i,self=a===me;
            block(c,10,y,w-20,line-5,6,self?'#264660':'#182439');
            const mid=y+(line-5)*.5;
            dot(c,30,mid,5.5,a.color);
            text(c,names?a.name:self?'我':'玩家 '+(i+1),46,mid,16,760,'#fff','left',154);
            text(c,'最长 '+a.longest+' 节',246,mid,15,640,'#d2e2f8','center');
            text(c,a.score+' 分',w-26,mid,18,800,ink,'right');
          });
        }});
    };
  }


  window.GameRenderers.snake={
    onReconnect(){release?.();stopArcade();tape.clear()},
    cleanup(){
      stopArcade();tape.clear();palette.clear();snSnap=prev=base=camera=fx=trail=null;
    },
    render(el,S,isHost){
      const g=S.game;
      if(g.phase==='lobby'){
        stopArcade();tape.clear();snSnap=null;lobby(el,S,isHost);
        return;
      }
      if(g.phase==='ended'){finish(el,S,isHost);return}
      if(ArcadeKit.mounted==='snake'&&snSnap?.round===g.round&&el.querySelector('#sn-cv'))return;
      stopArcade();tape.clear();ArcadeKit.mounted='snake';
      document.activeElement?.blur?.();
      snSnap=g.snap;prev=camera=null;effectAt=0;fx=makeFx();trail=[];drawnAt=performance.now();
      scene=g.options.mode;
      guide={classic:'截住对手 +80',bank:'带珍珠去贝壳站',comet:'追星核 +100'}[scene];
      el.innerHTML=`<div class="sn-play" style="--sn-ink:${modes[scene][2]}">
        <div class="sn-header">
          <div class="sn-numbers"><span>得分 <b id="sn-my"></b></span><span>排名 <b id="sn-rank"></b></span>
            <span>${scene==='bank'?'载货':scene==='comet'?'星核':'拦截'} <b id="sn-num"></b></span>
            <b id="sn-tl"></b>
          </div>
          <div class="sn-switches"><button type="button" class="sec" id="sn-view">跟随</button>${touchToggleBtnHtml('sn-touch')}</div>
        </div>
        <canvas id="sn-cv" class="game-cv" width="1100" height="700" aria-label="贪吃蛇场地，轻点或拖动转向"></canvas>
        <div class="sn-brief">
          <div><b id="sn-status"></b><span id="sn-feed"></span></div>
          <div id="sn-energy" aria-hidden="true"><i></i></div>
        </div>
        <div id="sn-touch" class="arcade-controls ${isTouchDevice()?'show':''}">
          <div class="touch-bar">
            <div class="joy-base" id="sn-joy" data-legend="转向"><div class="joy-knob"></div></div>
            <canvas id="sn-radar" aria-hidden="true" width="220" height="140"></canvas>
            <button type="button" class="action-btn" id="sn-boost-btn" aria-label="按住冲刺">
              <svg viewBox="0 0 28 24" width="25" height="22" fill="none" aria-hidden="true"><path d="M4 16 14 7 24 16M5 22 14 14 23 22" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.3"/></svg>
              <span id="sn-caption">冲刺</span>
            </button>
          </div>
        </div>
        <div id="sn-ranking"></div>
        <div class="pc-hint">鼠标 / 方向键 / WASD 转向　·　按住左键或空格冲刺　·　V 切换视角</div>
      </div>`;
      controls(el,g,S.you);
      tape.push(snSnap);hud(snSnap,snSnap.snakes.find(o=>o.id===S.you));
    },
    onEvent(msg){
      if(msg.type!=='sn_tick'||ArcadeKit.mounted!=='snake'||msg.state?.round!==snSnap?.round||msg.state.tick<=snSnap.tick)return;
      prev=snSnap;snSnap=unpack(msg.state);drawnAt=performance.now();tape.push(snSnap);
      if(snSnap.comet){trail.push(snSnap.comet);if(trail.length>15)trail.shift()}
      else trail.length=0;
      const id=H.getState()?.you;
      const me=snSnap.snakes.find(s=>s.id===id);
      const before=prev.snakes.find(s=>s.id===id);
      if(!me||!before)return;
      if(me.boost&&!before.boost)cue('boost',520);
      if(!me.alive&&before.alive){release?.();cue('die',430)}
      if(me.alive&&!before.alive){release?.();cue('bubble',430)}
      if(me.alive&&before.alive&&me.score>before.score){
        if(me.stars>before.stars||me.delivered>before.delivered)cue('checkpoint');
        else if(me.kills>before.kills)cue('good');
        else cue('pop',130);
        const [x,y]=me.segs[0];
        fx.popup(x,y-46,'+'+(me.score-before.score));
        if(!reducedMotion.matches)fx.burst(x,y,'#8dffe0',6,106,3.4,.28);
      }
      for(const ev of snSnap.events){
        effectAt=drawnAt;
        if(ev.k==='star'||ev.k==='bank'){
          fx.burst(ev.x,ev.y,'#ffd889',24,186,5);fx.ring(ev.x,ev.y,'#fff1ad',68);
        }
        if(ev.k==='die'){
          fx.burst(ev.x,ev.y,ev.color,26,220,6,.6);fx.ring(ev.x,ev.y,'#ffd166',50,.4);
          if(ev.pid===id)fx.shake(6);
        }
      }
      hud(snSnap,me);
    },
  };
})();
