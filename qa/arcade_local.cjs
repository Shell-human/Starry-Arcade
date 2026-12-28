'use strict';
const {run,table,seat,wait,assert,out,failure}=require('./play_local.cjs');
const {print}=require('./board_play.cjs');

async function check(predicate,why,ms=3800,poll=14){
  const end=Date.now()+ms;
  while(Date.now()<end){
    if(await predicate())return;
    await wait(poll);
  }
  throw Error('condition not reached: '+why);
}

async function feed(t,type,process=(msg)=>msg.state){
  const frames=t.stream={n:0,s:null,raw:{},events:{},stats:{},last:0,errors:[]};
  t.pid=await t.evaluate(()=>Hub.getState().you);
  t.on('console',msg=>{
    if(msg.type()==='error')frames.errors.push(msg.text().replace(/https?:\/\/\S+/g,'…').slice(0,200));
  });
  // Only process the public in-game packet we need. No requests, session
  // identifiers or general traffic are copied into the evidence.
  const parse=e=>{try{return JSON.parse(e.response.payloadData)}catch{return {}}};
  t.cd.on('Network.webSocketFrameReceived',e=>{
    const m=parse(e);
    if(m.type!==type)return;
    const s=process(m);
    if(!s)return;
    frames.s=s;frames.n++;
    frames.last=Date.now();
    for(const ev of s.events||[]){
      const k=ev.k||ev.type||ev.kind;
      frames.events[k]=(frames.events[k]||0)+1;
    }
    t.onSample?.(s,m);
  });
  t.cd.on('Network.webSocketFrameSent',e=>{
    const o=parse(e);
    if(o.type!=='raw'||typeof o.data?.type!=='string')return;
    const k=o.data.type;
    frames.raw[k]=(frames.raw[k]||0)+1;
    t.onCommand?.(o.data);
  });
  t.solve=(fn,label,ms)=>check(()=>frames.s&&fn(frames.s),label,ms);
  await t.cd.send('Network.enable');
  return frames;
}

async function playReview(t,label='replay'){
  const slider=t.locator('.ax-replay input');
  await slider.waitFor();
  const max=Number(await slider.getAttribute('max'));
  assert(max>300&&max<=8200);
  await t.hit('[data-rate]');
  await t.hit('[data-play]');
  await wait(215);
  assert(+await slider.inputValue()<max-40);
  await t.hit('[data-play]');
  const previous=await slider.inputValue();
  await wait(145);assert.equal(await slider.inputValue(),previous);
  await t.at(await t.pos(slider,.69,.5));
  await wait(130);
  const v=+await slider.inputValue();
  assert(v>max*.48&&v<max*.96);
  await t.snap(label,true);
  await t.hit('[data-rate]');await t.hit('[data-play]');
  await check(async()=>(+await slider.inputValue()>=max-1),'return to final board',4700,70);
}
async function fits(t,selectors){
  const issues=await t.evaluate(selectors=>{
    const list=[];
    for(const sel of selectors){
      for(const e of document.querySelectorAll(sel)){
        const {x,y,width,height}=e.getBoundingClientRect();
        if(!width||!height)continue;
        if(y<-.5||x<-.5||x+width>innerWidth+1||y+height>innerHeight+1)list.push([sel,x,y,width,height]);
      }
    }
    return list;
  },selectors);
  assert.deepEqual(issues,[],t.device+' clipped '+JSON.stringify(issues));
}
async function resume(t,sel){
  await t.reload();await t.waitForSelector('#room-bar');await t.waitForSelector(sel);
  await t.until(id=>Hub.getState()?.you===id,t.pid);
}
module.exports={run,table,seat,wait,assert,out,failure,feed,playReview,fits,resume,print,check};
