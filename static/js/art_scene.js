/* High-density artwork for the artillery arena.
   All projectile paths and terrain samples remain in server space, 800 x 440. */
(() => {
  const path='/static/art/salvo/';
  const palette={normal:'#ffbe45',triple:'#fe97f1',drill:'#70eaff',nuke:'#ff674c'};
  const sprites={};
  const TAU=2*Math.PI;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const loaded=im=>im.complete&&im.naturalWidth>0;
  function image(key,extension){
    if(!sprites[key]){
      const img=new Image();
      img.decoding='async';img.src=path+key+'.'+extension;
      sprites[key]=img;
    }
    return sprites[key];
  }
  function glow(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#fffedded');
    g.addColorStop(.24,color+'aa');
    g.addColorStop(1,color+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function spark(c,x,y,s){
    c.beginPath();c.moveTo(x,y-s*1.6);
    c.quadraticCurveTo(x+s*.13,y-s*.08,x+s,y);
    c.quadraticCurveTo(x+s*.08,y+s*.11,x,y+s*1.6);
    c.quadraticCurveTo(x-s*.12,y+s*.05,x-s,y);
    c.quadraticCurveTo(x-s*.08,y-s*.08,x,y-s*1.6);
    c.fill();
  }
  function sky(c,im,w,h,lunar){
    if(loaded(im)){
      const k=Math.max(w/im.naturalWidth,h/im.naturalHeight);
      c.imageSmoothingQuality='high';
      c.drawImage(im,(w-k*im.naturalWidth)/2,(h-k*im.naturalHeight)/2,k*im.naturalWidth,k*im.naturalHeight);
    }else{
      const g=c.createLinearGradient(0,0,0,h);
      g.addColorStop(0,lunar?'#10164a':'#666ef5');
      g.addColorStop(.61,lunar?'#657cee':'#ffb99a');
      g.addColorStop(1,'#294273');c.fillStyle=g;c.fillRect(0,0,w,h);
    }
    const grad=c.createLinearGradient(0,0,0,h*.9);
    grad.addColorStop(0,'#1013450a');grad.addColorStop(.4,'#23285504');grad.addColorStop(1,'#190d4844');
    c.fillStyle=grad;c.fillRect(0,0,w,h);
  }
  function ambient(c,terr,lunar,now,wind){
    c.save();
    if(lunar){
      for(let i=0;i<28;i++){
        const x=(137*i+56)%800,y=(i*i*17+25)%200;
        const v=Math.max(0,Math.sin(now*.0018+i*1.11))**4;
        if(v<.1||y+8>terr[x])continue;
        c.globalAlpha=v*.88;c.fillStyle=i%2?'#eaffff':'#e4ddff';
        spark(c,x,y,(i%3+1.4)*v);
      }
    }else{
      // Wind carries light seeds, in the same direction as the shot's drift.
      for(let i=0;i<23;i++){
        const x=((i*107+now*.00062*wind*(1+.15*(i%4)))%840+840)%840-20;
        const y=36+(i*179)%255+Math.sin(now*.0013+i*33)*10;
        if(y+7>terr[Math.floor(x)])continue;
        c.globalAlpha=.42+.28*Math.sin(now*.003+i*13);
        c.fillStyle=i%3===0?'#ffcd6e':'#ffffd8';c.beginPath();
        c.ellipse(x,y,1.6+(i%4)*.55,1.1,Math.sin(now*.002+i)*.8,0,TAU);c.fill();
      }
      // Tiny white glints down the windmill waterfall.
      for(let i=0;i<9;i++){
        const x=185+i*17%18,y=173+(now*.066+i*23)%105;
        if(y>terr[x]-6)continue;
        c.globalAlpha=.3;c.fillStyle='#fff';c.fillRect(x,y,1.1,3+i%6);
      }
    }
    c.restore();
  }

  function atmosphere(c,g,now,reduced){
    const t=reduced?0:now;
    c.save();
    if(g.options.mode==='aurora'){
      const band=c.createLinearGradient(0,0,0,g.shear);
      band.addColorStop(0,'#50ffcd00');band.addColorStop(.8,'#5effd615');band.addColorStop(1,'#6effe73e');
      c.fillStyle=band;c.fillRect(0,0,g.w,g.shear);
      c.strokeStyle='#d0fffba9';c.lineWidth=1.4;c.setLineDash([13,7]);
      c.lineDashOffset=-(t*.00045*g.upper)%20;
      c.beginPath();c.moveTo(0,g.shear);c.lineTo(g.w,g.shear);c.stroke();
      c.setLineDash([]);
      const side=Math.sign(g.upper);
      for(let x=30;x<800;x+=91){
        const y=g.shear-13;
        c.lineWidth=2;c.beginPath();c.moveTo(x-5*side,y-4);c.lineTo(x,y);c.lineTo(x-5*side,y+4);c.stroke();
      }
      c.fillStyle='#e5ffffb0';
      for(let i=0;i<69;i++){
        const y=(i*37+t*(.016+i%3*.007))%400;
        const x=((i*157+t*.0006*g.wind*Math.sin(i*.068))%820+820)%820-10;
        if(y>g.terrain[Math.floor(x)])continue;
        c.globalAlpha=.35+.35*Math.sin(i+t*.001);
        c.beginPath();c.arc(x,y,.7+1.2*(i%5)/4,0,TAU);c.fill();
      }
    }
    if(g.tide!=null&&!reduced){
      for(let i=0;i<5;i++){
        const x=((4*i+223+t*.012)%1020)-110+i*24,y=90+17*Math.sin(i*3)+25*Math.sin(t*.00032+i);
        const h=3.5+2*Math.cos(t*.008+i);
        c.lineWidth=1.3;c.strokeStyle='#224968aa';
        c.beginPath();c.moveTo(x-6,y-h);c.quadraticCurveTo(x-1.5,y-h,x,y);c.quadraticCurveTo(x+1,y-h,x+7,y-h);c.stroke();
      }
    }
    c.restore();
  }
  function tide(c,g,y,t){
    if(y==null)return;
    const crest=(x,i)=>y+Math.sin(x*.041+t*.0019+i)*2.1+Math.sin(x*.086-t*.0026)*1.3;
    c.save();
    for(let n=0;n<=1;n++){
      const dy=n*6;
      c.beginPath();c.moveTo(0,455);
      for(let x=0;x<=g.w;x+=4)c.lineTo(x,crest(x,n*2)+dy);
      c.lineTo(g.w,455);c.closePath();
      const sea=c.createLinearGradient(0,y,0,Math.max(445,y+106));
      sea.addColorStop(0,n?'#55fff86b':'#4eefe7ad');sea.addColorStop(.13,'#069fce7f');sea.addColorStop(1,'#073366b5');
      c.fillStyle=sea;c.fill();c.strokeStyle=n?'#e1ffff85':'#dbfff9e6';c.lineWidth=n?1.5:2.5;c.stroke();
    }
    for(let i=0;i<90;i++){
      const x=((i*127+t*.011)%820)-10,v=y+10+((i*39)%87);
      const width=4+8*Math.sin(i*29+t*.003);
      c.fillStyle=i%3?'#a9fff655':'#fff9de87';c.fillRect(x,v,width,i%3?.8:1.6);
    }
    c.restore();
  }

  function guide(c,shots,g,scale,now){
    c.save();
    const full=g.options.guide==='full',weight=clamp(1/scale,1,1.57);
    shots.forEach(({pts,ammo,exploded,hx,hy,direct,rad},idx)=>{
      const main=idx===Math.floor(shots.length/2);
      const color=ammo==='normal'?'#ffec84':palette[ammo];
      let walk=0,last=-60;
      const stop=full?pts.length:Math.min(36,pts.length);
      for(let i=1;i<stop;i++){
        const [x,y]=pts[i];
        walk+=Math.hypot(x-pts[i-1][0],y-pts[i-1][1]);
        if(x<0||x>g.w||y<0||y>g.h||walk<40||walk-last<12*weight)continue;
        last=walk;
        const v=full?1-i/stop*.32:1-i/45;
        const size=(main?3.25:2.2)*weight*(.65+.42*v);
        c.globalAlpha=(main?1:.83)*v**.66;
        c.beginPath();c.arc(x,y,size,0,TAU);
        c.strokeStyle='#0f1939ea';c.lineWidth=weight*2.35;c.stroke();
        c.fillStyle=(i+Math.floor(now/82))%19<3?'#fff':color;c.fill();
      }
      if(!full)return;
      c.globalAlpha=1;
      if(!exploded){
        const x=hx<0?15:785,y=clamp(hy,24,405),sign=hx<0?-1:1;
        c.beginPath();c.moveTo(x,y-9*weight);c.lineTo(x+sign*9*weight,y);c.lineTo(x,y+9*weight);c.closePath();
        c.fillStyle='#ffac84';c.strokeStyle='#49182e';c.lineWidth=2;c.stroke();c.fill();return;
      }
      const hit=g.units.find(p=>p.id===direct);
      const tint=hit?.side&&hit.side===g.units.find(p=>p.id===g.cur_pid)?.side?'#ff7f83':color;
      c.beginPath();c.arc(hx,hy,rad,0,TAU);
      c.fillStyle=tint+'18';c.fill();c.setLineDash([5*weight,4*weight]);
      c.strokeStyle='#17203eb3';c.lineWidth=weight*2.4;c.stroke();
      c.strokeStyle=tint;c.lineWidth=weight*1.2;c.stroke();c.setLineDash([]);
      c.beginPath();c.arc(hx,hy,6*weight,0,TAU);
      c.fillStyle='#112040b9';c.fill();c.strokeStyle=tint;c.lineWidth=weight*2;c.stroke();
      c.beginPath();c.arc(hx,hy,2.1*weight,0,TAU);c.fillStyle='#fff';c.fill();
    });
    c.restore();
  }
  function shot(c,sh,step,scale,markers){
    const {pts,ammo}=sh;
    const idx=Math.min(Math.floor(step),pts.length-1);
    if(idx<1)return;
    const [cx,cy]=pts[idx],[nx,ny]=pts[idx+1]||pts[idx];
    const [px,py]=pts[idx-1],k=step-idx;
    const x=cx+(nx-cx)*k,y=cy+(ny-cy)*k;
    const angle=Math.atan2(ny-py,nx-px);
    const color=palette[ammo]||palette.normal;
    const unit=clamp(1/scale,.96,1.42);
    const img=image(ammo,'svg');
    c.save();
    // Tapered two-tone ribbon tracks the exact sampled parabola.
    c.lineCap='round';
    const tail=Math.max(1,idx-17);
    for(let j=tail;j<=idx;j++){
      const strength=1-(step-j)/19;
      const [ax,ay]=pts[j-1],[bx,by]=j===idx?[x,y]:pts[j];
      c.globalAlpha=strength*.8;c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);
      c.strokeStyle=color;c.lineWidth=unit*8*strength;c.stroke();
      c.strokeStyle='#fffde6';c.lineWidth=unit*3*strength;c.stroke();
      if(j%4===0){
        c.fillStyle='#fff8ca';spark(c,ax,ay+Math.sin(j*17)*6,strength*3.4);
      }
    }
    c.globalAlpha=1;
    if(y<12){
      // Pin a miniature of the live shell to the top edge. Stagger
      // overlapping offscreen indicators for split shots.
      const size=clamp(1/scale,1,1.65);
      const height=Math.max(0,Math.round(-y));
      c.font='800 15px system-ui';
      const halfWidth=(53+c.measureText(String(height)).width)/2;
      const xx=clamp(x,(halfWidth+3)*size,800-(halfWidth+3)*size);
      let line=0;
      while(markers.some(m=>m.line===line&&Math.abs(m.x-xx)<(halfWidth+m.width+3)*size))line++;
      markers.push({x:xx,line,width:halfWidth});
      c.translate(xx,(6+line*31)*size);c.scale(size,size);
      c.beginPath();c.roundRect(-halfWidth,0,2*halfWidth,28,14);
      c.fillStyle='#0d1a37ee';c.fill();c.strokeStyle=color;c.lineWidth=1.5;c.stroke();
      const left=-halfWidth+15;
      if(loaded(img))c.drawImage(img,left-11,3,22,22);
      const d=ny>py?1:-1;
      c.beginPath();c.moveTo(left+15,14-d*3);c.lineTo(left+19,14+d*2);c.lineTo(left+23,14-d*3);
      c.lineWidth=2.7;c.stroke();
      c.textBaseline='middle';c.textAlign='right';c.fillStyle='#ffffff';
      c.fillText(height,halfWidth-8,14);
    }else{
      const size=unit*({normal:22,triple:17,nuke:32,drill:25}[ammo]||21);
      glow(c,x,y,size*1.35,color);
      if(loaded(img)){
        c.translate(x,y);c.rotate(angle+Math.PI/4);
        c.drawImage(img,-size/2,-size/2,size,size);
      }else{
        c.beginPath();c.arc(x,y,size*.32,0,TAU);
        c.fillStyle=color;c.fill();c.lineWidth=2;c.strokeStyle='#35194d';c.stroke();
      }
    }
    c.restore();
  }

  function impact(c,sh,time,reduced){
    const t=clamp((time-sh.impactTime)/405,0,1);
    if(t>=1)return;
    const radius=sh.rad||34,shade=palette[sh.ammo];
    c.save();c.translate(sh.hx,sh.hy);
    const r=radius*(1-(1-t)**4);
    c.globalAlpha=1-t;
    glow(c,0,0,radius*1.65,shade);
    c.strokeStyle='#fff6c4';c.lineWidth=4*(1-t);c.beginPath();c.ellipse(0,0,r,r*.92,0,0,TAU);c.stroke();
    if(!reduced){
      for(let i=0;i<12;i++){
        const a=(i+.5)*TAU/12;
        const len=r*(1.1+.49*Math.sin(i*17));
        c.fillStyle=i%2?shade:'#fff6c4';c.beginPath();
        c.moveTo(Math.cos(a-.15)*r*.31,Math.sin(a-.15)*r*.31);
        c.lineTo(Math.cos(a)*len,Math.sin(a)*len+19*t*t);
        c.lineTo(Math.cos(a+.15)*r*.31,Math.sin(a+.15)*r*.31);c.fill();
      }
    }
    c.fillStyle=shade;c.beginPath();
    for(let i=0;i<7;i++){
      const a=TAU*i/7;
      const size=r*(.22+i%3*.06);
      const x=Math.cos(a)*r*.42,y=Math.sin(a)*r*.38-15*t;
      c.moveTo(x+size,y);c.arc(x,y,size,0,TAU);
    }
    c.fill();c.fillStyle='#fff7d8';c.beginPath();c.arc(0,-13*t,r*.53,0,TAU);c.fill();
    c.restore();
  }

  function create(cv,g){
    const mode=g.options.mode,lunar=mode==='lunar';
    const backdrop=image(({classic:'valley',lunar:'moon',tide:'tide',aurora:'aurora'})[mode],'webp');
    for(const id in palette)image(id,'svg');
    const {w,h}=g,initial=(g.initial||g.terrain).slice();
    const cache=document.createElement('canvas');
    let lastTerrain=null,terrainKey='',ready=false,dirty=true,ratio=0;
    let width=cv.clientWidth||w;
    const observer=new ResizeObserver(entries=>{
      const n=entries[0].contentRect.width;
      if(n>0&&n!==width){width=n;dirty=true}
    });
    observer.observe(cv);
    let lastRender=-100,signature='',guideKey='',sights=[],forecast=null;
    return {
      dispose(){observer.disconnect();cache.width=cache.height=1},
      ready(){return loaded(backdrop)},
      forecast(){return forecast},
      draw(game,you,anim,fx,angle,power,ammo,previous,now,reduced,force=false){
        const terr=anim?(anim.exploded?anim.after:anim.before):game.terrain;
        if(!terr?.length)return;
        const scale=width/w;
        const next=Math.min(3,Math.max(width<510?1.5:2,Math.ceil(scale*(window.devicePixelRatio||1)*4)/4));
        if(ratio!==next){ratio=next;dirty=true;cv.width=cache.width=w*ratio;cv.height=cache.height=h*ratio}
        if(terr!==lastTerrain){
          lastTerrain=terr;
          const key=terr.join(',');
          if(terrainKey!==key){terrainKey=key;dirty=true}
        }
        if(ready!==loaded(backdrop)){ready=loaded(backdrop);dirty=true}
        const key=[angle,power,ammo,game.cur_pid,game.units.map(p=>p.x),game.shot_seq,game.turn,game.wind,!!anim].join('/');
        if(!force&&!dirty&&!anim&&signature===key&&now-lastRender<(reduced?180:32))return sights;
        lastRender=now;signature=key;
        if(dirty){
          const b=cache.getContext('2d');
          b.setTransform(ratio,0,0,ratio,0,0);
          sky(b,backdrop,w,h,lunar);
          b.save();window.paintSalvoTerrain(b,terr,lunar,initial,mode);b.restore();
          dirty=false;
        }
        const c=cv.getContext('2d');
        c.setTransform(1,0,0,1,0,0);c.drawImage(cache,0,0);
        c.save();c.scale(ratio,ratio);
        if(anim&&!reduced&&anim.shots.some(s=>s.arrived&&s.exploded)){
          fx.applyShake(c);
          c.drawImage(cache,0,0,w,h);
        }
        if(mode==='aurora'||mode==='tide')atmosphere(c,game,now,reduced);
        else if(!reduced)ambient(c,terr,lunar,now,game.wind);
        const turn=game.cur_pid===you&&!anim;
        const me=game.units.find(p=>p.id===you&&p.alive);
        if(turn&&me){
          if(previous!==null){
            const x=clamp(Math.round(previous),1,w-2);
            c.save();c.translate(x,terr[x]);
            c.strokeStyle='#372538';c.lineWidth=3;c.beginPath();c.moveTo(0,-22);c.lineTo(0,0);c.stroke();
            c.fillStyle='#ffd05c';c.beginPath();c.moveTo(0,-23);c.lineTo(x>760?-15:15,-18);c.lineTo(0,-12);c.closePath();c.stroke();c.fill();c.restore();
          }
          if(key!==guideKey){
            sights=SalvoPath.salvo(game,me,angle,power,ammo);
            forecast=game.options.guide==='full'?SalvoPath.forecast(game,sights):null;
            guideKey=key;
          }
          guide(c,sights,game,scale,reduced?0:now);
        }
        c.save();window.drawBattery(c,game,terr,you,angle,anim,now,scale,reduced,turn?forecast:null);c.restore();
        if(mode==='tide')tide(c,game,anim?.tide??game.tide,reduced?0:now);
        const markers=[];
        if(anim)for(const sh of anim.shots){
          if(!sh.arrived)shot(c,sh,anim.step,scale,markers);
          else if(sh.exploded)impact(c,sh,now,reduced);
        }
        fx.draw(c);
        c.restore();
        return turn?sights:null;
      }
    };
  }
  window.SalvoArtwork={create};
})();
