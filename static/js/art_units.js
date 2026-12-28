/* Painted vehicle sprites for the artillery board. World coordinates are 800 × 440. */
(() => {
  'use strict';
  const TAU = Math.PI * 2, INK = '#111933';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Bake gradients, panel lines and reflections at up to 4x once per livery.
  // Only suspension, turret angle, driver, lighting and nameplates move at runtime.
  const spriteCache = new Map();
  function bake(x, y, w, h, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = w * 4;
    canvas.height = h * 4;
    const c = canvas.getContext('2d');
    c.scale(4, 4);
    c.translate(-x, -y);
    c.lineCap = c.lineJoin = 'round';
    paint(c);
    return ctx => ctx.drawImage(canvas, x, y, w, h);
  }

  function ramp(c, x, y, x2, y2, colors) {
    const g = c.createLinearGradient(x, y, x2, y2);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function fill(c, color, width = 0, edge = INK) {
    if (color) { c.fillStyle = color; c.fill(); }
    if (width) { c.lineWidth = width; c.strokeStyle = edge; c.stroke(); }
  }
  function pill(c, x, y, w, h, r, ...style) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    fill(c, ...style);
  }
  function oval(c, x, y, rx, ry, ...style) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    fill(c, ...style);
  }
  function shape(c, pts, ...style) {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i=2; i<pts.length; i+=2) c.lineTo(pts[i], pts[i+1]);
    if (style[0]) c.closePath();
    fill(c, ...style);
  }
  function paintSet(color) {
    if (spriteCache.has(color)) return spriteCache.get(color);
    const rgb = parseInt(color.slice(1), 16);
    const tint = (target, a) => {
      const mix = shift => Math.round(((rgb >> shift) & 255)*(1-a) + ((target >> shift) & 255)*a);
      return 'rgb('+mix(16)+','+mix(8)+','+mix(0)+')';
    };
    const shade = tint(0x171044, .57), bright = tint(0xffedb4, .62);
    const enamel = (c, top, bottom) => ramp(c,0,top,0,bottom,[bright,color,color,shade]);
    const chrome = (c, top, bottom) => ramp(c,0,top,0,bottom,['#fffbe0','#c1deff','#49628d','#26335d','#8998be']);

    const wheel = bake(-11,-11,22,22,c=>{
      oval(c,0,0,9.3,9.3,INK,1.25,'#0a1020');
      oval(c,0,-.2,8.1,8.1,ramp(c,-4,-9,1,9,['#6b7798','#313a59','#0c1122']));
      for(let i=0;i<14;i++) {
        c.rotate(TAU/14);
        pill(c,-1.4,-9.2,2.8,2.2,.55,i>9||i<3?'#56647c':'#22283f');
      }
      oval(c,0,0,6,6,chrome(c,-6,6),1.3);
      oval(c,0,0,4.2,4.2,INK);
      oval(c,0,0,3.15,3.15,enamel(c,-3,3));
      oval(c,0,0,1.42,1.42,'#ffecae',.65,shade);
      oval(c,-1,-1,.68,.6,'white');
    });

    const hull = bake(-29,-30,58,30,c=>{
      // Twin exhaust tips and the recessed rocker panel.
      for (const dy of [0,4.3]) {
        pill(c,-24,-23+dy,8.5,4.4,1.5,chrome(c,-23+dy,-19+dy),1.4);
        pill(c,-25,-22.8+dy,2.6,4,1,'#f5954a',1);
      }
      pill(c,-19,-15,40,10,4,ramp(c,0,-14,0,-5,['#526894','#1b2038']),2.5);
      pill(c,-7.6,-9.6,15.2,5,1.8,chrome(c,-10,-5),1.6);
      for(const x of [-4.8,-2.3,.2,2.7]) pill(c,x,-8.7,1.35,2.7,.55,'#171e39');
      shape(c,[-23,-14,-19,-23,-13,-25,-4,-25,3,-21,15,-20,22,-16,23,-11,16,-9,-18,-10],enamel(c,-24,-9),2.1);
      shape(c,[-21,-17,-18,-22,-13,-23.4,-5,-23.4],null,1.25,'#fff6d5');
      shape(c,[-20,-15,-16,-17,14,-16,21,-13,20,-10,-18,-11],shade);
      shape(c,[-19,-13,-14,-17,11,-17,17,-13,8,-9,-10,-9],enamel(c,-18,-8),1.15);
      // Armoured mudguards. A headlamp on the nose establishes facing.
      for(const sign of [-1,1]) {
        c.save(); c.scale(sign,1);
        shape(c,[5,-14,9,-18,18,-18,24,-13,24,-10,21,-10,17,-14,10,-14,7,-11],enamel(c,-19,-10),1.65);
        shape(c,[7,-14,10,-17,17.5,-17,22,-13.5],null,1.2,'#fff3ce');
        c.restore();
      }
      pill(c,19,-15.8,5.2,4.6,1.7,'#ffb641',1.3);
      pill(c,20,-15.1,3.2,2.2,1,'#fffad7');
      pill(c,-24.5,-15.2,4,3.8,1.2,'#ff573c',1.15);
      pill(c,-23.7,-14.6,2.2,1.1,.5,'#ffeaaa');
    });

    const pilot = bake(-17,-19,32,32,c=>{
      // Radio aerial, ear protectors, two-tone ceramic helmet and gloss visor.
      shape(c,[-7,-5,-11,-14],null,2.3);
      shape(c,[-7,-5,-11,-14],null,1,'#bad0ff');
      oval(c,-11,-14.5,2.65,2.65,'#ffbc41',1.25);
      oval(c,-11.65,-15.2,1.15,1.15,'#fffede');
      pill(c,-11.3,-10.5,22.6,20.6,8.8,enamel(c,-11,10),2);
      c.save(); c.clip();
      shape(c,[-5,-12,1,-12,5,-3,.2,-3],'#fff8da');
      shape(c,[-9,-9,-6,-10,-2,-1,-5,-1],'#ffffff4c');
      c.restore();
      c.beginPath();
      c.moveTo(-9,-5.5); c.quadraticCurveTo(-6.7,-10,1,-9);
      fill(c,null,1.4,'#fffce8');
      pill(c,-7.1,-4.4,19.1,12.2,5.4,'#eefaff',1.25);
      pill(c,-6,-3.2,17,9.8,4,ramp(c,0,-4,1,7,['#375d87','#090e2c','#16284c']),.8);
      c.beginPath(); c.moveTo(-4.8,.1); c.quadraticCurveTo(-4,-2.8,2,-2.1);
      fill(c,null,.8,'#a0eeffbd');
      pill(c,-13,-3.7,6.9,10,3,chrome(c,-4,6),1.65);
      pill(c,-11.4,-1.9,3.5,6,1.6,enamel(c,-2,4),.8);
      pill(c,-2.2,8.1,6.7,1.5,.6,'#fff6d7');
    });

    const tube = bake(-4,-9,42,18,c=>{
      pill(c,-2,-4.9,35,9.8,3.2,chrome(c,-5,5),2.1);
      pill(c,4,-6.1,13.5,12.2,2,enamel(c,-6,6),1.65);
      pill(c,5.8,-4.7,9.2,1,.5,'#fff1cd');
      for(const x of [8,11.3,14.6]) shape(c,[x,-.8,x-1.4,2.2],null,1.25,shade);
      pill(c,16,-5.1,3,10.2,1.1,chrome(c,-5,5),1.1);
      shape(c,[20,-3.55,26,-3.55],null,1.05,'white');
      pill(c,25,-6.9,9.5,13.8,2.3,chrome(c,-7,7),1.9);
      pill(c,26.6,-6,3.2,12,.8,ramp(c,0,-6,0,6,['#fff7b8','#ffca56','#e48636','#914923']),.6);
      oval(c,34,0,2.5,6.5,'#0d142e',1.45);
      oval(c,33.8,0,1.3,4.9,'#4a5d7f');
      oval(c,34.1,.2,1.1,3.5,'#070f26');
    });
    const joint = bake(-10,-10,20,20,c=>{
      oval(c,0,0,7.4,7.4,chrome(c,-8,8),1.9);
      oval(c,0,0,5.55,5.55,enamel(c,-6,6),1.1);
      shape(c,[-2.7,-1.7,0,.3,2.7,-1.7,2.7,.6,0,2.7,-2.7,.6],'#fff6db');
      shape(c,[-3,-3,0,-4,2.5,-3.5],null,.8,'#fff4e5');
    });
    const result = {hull,wheel,pilot,tube,joint};
    // Player colors come from the server palette. Cap the cache on long-lived tabs.
    if (spriteCache.size >= 16) spriteCache.delete(spriteCache.keys().next().value);
    spriteCache.set(color, result);
    return result;
  }

  function ignition(ctx, strength, ammo) {
    const hue = {drill:'#45e5ff',triple:'#ff85ed',nuke:'#ff6a36'}[ammo] || '#ffb12e';
    ctx.save();
    ctx.translate(34, 0);
    ctx.scale(.42 + .58*strength, .4 + .6*strength);
    ctx.globalAlpha *= strength;
    const halo = ctx.createRadialGradient(5,0,0,5,0,22);
    halo.addColorStop(0,'#fffde4'); halo.addColorStop(.4,hue+'b8'); halo.addColorStop(1,hue+'00');
    oval(ctx,5,0,22,22,halo);
    shape(ctx,[0,-4,9,-13,8,-5,19,-9,13,-3,30,0,12,3,17,10,8,6,9,14,0,4],hue);
    shape(ctx,[0,-3,9,-7,6,-2,21,0,6,2,8,6,0,3],'#fffdd8');
    for (const [x,y] of [[20,-12],[25,9],[10,16],[33,-3]]) {
      shape(ctx,[x,y,x*1.17,y*1.2],null,1.8,'#ffed9a');
    }
    ctx.restore();
  }

  function paintVehicle(c, unit, terrain, shot, now, reduced) {
    const {u,x,y,size,rad,dir,slope,color} = unit;
    const layers = paintSet(color);
    const phase = now*.0036 + x*.037;
    const bob = reduced ? 0 : Math.sin(phase)*.63;
    const fire = shot && shot.id===u.id;
    const time = fire ? shot.time : Infinity;
    const kick = reduced ? 0 : Math.max(0,1-time/.21)**2;
    const localSlope = slope*dir;
    const cos = Math.abs(Math.cos(rad)), sin = Math.sin(rad);

    c.save();
    c.translate(x,y);
    c.scale(dir*size,size);

    c.save();
    c.rotate(localSlope);
    oval(c,0,-.6,24,4.3,'#11142f57');
    oval(c,0,-.9,21,2.7,'#0b112b9a');
    c.save();
    c.translate(-kick*1.8, kick*1.7 + bob*.22);
    layers.hull(c);
    c.restore();
    for(const wx of [-14,14]) {
      // Independent wheel travel bridges narrow dips and uneven crater rims.
      const ix = clamp(Math.round(x + dir*wx*size*Math.cos(slope)),0,terrain.length-1);
      const surface = (terrain[ix]-y)/size;
      const travel = clamp(surface-wx*Math.sin(localSlope),-2.25,2.25);
      c.save();
      c.translate(wx,-8.8+travel);
      c.rotate(-localSlope);
      layers.wheel(c);
      c.restore();
    }
    c.restore();

    // The driver leans into a grade while the aiming axis remains world-aligned.
    c.save();
    c.translate(-12.4-3.3*(1-cos)**3-kick*1.6,-30-localSlope*9+bob+kick*2.6);
    c.rotate(localSlope*.34-.08*kick);
    layers.pilot(c);
    const blink = !reduced && ((now+x*73)%4240 < 117 || time < .105);
    for (const eye of [.1,6.4]) {
      if (blink) {
        shape(c,[eye-1.6,2.7,eye,1.4,eye+1.6,2.7],null,1.25,'#aaffff');
      } else {
        oval(c,eye,1.9,2.15,3.55,'#2cfafa40');
        pill(c,eye-1.13,-.36,2.26,4.72,1.1,'#67fff8');
        oval(c,eye-.07,.9,.78,1.1,'#ebffff');
      }
    }
    c.restore();

    // Keep the breech near the server launch origin (x, y - 14).
    c.translate(0,-14);
    c.save();
    c.rotate(-Math.atan2(sin,cos));
    c.translate(-6.8*kick,0);
    layers.tube(c);
    if (!reduced && time<.116) ignition(c, 1-time/.116, shot.ammo);
    c.restore();
    layers.joint(c);
    c.restore();
  }

  function liveShot(anim) {
    if (!anim || anim.exploded || !anim.shots?.length) return null;
    const shot = anim.shots[Math.floor(anim.shots.length/2)];
    const p = shot.pts;
    const maxLength = Math.max(...anim.shots.map(s=>s.pts.length));
    // Other players' state can still contain the previous turn's angle until impact.
    const rad = p.length>=2 ? Math.atan2(p[0][1]-p[1][1],p[1][0]-p[0][0]) : null;
    return {
      id:anim.shooter, time:anim.step/(anim.rate||Math.max(62,maxLength/1.12)),
      ammo:shot.ammo, rad,
    };
  }

  const FACE = 'system-ui,"PingFang SC","Microsoft YaHei",sans-serif';
  function title(ctx, name, limit) {
    const text = String(name||'玩家');
    if (ctx.measureText(text).width <= limit) return text;
    const chars = Array.from(text);
    // Nicknames can contain emoji and CJK, which have different advances.
    let result = '';
    for(const char of chars) {
      if (ctx.measureText(result+char+'…').width > limit) break;
      result += char;
    }
    return result + '…';
  }

  function intersects(a, b, pad) {
    const dx = Math.min(a.right, b.right)-Math.max(a.left,b.left)+pad;
    const dy = Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)+pad;
    return Math.max(0,dx)*Math.max(0,dy);
  }
  function layout(ctx, units, W, H, ui) {
    const placed = [];
    const reserved = units.map(({x,y,size}) => ({
      left:x-24*size,right:x+24*size,top:y-46*size,bottom:y+2
    }));
    const margin = 4*ui;
    const maxWidth = Math.min(168*ui,Math.max(100*ui,W/units.length-8));
    for (const a of units) {
      const {x,y,size,u,dir} = a;
      const hp = clamp(Math.round(u.hp),0,100);
      ctx.font = '800 '+(12.6*ui)+'px '+FACE;
      const hpWidth = ctx.measureText(String(hp)).width;
      ctx.font = 'bold '+(14*ui)+'px '+FACE;
      const text = title(ctx,u.name,maxWidth-hpWidth-35*ui);
      const w = Math.max(76*ui,ctx.measureText(text).width+hpWidth+35*ui);
      const h = 31*ui;
      const baseY = Math.max(margin,y-50*size-margin-h);
      let bestCost = Infinity;
      // Give the muzzle and the first stretch of the aim guide space. Prefer
      // shifting sideways before stacking a nameplate another row higher.
      for (const lift of [0,.38,.75,1,1.5,2,2.5,3,-1,-2]) {
        const top = clamp(baseY-lift*(h+margin),margin,H-h-margin);
        for (const offset of [0,-dir*.32,dir*.32,-dir*.68,dir*.68,-dir,dir]) {
          const left = clamp(x-w/2+offset*w, margin,W-w-margin);
          const rect = {left,top,right:left+w,bottom:top+h};
          let cost = Math.abs(left+w/2-x) + Math.abs(top-baseY)*1.22;
          if (top>baseY) cost += 60;
          for(const r of placed) cost += intersects(rect,r,margin)*20;
          for(const r of reserved) cost += intersects(rect,r,margin)*16;
          if (a.current) {
            const along = (y-14*size-top-h*.5)/Math.max(.03,Math.sin(a.rad));
            const aimX = x+Math.cos(a.rad)*along;
            const distance = Math.abs(aimX-left-w*.5);
            cost+=Math.max(0,w*.5+h*.34-distance)*1.95;
          }
          if(cost>=bestCost) continue;
          bestCost=cost;
          a.badge = {...rect,w,h,text,hp,hpWidth};
        }
        if (bestCost<.26*w) break;
      }
      placed.push(a.badge);
    }
  }

  function tether(c,a,ui) {
    const {left,w,bottom} = a.badge;
    const {x,y,color,current,size} = a;
    const accent = current ? '#ffdc72' : color;
    const pinX = clamp(x,left+9*ui,left+w-9*ui);
    const pinY = y-46*size;
    if (Math.abs(pinX-x)>ui*5 || pinY-bottom>ui*14) {
      const tailX = clamp(pinX,x-13*size,x+13*size);
      shape(c,[pinX,bottom-1,tailX,pinY],null,2.9*ui,'#11193697');
      shape(c,[pinX,bottom-1,tailX,pinY],null,1.15*ui,accent);
    }
  }

  function nameplate(c, a, ui, now, reduced) {
    const {left,top,w,h,text,hp,hpWidth} = a.badge;
    const {x,color,mine,current} = a;
    const accent = current ? '#ffdc72' : color;
    const pinX = clamp(x,left+9*ui,left+w-9*ui);
    c.save();
    c.translate(left,top);
    c.scale(ui,ui);
    const width=w/ui, height=h/ui;
    pill(c,-.9,-.5,width+1.8,height+2.7,8.4,'#08132c70');
    pill(c,0,0,width,height,7.5,
      ramp(c,0,0,0,height,['#233552f5','#0d1732f5']),
      current?1.5:1,current?accent:'#d0efff80');
    if (current) {
      const arrow = pinX/ui-left/ui;
      const dy = reduced?0:Math.sin(now*.007)*1.3;
      shape(c,[arrow-6,height,arrow,height+6.7+dy,arrow+6,height],accent,1.05,INK);
    }
    if(a.u.side==='red') shape(c,[10,5.5,15.3,15.5,4.7,15.5],color,1,'#ffe7d8');
    else if(a.u.side==='blue') shape(c,[10,5.4,15.4,11.3,10,17.2,4.6,11.3],color,1,'#e1fbff');
    else{
      oval(c,10,11.3,4,4,color,.85,'#ffffffc4');
      oval(c,9.1,10.2,1.5,1.25,'#ffffff88');
    }
    c.font='bold 14px '+FACE;
    c.textBaseline='middle';
    c.textAlign='left';
    c.fillStyle=mine?'#ffe393':'#f6fbff';
    c.fillText(text,18,11.9);
    c.font='800 12.6px '+FACE;
    c.textAlign='right';
    c.fillStyle=hp<=25?'#ffaca8':hp<=50?'#ffe2a0':'#c4ffed';
    c.fillText(String(hp),width-6.7,11.8,hpWidth/ui+1);
    const length=width-12;
    pill(c,5.5,20.5,length+1,6,3,'#050c20',.7,'#a2bdda66');
    if (hp>0) {
      const value = Math.max(2,length*hp/100);
      const colors = hp<=25?['#ffbaa9','#ff4d69','#e53359']:hp<=50?
        ['#fff59e','#ffc34f','#f1953f']:['#aeffdf','#48e9ad','#0eb989'];
      pill(c,6,21,value,5,2.5,ramp(c,0,21,0,26,colors));
      // The current HP stays readable. Hatch only the part at risk,
      // including losses from a collapse under the vehicle.
      if(a.preview?.damage){
        c.save();
        c.beginPath();c.roundRect(6,21,value,5,2.5);c.clip();
        const start=6+length*a.preview.hp/100;
        c.beginPath();c.rect(start,21,value+6-start,5);c.clip();
        c.fillStyle=a.preview.hp?'#f58948':'#ef4663';
        c.fillRect(start,21,length,5);
        const phase=reduced?0:now*.013%6;
        c.beginPath();
        for(let i=start-8+phase;i<6+value;i+=6){
          c.moveTo(i,26);c.lineTo(i+3.5,21);
        }
        c.strokeStyle='#fff6e4d9';c.lineWidth=2;c.stroke();
        c.restore();
      }
      for (const t of [.25,.5,.75]) if (t*length<value-1) {
        c.fillStyle='#08234170'; c.fillRect(5.5+t*length,21,1,5);
      }
    }
    c.restore();
  }

  window.drawBattery = function(ctx,g,terr,you,ang,anim,now,cssScale,reduced,forecast) {
    const W=g.w||800, H=g.h||440;
    const screen=clamp(cssScale||1,.25,2);
    const ui=clamp(.77/screen,1,g.units?.length>4?1.53:1.74);
    const size=clamp(Math.pow(1/screen,.36),1,1.38);
    const shot=liveShot(anim);
    const units=[];
    for(const u of g.units||[]) {
      if(!u.alive) continue;
      const x=u.x;
      const at=dx=>terr[clamp(Math.round(x+dx),0,terr.length-1)] ?? u.y;
      const y=at(0);
      const wheelbase=14*size;
      const slope=clamp(Math.atan2(at(wheelbase)-at(-wheelbase),wheelbase*2),-.57,.57);
      const current=u.id===(shot?.id??g.cur_pid);
      const mine=u.id===you;
      let rad=(mine && current && !anim ? ang : u.angle)*Math.PI/180;
      if (shot?.id===u.id && shot.rad!=null) rad=shot.rad;
      const dir=Math.abs(Math.cos(rad))<.01?(x<W*.5?1:-1):(Math.cos(rad)<0?-1:1);
      const color=g.options?.match==='team'?(u.side==='red'?'#ff7868':'#56d7ff'):
        /^#[0-9a-f]{6}$/i.test(u.color)?u.color:'#56d6df';
      units.push({u,x,y,color,slope,dir,rad,current,mine,size,preview:forecast?.get(u.id)});
    }
    if(!units.length) return;
    ctx.save();
    ctx.lineCap=ctx.lineJoin='round';
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    // Place the active player's tag and paint their vehicle last in a close duel.
    units.sort((a,b)=>Number(b.current)-Number(a.current)||Number(b.mine)-Number(a.mine));
    layout(ctx,units,W,H,ui);
    for(const a of units) tether(ctx,a,ui);
    for(let i=units.length-1;i>=0;i--) paintVehicle(ctx,units[i],terr,shot,now,reduced);
    for(let i=units.length-1;i>=0;i--) nameplate(ctx,units[i],ui,now,reduced);
    ctx.restore();
  };
})();
