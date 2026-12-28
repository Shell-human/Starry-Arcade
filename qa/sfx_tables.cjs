// Run against a loopback-only copy of the game server.
process.env.HOST=process.env.HOST||'http://127.0.0.1:15929';
if(new URL(process.env.HOST).hostname!=='127.0.0.1')throw Error('Local test only');
const {chromium,sleep,assert}=require('./helpers.cjs');
const HOST=process.env.HOST, tabs=[], errors=[], shots={};
const each=fn=>Promise.all(tabs.map(fn));
const states=()=>each(p=>p.evaluate(()=>Hub.getState()));
const send=(p,action,data={})=>p.evaluate(([a,d])=>Hub.sendAction(a,d),[action,data]);
const waitAll=(predicate,arg)=>each(p=>p.waitForFunction(predicate,arg));
const take=()=>each(p=>p.evaluate(()=>{
  const trace=window.tones.splice(0),count=window.buffers.splice(0).length;
  if(trace.length!==count)throw Error('non-silent buffer count '+count+' vs '+JSON.stringify(trace));
  return trace;
}));
let game;
async function participant(browser){
  const idx=tabs.length,mobile=idx%2===1;
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1340,height:920},isMobile:mobile,hasTouch:mobile});
  await p.route('**/*',r=>new URL(r.request().url()).origin===HOST?r.continue():r.abort());
  await p.addInitScript(()=>{
    window.contexts=[];
    window.buffers=[];
    const activate=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      const result=activate.apply(this,args);
      if(this.buffer?.length>1&&this.buffer.getChannelData(0).some(n=>Math.abs(n)>.0001))
        window.buffers.push(this.buffer.length);
      return result;
    };
    window.WebSocket=class extends WebSocket{
      constructor(...args){super(...args);window.testSocket=this}
    };
    window.AudioContext=class extends AudioContext{
      constructor(...args){super(...args);window.contexts.push(this)}
    };
  });
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('websocket',ws=>ws.on('framereceived',m=>{
    const reply=JSON.parse(m.payload);
    if(reply.type==='error')errors.push(reply.message);
  }));
  p.act=s=>mobile?p.tap(s):p.click(s);
  await p.goto(HOST);
  await p.fill('#home-name','试音'+idx);
  await p.evaluate(()=>{
    const play=HallSound.play;
    window.tones=[];
    HallSound.play=type=>{window.tones.push(type);return play(type)};
  });
  if(idx===0)await p.act('[data-game="uno"]');
  else {
    await p.fill('#home-code',await tabs[0].evaluate(()=>Hub.getState().code));
    await p.act('.join-bar button');
  }
  tabs.push(p);
  await waitAll(n=>Hub.getState()?.players.length===n&&document.querySelector('.lobby-hero'),tabs.length);
  assert(await p.evaluate(()=>navigator.userActivation.hasBeenActive));
}
async function expect(cue,label){
  await sleep(120);
  const traces=await take();
  const allowed=Array.isArray(cue)?cue:[cue];
  for(const trace of traces) {
    assert(trace.length===(cue?1:0)&&(!cue||allowed.includes(trace[0])),game+' '+label+' wanted '+cue+' got '+JSON.stringify(traces));
    assert.deepEqual(trace,traces[0],game+' '+label+' peers heard different cues');
  }
  shots[game].push(label+'='+(traces[0][0]||'silent'));
  assert.deepEqual(errors,[]);
}
async function begin(b,key,n,cue){
  game=key;shots[key]=[];
  if(!tabs.length)await participant(b);
  if(key!=='uno')await send(tabs[0],'switch_game',{game_id:key});
  await waitAll(k=>Hub.getState()?.game_id===k&&Hub.getState().game.phase==='lobby'&&document.querySelector('.lobby-hero'),key);
  while(tabs.length<n)await participant(b);
  await take();
  await tabs[0].act('.launch-btn');
  await waitAll(()=>{const s=Hub.getState(),g=s.game;return g.phase!=='lobby'&&(['uno','blackjack','poker'].includes(s.game_id)||g.desk)});
  await expect(cue||'start','start');
}
// Force rare public states on a clone of the client view. No synthetic
// action is sent to the server. Each state is also repainted to test dedup.
async function fixture(name,cue){
  await each(p=>p.evaluate(name=>{
    const s=structuredClone(Hub.getState()),g=s.game,v=g.desk;
    const r=GameRenderers[s.game_id],el=document.getElementById('game-stage');
    if(v)g.serial++;
    if(name==='reverse'){
      g.direction*=-1;
      g.top={id:'reverse-test',v:'rev',c:'R'};
    } else if(name==='bomb'){
      const cards=[...'SHCD'].map((suit,i)=>({suit,id:400+i,rank:5}));
      v.lastPlay={seat:v.turn,cards,pattern:{kind:'bomb',main:5,size:4,len:1}};
      v.played?.push(...cards);
    } else if(name==='claim pending'){
      // No public change to river, melds, wall or winnings.
      g.key='changed';
    } else if(name==='pung'){
      const tile={rank:5,suit:'wan',id:16};
      v.players[0].melds.push({type:'pung',tiles:[tile,tile,tile]});
    } else if(name==='win before round end'){
      v.players[0].won={selfDrawn:true,score:{fanCharged:1}};
      v.players[0].hand=[];
    } else throw Error('unknown fixture');
    r.render(el,s,s.you===s.host_id);
    r.render(el,structuredClone(s),s.you===s.host_id);
    r.onReconnect();
    const live=Hub.getState();
    r.render(el,live,live.you===live.host_id);
  },name));
  await expect(cue,'fixture:'+name);
}
async function localSelect(selector){
  await tabs[1].act(selector);
  await sleep(120);
  const traces=await take();
  traces.forEach((trace,i)=>assert.deepEqual(trace,i===1?['select']:[]));
  shots[game].push('touch selection=local only');
}
async function quiet(){
  await each(p=>p.evaluate(()=>{
    const s=Hub.getState(),r=GameRenderers[s.game_id],el=document.getElementById('game-stage');
    const render=state=>r.render(el,state,state.you===state.host_id);
    render(structuredClone(s));
    const transient=structuredClone(s);
    transient.players[0].connected=false;
    if(transient.game.desk)transient.game.auto=!transient.game.auto;
    render(transient);
    render(s);
    r.onReconnect();
    render(structuredClone(s));
    render(s);
    r.cleanup();
    render(s);
  }));
  await expect(null,'repaint+presence+auto+reconnect+first sync');
  console.log(game, tabs.length+' clients',shots[game].join(' '));
}
async function desk(action,data,cue){
  const rooms=await states(),idx=rooms.findIndex(s=>s.game.desk.active);
  assert(idx>=0,game+' active seat');
  const g=rooms[idx].game,v=g.desk;
  if(action==='advice')({type:action,...data}=v.advice);
  if(typeof data==='function')data=data(v);
  await send(tabs[idx],action,{...data,key:g.key});
  await waitAll(i=>Hub.getState().game.serial>i,g.serial);
  await expect(cue,action);
}
async function run(b){
  await begin(b,'uno',2,'deal');
  let rooms=await states(),actor=rooms.findIndex(s=>s.game.cur_pid===s.you);
  await tabs[actor].act('[data-u="draw"]:not(:disabled)');
  await waitAll(n=>Hub.getState().game.deck_count<n,rooms[0].game.deck_count);
  await expect('draw','draw');
  rooms=await states();actor=rooms.findIndex(s=>s.game.cur_pid===s.you);
  if(rooms[actor].game.drawn_card_id){
    await send(tabs[actor],'pass');
    await waitAll(id=>Hub.getState().game.cur_pid!==id,rooms[actor].you);
    await expect('check','pass');
  }
  rooms=await states();actor=rooms.findIndex(s=>s.game.cur_pid===s.you);
  const u=rooms[actor].game;
  if(u.playable_ids.length){
    const card=u.hand.find(c=>u.playable_ids.includes(c.id));
    await send(tabs[actor],'play',{card_id:card.id,color:'R'});
    await waitAll(id=>Hub.getState().game.top.id===id,card.id);
    await expect(['card','draw','flip','magic','fold','turn'],'play');
  }
  await fixture('reverse','flip');
  await quiet();

  await begin(b,'poker',2,'deal');
  for(const [action,cue] of [['call','chips'],['check','flip'],['check','check'],['allin','allin'],['fold','fold'],['rebuy','chips'],['next_hand','deal']]){
    rooms=await states();
    const pk=rooms[0].game.classic.poker;
    actor=action==='next_hand'?0:action==='rebuy'?1:rooms.findIndex(s=>s.you===pk.turn);
    if(action==='allin')await send(tabs[actor],action);
    else await tabs[actor].act('[data-hp="'+action+'"]');
    if(action==='rebuy')await waitAll(n=>Hub.getState().game.classic.players[1].chips>n,rooms[0].game.classic.players[1].chips);
    else await waitAll(([id,street])=>{const t=Hub.getState().game.classic.poker;return t.turn!==id||t.street!==street},[pk.turn,pk.street]);
    await expect(cue,action);
  }
  await quiet();

  await begin(b,'blackjack',2,null);
  await tabs[0].act('.chip-50');
  await waitAll(()=>Hub.getState().game.players[0].bet===50);
  await expect('chips','bet');
  await tabs[1].act('.chip-50');
  await waitAll(()=>Hub.getState().game.dealer.length>=2);
  const blackjack=(await states())[0].game;
  if(blackjack.phase==='ended'){
    for(const t of await take())assert(t.length===1&&['end','win'].includes(t[0]));
  } else await expect('deal','last bet');
  if(blackjack.players.filter(p=>p.status==='playing').length>1){
    actor=(await states()).findIndex(s=>s.you===blackjack.cur_pid);
    await tabs[actor].act('.table-ctrl .gold');
    await waitAll(id=>Hub.getState().game.cur_pid!==id,blackjack.cur_pid);
    await expect('check','stand');
  }
  await quiet();

  await begin(b,'chess',2,null);
  for(const [from,to,cue] of [[12,28,'wood'],[51,35,'wood'],[28,35,'capture'],[59,35,'capture']])
    await desk('move',{from,to},cue);
  // Real WS reconnect. White plays a move while black is disconnected.
  rooms=await states();
  const white=rooms.findIndex(s=>s.game.desk.active),black=1-white;
  await tabs[black].evaluate(()=>window.testSocket.close());
  await tabs[white].waitForFunction(()=>Hub.getState().players.some(p=>!p.connected));
  await send(tabs[white],'move',{from:1,to:18,key:rooms[white].game.key});
  await waitAll(()=>Hub.getState().players.every(p=>p.connected)&&Hub.getState().game.desk.moves.length===5);
  const restart=await take();
  assert.deepEqual(restart[white],['wood']);
  assert.deepEqual(restart[black],[]);
  shots[game].push('real reconnect=silent');
  await desk('move',{from:35,to:36},'turn');
  await quiet();
  await begin(b,'magic',2,null);
  await desk('cast',{spell:8},['magic','bad']);
  if((await states())[0].game.desk.castThisTurn)await desk('stop',{},['draw','check']);
  await desk('cast',{spell:7},['magic','bad']);
  await quiet();

  await begin(b,'gems',2,null);
  await desk('take',{gems:['blue','green','red']},'gem');
  await desk('reserve',{level:1},'draw');
  await quiet();

  await begin(b,'island',2,null);
  for(let i=0;i<8;i++)await desk('advice',{},'wood');
  await desk('roll',{},'dice');
  await quiet();

  await begin(b,'doudizhu',3,'deal');
  await localSelect('.ld-hand [data-index="0"]');
  await desk('bid',{score:0},'check');
  await desk('bid',{score:1},'turn');
  await desk('bid',{score:3},'flip');
  await desk('play',v=>({cards:[v.hand[0].id]}),'card');
  await desk('pass',{},'check');
  await fixture('bomb','bomb');
  await quiet();

  await begin(b,'guandan',4,'deal');
  await localSelect('#ds-hand .ds-pick');
  await desk('play',v=>({cards:[v.hand[0].id]}),'card');
  await desk('pass',{},'check');
  await fixture('bomb','bomb');
  await quiet();

  await begin(b,'mahjong',4,'tile');
  for(let i=0;i<4;i++)await desk('advice',{},i===3?'tile':null);
  for(let i=0;i<4;i++)await desk('advice',{},i===3?'turn':null);
  await desk('discard',v=>({tile:v.legal.discard[0]}),'tile');
  await fixture('claim pending',null);
  await fixture('pung','capture');
  await fixture('win before round end','clear');
  await quiet();
  await sleep(120);
  const contexts=await each(p=>p.evaluate(()=>contexts.map(c=>c.state)));
  console.log('AudioContext states',contexts);
  assert(contexts.every(cs=>cs.includes('running')));
  assert.deepEqual(errors,[]);
  console.log('PASS',Object.keys(shots).length,'games',Object.values(shots).flat().length,'checks');
}
(async()=>{
  const b=await chromium.launch({channel:'chrome',args:['--disable-background-networking']});
  try {await run(b)} catch(e){console.error(game,errors);throw e}
  finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
