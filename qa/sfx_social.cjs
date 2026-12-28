// Run against a loopback-only copy of the game server.
process.env.HOST=process.env.HOST||'http://127.0.0.1:15929';
if(new URL(process.env.HOST).hostname!=='127.0.0.1')throw Error('Local test only');
const {chromium,assert,sleep}=require('./helpers.cjs');
const fs=require('node:fs');
const output=process.env.OUT||'qa-results';fs.mkdirSync(output,{recursive:true});
const rooms=[], ids=[], records={errors:[],games:{}};
let browser,game;
async function page(phone){
 const p=await browser.newPage({viewport:phone?{width:375,height:812}:{width:1340,height:830},isMobile:phone,hasTouch:phone});
 p.phone=phone;
 await p.route('**/*',r=>new URL(r.request().url()).origin===process.env.HOST?r.continue():r.abort());
 p.setDefaultTimeout(5400);
 p.on('pageerror',e=>{console.error(e);records.errors.push(e.message)});
 p.on('websocket',ws=>ws.on('framereceived',evt=>{const m=JSON.parse(evt.payload);if(m.type==='error'){console.error(m.message);records.errors.push(m.message)}}));
 await p.goto(process.env.HOST);
 await p.waitForSelector('#home-name');
 await p.evaluate(()=>{
   window.cues=[];const real=Hub.sfx;
   Hub.sfx=function(sound){window.cues.push(sound);return real.apply(this,arguments)};
 });
 return p;
}
const all=fn=>Promise.all(rooms.map(fn));
const both=fn=>Promise.all(rooms.slice(0,2).map(fn));
const st=i=>rooms[i].evaluate(()=>Hub.getState());
const g=async(i=0)=>(await st(i)).game;
const act=(i,action,data={})=>rooms[i].evaluate(([a,d])=>Hub.sendAction(a,d),[action,data]);
const phase=(ph)=>all(p=>p.waitForFunction(ph=>Hub.getState()?.game?.phase===ph,ph));
const sync=async(fn,arg)=>all(p=>p.waitForFunction(fn,arg));
const reset=()=>all(p=>p.evaluate(()=>{cues=[]}));
const logs=()=>all(p=>p.evaluate(()=>cues));
const touch=(p,sel)=>p[p.phone?'tap':'click'](sel);
const seat=id=>ids.indexOf(id);
async function open(){
 let code;
 for(let i=0;i<6;i++){
  const p=await page(i%2===1);rooms.push(p);
  await p.fill('#home-name','测试'+String(i));
  if(i){
   await p.fill('#home-code',code);await touch(p,'.join-bar button')
  }else await touch(p,'[data-game=werewolf]');
  await p.waitForSelector('.lobby-hero');let state=await st(i);
  ids.push(state.you);code=state.code;
 }
 await sync(()=>Hub.getState().players.length===6);
}
async function start(id,options={}){
 game=id;
 if(id!=='werewolf'){
  await act(0,'switch_game',{game_id:id,options});
  await sync(id=>Hub.getState().game_id===id&&Hub.getState().game.phase==='lobby',id)
 }
 await act(0,'start_game');
 await sync(()=>Hub.getState().game.phase!=='lobby');
 await reset();
}
async function check(expected,label=game){
 await sleep(60);
 const heard=await logs();
 records.games[label]=heard;
 console.log(label,heard[0].join(','),heard[1].join(','));
 heard.forEach((got,i)=>assert.deepEqual(got,typeof expected==='function'?expected(i):expected,game+' seat '+i+' mismatch '+JSON.stringify(got)));
 await reset();
 // Trigger a same-state render with no extra move or new information.
 await both(p=>p.evaluate(()=>{
   const s=Hub.getState(),r=GameRenderers[s.game_id],el=document.querySelector('#game-stage');
   r.render(el,s,s.you===s.host_id);
   r.onReconnect?.();r.render(el,s,s.you===s.host_id);
 }));
 assert((await logs()).every(l=>l.length===0),'duplicate sound on repaint/reconnect');
}
async function classic(){
 await start('werewolf');
 const roles=await all(async(p,i)=>(await g(i)).classic.players.find(x=>x.is_me).role);
 await rooms[0].evaluate(()=>{GameRenderers._clToggleSecret();GameRenderers._clToggleSecret()});
 await act(0,'begin_night');await phase('night_wolf');
 for(let i=0;i<6;i++)if(roles[i]==='狼人')await act(i,'night_act',{target:ids[roles.indexOf('平民')]});
 await phase('night_witch');await act(roles.indexOf('女巫'),'night_act',{choice:'pass'});
 await phase('night_seer');await act(roles.indexOf('预言家'),'night_act',{target:ids[roles.indexOf('狼人')]});
 await phase('day_vote');await check(['night','day']);
 await start('avalon');await act(0,'force_propose');await phase('propose');
 const av=(await g()).classic;
 await act(seat(av.players.find(p=>p.is_leader).id),'propose',{team:ids.slice(0,av.avalon.team_size)});
 await phase('vote');await all((p,i)=>act(i,'vote',{approve:true}));await phase('quest');
 await Promise.all(ids.slice(0,av.avalon.team_size).map(id=>act(seat(id),'quest',{success:true})));
 await phase('propose');await check(['turn','vote','stamp','reveal']);
 await start('undercover');
 const uc=(await g()).classic;
 await act(seat(uc.speaker),'next_speaker',{round:uc.round,speaker:uc.speaker});
 await sync(id=>Hub.getState().game.classic.speaker!==id,uc.speaker);
 await act(0,'to_vote');await phase('vote');
 await all((p,i)=>act(i,'vote',{target:ids[(i+1)%6]}));await phase('describe');
 await check(['turn','vote','reveal']);
 await start('heart');await act(1,'hit',{score:0});await sync(()=>!!Hub.getState().game.classic.last_hit);
 await check(['flip']);
 await start('truth');await act(0,'spin',{round:0});await sync(()=>Hub.getState().game.classic.round===1);
 await act(0,'draw',{round:1,kind:'truth'});await sync(()=>!!Hub.getState().game.classic.card);
 await act(0,'redraw',{round:1});await check(['roll','flip','flip'],'truth-classic');
 await start('truth',{mode:'sync'});await act(0,'spin',{round:0});await sync(()=>Hub.getState().game.classic.round===1);
 await all((p,i)=>act(i,'answer',{round:1,choice:i%2}));await sync(()=>!!Hub.getState().game.classic.sync.result);
 await check(['roll','reveal']);
 await start('score');await act(0,'add',{target:ids[5],delta:7});await sync(()=>Hub.getState().game.classic.players[5].score===7);
 await act(0,'next_round');await sync(()=>Hub.getState().game.classic.round===2);await check(['score','bell']);
}
async function party(){
 await start('draw_guess');await phase('choosing');
 const drawer=seat((await g()).drawer_id),word=(await g(drawer)).word_choices[0],other=(drawer+1)%6;
 await act(drawer,'choose_word',{word});await phase('drawing');
 await touch(rooms[drawer],'#dg-cv');await touch(rooms[drawer],'#dg-cv');
 await act(other,'guess',{text:word});await sync(()=>Hub.getState().game.guessed.length>0);
 await act(0,'skip_turn');await phase('reveal');
 await check(i=>i===drawer?['bell','pencil','score','reveal']:['bell','score','reveal']);
 await start('gartic',{steps:3});
 await all((p,i)=>act(i,'submit',{step:1,content:'松树'}));await phase('draw');
 await touch(rooms[1],'#gt-cv');
 const img=await rooms[1].evaluate(()=>document.querySelector('#gt-cv').toDataURL('image/jpeg',.83));
 await all((p,i)=>act(i,'submit',{step:2,content:img}));await phase('guess');
 await all((p,i)=>act(i,'submit',{step:3,content:'杨树'}));await phase('showcase');
 await act(0,'next_reveal');await sync(()=>Hub.getState().game.show_items.length===2);
 await check(i=>i===1?['turn','pencil','turn','reveal','flip']:['turn','turn','reveal','flip']);
 await start('codenames');
 const cn=await g(),lead=seat(cn.spymasters[cn.turn_team]),mate=cn.players.findIndex(p=>p.team===cn.turn_team&&!p.is_spy);
 const idx=(await g(lead)).cards.findIndex(c=>c.role===cn.turn_team);
 await act(lead,'give_clue',{word:'水天一色',num:2});await sync(()=>Hub.getState().game.subphase==='guess');
 await act(mate,'mark',{idx});await sleep(100);
 await act(mate,'reveal',{idx});await sync(idx=>Hub.getState().game.cards[idx].revealed,idx);
 await check(['bell','flip']);
 await start('wavelength');const leadWL=seat((await g()).psychic_id),mateWL=(leadWL+1)%6;
 await act(leadWL,'give_clue',{clue:'晴空'});await phase('guess');
 for(let i=0;i<5;i++)await act(mateWL,'move_dial',{value:30+i});
 await act(mateWL,'lock_guess');await phase('reveal');const effect=(await g()).last_points?'score':'reveal';
 await act(0,'next_round');await phase('clue');await check(['bell',effect,'turn']);
 await start('bombparty',{blitz:true});
 const b=await g();await act(seat(b.cur_pid),'submit',{word:b.prompt_char+'云'});
 await sync(()=>Hub.getState().game.used_count===1);
 const turn=seat((await g()).cur_pid);
 await all(p=>p.waitForFunction(()=>!!Hub.getState().game.loss,undefined,{timeout:9500}));
 await check(i=>i===turn?['turn','timer','boom']:['stamp','boom']);
}
async function extra(){
 await start('encrypto');
 const w=seat((await g()).writer),a=await g(w),decoder=seat(a.teams[a.team].find(id=>id!==a.writer));
 const clues=['晨读朗诵','只能坐三人','别开窗'];
 await act(w,'clue_draft',{serial:a.serial,clues});await sleep(100);
 await act(w,'signal',{serial:a.serial,clues});await phase('listen');
 const params={serial:(await g()).serial,digits:a.answer};
 await act(decoder,'draft',params);await sleep(100);await act(decoder,'guess',params);
 await phase('receipt');await act(0,'next',{serial:(await g()).serial});await phase('encode');
 await check(['bell','reveal','turn']);
 await start('fibfinder',{rounds:2});let serial=(await g()).serial;
 await all((p,i)=>act(i,'lie',{text:'插图候选'+i,serial}));await phase('fibvote');
 await all(async(p,i)=>{const v=await g(i);return act(i,'vote',{choice:v.choices.findIndex(x=>!x.own),serial:v.serial})});
 await phase('receipt');await act(0,'next',{serial:(await g()).serial});await phase('quip');
 await check(['vote','reveal','card']);
}
(async()=>{
 browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=user-gesture-required']});
 try{
   if(process.argv[2]!=='tools'){
     await open();await classic();await party();await extra();
   }
   if(process.argv[2]!=='games')await tools();
   assert.deepEqual(records.errors,[]);
 }catch(e){console.error(game,e);records.errors.push(e.message);process.exitCode=1}
 finally{fs.writeFileSync(output+'/sfx_social-'+(process.argv[2]||'all')+'.json',JSON.stringify(records,null,2));await browser.close()}
})();

