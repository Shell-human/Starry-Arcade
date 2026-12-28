'use strict';
const {run,table,wait,assert,print,feed,fits,resume,playReview,check,failure}=require('./arcade_local.cjs');
const cv='canvas[data-sp=canvas]',stick='[data-sp=stick]',a0='[data-sp=act0]',a1='[data-sp=act1]';
const english=process.env.UI_LANG==='en';

// Run with UI_LANG=en to include a real switch in the lobby and a round trip
// while scrubbing. Sample actual live game text, not chat or the room code.
async function inspect(t){
  if(!english)return;
  await t.evaluate(async()=>{
    if(!ArcadeLang.en)await ArcadeLang.set('en');
    if(!ArcadeLang.en)throw Error('Missing English sports pack');
    if(window.sportAudit)return;
    const issues=new Set(),names=Hub.getState().players.map(p=>p.name);
    const check=(value,kind)=>{
      if(!ArcadeLang.en||!value||issues.size>=30)return;
      let q=String(value);
      for(const name of names)if(name)q=q.split(name).join('Player');
      if(/\p{Script=Han}|·\s*·/u.test(q))issues.add(kind+': '+q.trim().slice(0,90));
    };
    const sample=()=>{
      const stage=document.querySelector('#game-stage');
      if(!stage||!ArcadeLang.en)return;
      for(const line of stage.innerText.split('\n'))check(line,'UI');
      for(const item of stage.querySelectorAll('[aria-label],[title]')){
        check(item.getAttribute('aria-label'),'label');check(item.title,'title');
      }
    };
    const ctx=CanvasRenderingContext2D.prototype;
    for(const k of ['strokeText','fillText']){
      const draw=ctx[k];
      ctx[k]=function(text,...rest){
        if(typeof text==='string')check(ArcadeLang.t(text),'canvas');
        return draw.call(this,text,...rest);
      };
    }
    setInterval(sample,400);
    window.sportAudit=()=>{sample();return [...issues]};
  });
}
async function room(b,key,profiles,prefs,extra){
  const ts=await table(b,key,profiles,extra),{p,all,start}=ts;
  await all(inspect);
  const {engine}=await import('../static/packs/sports/sim.js'),r=await engine(key);
  for(const [name,v] of Object.entries(prefs)){
    const scope=p.locator('.sp-options [data-field="'+name+'"]');
    const label=english?await p.evaluate(v=>ArcadeLang.t(v,'arcade'),v):v;
    const pick=((await scope.count())?scope:p.locator('.sp-options')).getByRole('button',{name:label,exact:true}).first();
    await p.hit(pick);await p.until(v=>[...document.querySelectorAll('.sp-options button[aria-pressed=true]')].some(e=>e.innerText===v),label);
  }
  await p.snap('lobby',true);
  await all(async t=>{
    const buffer=[];
    await feed(t,'sport_frame',f=>f);
    t.sounds={};
    await t.evaluate(()=>{
      const f=Hub.sfx;window.effectLog=[];Hub.sfx=(k,...args)=>{effectLog.push(k);return f(k,...args)};
    });
    t.uid=ts.sides.indexOf(t);t.hash=0;t.recovered=0;t.events={};t.inputs=[];t.synced=0;
    t.onCommand=x=>{if(x.type==='sport_input')t.inputs.push(x.mask)};
    t.accept=m=>{
      if(!t.model){buffer.push(m);return}
      if(m.type==='sport_sync'){
        if(m.n<t.model.n)return;
        t.model.s=r.create(t.model.opts);
        if(m.state)Object.assign(t.model.s,m.state);
        for(const bits of m.cmd)r.advance(t.model.s,bits);
        t.model.n=m.n;t.synced++;return;
      }
      const a=t.model;
      if(m.n<=a.n)return;
      const j=a.n-(m.n-m.cmd.length);
      if(j<0){t.recovered++;return}
      for(const cmd of m.cmd.slice(j)){
        r.advance(a.s,cmd,2,e=>{t.events[e.type]=(t.events[e.type]||0)+1;t.onPlay?.(e,a.s)});
        a.n++;
      }
      if(m.hash!=null){
        if(m.hash!==r.hash(a.s))t.stream.errors.push('different referee state at '+a.n);
        t.hash++;
      }
    };
    t.cd.on('Network.webSocketFrameReceived',e=>{
      const m=JSON.parse(e.response.payloadData);
      if(m.type==='sport_frame'||m.type==='sport_sync')t.accept(m);
    });
    t.seed=opts=>{
      t.model={s:r.create(opts),n:0,opts};
      for(const m of buffer.splice(0))t.accept(m);
    };
    t.swait=(fn,name,ms=5000)=>check(()=>fn(t.model.s),name,ms);
    t.underway=()=>t.until(()=>+document.querySelector('[data-sp=canvas]')?.dataset.frame>0);
    t.field=async()=>{
      await t.underway();
      await fits(t,[cv,'[data-sp=act0]','[data-sp=act1]',stick,'[data-sp=focus]']);
    };
    t.started=async()=>{
      await t.waitForSelector(cv);t.seed((await t.g()).params);
      await t.underway();await t.snap('opening');await t.field();
    };
    t.rejoin=async()=>{
      if(english)t.beforeRejoin=await t.evaluate(()=>sportAudit());
      const round=(await t.g()).round,old=t.synced;
      await resume(t,cv);assert.equal((await t.g()).round,round);
      await check(()=>t.synced>old,'sport_sync',7000);
      await t.underway();
      await inspect(t);
    };
    t.hold=async(sel,up=false)=>{
      if(t.phone)await t.touch(up?'End':'Start',up?null:await t.pos(sel));
      else if(up)await t.keyboard.up(sel);else await t.keyboard.down(sel);
    };
    t.pads=async list=>{
      const points=await Promise.all(list.map(async([sel,x=.5,y=.5,id=1])=>{
        const pos=await t.pos(sel,x,y);return {id,x:pos[0],y:pos[1],radiusX:2,radiusY:2};
      }));
      await t.cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
    };
    t.camera=async name=>{
      await t.snap(name);await t.field();
    };
  });
  await start();
  await all(t=>t.started());
  ts.review=async(label,allowTime=false)=>{
    const {phase,stop}=ts;
    await phase('ended');
    const stats=(await p.g()).result;
    assert(stats);if(!allowTime)assert(!stats.timeout);
    console.log(label,'winner',stats.winner,'scores',stats.scores,'frames',stats.n,'stats',JSON.stringify(stats.stats));
    await all(async t=>{
      const end=(await t.g()).result;
      assert.equal(stats.winner,end.winner);assert.equal(stats.n,end.n);
      assert.deepEqual(stats.scores,end.scores);assert.deepEqual(stats.stats,end.stats);
      t.accept({...end,type:'sport_frame'});
      assert.equal(t.model.n,end.n);
      assert.equal(r.hash(t.model.s),r.hash(end.last));
      assert.deepEqual(t.stream.errors,[]);
      assert(t.inputs.length>=2);
      console.log(t.device,JSON.stringify(t.events),'commands',t.inputs.length,'checks',t.hash,'syncs',t.synced);
      await t.waitForSelector('.sp-result');
      if(await t.locator('[data-sp-recover]').count()){
        await t.hit('[data-sp-recover]');
        await t.waitForSelector('[data-sp-recover]',{state:'detached'});
        assert.equal(t.stream.raw.sport_replay,1);
      }
      await t.waitForSelector('.sp-result canvas');await t.snap('final',true);
      await playReview(t);
      const clip=t.locator('[data-clip="0"]');
      if(await clip.count()){
        await t.hit(clip);await wait(440);
        assert.equal(await clip.getAttribute('aria-pressed'),'true');
        await t.hit('.sp-result [data-play]');await t.snap('clip',true);
      }
      await t.hit('[data-clip="-2"]');
      const val=+await t.locator('.sp-film input').getAttribute('max');
      assert.equal(val,Math.ceil(stats.n*1000/30));await wait(150);
      await t.hit('.sp-result [data-play]');
      await t.at(await t.pos('.sp-film input',.49,.5));
      await wait(140);
      await t.snap('seek',true);
      await print(t,key,t===p?1:2,'[data-sp-print]');
      if(english){
        const audit=await t.evaluate(async()=>{
          const el=document.querySelector('.sp-film input'),at=el.value;
          await ArcadeLang.set('zh');
          const cn=document.querySelector('[data-clip="-2"]').innerText;
          await ArcadeLang.set('en');
          const en=document.querySelector('[data-clip="-2"]').innerText;
          if(!el.isConnected||el.value!==at||cn===en)throw Error('Replay switch lost state');
          return sportAudit();
        });
        assert.deepEqual([...(t.beforeRejoin||[]),...audit],[]);
      }
      if(t===p&&process.env.FINISH_RELOAD){
        await resume(t,'.sp-result [data-sp-recover]');
        await t.hit('[data-sp-recover]');
        await t.waitForSelector('.sp-film canvas');
        await t.hit('[data-clip="-2"]');
        assert.equal(+await t.locator('.sp-film input').getAttribute('max'),val);
        await t.snap('restored',true);
      }
    });
    await stop();
  };
  return ts;
}

