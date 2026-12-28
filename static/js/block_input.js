/* Local preview only. The room owns gravity, drops, garbage, scoring and wins.
   The browser reapplies only the keys that a snapshot has not confirmed. */
(function (host) {
  'use strict';
  const matrices={
    I:['0000','1111','0000','0000'], O:['11','11'], T:['010','111','000'],
    S:['011','110','000'], Z:['110','011','000'], J:['100','111','000'], L:['001','111','000'],
  };
  const shapes={};
  for(const [i,[type,m]] of Object.entries(matrices).entries()){
    const pts=[];
    m.forEach((row,y)=>[...row].forEach((v,x)=>{if(v==='1')pts.push([x,y])}));
    const turns=[pts];
    for(let j=0;j<3;j++)turns.push(turns[j].map(([x,y])=>[m.length-1-y,x]));
    shapes[type]={color:i+1,n:m.length,turns};
  }
  function offsets(type,r,d){
    if(type==='O')return [[0,0]];
    const s=((r===1||r===2)===(d===1))?1:-1;
    const list=[[0,0]];
    if(type==='I')list.push([2*s,0],[-2*s,0]);
    list.push([s,0],[-s,0],[0,-1],[s,-1],[-s,-1]);
    if(type==='I')list.push([0,-2],[s,-2],[-s,-2]);
    else list.push([2*s,0],[-2*s,0]);
    return list;
  }
  const points=p=>shapes[p.type].turns[p.r];
  function collision(grid,p,x=p.x,y=p.y,r=p.r){
    for(const [dx,dy] of shapes[p.type].turns[r]){
      const u=x+dx,v=y+dy;
      if(u<0||u>=10||v>=20||v< -2||v>=0&&grid[v*10+u])return true;
    }
    return false;
  }
  function landing(grid,p){
    let y=p.y;
    while(!collision(grid,p,p.x,y+1))y++;
    return y;
  }
  function spawn(s,stored){
    const type=stored||s.next.shift();
    s.held=s.rotated=false;
    s.cur=type?{type,x:Math.floor((10-shapes[type].n)/2),y:0,r:0}:null;
    s.dead=!type||collision(s.grid,s.cur);
  }
  function step(s,key){
    if(s.dead)return false;
    const {grid,cur:p}=s;
    if(key==='H'){
      if(s.held)return false;
      const stored=s.hold;
      s.hold=p.type;
      spawn(s,stored);
      s.held=true;s.serial++;
      return true;
    }
    if(key==='P'){
      const y=landing(grid,p);
      const spin=s.rotated&&p.type==='T'&&y===p.y&&[[0,0],[0,2],[2,0],[2,2]].reduce((n,[x,v])=>{
        x+=p.x;v+=p.y;
        return n+Number(x<0||x>=10||v>=20||!!grid[10*v+x]);
      },0)>=3;
      const rows=new Set();
      const cells=[];
      for(const [dx,dy] of points(p)){
        const v=y+dy;
        if(v<0){s.dead=true;return true}
        rows.add(v);cells.push(v*10+p.x+dx);
      }
      for(const i of cells)grid[i]=shapes[p.type].color;
      let removed=0;
      for(const v of [...rows].sort((a,b)=>a-b)){
        if(grid.slice(v*10,v*10+10).every(Boolean)){
          grid.splice(v*10,10);grid.unshift(...Array(10).fill(0));removed++;
        }
      }
      s.pieces++;s.serial=s.pieces*2;
      if(removed){
        const hard=removed===4||spin;
        const cancel=(spin?2*removed:[0,0,1,2,4][removed])+Number(hard&&s.streak)+
          (grid.some(Boolean)?0:3)+Math.min(3,s.combo);
        s.combo++;s.streak=hard;
        s.pending.splice(0,cancel);
      }else{
        s.combo=0;
        for(const hole of s.pending.splice(0,8)){
          if(grid.slice(0,10).some(Boolean)){s.dead=true;return true}
          grid.splice(0,10);
          grid.push(...Array.from({length:10},(_,x)=>x===hole?0:8));
        }
      }
      spawn(s);
      return true;
    }
    if(key==='CW'||key==='CC'){
      const d=key==='CW'?1:-1,r=(p.r+d+4)%4;
      for(const [dx,dy] of offsets(p.type,p.r,d)){
        if(!collision(grid,p,p.x+dx,p.y+dy,r)){
          p.x+=dx;p.y+=dy;p.r=r;s.rotated=true;
          return true;
        }
      }
      return false;
    }
    const x=p.x+(key==='R')-(key==='L'),y=p.y+(key==='D');
    if(collision(grid,p,x,y))return false;
    p.x=x;p.y=y;s.rotated=false;
    return true;
  }
  function restore(player,keys=[]){
    const {stats:b}=player;
    const s={grid:Array.from(player.grid,Number),cur:{...b.cur},hold:b.hold,held:b.held,
      next:b.next.slice(),pending:b.pending.slice(),pieces:b.pieces,
      combo:b.combo,streak:b.streak,rotated:b.rotated,
      serial:b.pieces*2+Number(b.held),dead:!player.alive};
    for(const k of keys)step(s,k.op);
    return s;
  }
  const api={shapes,points,landing,step,restore,collision};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else host.BlockInput=api;
})(globalThis);
