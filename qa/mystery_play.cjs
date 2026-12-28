'use strict';
const {run,table,wait,assert,out,failure}=require('./play_local.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const report={games:[],views:0,privateSheets:0,marks:0,reloads:0,choices:0,off:0,expiredMs:null};
const game=async t=>(await t.g()).classic;
const mine=u=>u.players.find(p=>p.is_me);
const hit=(t,key,area='')=>t.hit(area+' [data-my="'+key+'"]');
const ready=(t,sel)=>t.waitForSelector(sel);
const slot=(t,op,id)=>t.hit('[data-my="'+op+'"][data-seat="'+id+'"]');
const sync=(t,cmd)=>t.until(c=>Hub.getState().game.classic.phase===c,cmd);
const isModal=async(t)=>!!await t.locator('.my-sheet').count();
async function sample(t,tag,screen=false){
  await wait(260);
  const errs=await t.evaluate(()=>{
    const scope=document.querySelector('.my-sheet')||document.querySelector('.my-board');
    return [...scope.querySelectorAll('button,input,textarea')].filter(el=>{
      const b=el.getBoundingClientRect();
      return b.left<0||b.right>innerWidth+1||el.scrollWidth>el.clientWidth+2||
        ((el.matches('[data-my=peek],[data-my=vote],[data-my=next],[data-my=begin],[data-my=print],[data-my=propose]'))&&b.bottom>innerHeight);
    }).map(el=>[el.dataset.my,el.clientWidth,el.scrollWidth,Math.round(el.getBoundingClientRect().bottom-innerHeight)]);
  });
  if(errs.length)console.log('off',t.device,tag,errs);
  report.off+=errs.length;
  await t.snap(tag,screen);
}
async function confirm(t,cmd){
  await hit(t,cmd);
  await hit(t,'ok');
}
async function select(t,id,tag,from=null){
  if(from){await hit(t,from);await ready(t,'.my-sheet')}
  assert.equal(await t.isEnabled('[data-my=commit]'),false);
  await slot(t,'select',id);
  assert.equal(await t.locator('[data-my=select][aria-pressed=true]').count(),1);
  if(tag)await sample(t,tag);
  await hit(t,'commit');
  report.choices++;
}
async function secrets(ts,active=true){
  const views=await ts.all(t=>game(t));
  for(const v of views){
    const p=mine(v);
    const active=v.phase!=='ended';
    if(active){
      if(v.game==='undercover'){
        assert.equal(v.players.filter(q=>'word' in q).length,1);
        assert(v.players.every(q=>!q.alive||!('role'in q)));
        assert(!('pair'in v));
      }else assert.equal(v.players.filter(q=>'role'in q).length,1);
      if(v.game==='werewolf'){
        assert.equal('checks'in v,p.role==='预言家');
        assert.equal('witch'in v,p.role==='女巫');
        assert.equal('pack'in v,p.role==='狼人'&&v.phase==='night_wolf');
      }
      assert(!('winner_key'in v));
    }
    assert(!('votes'in v));
    for(const a of v.ballots||[])assert(!('voters'in a||'votes'in a));
    if(v.avalon){
      assert(!('quest_votes'in v.avalon||'votes'in v.avalon));
      for(const d of v.avalon.decisions)assert.deepEqual(Object.keys(d).sort(),['approved','captain','crew','quest','yes']);
      if(v.phase==='vote')assert.equal(v.avalon.decisions.length,v.avalon.quest_results.length+v.avalon.reject_count+
        v.avalon.decisions.filter(d=>!d.approved&&d.quest<=v.avalon.quest_idx).length);
    }
    report.views++;
  }
  return views.map(mine);
}
async function build(b,key,n,opts={}){
  const ts=await table(b,key,['desktop','phone','small','side','narrow','tablet','phone','desktop','side','tablet'].slice(0,n),{2:{reduce:true}});
  const {sides,p,q,until}=ts;
  await sides[2].setViewportSize({width:320,height:568});
  if(n>4)await sides[4].setViewportSize({width:568,height:320});
  ts.ids=(await game(p)).players.map(p=>p.id);
  for(const [k,v] of Object.entries(opts)){
    if(key==='avalon'){
      await p.hit('#avSet_'+k);
      await until(([k,v])=>Hub.getState().game.classic.avalon.settings[k]===v,[k,v]);
    }else{
      await p.hit('[data-preset='+k+'][data-option='+v+']');
      await until(([k,v])=>Hub.getState().game.classic.settings[k]===v,[k,v]);
    }
  }
  await p.snap(key+'-options');
  return ts;
}
async function begin(ts,tag,explore=true){
  const {p,q,sides,all,until}=ts;
  await ts.start();await all(t=>ready(t,'.my-board'));
  const players=await secrets(ts);
  const v=await game(p);
  if(explore){
    await Promise.all(sides.slice(0,5).map(t=>sample(t,tag+'-first')));
    await hit(q,'notes');
    await q.hit('[data-tag="1"][data-seat="'+ts.ids[0]+'"]');
    await q.hit('[data-tag="0"][data-seat="'+ts.ids[0]+'"]');
    await q.hit('[data-tag="1"][data-seat="'+ts.ids[2]+'"]');
    await q.snap(tag+'-notes');
    assert.equal(await q.locator('[data-tag][aria-pressed=true]').count(),2);
    await q.evaluate(()=>window.dispatchEvent(new Event('blur')));
    assert(!await isModal(q));
    await hit(p,'notes');assert.equal(await p.locator('[data-tag][aria-pressed=true]').count(),0);
    await p.keyboard.press('Escape');assert(!await isModal(p));report.marks++;
    await hit(q,'peek');await q.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    assert(!await isModal(q));
    if(process.env.EXPIRE&&!report.expiredMs){
      const start=Date.now();
      await hit(q,'peek');
      await q.waitForSelector('.my-expiry.my-last-five',{timeout:29000});
      await q.snap(tag+'-expiring');
      await q.waitForSelector('.my-private',{state:'detached',timeout:6500});
      report.expiredMs=Date.now()-start;
      assert(report.expiredMs>=29900&&report.expiredMs<33500);
    }
    const who=ts.sides.at(-1);
    await who.reload();await who.waitForSelector('#room-bar');
    await who.until(k=>Hub.getState()?.game?.classic?.stamp===k,v.stamp);
    assert(!await isModal(who));report.reloads++;
  }
  await all(async(t,i)=>{
    const p=players[i],secret=v.game==='undercover'?p.word||'空白牌':p.role;
    const stage=await t.innerText('.my-board');
    assert(!stage.includes(secret)||!secret||v.game==='undercover');
    await hit(t,'peek');
    await ready(t,'.my-face');
    const timer=await t.locator('.my-expiry [role=timer] b').innerText();
    assert(+timer>0&&+timer<=30);
    assert.equal(await t.locator('.my-face').getAttribute('data-scene'),v.game);
    assert.equal(await t.innerText('.my-face h3'),secret);
    if(i<4&&explore)await sample(t,tag+'-peek');
    report.privateSheets++;
    await hit(t,v.game==='undercover'?'cancel':'ready');
  });
  if(v.game==='avalon')await ts.phase('propose');
  if(v.game==='werewolf')await until(()=>Hub.getState().game.classic.players.every(q=>q.ready));
  if(explore){
    await hit(q,'notes');
    assert.equal(await q.locator('[data-tag][aria-pressed=true]').count(),2);
    await hit(q,'cancel');
  }
  return players;
}
async function end(ts,tag,first=true){
  const {p,q,sides,phase}=ts;
  await phase('ended');await secrets(ts);
  const s=await game(p);
  assert(s.winner_key);assert(s.players.every(p=>p.role));
  assert.equal(await q.locator('.my-private').count(),0);
  await Promise.all(sides.slice(0,4).map(t=>sample(t,tag+'-end')));
  await hit(q,'record');await wait(245);await q.snap(tag+'-records');
  assert.equal(await q.locator('.my-event').count(),(s.avalon?.decisions||s.ballots).length);
  await q.hit('.sheet-x');
  await print(first?q:p,s.game,first?1:2,'[data-my=print]');
  report.games.push({game:s.game,players:s.players.length,key:tag,winner:s.winner_key,
    stages:s.epoch,closed:(s.avalon?.decisions||s.ballots).length});
  console.log(tag,report.games.at(-1));
}
async function avalon(b,n=5){
  const ts=await build(b,'avalon',n,n===7?{lady:true,mordred:true}:{});
  const {p,q,phase,all,sides,lookup,stop,ids,until}=ts;
  for(const mode of n===5?['miss','no']:['hit']){
    const tag='av-'+n+'-'+mode;
    const players=await begin(ts,tag,mode!=='no');
    const bad=players.filter(p=>p.alignment==='evil'),mage=players.find(p=>p.role==='梅林'),killer=players.find(p=>p.role==='刺客');
    const merlin=await game(lookup(mage.id));
    const seen=merlin.avalon.knowledge.map(k=>k.name);
    for(const p of bad)assert.equal(seen.includes(p.name),p.role!=='莫德雷德');
    let votes=0;
    while((await game(p)).phase==='propose'&&votes++<10){
      const v=await game(p),a=v.avalon;
      const lead=lookup(v.players.find(p=>p.is_leader).id);
      const team=[bad[0].id,...ids.filter(id=>id!==bad[0].id)].slice(0,a.team_size);
      await slot(lead,'team',team[0]);await slot(lead,'team',team[0]);
      for(const id of team)await slot(lead,'team',id);
      assert.equal(await lead.locator('[data-my=team][aria-pressed=true]').count(),team.length);
      if(votes===1){await sample(lead,tag+'-picked');await hit(lead,'propose');await hit(lead,'cancel');assert.equal((await game(p)).phase,'propose')}
      await confirm(lead,'propose');await phase('vote');
      const reject=mode==='no'||votes===1;
      if(votes===1)await all(t=>sample(t,tag+'-vote'));
      await secrets(ts);
      await confirm(p,'no');
      await p.until(()=>Hub.getState().game.classic.players[0].has_voted);
      assert.equal((await game(p)).avalon.decisions.length,votes-1);
      await Promise.all(sides.slice(1).map(t=>confirm(t,reject?'no':'yes')));
      await until(num=>Hub.getState().game.classic.avalon.decisions.length===num,votes);
      assert.equal((await game(p)).avalon.decisions.at(-1).approved,!reject);
      if(reject)continue;
      await phase('quest');await secrets(ts);
      const fail=mode==='hit'&&[0,2,3].includes(a.quest_idx);
      await Promise.all(team.map(async(id,j)=>{
        const t=lookup(id),bad=players.find(p=>p.id===id).alignment==='evil';
        await hit(t,'peek','.my-nav');
        assert.equal(!!await t.locator('[data-seat=fail]').count(),bad);
        await select(t,fail&&!j?'fail':'success',j===0&&fail?tag+'-quest':null);
      }));
      await until(()=>Hub.getState().game.phase!=='quest');
      const after=await game(p),result=after.avalon.quest_results.at(-1);
      assert.equal(result.fails,fail?1:0);assert.equal(result.success,!fail||a.quest_idx===3);
      if(after.phase==='lady'){
        const id=after.avalon.lady_holder,t=lookup(id);
        const whom=ids.find(i=>!after.avalon.lady_past.includes(i));
        const old=await all(async u=>(await game(u)).avalon.lady_results.length);
        await select(t,whom,tag+'-lady','lady');await phase('propose');
        await all(async(u,j)=>assert.equal((await game(u)).avalon.lady_results.length,old[j]+Number(t===u)));
      }
    }
    if(mode!=='no'){
      await phase('assassinate');
      const t=lookup(killer.id);
      await hit(t,'peek','.my-nav');
      await select(t,mode==='hit'?mage.id:players.find(p=>p.role==='忠臣').id,tag+'-final-choice');
    }
    await end(ts,tag,mode!=='no');
    assert.equal((await game(p)).winner_key,mode==='miss'?'good':'evil');
  }
  await stop();
}

async function main(b){
  const args=process.argv.slice(2);
  const want=id=>!args.length||args.includes(id);
  if(want('av'))await avalon(b,5);
  if(want('av7'))await avalon(b,7);
  if(want('uc'))await undercover(b,4);
  if(want('uc8'))await undercover(b,8);
  if(want('ww'))await werewolf(b,6);
  if(want('ww8'))await werewolf(b,8);
  console.log('PASS',report);
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(report,null,2));
}
run(main).catch(failure);

