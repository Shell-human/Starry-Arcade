// Draw deterministic finishes from real local snapshots. The room returns
// to its lobby before any synthetic position is drawn or printed.
'use strict';
const {run,table,wait,assert,failure}=require('./play_local.cjs');

const jobs={
  tank:['tank',['tie','single']],
  icepop:['ice',['tie','single']],
  bomberman:['water',['tie','team']],
  artillery:['salvo',['tie','team','team-tie']]
};

function finalPosition({s,kind,leaders}){
  const key=s.game_id,g=s.game,team=kind.startsWith('team'),tie=kind.endsWith('tie');
  const ids=leaders.map(i=>s.players[i].id);
  g.phase='ended';
  g.winner={name:tie?'时间到 · 2 人并列':'本局获胜'};
  if(ids.length===1)g.winner.id=ids[0];
  if(key!=='icepop'||tie)g.winner.ids=ids;
  if(key==='tank'){
    for(const unit of g.snap.tanks)unit.kills=ids.includes(unit.id)?5:0;
    g.snap.tick=5400;
  }else if(key==='icepop'){
    for(const row of g.peers)row.score=leaders.includes(row.seat)?160:0;
    g.me.score=ids.includes(s.you)?160:0;
    g.elapsed=g.options.duration;
  }else if(key==='bomberman'){
    g.snap.mode=g.options.mode=team?'relay':'stars';
    g.winner.team=team?'coral':'';
    g.winner.name=team?'珊瑚队 守住了阵地':'2 人并列第一 · 8 分';
    for(const a of g.snap.actors){
      const won=ids.includes(a.id);
      g.teams[a.id]=a.team=team?(won?'coral':'lagoon'):'';
      a.alive=!team||won;
      a.points=!team&&won?8:0;
    }
    g.my_team=g.teams[s.you];
  }else{
    g.options.match=team?'team':'solo';
    g.winner.team=team&&!tie?'blue':null;
    g.winner.name=tie?'回合结束 · 并列第一':'海蓝队 领先获胜';
    g.winner.limit=true;
    for(const a of g.units){
      if(team)g.seats[a.id]=a.side=s.players.findIndex(p=>p.id===a.id)%2?'blue':'red';
      a.hp=ids.includes(a.id)?70:35;
    }
    g.my_team=g.seats[s.you]||null;
  }
  // One of the old leaders left. The substitute did not play this round.
  s.players[1]={...s.players[1],id:'next',name:'等下局'};
  const stage=document.querySelector('#game-stage'),api=GameRenderers[key];
  api.cleanup();
  stage.replaceChildren();
  stage.dataset.phase='ended';
  api.render(stage,s,s.host_id===s.you);
  return Array.from(stage.querySelectorAll('.ic-place'),row=>[
    row.querySelector('bdi').textContent,row.querySelector('i').textContent
  ]);
}

async function poster(p,button){
  // Read only the captions actually painted on the local export.
  await p.evaluate(()=>{
    const proto=CanvasRenderingContext2D.prototype,original=proto.fillText;
    const words=[];
    proto.fillText=function(value,...args){
      if(['本局完成','本局获胜','并列第一','本局中止','珊瑚队胜出','胜','并列'].includes(value))words.push(value);
      return original.call(this,value,...args);
    };
    window.readPoster=()=>{proto.fillText=original;return words;};
  });
  await p.hit('[data-'+button+'-print]');
  await p.waitForSelector('.print-art[src]');
  const labels=await p.evaluate(()=>window.readPoster());
  return labels;
}

run(async b=>{
  const failures=[];
  for(const key of process.argv.length>2?process.argv.slice(2):Object.keys(jobs)){
    const [button,cases]=jobs[key];
    const profiles=cases.includes('team')?['desktop','small','narrow','phone']:['desktop','small','phone'];
    const {p,sides,all,start,phase,stop}=await table(b,key,profiles);
    await start();
    const states=await all(t=>t.state());
    const names=states[0].players.map(t=>t.name),last=names.length-1;
    await p.send('back_to_lobby');
    await phase('lobby');
    for(const kind of cases){
      const tie=kind.endsWith('tie');
      const leaders=kind==='single'?[last]:kind==='team-tie'?[0,1,2,3]:[1,last];
      for(const i of [0,last]){
        const t=sides[i];
        const rows=await t.evaluate(finalPosition,{s:states[i],leaders,kind});
        if(key==='icepop'){
          const marked=rows.filter(row=>row[1]==='★');
          assert.deepEqual(marked,leaders.map(i=>[names[i],'★']));
          assert.equal(rows.at(-1)[1],'3');
          if(tie)await t.snap(key+'-ranks');
        }
        const actual=await poster(t,button);
        let label=key==='icepop'?null:'本局完成';
        if(key==='bomberman'&&kind==='team')label='珊瑚队胜出';
        if(leaders.includes(i))label=tie?'并列第一':'本局获胜';
        const expected=label?[label]:[];
        if(key==='bomberman')expected.unshift(...leaders.map(()=>tie?'并列':'胜'));
        if(JSON.stringify(actual)!==JSON.stringify(expected))
          failures.push({key,kind,device:t.device,expected,actual});
        await wait(200);
        await t.snap(key+'-'+kind+'-poster');
        await t.keyboard.press('Escape');
        await t.waitForSelector('.print-panel',{state:'detached'});
      }
    }
    console.log(key,cases.join(', '),'desktop and touch posters');
    await stop();
  }
  assert.deepEqual(failures,[]);
}).catch(failure);
