/* Frontline. Fixed board art is built once per map. Sprites are reused at
   all zoom levels on the main canvas, factory palette and final print. */
window.DroneMap=(()=>{
  'use strict';
  const colors=['#65e2ff','#ff7f79','#8aef82','#dda0ff'];
  const shades=['#136cbb','#be3552','#177a62','#7842b3'];
  const biomes={
    temperate:['#3c7467','#20534f','#81ae73','#287458','#5bb96d','#18446a','#54e5db'],
    tropical:['#427863','#285848','#acb852','#197a61','#6cd16c','#175480','#54ecdc'],
    desert:['#a66648','#69463b','#e3ae68','#4c7651','#a8c16d','#195266','#80e5d6'],
    volcanic:['#684657','#422f42','#e8815c','#585266','#9c815a','#a03235','#ffa158'],
    arctic:['#7291ad','#425675','#c1edff','#316576','#78cdd8','#263f80','#6fdafa']
  };
  const pi=Math.PI,turn=pi*2;
  const bound=(v,l,h)=>l>h?(l+h)/2:Math.max(l,Math.min(h,v));
  function sheet(w,h=w){
    const e=document.createElement('canvas');e.width=w;e.height=h;
    const c=e.getContext('2d');c.lineJoin='round';c.lineCap='round';return c;
  }
  function fill(c,f,lw=0){if(lw){c.strokeStyle=f;c.lineWidth=lw;c.stroke()}else{c.fillStyle=f;c.fill()}}
  function path(c,d,f,lw=0){
    c.beginPath();
    for(let i=0;i<d.length;i+=2)c.lineTo(d[i],d[i+1]);
    if(!lw)c.closePath();fill(c,f,lw);
  }
  function rect(c,x,y,w,h,r,f,lw=0){
    c.beginPath();c.roundRect(x,y,w,h,r);fill(c,f,lw);
  }
  function circle(c,x,y,r,f,lw=0,a=0,b=turn){
    c.beginPath();c.arc(x,y,r,a,b);fill(c,f,lw);
  }
  function poly(c,x,y,r,n,f,lw=0,angle=-pi/2){
    c.beginPath();
    for(let a=0;a<n;a++)c.lineTo(x+r*Math.cos(angle+turn*a/n),y+r*Math.sin(angle+turn*a/n));
    c.closePath();fill(c,f,lw);
  }
  function dotText(c,t,x,y,size,f='#f1ffff',w=300){
    c.fillStyle=f;c.textAlign='center';c.textBaseline='middle';c.font='850 '+size+'px system-ui';
    c.fillText(t,x,y+.6,w);
  }
  function glow(c,x,y,r,t){
    const d=c.createRadialGradient(x,y,0,x,y,r);
    d.addColorStop(0,t);d.addColorStop(1,t.slice(0,7)+'00');
    c.fillStyle=d;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function terrain(m,seed){
    const S=m.w>80?23:37,c=sheet(S*m.w,S*m.h);
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const [soil,dark,light,wood,leaves,sea,wave]=biomes[m.biome]||biomes.temperate;
    const water=k=>[3,9,10].includes(k);
    const t=(x,y)=>x<0||x>=m.w||y<0||y>=m.h?-1:parseInt(m.map[y*m.w+x],16);
    const vary=(x,y)=>Math.sin(x/5+Math.sin(y/3))+Math.sin((x+y)/7)+Math.sin(y/2+x/3);
    c.scale(S/24,S/24);
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
      const k=t(x,y),a=x*24,b=y*24;
      c.save();c.translate(a,b);
      c.fillStyle=water(k)?sea:k===1?'#263b4a':k===5?dark:k===6?wood:soil;c.fillRect(0,0,25,25);
      const w=vary(x,y);
      c.globalAlpha=Math.abs(w*.046+random()*.05);
      c.fillStyle=w>0?light:'#102438';c.fillRect(0,0,24,24);
      c.globalAlpha=1;
      if(water(k)){
        if(k===9){c.fillStyle=wave+'4f';c.fillRect(0,0,24,24)}
        for(let u=0;u<4;u++){
          if(!water(t(x+[0,1,0,-1][u],y+[-1,0,1,0][u]))){
            c.fillStyle=wave+'35';c.fillRect(0,0,24,8);
            c.fillStyle=wave+'84';c.fillRect(0,0,24,3.3);
            c.fillStyle='#e2fff7af';c.fillRect(0,0,24,1);
          }
          c.translate(24,0);c.rotate(pi/2);
        }
        for(let u=0;u<4;u++){
          const px=random()*16,py=random()*24;
          path(c,[px,py,px+4,py-1,px+8,py],wave+'60',1.1);
        }
      }else if(k===8){
        const road=v=>v===4||v===8;
        c.fillStyle='#765436';c.fillRect(0,0,24.5,24.5);
        if(road(t(x,y+1))||road(t(x,y-1))){c.translate(24,0);c.rotate(pi/2)}
        for(let i=0;i<24;i+=6){
          c.fillStyle='#c58e5f';c.fillRect(i,0,4.5,24);
          c.fillStyle='#f4c87c';c.fillRect(i,2,1,20);
        }
        for(const h of [0,20]){c.fillStyle='#182739';c.fillRect(0,h,24,4);c.fillStyle='#edbe81';c.fillRect(0,h,24,1.5)}
      }else{
        for(let u=0;u<6;u++){
          c.fillStyle=random()<.5?'#0b132834':light+'40';c.fillRect(random()*22,random()*22,1+random()*2.6,1+random()*1.3);
        }
        if(k===0&&random()<.25){
          const px=random()*20,py=6+random()*18;
          path(c,[px-3,py-3,px,py,px+1,py-4,px+1,py,px+4,py-2],light+'91',.96);
        }
        if(k===1||k===5){
          for(let j=0;j<3;j++){
            c.save();c.translate(6+12*random(),7+6*j);
            const s=(.5+.53*random())*(k===5?.6:1);c.scale(s,s);
            poly(c,1,2,9.7,6,'#122538ad');poly(c,0,-1,9,6,'#455471');
            path(c,[-8,-5,0,-10,7,-6,0,-2,-4,3,-8,0],m.biome==='arctic'?'#b2d9e7':'#8895a1');
            path(c,[6,-6,0,-2,2,6,7,3],'#334159');
            path(c,[-7,-5,-1,-9,6,-6],'#d7eaf8a1',1.6);c.restore();
          }
        }
        if(k===6)for(let j=0;j<4;j++){
          const a=(j%2)*9+4+random()*6,b=9+Math.floor(j/2)*10+random()*5;
          circle(c,a+2,b+1,7,'#09203386');
          path(c,[a-7,b,a,b-17,a+7,b],'#103e42');
          path(c,[a-5,b-2,a,b-17,a+5,b-2],leaves);
          path(c,[a,b-14,a,b-2,a+6,b-1],wood);
          path(c,[a-3,b-9,a,b-17,a+2,b-10],'#c6ffe8a3');
        }
        if(k===2||k===7){
          const f=k===7?'#91e1ff':'#ffda6f';
          circle(c,12,13,10,'#0b2e40a1');
          for(let j=0;j<3;j++){
            const a=6+j*6,b=j===1?9:14;
            path(c,[a-4,b-1,a,b-8,a+4,b-1,a+3,b+5,a,b+8,a-4,b+3],k===7?'#3176ea':'#c67b38');
            path(c,[a-4,b-1,a,b-8,a+1,b+4,a-4,b+2],f);
            path(c,[a-4,b-1,a,b-8,a+2,b-5],'#fff8d9',1.5);
          }
        }
      }
      c.restore();
    }
    // A road often runs diagonally down a series of one-tile steps.
    // Join cell centres before edging, so parallel lanes don't leave seams.
    const roads=[],lines=[];
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)if(t(x,y)===4){
      const a=x*24+12,b=y*24+12;
      const adj=[];
      for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
        if(!u&&!v)continue;
        const k=t(x+u,y+v);
        if(k===4||k===8){
          adj.push([u,v]);
          if(k===4&&(v>0||v===0&&u>0))roads.push([a,b,a+u*24,b+v*24]);
          if(k===8)roads.push([a,b,a+u*8,b+v*8]);
        }
      }
      roads.push([a-.1,b,a+.1,b]);
      const best=adj.find(([u,v])=>u*v&&t(x-u,y-v)===4)||adj.find(([u,v])=>t(x-u,y-v)===4)||adj[0];
      if(best&&adj.length<5){
        const r=best[0],s=best[1];
        lines.push([a-r*5,b-s*5,a+r*5,b+s*5]);
      }
    }
    for(const [w1,f] of [[22,dark],[19,'#80969b'],[16,'#435268']])for(const s of roads)path(c,s,f,w1);
    for(const s of lines)path(c,s,'#ffd88e81',1.35);
    c.fillStyle='#08182b17';c.fillRect(0,0,m.w*24,m.h*24);
    for(let x=0;x<m.w;x+=4)for(let y=0;y<m.h;y+=4){
      path(c,[x*24-3,y*24,x*24+3,y*24],'#dcf7ff46',.85);
      path(c,[x*24,y*24-3,x*24,y*24+3],'#dcf7ff46',.85);
    }
    return c.canvas;
  }
  const cache=new Map();
  function sprite(kind,seat){
    const key=kind+seat;
    if(cache.has(key))return cache.get(key);
    const hi=colors[seat]||'#ffde7a',lo=shades[seat]||'#bd6229',edge='#10223d',white='#edffff',steel='#7297b9';
    const c=sheet(128);
    c.translate(64,64);c.scale(2,2);
    const plate=(x,y,w,h,f,r=3)=>{
      rect(c,x-.6,y,w+1.2,h+2,r,edge);
      rect(c,x,y,w,h,r,f);
      rect(c,x+1,y,w-2,1.25,.5,'#fff9');
    };
    const building=['hq','airpad','fab-plant','tech-lab','assembly-bay','turret','sam-site','radar','depot'].includes(kind);
    const flying=['scout','raptor','wasp','mender','hornet'].includes(kind);
    const foot=['trooper','rocket-squad','sniper'].includes(kind);
    if(building){
      rect(c,-27,-21,54,50,8,'#0c1b2f');
      plate(-26,-25,52,48,'#465776',7);
      plate(-23,-23,46,44,lo,6);
      rect(c,-19,-20,38,38,5,'#18314d');
      for(const x of [-24,19])for(const y of [-22,13])plate(x,y,5,8,hi,2);
      if(kind==='hq'){
        for(const x of [-22,13]){
          plate(x,-16,9,32,steel,2);plate(x+1,-15,7,15,hi,2);
          for(let y=3;y<13;y+=4)rect(c,x+1,y,7,1.8,1,edge);
        }
        poly(c,0,-2,18,6,lo);
        poly(c,0,-4,16,6,hi,2);
        poly(c,0,-4,13,6,edge);
        poly(c,0,-4,8,6,hi);poly(c,0,-4,4.8,6,white);
        for(const x of [-9,-2,5])rect(c,x,16,4,2,.6,hi);
      }else if(kind==='airpad'){
        circle(c,0,-1,17,hi,2);dotText(c,'H',0,-1,22);
        for(let i=0;i<4;i++){rect(c,-2,-22,4,5,1,white);c.rotate(pi/2)}
      }else if(kind==='radar'){
        circle(c,0,0,16,lo);
        for(const r of [8,16])circle(c,0,0,r,hi,1.4);
        path(c,[0,0,-14,-10,-5,-16,1,-17,10,-14],'#c5ffe0b5');
        path(c,[0,0,11,-13],white,2.6);circle(c,0,0,3,white);
      }else if(['turret','sam-site'].includes(kind)){
        circle(c,0,1,17,lo);circle(c,0,-1,14,hi,2);
        if(kind==='turret'){plate(-4,-29,8,24,steel,1);plate(-6,-28,12,6,hi,1);circle(c,0,-1,9,steel);circle(c,0,-1,6,hi)}
        else for(const x of [-12,2]){plate(x,-21,10,30,steel);path(c,[x,-14,x+5,-25,x+10,-14],hi)}
      }else if(kind==='tech-lab'){
        for(let i=0;i<3;i++){c.save();c.rotate(pi/3*i);c.beginPath();c.ellipse(0,0,7,19,0,0,turn);fill(c,hi,1.7);c.restore()}
        circle(c,0,0,4,white);
      }else{
        for(let i=0;i<3;i++){
          const x=-16+i*11;
          plate(x,-16,10,kind==='depot'?26:20,steel,1);plate(x+1,-16,8,6,kind==='depot'?'#ffde7e':hi,1);
          for(let y=-6;y<2;y+=3)rect(c,x+1,y,8,1,0,edge);
        }
        if(kind==='assembly-bay'){path(c,[-9,16,0,8,9,16],white,3)}
        else if(kind==='fab-plant')for(let x=-15;x<15;x+=6)path(c,[x,16,x+4,9],hi,3);
      }
    }else if(flying){
      if(kind==='mender'||kind==='scout'){
        for(const x of [-16,16])for(const y of [-14,14]){
          path(c,[0,0,x,y],edge,7);path(c,[0,0,x,y],steel,4);
          circle(c,x,y,10,edge);circle(c,x,y,8,hi,2);
          path(c,[x-5,y-2,x+5,y+2],white,3);
        }
        poly(c,0,0,14,6,lo);poly(c,0,0,12,6,hi,2);
        if(kind==='mender'){rect(c,-3,-8,6,16,1,white);rect(c,-8,-3,16,6,1,white)}
        else{circle(c,0,0,8,edge);circle(c,0,-3,4,hi)}
      }else{
        for(const s of [-1,1]){
          c.save();c.scale(s,1);
          path(c,[0,-22,27,5,27,19,9,11,8,22,0,18],edge);
          path(c,[0,-19,24,5,24,15,9,8,6,17,0,14],lo);
          path(c,[0,-20,24,5,24,10,6,1],hi);
          if(kind==='hornet')plate(10,-10,10,27,hi);
          else if(kind==='raptor')plate(20,-14,5,26,hi);
          else plate(10,0,7,16,steel);
          rect(c,6,16,4,5,2,white);
          c.restore();
        }
        path(c,[-7,-1,0,-29,7,-1,4,18,-4,18],white);
        path(c,[-4,-2,0,-14,4,-2,1,4,-2,4],lo);
      }
    }else if(foot){
      for(const [x,y] of [[-12,10],[12,10],[0,-9]]){
        circle(c,x,y,12,edge);circle(c,x,y,10,lo);circle(c,x,y-2,8,hi);
        rect(c,x-5,y-7,10,5,2,edge);
        plate(x+6,y-(kind==='sniper'?21:13),kind==='rocket-squad'?7:4,16,steel,1);
      }
    }else{
      for(const x of [-22,12]){
        plate(x,-20,10,40,edge,4);
        for(let y=-17;y<=17;y+=6)rect(c,x+1,y,8,3,1,steel);
      }
      plate(-15,-20,30,38,lo,5);
      plate(-13,-19,26,26,hi,4);
      for(const y of [10,14])rect(c,-8,y,16,2,1,edge);
      if(kind==='harvester'){
        plate(-10,-15,20,20,'#ae6e31');poly(c,0,-5,8,4,'#ffdf72');
        plate(-21,-25,42,7,steel);
      }else{
        const dual=['flak-crawler','mastodon'].includes(kind);
        for(const x of dual?[-6,6]:[0])plate(x-3.5,-29,7,23,steel,1);
        if(kind==='mortar')circle(c,0,-10,11,edge);
        poly(c,0,-3,11,6,edge);poly(c,0,-4,9,6,lo);
        poly(c,0,-5,6,6,kind==='lancer'?white:hi);
      }
    }
    cache.set(key,c.canvas);
    return c.canvas;
  }


  function cartography(m,info,my){
    const texture=terrain(m,info.seed),fog=sheet(m.w,m.h);
    const image=fog.createImageData(m.w,m.h);
    const tiny=sheet(168);
    tiny.drawImage(texture,0,0,168,168);
    let lastFog='';
    const lead=m.spawns[my]||m.spawns[0];
    const me=colors[my]||colors[0];
    function pose(w,h,cam){
      const min=Math.min(w/m.w,(cam.paper?h:Math.max(110,h-74))/m.h),max=Math.max(43,Math.min(w,h)/10);
      const z=bound(cam.z??0,min,max);
      const x=bound(cam.x??lead[0],w/(2*z),m.w-w/(2*z));
      const y=bound(cam.y??lead[1],h/(2*z),m.h-h/(2*z));
      const l=w/2-x*z,t=h/2-y*z;
      const to=(a,b)=>[l+a*z,t+b*z],from=(a,b)=>[(a-l)/z,(b-t)/z];
      return {w,h,x,y,z,l,t,to,from,min,max};
    }
    function veil(c,f,l,t,width,height){
      if(!f.vis)return;
      if(f.vis!==lastFog){
        const bytes=atob(f.vis),data=image.data;
        for(let j=0;j<bytes.length;j++){
          const v=bytes.charCodeAt(j);
          for(let i=0;i<4;i++){
            const alpha=(v>>(i*2))&3,k=16*j+4*i;
            data[k]=7;data[k+1]=16;data[k+2]=43;data[k+3]=alpha===0?206:alpha===1?117:0;
          }
        }
        lastFog=f.vis;fog.putImageData(image,0,0);
      }
      c.drawImage(fog.canvas,l,t,width,height);
    }
    function fitCanvas(cv){
      const {clientWidth:w,clientHeight:h}=cv,d=Math.min(2,devicePixelRatio||1);
      if(!w||!h)return null;
      if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
      const c=cv.getContext('2d');
      c.setTransform(cv.width/w,0,0,cv.height/h,0,0);return c;
    }
    function minimap(cv,f,box){
      const c=fitCanvas(cv);if(!c)return;
      const w=cv.clientWidth,h=cv.clientHeight,dx=w/m.w,dy=h/m.h;
      c.drawImage(tiny.canvas,0,0,w,h);
      veil(c,f,0,0,w,h);
      c.fillStyle='#0613297d';c.fillRect(0,0,w,h);
      for(const [x,y,i] of f.goals){
        poly(c,x*dx,y*dy,3.3,4,colors[i]||'#ffe586',1.55);
      }
      for(const [x,y] of f.crates)rect(c,x*dx-2,y*dy-2,4,4,1,'#ffca59');
      for(const [,i,k,x,y,,s] of f.ents){
        if(k==='hq'){rect(c,x*dx-3,y*dy-3,6,6,1,colors[i]);rect(c,x*dx-2,y*dy-2,4,4,1,'#1a2041')}
        else if(!s){circle(c,x*dx,y*dy,1.35,colors[i])}
      }
      const {from}=box,[x,y]=from(0,0),[r,b]=from(box.w,box.h);
      const left=Math.max(1,x*dx),top=Math.max(1,y*dy);
      rect(c,left,top,Math.min(w-1,r*dx)-left,Math.min(h-1,b*dy)-top,1,'#ffffff23');
      rect(c,left,top,Math.min(w-1,r*dx)-left,Math.min(h-1,b*dy)-top,1,'#fffae8',1.3);
    }
    function draw(c,box,f,state={}){
      const {w,h,l,t,z,to}=box;
      const {blend=1,prev,selected,at=0,cursor,mode,lock,burst=[],boxSelect,reduce,focus,command}=state;
      const pulse=reduce?.6:.5+.5*Math.sin(at/310);
      c.save();
      c.lineCap=c.lineJoin='round';
      c.beginPath();c.rect(0,0,w,h);c.clip();
      c.fillStyle='#091b30';c.fillRect(0,0,w,h);
      if(l>.1||t>.1){
        for(let x=w/2%24;x<w;x+=24)for(let y=h/2%24;y<h;y+=24){
          c.fillStyle='#3451719e';c.fillRect(x,y,2,2);
        }
      }
      c.drawImage(texture,l,t,m.w*z,m.h*z);
      for(const v of f.empty){
        const [x,y]=to(v%m.w,Math.floor(v/m.w));
        c.fillStyle=biomes[m.biome][0];c.fillRect(x,y,z,z);
        circle(c,x+.5*z,y+.5*z,.35*z,'#19263c48');
      }
      veil(c,f,l,t,m.w*z,m.h*z);
      const on=(x,y,r=28)=>x>=-r&&x<=w+r&&y>=-r&&y<=h+r;
      const arrow=(x,y,ink,n)=>{
        if(x>9&&x<w-9&&y>9&&y<h-9)return;
        const dx=x-w/2,dy=y-h/2;
        const v=Math.min((w/2-15)/Math.abs(dx),(h/2-15)/Math.abs(dy));
        const a=dx*v+w/2,b=dy*v+h/2;
        c.save();c.translate(a,b);c.rotate(Math.atan2(dy,dx));
        path(c,[-7,-8,10,0,-7,8],ink);c.restore();
        circle(c,a-dx*v*.055,b-dy*v*.055,8,'#081831dd');
        dotText(c,n,a-dx*v*.055,b-dy*v*.055,10,ink);
      };
      if(mode==='build'){
        c.save();c.setLineDash([6,7]);
        for(const [,s,,x,y,,size] of f.ents)if(s===my&&size)
          circle(c,...to(x,y),(m.buildRadius+size/2)*z,'#8bf9ce9a',1.5);
        c.restore();
      }
      if(f.pending&&f.plan){
        const k=f.pending[0],s=m.bases[k][1],d=s*z,[x,y]=to(...f.plan);
        rect(c,x,y,d,d,3,me+'59');rect(c,x,y,d,d,3,me,1.6);
        c.globalAlpha=.6;c.drawImage(sprite(k,my),x,y,d,d);c.globalAlpha=1;
      }
      for(let j=0;j<f.goals.length;j++){
        const [a,b,i,fill,party,contested]=f.goals[j],[x,y]=to(a,b),n='ABCDE'[j];
        if(!on(x,y,14)){if(!state.paper)arrow(x,y,colors[i]||'#ffdf79',n);continue}
        const ink=colors[i]||'#ffdd7b',r=bound(1.24*z,10,43);
        glow(c,x,y,r*2,ink+'73');
        poly(c,x,y,r+2,6,'#0b2547c9');
        poly(c,x,y,r+2,6,ink,1.7);
        const d=Math.max(10,Math.min(17,r*.79));
        circle(c,x,y,d-1,'#091729');
        if(fill>0)circle(c,x,y,r+4,colors[party]||ink,3.5,-pi/2,turn*fill/100-pi/2);
        dotText(c,contested?'!':n,x,y,d+1,contested?'#ffb861':ink);
        if(contested)circle(c,x,y,r+6+pulse*3,'#ff7055cb',1.7);
      }
      for(const [a,b,land] of f.crates){
        const [x,y]=to(a,b),cd=Math.max(0,Math.ceil((land-f.tick)/10));
        glow(c,x,y,28,'#ffdf7099');rect(c,x-9,y-7,18,15,2,'#bf6744');
        rect(c,x-9,y-7,18,15,2,'#ffe891',2);
        if(cd)dotText(c,cd,x,y,12);
        else{rect(c,x-8,y-2,16,4,1,'#ffeea6');rect(c,x-2,y-7,4,15,1,'#ffeea6')}
      }
      if(f.rally){
        const [x,y]=to(...f.rally);path(c,[x,y,x,y-23],'#12273b',4);path(c,[x,y,x,y-23],me,2);
        path(c,[x,y-23,x+17,y-18,x,y-12],me);circle(c,x,y,4,me,1.5);
      }
      for(const e of f.ents){
        const [id,i,k,a,b,hp,size,angle,air,stun,rank]=e;
        const old=prev?.get(id),p=!old||blend===1?e:null;
        const [x,y]=p?to(a,b):to(old[3]+(a-old[3])*blend,old[4]+(b-old[4])*blend);
        const hq=k==='hq',d=bound(z*(hq?3.6:size?size*1.2:air?1.64:1.45),hq?24:size?15:10,hq?134:size?89:61);
        if(!on(x,y,d))continue;
        const ink=colors[i],chosen=selected?.has(id),oy=y-(air?Math.min(d*.26,6):0);
        if(air){
          if(!reduce){
            c.save();c.translate(x,oy);c.rotate(angle);
            glow(c,0,.41*d,d*.52,ink+'97');c.restore();
          }
          circle(c,x+2,y+d*.17,d*.31,'#0b192b91');
        }else{
          c.beginPath();c.ellipse(x+1,y+d*.2,d*.49,d*.31,0,0,turn);fill(c,'#08192e80');
        }
        if(chosen){
          const r=d*.52+1;
          circle(c,x,oy,r,ink+'59');
          circle(c,x,oy,r,'#08192cb0',2.1);
          circle(c,x,oy,r,ink,1.35);
        }
        c.save();c.translate(x,oy);
        const rot=angle+(old?Math.atan2(Math.sin(old[7]-angle),Math.cos(old[7]-angle))*(1-blend):0);
        if(!size||k==='turret'||k==='sam-site')c.rotate(rot);
        c.drawImage(sprite(k,i),-d/2,-d/2,d,d);
        c.restore();
        if(stun){circle(c,x,oy,d*.56,'#a8a8ff80');dotText(c,'ϟ',x,oy,17)}
        if(d<19&&!size)circle(c,x,oy,2.55,ink);
        if(hq){
          const w1=i===my?36:32;
          const xx=bound(x,w1/2+2,w-w1/2-2),yy=bound(oy-d*.52-11,12,h-11);
          rect(c,xx-w1/2,yy-9,w1,18,5,'#061829e6');
          dotText(c,i===my?'我方':('P'+(i+1)),xx,yy-1,11,ink);
          rect(c,xx-w1/2+2,yy+6,(w1-4)*hp*.01,2,1,hp<34?'#ff7746':ink);
        }else if(hp<99||rank||focus===id){
          const u=bound(d*.85,10,40),v=oy-d*.55-3;
          rect(c,x-u/2-1,v-1,u+2,4,1,'#091a2bce');
          rect(c,x-u/2,v,u*hp*.01,2,1,hp<32?'#ff965d':ink);
          if(rank&&d>14)for(let j=0;j<rank;j++)poly(c,x-u/2+j*4,v-4,2,4,'#ffde7b');
        }
      }
      for(const [i,k,a,b,r,start,land] of f.zones){
        const [x,y]=to(a,b),ink=i===my?me:'#ff7458';
        const v=bound((f.tick-start)/Math.max(1,land-start),0,1),d=Math.max(15,r*z);
        circle(c,x,y,d,ink+'4d');circle(c,x,y,d,ink,1.4);
        circle(c,x,y,d*(1-v)+1,ink,3);dotText(c,k==='emp'?'ϟ':k==='droppod'?'＋':'!',x,y,19);
      }
      for(const [e,life] of burst){
        const [type,a,b,u,v,k,size]=e,[x,y]=to(a,b),[tx,ty]=to(u,v);
        if(life>1||life<0)continue;
        c.globalAlpha=1-life*.87;
        if(type==='shot'||type==='heal'){
          const tint=type==='heal'?'#9affbf':k==='laser'?'#88f6ff':'#ffdd92';
          const step=reduce?1:bound(life*2.6,0,1),tx1=x+(tx-x)*step,ty1=y+(ty-y)*step;
          path(c,[x,y,tx1,ty1],tint+'65',4.1);path(c,[x,y,tx1,ty1],tint,1.5);
          if(!reduce)glow(c,tx1,ty1,11,tint);
        }else{
          const d=Math.min(2,size||1)*bound(z,12,26)*(.56+life);
          const ink=k==='emp'?'#bd9dff':'#ffbf68';
          if(!reduce){
            glow(c,x,y,d*1.6,ink);circle(c,x,y,d*.65,ink,2.2);
            for(let n=0;n<9;n++){
              const u=n*turn/9+a,r=d*(n%2?.84:1.3);
              path(c,[x+r*.6*Math.cos(u),y+r*.6*Math.sin(u),x+r*Math.cos(u),y+r*Math.sin(u)],'#fff0b7',1.7);
            }
          }else circle(c,x,y,d*.32,ink,1.45);
        }
        c.globalAlpha=1;
      }
      if(command){
        const [a,b,ink,time]=command,[x,y]=to(a,b);
        const u=bound((at-time)/1040,0,1);
        if(u<1){
          c.globalAlpha=1-u*u;
          const r=reduce?15:13+12*(1-u)**3;
          circle(c,x,y,r,ink,1.8);
          for(let j=0;j<4;j++){
            c.save();c.translate(x,y);c.rotate(j*pi/2);path(c,[0,-r+4,0,-r-5],ink,2.5);c.restore();
          }
          c.globalAlpha=1;
        }
      }
      if(cursor&&mode&&lock){
        const [x,y]=cursor,[r,ink]=lock;
        if(mode==='build'){
          rect(c,x-r*z/2,y-r*z/2,r*z,r*z,3,ink+'66');
          rect(c,x-r*z/2,y-r*z/2,r*z,r*z,3,ink,1.8);
        }else{
          circle(c,x,y,r*z,ink+'40');circle(c,x,y,r*z,ink,1.7);
        }
      }
      if(boxSelect){
        const [a,b,x,y]=boxSelect;
        c.fillStyle=me+'42';c.fillRect(a,b,x-a,y-b);
        c.strokeStyle=me;c.lineWidth=1.5;c.strokeRect(a,b,x-a,y-b);
      }
      if(state.sight&&cursor){
        // Sample only the already-composited player view: fog, terrain and
        // units use exactly the same transform, including fractional DPRs.
        const [px,py]=cursor,{cancel,enemy,own,point,text}=state.sight;
        const r=bound(Math.min(w,h)*.185,32,54);
        const x=px>w*.5?r+13:w-r-13,y=r+12;
        const ink=cancel?'#ffae85':enemy?'#ff927f':'#a3fff1';
        const zoom=bound(43/z,1.56,3.4),a=w/c.canvas.width,b=h/c.canvas.height;
        const pin=enemy||own;
        const [u,v]=pin?to(pin[3],pin[4]):point?to(point[0],point[1]):[px,py];
        c.save();
        c.beginPath();c.arc(x,y,r,0,turn);c.clip();
        circle(c,x,y,r,'#0c1c32');
        if(!cancel){
          c.drawImage(c.canvas,(u-r/zoom)/a,(v-r/zoom)/b,2*r/zoom/a,2*r/zoom/b,x-r,y-r,2*r,2*r);
          for(let j=0;j<4;j++){
            c.save();c.translate(x,y);c.rotate(j*pi/2);
            path(c,[0,r*.65,0,7],'#071224e3',4);
            path(c,[0,r*.65,0,7],ink,1.8);c.restore();
          }
        }else{
          path(c,[x-12,y-12,x+12,y+12],ink,3);
          path(c,[x-12,y+12,x+12,y-12],ink,3);
        }
        c.restore();
        circle(c,x,y,r+1,'#06182a',5);
        circle(c,x,y,r,ink,2);
        const size=Math.min(138,w-8),left=bound(x-size/2,4,w-size-4);
        rect(c,left,y+r+7,size,24,9,'#06182af0');
        dotText(c,text,left+size/2,y+r+18,12,ink,size-10);
        if(!cancel)circle(c,u,v,10,ink,2);
      }
      c.restore();
    }
    return {draw,pose,fitCanvas,minimap,lead};
  }
  return {colors,sprite,cartography,bound};
})();