// Complete a real ballot using one independent UI per living voter. Before the
// last seat locks, both the current count and the visibility of the vote matter.
async function ballots(ts,who,tag,change=false){
  const {p,sides,lookup,until}=ts;
  const v=await game(p),alive=v.players.filter(p=>p.alive);
  const destinations=alive.map((p,i)=>typeof who==='function'?who(p,i):who===p.id?alive.find(q=>q.id!==p.id&&(!v.runoff.length||v.runoff.includes(q.id))).id:who);
  const t=lookup(alive[0].id),last=lookup(alive.at(-1).id);
  if(change){
    await hit(t,'vote');
    const opts=await t.locator('.my-options button').evaluateAll(e=>e.map(b=>b.dataset.seat));
    assert(!opts.includes(alive[0].id));
    const alt=opts.find(k=>k!==destinations[0]);
    if(alt){
      await select(t,alt);
      await until(()=>Hub.getState().game.classic.votes_count===1);
      assert(!('my_vote'in await game(last)));
    }else await hit(t,'cancel');
  }
  await Promise.all(alive.slice(0,-1).map((p,i)=>select(lookup(p.id),destinations[i],i===0?tag:'','vote')));
  await until(n=>Hub.getState().game.classic.votes_count===n,alive.length-1);
  const hist=(await game(p)).ballots.length;
  assert(!('my_vote'in await game(last)));
  await secrets(ts);
  await select(last,destinations.at(-1),null,'vote');
  await until(epoch=>Hub.getState().game.classic.epoch!==epoch,v.epoch);
  assert.equal((await game(p)).ballots.length,hist+1);
}
async function describe(ts,tag,all=true){
  const {p,lookup,until,phase}=ts;
  await phase('describe');
  let count=0;
  while((await game(p)).phase==='describe'){
    const v=await game(p);
    const t=lookup(v.speaker);
    if(!all&&count===2){await confirm(p,'to_vote');break}
    assert.equal(v.spoken,count);
    const word=mine(await game(t)).word;
    const message='一般会跟朋友一起去，印象最深的是第'+(1+count)+'次。';
    if(word&&!count){
      await t.fill('#cl-clue',word);
      await hit(t,'next');
      await t.until(()=>document.querySelector('#toast').textContent.includes('原词'));
      assert.equal((await game(p)).epoch,v.epoch);
      assert.equal(await t.inputValue('#cl-clue'),word);
    }
    await t.fill('#cl-clue',message);
    if(count===1)await sample(t,tag+'-speaking');
    if(t.phone)await hit(t,'next');else await t.press('#cl-clue','Enter');
    await until(e=>Hub.getState().game.classic.epoch>e,v.epoch);
    assert.equal((await game(p)).clues.at(-1).text,message);
    count++;
  }
  await phase('vote');
  await secrets(ts);
  const v=await game(p);assert.equal(v.clues.length,count);
}
async function undercover(b,n){
  const ts=await build(b,'undercover',n,n===8?{pack:'places',blank:'on',tie:'revote'}:{pack:'food'});
  const {p,q,lookup,phase,stop,ids}=ts;
  for(const mode of n===8?['right','wrong']:['civil','spy']){
    const tag='uc-'+n+'-'+mode;
    const players=await begin(ts,tag,['right','civil'].includes(mode));
    const words=players.map(p=>p.word);
    const common=words.find(w=>words.filter(u=>u===w).length>=3);
    const spies=players.filter(p=>p.word!==common);
    const civ=players.filter(p=>p.word===common);
    const blank=spies.find(p=>!p.word);
    if(n===8){assert(blank);assert.notEqual((await game(p)).speaker,blank.id)}
    await describe(ts,tag);
    await sample(q,tag+'-vote');
    if(mode==='civil'){
      await ballots(ts,(p,i)=>ids[(i+1)%n],tag+'-tie',true);
      await phase('describe');
      assert.equal((await game(p)).last_ballot.tied,true);
      await hit(q,'record');assert.equal(await q.locator('.my-clues p').count(),n);
      await q.hit('.sheet-x');await describe(ts,tag+'-2',false);
    }
    if(mode==='spy'){
      for(let i=0;i<2;i++){
        await ballots(ts,civ[i].id,tag+'-v'+i);
        if(i===0){await phase('describe');await describe(ts,tag+'-2')}
      }
    }else if(n===8){
      const a=blank.id,d=civ[0].id;
      const rest=ids.filter(id=>id!==a&&id!==d);
      await ballots(ts,p=>p.id===d?a:p.id===a?d:rest.indexOf(p.id)%2?d:a,tag+'-tie',true);
      const v=await game(p);
      assert.deepEqual(new Set(v.runoff),new Set([a,d]));
      assert.equal(v.clues.length,n);
      await sample(q,tag+'-revote');
      await ballots(ts,a,tag+'-choose');
      await phase('last_guess');
      await secrets(ts);
      const t=lookup(a);
      await sample(t,tag+'-blank');
      await t.fill('#my-answer',mode==='right'?common:'白云');
      await confirm(t,'guess');
      if(mode==='wrong'){
        await describe(ts,tag+'-3');
        await ballots(ts,spies.find(p=>p.word).id,tag+'-v3');
      }
    }else await ballots(ts,spies[0].id,tag+'-choose');
    await end(ts,tag,['right','civil'].includes(mode));
    assert.equal((await game(p)).winner_key,['right','spy'].includes(mode)?'spy':'civilian');
  }
  await stop();
}