async function tools(){
 game='tools';
 const p=await page(true);
 await p.setViewportSize({width:320,height:700});
 await p.evaluate(()=>{
   window.nodes=0;
   for(const proto of [OscillatorNode.prototype, AudioBufferSourceNode.prototype]){
     const play=proto.start;
     proto.start=function(...args){window.nodes++;return play.apply(this,args)};
   }
 });
 await touch(p,'[data-game=tools]');
 await p.waitForSelector('#pt-dn');
 const mute='.pt-wrap .room-bar button:last-of-type';
 assert.equal(await p.locator('.pt-wrap .room-bar button').count(),2);
 const names='立春\n小满\n冬至';
 await p.fill('#pt-names',names);await p.check('#pt-norepeat');
 await p.evaluate(()=>{cues=[]});
 await touch(p,'.pt-group button:has-text("抽一个人")');
 const first=await p.locator('#pt-gout').textContent();assert(first.includes('还剩 2 人'));
 await touch(p,mute);await sleep(300);
 assert.equal(await p.evaluate(()=>localStorage.getItem('party_muted')),'1');
 assert.equal(await p.inputValue('#pt-names'),names);assert.equal(await p.locator('#pt-gout').textContent(),first);
 const start=await p.evaluate(()=>nodes);
 await touch(p,'.pt-group button:has-text("抽一个人")');
 const second=await p.locator('#pt-gout').textContent();assert(second.includes('还剩 1 人'));
 assert.equal(await p.evaluate(()=>nodes),start);
 await touch(p,mute);await sleep(300);
 assert.equal(await p.locator('#pt-gout').textContent(),second);
 assert.equal(await p.inputValue('#pt-names'),names);
 const unmuted=await p.evaluate(()=>{cues=[];return nodes});
 await touch(p,'.pt-quick button:has-text("掷骰子")');await sleep(350);
 await touch(p,'.pt-quick button:has-text("抛一下")');await sleep(350);
 await touch(p,'.pt-group button:has-text("随机分组")');await sleep(240);
 await touch(p,'.pt-group button:has-text("抽一个人")');await sleep(240);
 await touch(p,'#pt-spin-btn');
 await p.waitForFunction(()=>!document.querySelector('#pt-spin-btn').disabled);
 const result=await p.evaluate(()=>({cues,nodes,width:document.documentElement.scrollWidth,view:innerWidth}));
 assert(result.width<=result.view+1);
 assert(result.nodes>unmuted);
 for(const cue of ['dice','coin','stamp','pop','roll','bell'])assert(result.cues.includes(cue),'missing '+cue);
 records.games.tools={...result,mutedNodeDelta:0,unmutedNodeDelta:result.nodes-unmuted,bagAndNamesPreserved:true};
 console.log('tools',records.games.tools)
}
