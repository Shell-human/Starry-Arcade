'use strict';
const {run,table,wait,assert,failure,fits,resume,print,check}=require('./arcade_local.cjs');
const {execFileSync}=require('node:child_process');
const {evaluate}=require('../vendors/pool.cjs');
const P=require('../static/js/pool_table.js');
const configs={
  short:{profiles:['phone','desktop'],rules:'short',clock:30},
  nine:{profiles:['side','phone'],rules:'nine',fouls:'place'},
  eight:{profiles:['desktop','small'],rules:'eight',fouls:'place',guide:'short'},
  snooker:{profiles:['phone','desktop'],rules:'snooker'},
  line:{profiles:['small'],rules:'practice',drill:'line'},
  rail:{profiles:['narrow'],rules:'practice',drill:'rail'},
  entry:{profiles:['side'],rules:'practice',drill:'straight'},
  guest:{profiles:['phone'],rules:'short',level:'pro',guide:'off'},
  clock:{profiles:['desktop','narrow'],rules:'short',clock:30,fouls:'place'},
};
const cv='.cue-wrap canvas',fire='[data-hit]',aim='.pq-ruler',slider='.cue-set input';
const openControls=[cv,fire,'[data-cam]',slider,aim,'[data-guide]','[data-pq-place]','[data-pq-undo]'];
function suggest(g){
  return JSON.parse(execFileSync(process.env.PYTHON||(process.platform==='win32'?'python':'python3'),['-B','-c',
    'import sys,json;from games.pool_plan import paths,setup_hand;obj=json.load(sys.stdin);print(json.dumps([paths(*obj)[:8],setup_hand(*obj)]))'],
    {input:JSON.stringify([g.balls,g.allowed]),encoding:'utf8'}));
}
function choose(g){
  if(!g.shots&&g.options.rules!=='snooker'&&g.options.rules!=='practice')return {angle:0,power:1};
  let best=-1e8,chosen;
  const [path]=suggest(g);
  for(const [,a,p,n] of path.slice(0,4)){
    for(const d of [0,.001,-.001,.003,-.003]){
      for(const r of [0,-.08,.122]){
        const angle=a+d,power=Math.max(.12,Math.min(1,Math.round((p+r)*100)/100));
        const result=evaluate({balls:g.balls,angle,power,offset:[0,0]});
        const own=g.allowed.includes(result.first);
        const drops=result.drops.map(v=>v[0]);
        let score=(own?4:-28)-(drops.includes(0)?48:0)-Math.abs(d*100)-Math.abs(r)-result.frames.length/700;
        for(const j of drops)if(j){
          if(g.options.rules==='eight'&&j===8&&!g.allowed.includes(8))score-=100;
          score+=g.allowed.includes(j)?15:g.options.rules==='nine'?13:-7;
        }
        if(!drops.length&&!result.rail&&g.options.rules!=='snooker')score-=5;
        if(score>best){best=score;chosen={angle,power,n}}
        if(score>18.4)return chosen;
      }
    }
  }
  return chosen;
}
async function play(browser,kind){
  const {profiles,...settings}=configs[kind];
  const {p,q,all,until,phase,lookup,start,stop}=await table(browser,'billiards',profiles,{1:{reduce:true}});
  for(const [k,v] of Object.entries(settings)){
    await p.hit('[data-pq="'+k+'"][data-value="'+v+'"]');
    await until(([k,v])=>Hub.getState().game.options[k]===v,[k,v]);
  }
  await p.snap('settings',true);
  await all(async t=>{
    t.pid=(await t.state()).you;
    await track(t);
  });
  async function track(t){
    await t.evaluate(()=>{
      window.strokes={};
      const normal=PoolTable.draw;
      PoolTable.draw=function(c,o){
        if(c.matches('.cue-wrap canvas')){
          window.cueInfo={angle:o.angle,guide:o.aim?.ball,tall:o.tall,cam:o.cam,zoom:o.lens};
        }
        return normal(c,o);
      };
    });
  }
  await start();await wait(240);
  await all(async t=>{await t.snap('begin');await fits(t,openControls)});
  await p.hit('[data-guide]');
  await p.hit('[data-scene="'+(kind==='short'?'lake':'wine')+'"]');
  await p.snap('choices');
  await p.hit('[data-to-game]');await wait(120);
  await p.hit('[data-cam]');await wait(120);
  await p.snap('cue');await fits(p,openControls);
  await p.drag(await p.pos(cv,.44,.54),await p.pos(cv,.48,.55),()=>p.snap('turn'));
  await p.hit('[data-cam]');await wait(120);
  if(kind==='clock'){
    await until(()=>Hub.getState().game.turn===1,null,31000);
    const g=await p.g(), second=lookup(g.seats[1]);
    assert(g.hand&&g.stats[0].fouls===1);
    await second.snap('timeout');await fits(second,openControls);
  }
  const practice=settings.rules==='practice';
  let undo=practice,placed=false;
  if(kind==='short'){
    await p.orient('side');await fits(p,openControls);
    await p.orient('phone');await fits(p,openControls);
  }
  for(let step=0;step<100;step++){
    await p.until(()=>!Hub.getState().game.moving||Hub.getState().game.phase==='ended',null,12000);
    let g=await p.g();
    if(g.phase==='ended')break;
    const t=lookup(g.seats[g.turn]);
    if(!t){
      await p.until(k=>Hub.getState().game.serial!==k||Hub.getState().game.phase==='ended',g.serial,13000);continue;
    }
    await t.waitForSelector('[data-hit]:enabled');
    if((g.hand||practice&&!placed)&&kind!=='rail'){
      await fits(t,openControls);
      await t.hit('[data-pq-place]');await wait(90);
      const bad=g.balls.find(b=>b[0]);
      await target(t,bad[1],bad[2]);
      assert(await t.locator(fire).isDisabled());
      const xy=practice?[185,260]:suggest(g)[1];
      await target(t,...xy);
      if(await t.locator(fire).isDisabled())await target(t,219,172);
      await t.snap('place');
      if(await t.locator(fire).isEnabled()){
        await t.hit(fire);await until(s=>Hub.getState().game.serial>s,g.serial);
        g=await p.g();assert.equal(g.hand,false);placed=true;
      }else await t.hit('[data-pq-place]');
    }
    if(practice&&step===0){
      await t.hit('[data-pq-tip]');await wait(150);await t.snap('hint');
      await t.hit('[data-left]');await t.hit('[data-right]');
    }
    let choice=choose(g);
    if(kind==='guest'&&!step)choice={angle:-Math.PI/2,power:.39};
    if(kind==='nine'&&step===1)choice={angle:Math.PI/2,power:.28};
    await direction(t,choice.angle,step<2);
    const powerPct=Math.round(choice.power*100);
    const s=await t.locator(slider);
    if(powerPct===100)await s.press('End');
    else{
      const value=await s.inputValue();
      if(+value!==powerPct){
        await t.at(await t.pos(slider,(powerPct-5)/95,.5));
        for(let j=0;j<20&&+await s.inputValue()!==powerPct;j++)
          await s.press(+await s.inputValue()>powerPct?'ArrowDown':'ArrowUp');
      }
    }
    if(practice&&step===0){
      const spin='.cue-set canvas';
      await t.drag(await t.pos(spin),await t.pos(spin,.46,.86),()=>t.snap('backspin'));
    }
    if(step===1)await t.snap('aim');
    const expected=(await t.evaluate(()=>window.cueInfo)).guide;
    const prev=g.shots;
    if(kind==='eight'&&step===0)await t.keyboard.press('Space');
    else await t.hit(fire);
    await t.until(()=>!!Hub.getState().game.motion);
    const shot=(await t.g()).motion;
    assert(shot.frames.length>=2);
    if(step===0){
      await wait(305);await t.snap('roll');
      if(kind==='short'){
        await resume(q,cv);assert((await q.g()).motion);
        await track(q);
        await q.snap('resume');
      }
    }
    await until(n=>Hub.getState().game.shots>n,prev,11500);
    const updated=await p.g(),log=updated.log.at(-1);
    await all(async a=>{
      const peer=await a.g();
      assert.deepEqual(peer.balls,updated.balls);
      assert.deepEqual(peer.scores,updated.scores);
      assert.deepEqual(peer.last,updated.last);
    });
    console.log(kind,'shot',updated.shots,t.device,Math.round(shot.power*100),expected,log.first,log.message,updated.scores);
    if(undo&&updated.phase==='playing'){
      await t.hit('[data-pq-undo]');
      await t.until(n=>Hub.getState().game.shots===n,prev);
      assert.deepEqual((await t.g()).balls,g.balls);assert.deepEqual((await t.g()).scores,g.scores);
      await t.snap('undo');undo=false;await t.at(await t.pos('.cue-set canvas'));
    }
    if(updated.phase==='ended')break;
  }
  await phase('ended');
  const final=await p.g();
  await all(t=>t.snap('ended',true));
  assert(final.winner?.id&&final.shots<120);
  console.log('finished',kind,final.shots,final.scores,final.stats.map(v=>v.fouls),placed);
  await p.hit('[data-pq-replay]');
  const dialog='.pq-review ';
  await p.hit(dialog+'[data-rate]');await p.hit(dialog+'[data-play]');await wait(146);
  await p.hit(dialog+'[data-play]');
  const range=dialog+'input';
  const v=await p.locator(range).inputValue();assert(+v>0);await wait(136);assert.equal(await p.locator(range).inputValue(),v);
  await p.at(await p.pos(range,.58,.5));await p.snap('review');
  await p.hit(dialog+'[data-index="0"]');await p.hit(dialog+'[data-cam]');await p.snap('replay-cam');
  await p.hit(dialog+'.sheet-x');
  await print(p,'billiards',1,'[data-pq-print]');
  if(kind==='short'){
    await start();assert.equal((await p.g()).shots,0);
    assert(await p.locator('[data-pq-replay]').isDisabled());
  }
  await stop();
}
async function target(t,x,y){
  const tall=await t.locator(cv).evaluate(el=>el.classList.contains('upright'));
  await t.at(await t.pos(cv,tall?(y+60)/540:(x+60)/960,tall?1-(x+60)/960:(y+60)/540));
}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
async function direction(t,angle,snap){
  const g=await t.g(),[,cx,cy]=g.balls.find(p=>!p[0]),dx=Math.cos(angle),dy=Math.sin(angle);
  const span=Math.min(480,...[[cx,dx,840],[cy,dy,420]].map(([c,v,m])=>Math.abs(v)<.0001?1000:((v>0?m+25:-25)-c)/v));
  await target(t,cx+span*dx,cy+span*dy);
  await wait(49);
  for(let j=0;j<5;j++){
    const error=wrap(angle-(await t.evaluate(()=>window.cueInfo)).angle);
    if(Math.abs(error)<.00026)break;
    const start=await t.pos(aim),width=(await t.locator(aim).boundingBox()).width;
    const x=Math.max(-width*.45,Math.min(width*.45,error/.00041));
    await t.drag(start,[start[0]+x,start[1]],async()=>{if(snap&&j===0)await t.snap('fine')});
    await wait(48);
  }
}
run(async b=>{for(const key of process.argv.slice(2))await play(b,key)}).catch(failure);
