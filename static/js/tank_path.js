/* Tile crossings for the local sight. The referee in games/tank.py always
 * resolves the actual shot; neither invisible tanks nor network delays can
 * change the preview, which only uses walls, vehicle and turret heading. */
(()=>{
  'use strict';
  function trace(grid,tile,spec,x,y,angle,length=356){
    let dx=Math.cos(angle),dy=Math.sin(angle),left=spec.bounce,pierce=left===2;
    x+=12*dx;y+=12*dy;
    const points=[{x,y,type:'start'}],open=new Set();
    const wall=(r,c)=>open.has(r*grid[0].length+c)?0:grid[r]?.[c]??1;
    for(let i=0;i<128&&length>1e-7;i++){
      const c=Math.floor(x/tile),r=Math.floor(y/tile);
      const sx=dx>0?1:-1,sy=dy>0?1:-1;
      const tx=Math.abs(dx)>1e-6/spec.shot?((c+(dx>0?1:0))*tile-x)/dx:Infinity;
      const ty=Math.abs(dy)>1e-6/spec.shot?((r+(dy>0?1:0))*tile-y)/dy:Infinity;
      const step=Math.min(tx,ty,length);
      x+=step*dx;y+=step*dy;
      if(Math.min(tx,ty)>length){points.push({x,y,type:'end'});break}
      length-=step;
      const cx=tx<=ty+spec.shot*1e-9,cy=ty<=tx+spec.shot*1e-9;
      const blocks=v=>v===1||v===2;
      let hx=cx&&blocks(wall(r,c+sx)),hy=cy&&blocks(wall(r+sy,c));
      const walls=[];
      if(hx)walls.push([r,c+sx]);
      if(hy)walls.push([r+sy,c]);
      if(!walls.length&&cx&&cy&&blocks(wall(r+sy,c+sx))){
        hx=hy=true;walls.push([r+sy,c+sx]);
      }
      const box=walls.find(([r,c])=>wall(r,c)===2);
      if(box){
        points.push({x,y,type:'brick'});
        if(!pierce||walls.length>1)break;
        pierce=false;
        open.add(box[0]*grid[0].length+box[1]);hx=hy=false;
      }
      if(hx||hy){
        points.push({x,y,type:left?'ricochet':'spark'});
        if(left===0)break;
        left--;
        if(hx)dx=-dx;
        if(hy)dy=-dy;
      }
      if(cx)x+=Math.sign(dx)*.0001;
      if(cy)y+=Math.sign(dy)*.0001;
    }
    return points;
  }
  // Predict from the public tiles alone. A warning means a ricochet
  // crosses the launch position, assuming nobody intercepts the shot.
  function ray(grid,tile,spec,x,y,angle,side){
    const points=trace(grid,tile,spec,x,y,angle,3*spec.shot);
    // The referee starts checking the owner on tick eight, including
    // the part of a returning shot already inside the hull at that tick.
    const grace=spec.shot*(7/30);
    let dist=0,bent=false;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
      if(bent&&d>1e-8&&dist+d>=grace){
        const u=Math.max(0,Math.min(1,Math.max((grace-dist)/d,((x-a.x)*dx+(y-a.y)*dy)/(d*d))));
        if(Math.hypot(a.x+dx*u-x,a.y+dy*u-y)<16){
          return {points:points.slice(0,i).concat({x:a.x+dx*u,y:a.y+dy*u,type:'end'}),side,risk:true};
        }
      }
      if(b.type==='ricochet')bent=true;
      dist+=d;
    }
    // Normal shots have a short guide so most of the arena stays clear.
    let remaining=side?265:385;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],d=Math.hypot(b.x-a.x,b.y-a.y);
      if(d>remaining){
        points.length=i;
        points.push({x:a.x+(b.x-a.x)*remaining/d,y:a.y+(b.y-a.y)*remaining/d,type:'end'});
        break;
      }
      remaining-=d;
    }
    return {points,side,risk:false};
  }
  function preview(grid,tile,spec,x,y,angle,triple){
    const rays=[];
    if(triple)for(const offset of [-.16,.16])rays.push(ray(grid,tile,spec,x,y,angle+offset,true));
    rays.push(ray(grid,tile,spec,x,y,angle,false));
    return rays;
  }
  if(typeof window!=='undefined')window.TankPath={trace,preview};
  else if(typeof module!=='undefined')module.exports={trace,preview};
})();
