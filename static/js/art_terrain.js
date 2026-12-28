/* Side-on cutaways for the artillery maps. All measurements are world pixels.
 * Keep texture coordinates in the world, independent of the damage mask.
 * The caller owns the high-DPI canvas and caches the resulting transparent layer.
 */
(() => {
  'use strict';

  const W = 800, H = 440, TAU = Math.PI * 2;
  const { sin, cos, min, max, abs, floor } = Math;
  const clamp = (x, a, b) => min(b, max(a, x));
  const blend = (p, q, t) => [p[0] + (q[0]-p[0])*t, p[1] + (q[1]-p[1])*t];
  function randomStream(seed) {
    let state = seed >>> 0;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  // Fracture an uneven bed of stone around scattered nuclei. Work in
  // compressed X so cleavage runs along the strata, then gently fold them.
  function stoneBed(lunar) {
    const rand = randomStream(lunar ? 8374 : 3921);
    const points = [];
    const sx = lunar ? 1.48 : 1.68;
    for (let y=60; y<=530; y+=29+rand()*17) {
      for (let x=-64; x<570+64; x+=20+rand()*44) {
        points.push([x, y+rand()*26]);
        if (rand()<.28) points.push([x-6-rand()*6, y+rand()*21+12]);
      }
    }
    function bend([x,y]) {
      const u = x*sx;
      return [u+sin(.054*y+u*.017)*4+cos(y*.021)*9,
        y+sin(u*.015+y*.017)*12+sin(u*.032-y*.013)*5];
    }
    const cells = [];
    for (const [x,y] of points) {
      let ring = [[x-58,y-58],[x+58,y-58],[x+58,y+58],[x-58,y+58]];
      for (const [u,v] of points) {
        const dx=u-x, dy=v-y;
        if (abs(dx)>108 || abs(dy)>108 || !(dx || dy)) continue;
        const d = ((x+u)*dx+(y+v)*dy)/2;
        const clipped = [];
        let a = ring[ring.length-1], da = a[0]*dx + a[1]*dy - d;
        for (const b of ring) {
          const db = b[0]*dx + b[1]*dy - d;
          if ((da<=0)!==(db<=0)) clipped.push(blend(a,b,da/(da-db)));
          if (db<=0) clipped.push(b);
          a=b; da=db;
        }
        ring = clipped;
      }
      ring = ring.map(bend);
      if (ring.every(p=>p[0]<0) || ring.every(p=>p[0]>W) ||
          ring.every(p=>p[1]<125) || ring.every(p=>p[1]>H)) continue;
      const cx = ring.reduce((a,p)=>a+p[0],0)/ring.length;
      const cy = ring.reduce((a,p)=>a+p[1],0)/ring.length;
      // Chip a few corners rather than leaving a perfect polygon mosaic.
      const rim = [];
      for (let i=0; i<ring.length; i++) {
        const a = ring[i], b = ring[(i+1)%ring.length];
        const cut = min(.22, (1+rand()*6)/Math.hypot(a[0]-b[0],a[1]-b[1]));
        rim.push(blend(a,b,cut), blend(b,a,cut*.8));
      }
      cells.push({cx,cy,rim});
    }
    return cells;
  }

  const beds = [];
  const clay = ['#b96542','#ac5841','#c1774c','#965041','#ae604a','#a45339','#bf6641','#915144'];
  const basalt = ['#54599c','#424985','#514888','#544f94','#574882','#464886','#4f5092','#425b93'];

  window.paintSalvoTerrain = function(ctx, terr, lunar, initial = terr, mode='classic') {
    if (!terr || terr.length !== W) return;
    const old = initial?.length === W ? initial : terr;
    const ground = x => old[clamp(floor(x),0,W-1)];
    const fresh = x => terr[clamp(floor(x),0,W-1)];
    const damage = x => fresh(x)>ground(x);
    const slope = x => (ground(x+3)-ground(x-3))/6;
    const ice=mode==='aurora',shore=mode==='tide';
    const ink = ice?'#142e4f':shore?'#673030':lunar ? '#191a44' : '#452332';
    const glint = ice?'#bdf8ff':shore?'#ffd78f':lunar ? '#b8e4ff' : '#ffc280';
    const slate=['#1a4b75','#285d85','#225b88','#2d5285','#3e76a1','#5369a2'];
    const sand=['#c6804d','#b05336','#df824c','#ab583e','#f79c64','#af6740'];

    function path(points) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (let i=1;i<points.length;i++) ctx.lineTo(...points[i]);
    }
    function poly(c,points) {
      path(points);
      ctx.closePath();
      ctx.fillStyle=c;
      ctx.fill();
    }
    function line(c,w,points) {
      path(points);
      ctx.lineWidth=w;
      ctx.strokeStyle=c;
      ctx.stroke();
    }
    function oval(c,x,y,rx,ry,a=0) {
      ctx.beginPath();
      ctx.ellipse(x,y,rx,ry,a,0,TAU);
      ctx.fillStyle=c;
      ctx.fill();
    }
    function wash(x,y,dx,dy,...colors) {
      const g=ctx.createLinearGradient(x,y,x+dx,y+dy);
      colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
      return g;
    }
    function glow(x,y,r,c) {
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,c);
      g.addColorStop(1,c.slice(0,7)+'00');
      ctx.fillStyle=g;
      ctx.fillRect(x-r,y-r,2*r,2*r);
    }

    function rock({rim,cx,cy},rand) {
      const colors = ice?slate:shore?sand:lunar ? basalt : clay;
      const face = colors[floor(rand()*colors.length)];
      const center = [cx,cy];
      const shoulder = rim.map(p=>blend(p,center,.025+rand()*.075));
      const crown = shoulder.map(p=>blend(p,center,.08+rand()*.29));
      const w = max(...rim.map(p=>abs(p[0]-cx)));
      const h = max(...rim.map(p=>abs(p[1]-cy)));
      poly(ink+'9c',rim);
      poly(face,shoulder);
      poly(wash(cx-w*.3,cy-h,w*.58,2*h,glint+'35',ink+'11',ink+'77'),shoulder);
      for (let i=0;i<shoulder.length;i++) {
        const j=(i+1)%shoulder.length;
        const a=shoulder[i], b=shoulder[j];
        const dx=b[0]-a[0], dy=b[1]-a[1];
        const light=(dx*.84-dy*.54)/(Math.hypot(dx,dy)||1);
        const c = light>.75 ? glint+'66' : light>.28 ? glint+'26'
          : light<-.65 ? ink+'a0' : light<-.25 ? ink+'70' : ink+'40';
        poly(c,[a,b,crown[j],crown[i]]);
        if (light>.56 && abs(dx)+abs(dy)>11)
          poly(glint+'7a',[a,blend(a,b,.76),blend(a,crown[i],.27)]);
      }

      // Facet breaks, tool-like scratches, and short subsidiary fractures.
      const k = floor(rand()*crown.length);
      poly(rand()<.5 ? ink+'2b' : glint+'19',
        [crown[k],crown[(k+1)%crown.length],blend(crown[(k+4)%crown.length],center,.38)]);
      for(let j=0;j<3;j++) {
        const u = cx+(rand()-.5)*w, v = cy+(rand()-.5)*h;
        const len = (.07+rand()*.29)*w;
        poly(rand()<.5 ? glint+'31' : ink+'53',
          [[u-len*.3,v+1],[u,v],[u+len,v-len*.22],[u+len*.45,v+.5]]);
      }
      if (w>24 && h>13 && rand()<.45) {
        const p=shoulder[k], q=blend(p,center,.45);
        line(ink+'a0',1,[p,[q[0]-2,q[1]-1],q,blend(q,center,.61)]);
        line(glint+'42',.65,[[q[0]+1,q[1]],blend(q,center,.50)]);
      }
    }

    // Tiny fragments catch the same light as the parent slab.
    function chip(x,y,s,angle,body,top,shadow) {
      ctx.save();
      ctx.translate(x,y);ctx.rotate(angle);ctx.scale(s,s);
      poly(shadow,[[-1,.14],[-.58,-.53],[.37,-.61],[1,0],[.48,.58],[-.72,.41]]);
      poly(body,[[-1,.14],[-.58,-.53],[.36,-.61],[.82,-.14],[.2,.27],[-.67,.25]]);
      poly(top,[[-1,.14],[-.58,-.53],[.36,-.61],[.62,-.32],[-.26,-.13]]);
      ctx.restore();
    }

    function bedrock() {
      const rand=randomStream(1027);
      ctx.fillStyle=ink;
      ctx.fillRect(0,0,W,H);
      const bed=beds[lunar ? 1 : 0] ||= stoneBed(lunar);
      for (const b of bed) rock(b,rand);

      // Weathering comes in veins of loose scree, with open faces between.
      for (let i=0;i<90;i++) {
        const u=rand()*W, v=145+rand()*300;
        const a=(rand()-.5)*1.15;
        const count=3+rand()*8;
        for(let j=0;j<count;j++) {
          const r=rand()*38-19, x=u+r, y=v+a*r+rand()*9;
          const size=.8+rand()**3*5;
          chip(x,y,size,a,rand()<.5 ? ink+'65' : glint+'28',glint+'55',ink+'aa');
        }
      }
      for (let i=0;i<1500;i++) {
        const x=rand()*W,y=150+rand()*290;
        const len=.4+rand()**4*3.5;
        poly(rand()<.5?glint+'3d':ink+'70',[[x-len,y+.6],[x,y-.62],[x+len,y-.6],[x,y+.45]]);
      }
      // Atmospheric falloff into the core. A second local wash below
      // the turf will keep the cut readable on low-lying portions too.
      ctx.fillStyle=wash(0,166,0,274,ink+'08',ink+'1a',
        ice?'#17326177':lunar?'#1d184d7a':'#391e358a',ice?'#061739e6':lunar?'#090f36e6':'#21162be3');
      ctx.fillRect(0,0,W,H);
      for (let i=0;i<10;i++) {
        const x=27+i*78+rand()*37, y=210+rand()*206;
        const c=lunar ? '#8b98f2' : '#e49958';
        const a=(rand()-.56)*1.9, n=3+floor(rand()*6);
        glow(x,y,20,c+'2e');
        for (let j=0;j<n;j++) {
          const d=(j-n/2)*3.4+rand()*4;
          const u=x+d*cos(a), v=y+d*sin(a)+rand()*6-3;
          const r=.6+rand()**1.4*4.1;
          chip(u,v,r,a+rand()-.5,lunar?'#827cd2':'#c57843',
            lunar?'#b4e2ff':'#ffd68d',lunar?'#513eae':'#7e3e35');
          oval(c+'b0',u+3,v+2,.65,.45,a);
        }
      }
    }

    const profile=[];
    for (let x=0; x<W; x++) {
      const y=ground(x);
      const steep = min(1,abs(slope(x)));
      const roll = sin(x*.061)+.6*cos(x*.14)+.8*cos(x*.028);
      const fringe = abs(sin(x*.20+sin(x*.035)*2.7)) + .42*sin(x*.89);
      const deep = 14 + 2.6*roll + 5*fringe + 3*steep;
      profile.push({x,y,roll,fringe,deep});
    }
    function band(c,depth) {
      ctx.beginPath();
      ctx.moveTo(0,0);
      for (const p of profile) ctx.lineTo(p.x+.5,p.y+depth(p));
      ctx.lineTo(W,profile[W-1].y+depth(profile[W-1]));
      ctx.lineTo(W,0);
      ctx.closePath();
      ctx.fillStyle=c;
      ctx.fill();
    }

    function leaf(x,y,dx,dy,w,a,b) {
      const scale=w/Math.hypot(dx,dy);
      const nx=dy*scale, ny=-dx*scale;
      const u=x+dx*.52, v=y+dy*.52;
      ctx.beginPath(); ctx.moveTo(x,y);
      ctx.quadraticCurveTo(u+nx,v+ny,x+dx,y+dy);
      ctx.quadraticCurveTo(u-nx*.64,v-ny*.64,x,y);
      ctx.fillStyle=a; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x,y);
      ctx.quadraticCurveTo(u+nx,v+ny,x+dx,y+dy);
      ctx.quadraticCurveTo(u+nx*.16,v+ny*.16,x,y);
      ctx.fillStyle=b; ctx.fill();
    }

    function glacier(){
      const rand=randomStream(7851);
      band('#1a4279ba',p=>62+10*p.roll);
      band('#31669c',p=>34+p.roll*6+p.fringe*5);
      for(let i=0;i<W;i+=3+9*rand()){
        const y=ground(i)+8,s=rand()*8+2,h=rand()*44+16;
        poly('#10274c80',[[i-s,y],[i+2,y+h+5],[i+s*.78,y-7]]);
        poly(wash(i,y,s,h,'#9eedff','#5791c6','#234777'),[[i-s,y],[i,y+h],[i+s*.78,y-7]]);
        poly('#c5fcff77',[[i-s,y],[i,y+h],[i-s*.37,y+h*.26]]);
      }
      band('#6ba1d4',p=>p.deep*1.23+p.roll*2.3);
      band('#a5e6ff',p=>p.deep*.89+p.fringe*2);
      band('#d5f1ff',p=>p.deep*.64+p.fringe);
      band('#f2faff',p=>5+p.roll*1.3);
      band('#ffffff',p=>2+p.fringe);
      for(let x=0;x<W;x+=1+rand()*7){
        const y=ground(x)+rand()*11;
        oval('#e8fcffe9',x,y,1+rand()*2,.68,Math.atan(slope(x)));
      }
    }

    function beach(){
      const rand=randomStream(8134);
      band('#a15b33',p=>p.deep+7+p.roll*4);
      band('#ce8141',p=>p.deep+1);
      band('#e7a35e',p=>p.deep*.75);
      band('#ffca79',p=>6+p.fringe*2+p.roll*.8);
      band('#ffebaf',p=>2+p.fringe);
      for(let x=0;x<W;x+=.65+rand()*3){
        const y=ground(x)+rand()*13;
        oval(rand()<.5?'#ffe895cc':'#8d543677',x,y,.3+rand()*1.45,.52,Math.atan(slope(x)));
      }
    }

    function turf() {
      const rand=randomStream(70241);
      // Honey-coloured earth in the root layer, with a cool occlusion
      // shadow immediately under the overhangs.
      band('#ffc26817',p=>42+p.roll*5+sin(p.x*.039)*7);
      band('#e8883722',p=>34+p.roll*3+p.fringe*3);
      band('#391e35a6',p=>p.deep+7);
      band('#261b32bc',p=>p.deep+3);
      for(let x=2;x<W;x+=4+rand()*14) {
        const p=profile[floor(x)];
        const y=p.y+p.deep;
        chip(x,y+rand()*8,2.5+rand()*5.7,Math.atan(slope(x))-.25,
          '#9c5136','#e29157','#52273a');
        if (rand()<.5) {
          const d=rand()*4-2, h=5+rand()*8;
          line('#482737',1.6,[[x,y-5],[x+d,y+5],[x-1,y+h]]);
          line('#c67e43',.85,[[x-.5,y-5],[x+d-.5,y+5],[x-2,y+h]]);
        }
      }

      // Several independent undulating envelopes keep the sod thick
      // on slopes without tracing a uniform stripe along the skyline.
      band('#153c3a',p=>p.deep);
      band('#196540',p=>p.deep*.78+p.fringe*1.6);
      band('#329447',p=>p.deep*.62+p.roll*.65);
      band('#57ba41',p=>p.deep*.38+p.fringe*1.4);
      band('#94d93e',p=>3.7+p.roll*.55+p.fringe);
      band('#d4ee68',p=>1.35+p.fringe*.66);
      band('#fff599',p=>.52+p.fringe*.25);

      for (let x=0;x<W;x+=1.4+rand()*3) {
        const p=profile[floor(x)];
        const y = p.y+p.deep*(.1+rand()*.74);
        const c = y>p.y+p.deep*.5 ? '#92d95169' : '#edff8882';
        const a = Math.atan(slope(x));
        oval(c,x,y,rand()*2.7+.7,.5+rand()*.48,a);
        oval('#24472053',x+1,y+1.35,rand()*1.6+.7,.4,a);
      }
      // Leaf clusters trail over the cut face. A few longer runners
      // give the terrace a broken, hanging silhouette.
      for(let x=-3;x<W;x+=6+rand()*14) {
        const p=profile[max(0,floor(x))];
        const y=p.y+p.deep*.61;
        const len=4+rand()*10;
        const n=rand() < .24 ? 5 : 2;
        if (n===5) {
          const v=y+len+14;
          line('#184533',1.5,[[x,y],[x-3,y+len*.8],[x,v]]);
          for(let i=0;i<6;i++){
            const dy=len*.75+i*2.7;
            leaf(x-2+i*.34,y+dy,(i%2?1:-1)*(3+rand()*3),3+rand()*3,3,'#1b6043','#4f9941');
          }
        }
        for(let i=0;i<n;i++) {
          const dx=(rand()-.5)*10;
          leaf(x+dx,y-4,dx*.85,len*(.65+rand()*.55),3+rand()*4,
            '#19603d',rand()>.45?'#439c3d':'#6eb740');
        }
      }
    }

    function regolith() {
      const rand=randomStream(4010);
      band('#857aff18',p=>39+p.roll*5+sin(p.x*.039)*7);
      band('#1c1747ae',p=>p.deep+5);
      band('#4c4c89',p=>p.deep+1);
      band('#6869a2',p=>p.deep*.76+p.fringe*1.7);
      band('#8491c4',p=>p.deep*.5+1);
      band('#aabbe4',p=>p.deep*.26+2+p.fringe);
      band('#cedefd',p=>3+p.roll*.5);
      band('#eaf9ff',p=>1.3+p.fringe*.45);
      for(let x=0;x<W;x+=3+rand()*10) {
        const p=profile[floor(x)];
        const a=Math.atan(slope(x));
        const y=p.y+rand()*p.deep*.86+2;
        if(rand()<.51) {
          const r = 1.2+rand()*4;
          oval('#c5dfffaa',x,y+1,r,r*.44,a);
          oval('#514d88',x,y,r,r*.44,a);
          oval('#37366b',x,y-.26,r*.71,r*.34,a);
        } else {
          chip(x,y+3,1.25+rand()*4,a-.12,'#787fba','#b7cff7','#3e447e');
        }
        const v=p.y+p.deep;
        chip(x+2,v,2+rand()*5,a-.16,'#625997','#8b93cf','#2a2357');
      }
      for(let x=0;x<W;x+=1+rand()*3) {
        const y=ground(x)+rand()*16;
        oval(rand()>.45?'#d3f0ff91':'#3e438f83',x,y,.45+rand()*1.6,.46,Math.atan(slope(x)));
      }
    }

    function flower(x,y,r,c) {
      for(let j=0;j<5;j++) {
        const a=j*TAU/5+.22;
        oval('#492431a1',x+r*.71*cos(a),y+r*.71*sin(a)+.55,r*.84,r*.5,a);
        oval(c,x+r*.71*cos(a),y+r*.71*sin(a),r*.82,r*.48,a);
      }
      oval('#d47926',x,y,r*.56,r*.56);
      oval('#fff88d',x-.1,y-.35,r*.36,r*.36);
    }

    function crystal(x,y,h,a) {
      ctx.save();
      ctx.translate(x,y);ctx.rotate(a);ctx.scale(h,h);
      const prism=[[-.18,0],[-.23,-.71],[.012,-1],[.21,-.74],[.16,-.05],[0,.02]];
      poly(wash(0,-1,0,1,'#dcfcff','#ab88ff','#663dc7','#39246e'),prism);
      poly('#553bc599',[[.21,-.74],[.16,-.05],[-.06,0],[.024,-.61]]);
      poly('#f9edff',[[.012,-1],[.024,-.61],[-.23,-.71]]);
      poly('#c6b2ff',[[.012,-1],[.21,-.74],[.024,-.61]]);
      poly('#71deffba',[[-.18,0],[-.23,-.71],[-.14,-.68]]);
      poly('#fcffffb0',[[.024,-.61],[-.05,-.11],[-.015,-.63]]);
      line('#c9dcff',.026,[prism[1],prism[2],prism[3]]);
      ctx.restore();
    }

    // Above-surface details occupy only a few pixels of sky. Discard
    // the whole plant/cluster if its anchor or supporting edge is lost.
    function intact(x,r) {
      if (ground(x)>H-3) return false;
      for (let i=floor(x-r);i<=x+r;i++) {
        if (damage(i) || abs(ground(i)-ground(i+1))>3) return false;
      }
      return true;
    }
    function fringe() {
      // Each tuft has a local seed: blasts never reroll surviving leaves.
      const rand=randomStream(3123);
      if(ice||shore){
        for(let x=5;x<W;x+=8+rand()*18){
          if(!intact(x,5)||abs(slope(x))>.95)continue;
          const r=randomStream(floor(x*202612)),y=ground(x),a=Math.atan(slope(x));
          if(ice){
            oval('#edfaff',x,y,4+6*r(),1+2*r(),a);
            if(r()<.19)for(let i=0;i<4;i++){
              const dx=(i-1.5)*4,h=6+r()*10;
              poly('#5cbfdb',[[x+dx-3,y],[x+dx*1.6,y-h],[x+dx+3,y+1]]);
              poly('#bcfff4',[[x+dx-3,y],[x+dx*1.6,y-h],[x+dx-.5,y+.3]]);
            }
          }else if(r()<.34){
            for(let i=0;i<7;i++)leaf(x,y+1,(i-3)*3,-(3+r()*13),2.8,'#166761','#7fdb78');
          }else chip(x,y+.1,1+r()*2,a,'#e99f5a','#ffedb2','#9a5941');
        }
        return;
      }
      if (lunar) {
        for (let x=7;x<W;x+=12+rand()*21) {
          if (!intact(x,6) || abs(slope(x))>.86) continue;
          const r=randomStream(floor(x*98731));
          const y=ground(x), a=Math.atan(slope(x));
          const s=1.9+r()*4;
          chip(x,y-.1*s,s,a,'#7583b7','#d5eaff','#414175');
          chip(x+s*.9,y+s*.35,s*.5,a+.27,'#636eae','#adbded','#393767');
        }
        for(let x=33;x<W;x+=101+rand()*58) {
          if (!intact(x,12) || abs(slope(x))>1) continue;
          const r=randomStream(floor(x*3117));
          const y=ground(x);
          const h=10+r()*9;
          const a=Math.atan(slope(x))*.65;
          glow(x,y-h*.45,h*1.16,'#ae8aff57');
          if (h>12) crystal(x+2,y+3,h*(.54+r()*.36),a+.38+r()*.45);
          crystal(x-3,y+2,h*(.46+r()*.37),a-.34-r()*.38);
          crystal(x,y+3,h,a-.22+r()*.46);
          if (h>14) crystal(x+1,y+3,h*.42,a+.24);
          chip(x-1,y+2,3.6,a,'#7867b1','#c8b6ff','#423671');
        }
        return;
      }
      const petal=['#fff6dd','#ffc64f','#ff9586','#fff9f0'];
      for (let x=0;x<W;x+=2+rand()*4) {
        if (!intact(x,3) || abs(slope(x))>1.36) continue;
        const y=ground(x), r=randomStream(floor(x*32439));
        const sway=sin(x*.09)*1.7+slope(x)*2.5;
        const h=2.5+r()*4;
        leaf(x,y+2,sway+1,-h,1.7,'#72b828','#edfc76');
        leaf(x-1,y+2,sway-1.8,-h*.75,1.5,'#57a33b','#a8df40');
      }
      for(let x=9;x<W;x+=13+rand()*34) {
        if (!intact(x,8) || abs(slope(x))>.85) continue;
        const r=randomStream(floor(x*17237)), y=ground(x);
        const scale=.6+r()*.65;
        for(let i=0;i<6;i++) {
          const dx=(r()-.5)*14;
          leaf(x,y+2,dx,-(4+r()*7)*scale,2.6+r()*2,
            i<3?'#278643':'#4da632',i<3?'#8bd542':'#cbe64b');
        }
        if (r()<.64) {
          const color=petal[floor(r()*petal.length)], count=1+floor(r()*2.5);
          for(let i=0;i<count;i++){
            const dx=i===0?-1.6:i===1?3.2:-5.5;
            const dy=(7+r()*5-i*1.4)*scale;
            line('#6eae38',.9,[[x,y+1],[x+dx,y-dy]]);
            flower(x+dx,y-dy,1.45+r()*.76,color);
          }
        }
      }
    }

    // Keep near-vertical drill cuts vertical. Interpolate along ordinary
    // slopes for a clean silhouette while staying within a single column.
    function contour(lo,hi) {
      const points=[[lo,fresh(lo)]];
      for(let x=lo; x<hi; x++) {
        if (x>lo && abs(fresh(x)-fresh(x-1))>3)
          points.push([x,fresh(x-1)],[x,fresh(x)]);
        points.push([x+.5,fresh(x)]);
      }
      points.push([hi,fresh(hi-1)]);
      return points;
    }
    function scars() {
      for(let x=0;x<W;) {
        if(!damage(x)) {x++;continue;}
        const lo=x;
        while(x<W && damage(x)) x++;
        const cut=contour(lo,x);
        if(lo)cut.unshift([lo,fresh(lo-1)]);
        if(x<W)cut.push([x,fresh(x)]);
        line(ink+'59',18,cut);
        line(ink+'b0',11,cut);
        line(lunar?'#6863a4':'#975342',6.5,cut);
        // Traverse the actual exposed edge in arc length, so a vertical
        // shaft and a shallow grazing shot get the same rubble density.
        const rand=randomStream(941*lo+5249);
        const rim=ice?'#d8fbff':lunar?'#bfd9fb':'#ffcf87';
        let d=1;
        for(let i=1; i<cut.length; i++) {
          const [u,v]=cut[i-1], dx=cut[i][0]-u, dy=cut[i][1]-v;
          const len=Math.hypot(dx,dy);
          while(d<len) {
            const inset=1.8+rand()*3.9;
            const px=u+(dx*d-dy*inset)/len;
            const py=v+(dy*d+dx*inset)/len;
            const s=1.4+rand()*3.4;
            const a=Math.atan2(dy,dx);
            chip(px,py,s,a+rand()*.6-.3,lunar?'#8078b8':'#ad6547',
              lunar?'#a0b6e5':'#d6965f',ink+'bd');
            oval(rim+'ac',px+1,py+1,1,.46,a);
            d+=2+rand()*5;
          }
          d-=len;
        }
        line(rim,1.65,cut);
      }
    }

    ctx.save();
    ctx.lineJoin='round';
    ctx.lineCap='round';
    ctx.save();
    path([...contour(0,W),[W,H+16],[0,H+16]]);
    ctx.closePath();
    ctx.clip();
    bedrock();
    if(ice)glacier();
    else if(shore)beach();
    else if (lunar) regolith();
    else turf();
    scars();
    ctx.restore();
    fringe();
    ctx.restore();
  };
})();
