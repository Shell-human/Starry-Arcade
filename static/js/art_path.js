/* Local artillery sight. Integrate in world coordinates, independent of zoom.
   Keep the 50 Hz clock, swept segment and drill depth in sync with games/salvo.py. */
(function(host){
  'use strict';
  const rnd=n=>Math.round(n*10)/10;
  function trace(g,me,angle,power,ammo='normal'){
    const rad=angle*Math.PI/180,speed=140+4.9*power;
    const {terrain:land,gravity,wind,upper,units,w,h,shear}=g;
    const sx=me.x,sy=me.y;
    let vx=Math.cos(rad)*speed,vy=-Math.sin(rad)*speed;
    let x=sx,y=sy-14,left=ammo==='drill'?31:0,exploded=false,outside=false,gone=false,direct=null;
    const active=units.filter(p=>p.alive);
    const low=Math.min(...land,...active.map(p=>p.y-26));
    const pts=[[x,y]];
    for(let i=0;i<450;i++){
      vx+=(y<shear?upper:wind)*.02;
      vy+=gravity*.02;
      const dx=vx*.02,dy=vy*.02;
      if(Math.max(y,y+dy)<low){
        x+=dx;y+=dy;outside=true;
      }else{
        const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));
        const ix=dx/n,iy=dy/n,dist=Math.hypot(ix,iy);
        const nearby=active.filter(p=>Math.abs(p.x-x)<16+Math.abs(dx)&&Math.abs(p.y-10-y)<16+Math.abs(dy));
        for(let j=0;j<n;j++){
          x+=ix;y+=iy;
          if(!outside&&(x-sx)**2+(y-sy+14)**2>22**2)outside=true;
          for(const p of nearby){
            if((p.x!==sx||outside)&&(p.x-x)**2+(p.y-10-y)**2<=16**2){
              exploded=true;direct=p.id;break;
            }
          }
          if(exploded)break;
          if(x>=0&&x<w&&y>=land[Math.floor(x)]){
            left-=dist;
            if(left<=0){exploded=true;break}
          }
          if(y>h+40){gone=true;break}
        }
      }
      pts.push([rnd(x),rnd(y)]);
      if(gone||exploded||x< -25||x>w+25)break;
    }
    return {pts,ammo,hx:rnd(x),hy:rnd(y),direct,exploded,rad:g.ammo_info[ammo].radius};
  }
  const salvo=(g,p,a,v,ammo)=>(ammo==='triple'?[-7,0,7]:[0]).map(offset=>trace(g,p,a+offset,v,ammo));
  // Forecast only this salvo, never the end-of-cycle tide or a later turn.
  // All paths are launched against the same terrain. At impact each tank
  // can sink into a crater, changing how much the next fragment will hurt.
  function forecast(g, shots) {
    const next = new Map();
    for(const unit of g.units){
      if(!unit.alive)continue;
      next.set(unit.id,{unit,hp:unit.hp,y:unit.y,direct:false,fall:false});
    }
    const ordered=shots.slice().sort((a,b)=>a.pts.length-b.pts.length);
    for(const {exploded,hx,hy,ammo,direct,rad} of ordered){
      if(!exploded)continue;
      const max=g.ammo_info[ammo].dmg;
      for(const victim of next.values()){
        if(!victim.hp)continue;
        const {unit}=victim;
        const dx=unit.x-hx,distance=Math.hypot(dx,victim.y-10-hy);
        if(distance<=rad+14){
          const hit=direct===unit.id;
          const fraction=hit?1:Math.max(.28,1-distance/(rad+24));
          victim.hp=Math.max(0,victim.hp-Math.trunc(max*fraction));
          if(hit)victim.direct=true;
        }
        // Only the terrain under the axles is needed for this preview.
        if(unit.x>=Math.trunc(hx-rad)&&unit.x<=Math.trunc(hx+rad)){
          const depth=Math.trunc(hy+.72*Math.sqrt(Math.max(0,rad*rad-dx*dx)));
          victim.y=Math.max(victim.y,Math.min(g.h+10,depth));
          if(victim.hp&&victim.y>=g.h){
            victim.fall=true;
            victim.hp=0;
          }
        }
      }
    }
    for(const [id,victim] of next){
      victim.damage=victim.unit.hp-victim.hp;
      if(!victim.damage)next.delete(id);
    }
    return next;
  }
  const api={trace,salvo,forecast};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else host.SalvoPath=api;
})(globalThis);