async function werewolf(b,n){
  const ts=await build(b,'werewolf',n,n===8?{tie:'revote'}:{});
  const {p,q,lookup,phase,stop,ids,until,sides}=ts;
  for(const mode of n===6?['save','pack']:['hunter','tied']){
    const tag='ww-'+n+'-'+mode;
    const players=await begin(ts,tag,true);
    const group=name=>players.filter(p=>p.role===name).map(p=>p.id);
    const [a,d]=group('狼人'),[x,y]=group('平民'),[guard]=group('守卫'),[seer]=group('预言家'),[witch]=group('女巫'),[hunter]=group('猎人');
    const look=async(pid,id,tag,cb=null)=>{
      const t=lookup(pid);
      await hit(t,'peek');
      await ready(t,'.my-choices');
      if(cb)await cb(t);
      await select(t,id,tag);
      assert(!(await isModal(t)));
    };
    async function night(k,protect,target,drug,check){
      if(guard){
        await phase('night_guard');
        await look(guard,protect,tag+'-guard'+k,async t=>{
          if(k===2)assert.equal(await t.locator('[data-seat="'+x+'"]').count(),0);
        });
      }
      await phase('night_wolf');await secrets(ts);
      const alive=(await game(p)).players;
      const pack=group('狼人').filter(id=>alive.find(p=>p.id===id).alive);
      const t=lookup(pack[0]);
      await look(pack[0],target,tag+'-pack'+k,async t=>{
        for(const id of [a,d])assert.equal(await t.locator('[data-seat="'+id+'"]').count(),0);
      });
      if(pack.length===2){
        const mate=lookup(d);
        await mate.until(([wolf,pid])=>Hub.getState().game.classic.pack[wolf]===pid,[a,target]);
        await look(d,target,tag+'-mate'+k,async t=>{
          assert((await t.innerText('.my-pack')).includes(players.find(p=>p.id===target).name));
        });
      }
      await phase('night_witch');await secrets(ts);
      assert.equal((await game(lookup(witch))).witch.tonight_target,players.find(p=>p.id===target).name);
      await look(witch,drug,tag+'-witch'+k);
      await phase('night_seer');
      await look(seer,check,tag+'-seer'+k);
      await until(()=>Hub.getState().game.phase!=='night_seer');
      assert.equal((await game(lookup(seer))).checks.at(-1).is_wolf,[a,d].includes(check));
    }
    await hit(p,'begin');
    if(mode==='save'){
      await night(1,null,x,'save',a);await phase('day_vote');
      assert.deepEqual((await game(q)).dawn,[]);
      await hit(lookup(seer),'peek');await wait(240);await lookup(seer).snap(tag+'-checks');await hit(lookup(seer),'cancel');
      await ballots(ts,a,tag+'-vote',true);
      await night(2,null,x,d,d);
    }else if(mode==='pack'){
      await night(1,null,y,'pass',x);
      await phase('day_vote');
      await sample(q,tag+'-day');
      await ballots(ts,x,tag+'-vote');
    }else if(mode==='hunter'){
      await night(1,x,hunter,'pass',a);
      await phase('hunter');
      await select(lookup(hunter),a,tag+'-shot','hunter');
      await phase('day_vote');
      assert.equal((await game(p)).alive_count,6);
      await ballots(ts,d,tag+'-vote');
    }else{
      await night(1,x,x,'pass',a);
      await phase('day_vote');
      assert.deepEqual((await game(q)).dawn,[]);
      const rest=ids.filter(o=>o!==a&&o!==x);
      await ballots(ts,p=>p.id===a?x:p.id===x?a:rest.indexOf(p.id)%2?a:x,tag+'-tie',true);
      await phase('day_vote');
      const v=await game(p);
      assert.deepEqual(new Set(v.runoff),new Set([a,x]));
      await sample(sides[2],tag+'-runoff');
      await ballots(ts,a,tag+'-vote');
      await night(2,guard,y,'pass',d);
      await phase('day_vote');
      await ballots(ts,hunter,tag+'-vote2');
      await phase('hunter');
      await select(lookup(hunter),d,tag+'-shot','hunter');
    }
    await end(ts,tag,mode==='hunter'||mode==='save');
    assert.equal((await game(p)).winner_key,mode==='pack'?'pack':'village');
  }
  await stop();
}