// Real keyboard or two independent fingers. This helper only drives the
// browser controls and never writes game state or sends raw game commands.
async function raceController(t){
  let previous=0;
  const keys=[[4,'a'],[8,'d'],[16,'w'],[32,'s']];
  const getRect=selector=>t.locator(selector).boundingBox();
  const [wheel,brake,gas]=t.phone?await Promise.all([stick,a0,a1].map(getRect)):[];
  const point=(rect,id,dx=0)=>({id,x:rect.x+rect.width/2+dx,y:rect.y+rect.height/2,radiusX:2,radiusY:2});
  const send=(type,touchPoints=[])=>t.cd.send('Input.dispatchTouchEvent',{type,touchPoints});
  return async key=>{
    if(previous===key)return;
    if(t.phone){
      const pedals=key&48,was=previous&48;
      if(previous&&(!key||was!==pedals))await send('touchEnd');
      if(key){
        const scale=(key & 64 ? .4 : .92)*(wheel.width/2-22);
        const fingers=[point(wheel,1,key&4?-scale:key&8?scale:0)];
        if(key&16)fingers.push(point(gas,2));
        if(key&32)fingers.push(point(brake,3));
        await send(previous&&was===pedals?'touchMove':'touchStart',fingers);
      }
    }else{
      for(const [bit,k] of keys)if((previous&bit)&&!(key&bit))await t.keyboard.up(k);
      for(const [bit,k] of keys)if(!(previous&bit)&&(key&bit))await t.keyboard.down(k);
    }
    previous=key;
  };
}

module.exports={room,wait,assert,cv,stick,a0,a1,run,check,failure,fits,raceController};
