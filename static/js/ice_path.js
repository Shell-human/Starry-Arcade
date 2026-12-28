/* Exact bank shots in board coordinates. Server resolves every shot and
   applies drops, stars, pressure, scoring and victory in games/ice_room.py. */
(function(host){
  'use strict';
  const height=12.72;
  const id=(r,c)=>r*10+c;
  const pt=(r,c,o)=>[c+.5+((r+o)%2)*.5,.5+r*.8660254];
  function around(r,c,o){
    const d=(r+o)%2;
    return [[r,c-1],[r,c+1],[r-1,c+d-1],[r-1,c+d],[r+1,c+d-1],[r+1,c+d]];
  }
  function make(a){
    const map=new Map(),edges=[],o=a.offset;
    for(const [r,c,v] of a.grid)map.set(id(r,c),v);
    for(const [r,c] of a.grid){
      if(around(r,c,o).some(([j,k])=>!map.has(id(j,k)))){
        edges.push([...pt(r,c,o),r,c]);
      }
    }
    return {map,edges,o};
  }
  function group(M,r,c,color){
    const cells=new Set([id(r,c)]),todo=[[r,c]];
    while(todo.length){
      const [a,b]=todo.pop();
      for(const [i,j] of around(a,b,M.o)){
        const n=id(i,j);
        if(!cells.has(n)&&M.map.get(n)===color){cells.add(n);todo.push([i,j])}
      }
    }
    return cells;
  }
  function choose(M,r,c,ball,crystal){
    let color=ball,connected=group(M,r,c,color);
    if(crystal){
      const options=new Set(around(r,c,M.o).map(([i,j])=>M.map.get(id(i,j))).filter(Boolean));
      if(options.size){
        connected=new Set();
        for(const v of [...options].sort()){
          const cells=group(M,r,c,v);
          if(cells.size>connected.size){connected=cells;color=v}
        }
      }
    }
    return {color,connected,clear:connected.size>=(crystal?2:3)};
  }
  const near=x=>Math.round(x*1000)/1000;
  function trace(M,angle,ball,crystal=false){
    const {edges,map,o}=M;
    let x=4,y=height,dx=Math.sin(angle),dy=-Math.cos(angle);
    const line=[[x,y]];
    for(let i=0;i<9;i++){
      const top=(.5-y)/dy,side=dx?((dx>0?7.5:.5)-x)/dx:1e6;
      let best=Math.min(top,side),hit;
      for(const [a,b,r,c] of edges){
        const d=(a-x)*dx+(b-y)*dy;
        if(d<0||d>best+1)continue;
        const sq=.975**2-((a-x)*dy-(b-y)*dx)**2;
        if(sq<0)continue;
        const t=d-Math.sqrt(sq);
        if(t>=0&&t<best-1e-9){best=t;hit=[r,c]}
      }
      x+=dx*best;y+=dy*best;line.push([near(x),near(y)]);
      if(!hit&&side<top){dx=-dx;continue}
      const pts=hit?around(hit[0],hit[1],o):Array.from({length:8-o},(_,c)=>[0,c]);
      let dist=Infinity,target;
      for(const [r,c] of pts){
        if(r<0||c<0||c>=8-(r+o)%2||map.has(id(r,c)))continue;
        const [u,v]=pt(r,c,o),d=(x-u)**2+(y-v)**2;
        if(d<dist-1e-9){dist=d;target=[r,c]}
      }
      if(target)return {target,line,...choose(M,target[0],target[1],ball,crystal)};
      break;
    }
    return {line,color:ball,target:null,connected:new Set(),clear:false};
  }
  // This is only a preview of our visible field. The authority may receive
  // additional pressure before the shot; never use this to resolve a turn.
  function project(M,a,angle,crystal=false){
    const aim=trace(M,angle,a.ball,crystal);
    const {target,clear,connected}=aim;
    const falls=new Set(),live=new Set(M.map.keys());
    let gain=0,freed=0,blocked=0;
    if(target&&clear){
      for(const k of connected)live.delete(k);
      const stack=[];
      for(const k of live)if(k<10)stack.push(k);
      const held=new Set(stack);
      while(stack.length){
        const k=stack.pop();
        for(const [i,j] of around(Math.floor(k/10),k%10,M.o)){
          const n=id(i,j);
          if(live.has(n)&&!held.has(n)){held.add(n);stack.push(n)}
        }
      }
      for(const k of live)if(!held.has(k)){falls.add(k);live.delete(k)}
      freed=a.stars.filter(([r,c])=>!live.has(id(r,c))).length;
      gain=connected.size*10+falls.size*25+a.chain*15+freed*80;
      blocked=Math.min(a.charge,Math.max(0,connected.size+falls.size-3)+a.chain);
    }else if(target)live.add(id(...target));
    const solved=!!target&&(!live.size||a.freed+freed>=3);
    const rises=!!target&&!solved&&((!clear&&a.miss>=4)||a.charge-blocked>=6);
    const danger=!target||[...live].some(k=>k>=(rises?120:130));
    return {...aim,offset:M.o,falls,freed,gain,blocked,solved,rises,danger};
  }
  function along(line,fraction){
    const d=[];
    let total=0;
    for(let i=1;i<line.length;i++){
      const [x,y]=line[i-1],[a,b]=line[i];
      d.push(Math.hypot(a-x,b-y));
      total+=d.at(-1);
    }
    let left=Math.max(0,Math.min(1,fraction))*total;
    for(let i=0;i<d.length;i++){
      if(left<=d[i]||i===d.length-1){
        const k=d[i]?left/d[i]:1;
        return [line[i][0]+(line[i+1][0]-line[i][0])*k,line[i][1]+(line[i+1][1]-line[i][1])*k,i];
      }
      left-=d[i];
    }
    return [...line[0],0];
  }
  const api={pt,id,height,make,trace,project,along};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else host.IceSight=api;
})(globalThis);
