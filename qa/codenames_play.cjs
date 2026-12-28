/* Public clue and turnover checks use real seats. The test director consults
   the captain's view to deterministically reach each type of ending. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {run,table,wait,assert,out,failure}=require('./play_local.cjs');
const {print}=require('./board_play.cjs');
const rounds=[],metrics={views:0,marks:0,picks:0,layout:0};
const cell=i=>'[data-cell="'+i+'"]';
const cmd=(t,key)=>t.hit('[data-cn="'+key+'"]');
async function check(t,n,tag){
  await t.snap(tag+'-'+n);
  const data=await t.evaluate(()=>{
    const nodes=[...document.querySelectorAll('.cn-grid>button,.cn-desk button.sm,#cn-n,#cn-w')].filter(c=>c.offsetWidth);
    return nodes.filter(c=>{
      const b=c.getBoundingClientRect();
      return b.bottom>innerHeight||b.top<0||!c.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
    }).map(c=>[c.dataset.cell||c.id||c.textContent.slice(0,12),Math.round(c.getBoundingClientRect().bottom-innerHeight)]);
  });
  if(data.length)console.warn('layout',t.device,tag,data);
  metrics.layout+=data.length;
}
async function match(b,n){
  const layouts=n===2?['desktop','phone']:['desktop','phone','side','small','narrow','tablet'].slice(0,n);
  const ts=await table(b,'codenames',layouts,{2:{reduce:true}});
  const {p,q,all,sides,until,phase,lookup,start,stop}=ts;
  if(n===4){
    await sides[2].setViewportSize({width:568,height:320});await sides[3].setViewportSize({width:320,height:568});
  }
  async function inspect(){
    const views=await all(t=>t.g());
    for(const g of views){
      metrics.views++;
      assert.equal(g.cards.length,g.side**2);
      if(g.phase==='playing'&&!g.is_spymaster)assert(g.cards.every(c=>c.revealed||c.role==='hidden'));
      else assert(g.cards.every(c=>c.role!=='hidden'));
      for(const c of g.cards){
        for(const id of c.mark_ids)assert.equal(g.teams[id],g.my_team);
      }
      for(const h of g.history){
        for(const i of h.picks)assert(g.cards[i].revealed);
        if(h.auto!=null)assert.equal(g.cards[h.auto].role,'blue');
      }
    }
  }
  for(let r=1;r<=(n===6?1:2);r++){
    const quick=r===2||n===6;
    if(r===2){await p.send('back_to_lobby');await phase('lobby')}
    if(quick){
      await p.hit('[data-key=quick][data-value=true]');
      await p.hit('[data-key=double_agent][data-value=true]');
      await until(()=>Hub.getState().game.options.double_agent&&Hub.getState().game.options.quick);
    }
    if(n===2&&r===2)await q.hit('#cn-lead');
    if(n===4&&r===2)await sides[2].hit('#cn-lead');
    if(n===6)await p.hit('button:has-text("随机分队")');
    await p.snap('lobby-'+n+'-'+r);
    await start();await inspect();
    const init=await p.g(),side=quick?4:5;
    assert.equal(init.side,side);
    assert.equal(init.coop,n===2);
    await all(t=>check(t,n,'start-'+r));
    const find=(g,role)=>g.cards.findIndex(c=>!c.revealed&&c.role===role);
    const advance=async step=>until(x=>Hub.getState().game.step>x,step);
    let turns=0,lastCause='';
    while((await p.g()).phase==='playing'&&turns++<32){
      const g=await p.g(),team=g.turn_team;
      assert.equal(g.subphase,'clue');
      const lead=lookup(g.spymasters[team]);
      const agent=lookup(g.players.find(y=>!y.is_spy&&y.team===team).id);
      let v=await lead.g();
      const target=find(v,team);
      if(turns===1){
        assert.equal(v.cards.filter(c=>c.role==='assassin').length,quick?2:1);
        const next=v.cards.findIndex((c,i)=>c.role===team&&i!==target);
        await lead.hit(cell(target));await lead.hit(cell(next));
        assert.equal(await lead.inputValue('#cn-n'),'2');
        assert.equal(await agent.locator('.cn-card[aria-pressed=true]').count(),0);
        assert.equal((await p.g()).step,0);
        await lead.snap('plan-'+n+'-'+r);
        await cmd(lead,'cover');
        assert.equal(await lead.locator('.cn-card.hidden').count(),side*side);
        assert.equal(await lead.locator('.cn-card[aria-pressed=true]').count(),0);
        await lead.snap('cover-'+n+'-'+r);await cmd(lead,'cover');
        assert.equal(await lead.locator('.cn-card[aria-pressed=true]').count(),2);
        await cmd(lead,'reset');
        await lead.fill('#cn-w',v.cards[target].word);
        await lead.hit('#cn-compose button');await wait(130);assert.equal((await p.g()).step,0);
        await lead.fill('#cn-w','星光作伴');
        await agent.hit(cell(target));
        await lead.until(i=>Hub.getState().game.cards[i].marks.length===1,target);
        assert.equal(await lead.inputValue('#cn-w'),'星光作伴');await inspect();
        await agent.hit(cell(target));await lead.until(i=>!Hub.getState().game.cards[i].marks.length,target);
      }
      const clue=['与夏日有关','家里的物件','适合旅行','两个字的谜底','海风和月亮','远处的声音'][turns%6];
      await lead.fill('#cn-w',clue);await lead.selectOption('#cn-n',turns===1?'2':'3');
      await lead.press('#cn-w','Enter');await advance(g.step);
      for(let j=0;j<4;j++){
        v=await lead.g();
        if(v.phase!=='playing'||v.subphase!=='guess')break;
        if(turns===1&&j===1){
          await cmd(agent,'pass');await advance(v.step);break;
        }
        let choice=team;
        if(n===4&&r===2&&turns===2)choice='assassin';
        if(n===4&&r===1&&turns===2)choice='neutral';
        if(n===6&&turns===2)choice=team==='red'?'blue':'red';
        const idx=find(v,choice);
        assert(idx>=0);
        if(turns===1&&j===0){
          await agent.hit(cell(idx));
          await cmd(agent,'mark');metrics.marks++;
          await lead.until(i=>!!Hub.getState().game.cards[i].marks.length,idx);
          await inspect();await all(t=>check(t,n,'mark-'+r));
          await agent.hit(cell(idx));await cmd(agent,'mark');
          await agent.until(i=>!Hub.getState().game.cards[i].marked,idx);
          const a=agent.locator(cell(0));await a.focus();await agent.keyboard.press('ArrowRight');
          assert.equal(await agent.evaluate(()=>document.activeElement.dataset.cell),'1');
          await agent.keyboard.press('Enter');await agent.keyboard.press('Enter');
        }
        await agent.hit(cell(idx));
        assert.equal(await agent.locator(cell(idx)).getAttribute('aria-pressed'),'true');
        assert.equal((await p.g()).step,v.step);
        if(!j)await check(agent,n,'pick-'+turns+'-'+r);
        await cmd(agent,'reveal');await advance(v.step);metrics.picks++;
        const next=await agent.g();assert(next.cards[idx].revealed&&next.cards[idx].role===choice);
        await inspect();lastCause=choice;
      }
    }
    const end=await p.g();assert.equal(end.phase,'ended');
    if(n===4&&r===2)assert.equal(lastCause,'assassin');
    if(n===2)assert.equal(end.winner.team,'red');
    await wait(480);await all(t=>t.snap('over-'+n+'-'+r));
    await cmd(q,'history');await wait(230);
    assert.equal(await q.locator('.cn-notes article').count(),end.history.length);
    await q.snap('notes-'+n+'-'+r);await q.hit('.sheet-x');
    await print(sides.at(-1),'codenames',r,'[data-cn=print]');
    rounds.push({n,r,side,steps:end.step,turns,lastCause,win:end.winner.team});
    console.log('round',rounds.at(-1));
  }
  await stop();
}
async function main(b){
  for(const n of (process.env.PLAYERS||'2,4,6').split(',').map(Number))await match(b,n);
  console.log('PASS',metrics);
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify({rounds,metrics},null,2));
}
run(main).catch(failure);
