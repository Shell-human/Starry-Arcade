/* Run the actual stdio race referee at accelerated wall time. No connections. */
'use strict';
const {spawn}=require('node:child_process');
const readline=require('node:readline'),assert=require('node:assert/strict'),path=require('node:path');
const {driver,delta}=require('./kart_driver.cjs');
const root=path.resolve(__dirname,'../vendors/partyplus');
const maps=['kiln','sprue','prism','ember','neon','islet','glen'];
const keyNames=require('node:fs').readFileSync(root+'/wire.ts','utf8').match(/['"]x y z [^'"]+/)[0].slice(1).split(' ');
const profile=['socket','fern','moth','rex'],cars=['standard','cruiser','dart','drifter'];
const car=(c,key)=>c[keyNames.indexOf(key)];
async function test(map,idx,mode){
  const sid='test-'+idx,laps=mode==='lap'?3:1;
  const count=['race','cpu'].includes(mode)?4:1;
  const roster=Array.from({length:count},(_,i)=>({id:'P'+i,charId:profile[(i+idx)%4],cartId:cars[(i+idx)%4],human:i===0,name:'玩家 '+(i+1)}));
  const msg0={seed:sid,seq:0,roster,laps,map,trial:count===1,pace:process.env.PACE||'club'};
  const {steer,unpack,track}=await driver(map,sid,msg0.trial,roster[0]);
  const child=spawn(process.execPath,['--max-old-space-size=48','--v8-pool-size=1',root+'/race.cjs'],{stdio:['pipe','pipe','inherit']});
  const input=child.stdin,reader=readline.createInterface({input:child.stdout});
  const done=new Promise((r,j)=>{child.once('error',j);child.once('exit',(code,sig)=>code?j(Error('child '+code)):r())});
  const send=obj=>input.write(JSON.stringify(obj)+'\n');
  const stats={map,idx,mode,t:0,off:0,boost:0,fall:0,handover:0,frames:0};
  const seen=new Set();
  const straight=['straight','pedal'].includes(mode);
  const passive=straight||['idle','lost','release','cpu','reverse','left','right','backLeft','backRight','counter','reset'].includes(mode);
  const turning=['left','right','backLeft','backRight'].includes(mode);
  const sign=['left','backLeft'].includes(mode)?-1:1;
  const reverse=['reverse','backLeft','backRight'].includes(mode);
  let last=-1,complete=false,first,anchor;
  Object.assign(stats,{wall:0,steer:0,furthest:0,check:0});
  send(msg0);
  try{
    for await (const line of reader){
      const v=JSON.parse(line),k=v.cars[0];
      assert.equal(v.seq,++last);assert.equal(v.seed,sid);
      assert.equal(v.cars.length,count);assert.equal(k.length,keyNames.length);
      assert(['grid','count','race','finish'].includes(v.phase));
      assert([0,1,2].includes(Math.sign(v.time))&&v.time>=stats.t);
      assert(v.time<=105100*laps&&last<2300*laps+200);
      assert(v.cars.every(row=>row.every(x=>typeof x!=='number'||Number.isFinite(x))));
      assert(v.cars.every(row=>car(row,'idx')>=0));
      stats.t=v.time;stats.frames++;
      const pos=unpack(k);
      first??=pos;
      const ref=track.samples[pos.idx];
      stats.furthest=Math.max(stats.furthest,Math.round(Math.hypot(pos.x-ref.x,pos.z-ref.z)));
      stats.check=Math.max(stats.check,pos.lastCp);
      if(car(k,'offroad'))stats.off++;
      assert.equal(pos.human,true,'driver should never be replaced by the CPU');
      if(mode==='idle'||mode==='cpu'){
        assert.equal(pos.speed,0);assert.equal(pos.x,first.x);assert.equal(pos.z,first.z);
      }
      if(straight&&!pos.falling&&!stats.fall)assert.equal(pos.heading,first.heading,'wall or assist changed heading');
      if(['lost','release'].includes(mode)&&v.time>4200){
        assert.equal(pos.speed,0);
        assert.equal(pos.steerVis,0);
      }
      if(turning&&v.time>=950&&v.time<=1000)anchor=pos;
      if(turning&&v.time===1350){
        const dx=pos.x-anchor.x,dz=pos.z-anchor.z;
        const right=-dx*Math.cos(anchor.heading)+dz*Math.sin(anchor.heading);
        const yaw=delta(pos.heading-anchor.heading);
        assert(sign*right>.1,mode+' displacement '+right);
        assert(sign*yaw*(reverse?1:-1)>.15,mode+' yaw '+yaw);
        Object.assign(stats,{right:+right.toFixed(2),yaw:+yaw.toFixed(2)});
      }
      if(mode==='counter'&&v.time===1200){
        assert(pos.drifting);
        assert(delta(pos.heading-first.heading)>.15);
        anchor=pos;
      }
      if(mode==='counter'&&v.time===1350){
        assert(pos.drifting);
        assert(delta(pos.heading-anchor.heading)<-.09,'countersteer must unwind a left drift');
      }
      if(mode==='reverse'&&v.time===1200)assert(pos.speed<=-6);
      if(mode==='reset'&&v.time===1550){
        assert.equal(pos.speed,0);assert.equal(pos.steerVis,0);
        const cp=track.checkpoints[pos.lastCp];
        assert(Math.hypot(pos.x-cp.rx,pos.z-cp.rz)<.01);
        assert(Math.abs(delta(pos.heading-cp.ryaw))<.01);
      }
      if(car(k,'human')===false&&v.phase==='race')stats.handover++;
      for(const evt of v.events){
        seen.add(evt.kind);
        if(evt.kartId==='P0'&&['fall','boost','wall'].includes(evt.kind))stats[evt.kind]++;
      }
      if(v.phase==='finish'){
        complete=true;
        const all=v.results,own=all.find(o=>o.id==='P0');
        assert.equal(new Set(all.map(o=>o.rank)).size,count);
        assert.equal(new Set(all.map(o=>o.id)).size,count);
        Object.assign(stats,{time:own.time,rank:own.rank,times:all.map(o=>o.time),progress:all.map(o=>o.progress)});
        assert.equal(own.interrupted,['lost','rejoin'].includes(mode));
        if(passive){
          assert.equal(own.time,0,'no lap without steering');
          assert(stats.check<=4,'travelled too far without steering');
          if(mode==='cpu')assert(all.some(x=>x.id!=='P0'&&x.time),'a computer must still finish');
          if(straight&&track.voidFall)assert(stats.fall);
          if(straight&&!track.voidFall)assert(stats.furthest<24,'escaped into scenery');
          if(straight&&map==='sprue')assert(stats.wall);
          if(turning)assert(stats.right);
          if(mode==='reset')assert(seen.has('respawn'));
        }else assert(stats.steer>12,'missing steering input');
        stats.expectedTimeout=passive;
        for(const x of all){
          if(x.time){
            assert.equal(x.splits.length,3*laps);
            assert.equal(x.splits.at(-1),x.time);
            assert(x.splits.every((t,i,rows)=>!i||t>rows[i-1]));
          }
          assert(x.peak>=0&&x.distance>=0&&x.boosts>=0);
        }
        if(msg0.trial)assert.equal(v.boxes.length,0);
        break;
      }
      const lost=mode==='rejoin'&&v.time>5200&&v.time<10400||mode==='lost'&&v.time>1050;
      let action=steer(k);
      if(passive){
        const active=straight||['release','lost'].includes(mode)||(!['idle','cpu'].includes(mode)&&v.time<1500);
        action={s:(turning||mode==='reset')&&v.time>=1000&&active?sign:0,g:active&&!reverse?1:0,
          b:active&&reverse?1:0,d:0,item:false,reset:mode==='reset'&&v.time===1500};
        if(mode==='straight')action.assist=true; // legacy client
        if(mode==='release'&&v.time>1050)action.release=true;
        if(mode==='counter'&&v.time>=1000&&active){
          action.d=1;action.s=v.time<1200?-1:1;
        }
      }
      if(mode==='drift'&&v.time>=1650&&v.time<2650){
        action.d=1;action.s=v.time<1750?(idx%2?1:-1):0;
      }
      if(!lost&&Math.abs(action.s)>.01)stats.steer++;
      send({seed:sid,seq:last+1,inputs:lost?{}:{P0:action},run:true});
    }
  }finally{input.end();await done}
  assert(complete);return stats;
}
(async()=>{
  let report=[],tasks=[];
  const list=process.argv.slice(2);const uses=list.length?list:maps;
  const modes=(process.env.MODES||'idle,straight,pedal,left,right,solo').split(',');
  for(let idx=0;idx<Number(process.env.N||1);idx++)for(const map of uses)for(const mode of modes)tasks.push({map,idx,mode});
  async function work(){
    while(tasks.length){
      const {map,idx,mode}=tasks.shift();
      const r=await test(map,idx,mode);
      console.log(JSON.stringify(r));report.push(r);
    }
  }
  await Promise.all([work(),work(),work()]);
  const failed=report.filter(r=>!r.time&&!r.expectedTimeout);
  const slides=report.filter(r=>r.mode==='drift');
  if(slides.length)console.log('charged drift',slides.filter(r=>r.boost>0).length,'of',slides.length,
    'over two seconds off road',slides.filter(r=>r.off>40).length);
  const multi=report.filter(r=>r.mode==='race');
  if(multi.length)console.log('manual first',multi.filter(r=>r.rank===1).length,'of',multi.length,
    'CPU relative progress',Math.round(100*multi.reduce((a,r)=>a+Math.min(1,r.progress[1]/r.progress[0]),0)/multi.length)+'%');
  console.log('races',report.length,'finished',report.filter(r=>r.time).length,'expected DNF',report.filter(r=>r.expectedTimeout).length,'off track frames',report.reduce((r,v)=>r+v.off,0),'falls',report.reduce((r,v)=>r+v.fall,0));
  if(failed.length)console.log('DNF',failed.map(x=>x.map+'-'+x.idx+'-'+x.mode).join(' '));
  if(process.env.STRICT!=='0')assert.equal(failed.length,0);
})().catch(e=>{console.error(e);process.exitCode=1});
