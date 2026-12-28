// Verify the three sports adapters against loopback while input is still held.
// Like the gameplay suites, this drives the public room UI and checks wire masks.
'use strict';
const {room,wait,assert,cv,stick,a0,a1,run,check,failure,fits}=require('./sports_local.cjs');
const games=['webracing','webtennis','websoccer'];
async function probe(browser,key){
  const ts=await room(browser,key,['phone','desktop'],{}),{p,q}=ts;
  const neutral=key==='webtennis'?64:0;
  const all=[cv,stick,a0,a1,'.sp-menu','.sp-score','.sp-tip'];
  const idle=async(t,label)=>{
    await wait(510);
    const sent=t.inputs.at(-1),held=await t.locator('.sp-down').count();
    console.log(key,label,sent,held);
    await t.snap(key+'-'+label);
    assert.equal(sent,neutral,'stale control packet after '+label);
    assert.equal(held,0,'pressed state left after '+label);
    assert.equal(await t.locator(stick+' b').evaluate(e=>e.style.transform),'');
  };
  if(key==='webracing'){
    // One continuous screen touch traverses left lock, centre and right
    // lock. The centre is gas only. Releasing must cancel both controls.
    for(const [i,[x,mask]] of [[.5,16],[.35,84],[.14,20],[.5,16],[.66,88],[.91,24]].entries()){
      await p.touch(i?'Move':'Start',await p.pos(cv,x,.62));
      await check(()=>p.inputs.at(-1)===mask,'screen steer '+x+' expected '+mask);
    }
    await p.touch('End');await check(()=>p.inputs.at(-1)===0,'release direct driving');
    await q.keyboard.down('w');await q.keyboard.down('a');await q.keyboard.down('d');
    await check(()=>q.inputs.at(-1)===16,'opposite keys must centre');
    await q.keyboard.up('d');await check(()=>q.inputs.at(-1)===20,'left held');
    await q.keyboard.up('a');await q.keyboard.down('s');
    await check(()=>q.inputs.at(-1)===48,'both pedals');
    await q.keyboard.up('s');await q.keyboard.up('w');
    await check(()=>q.inputs.at(-1)===0,'keyboard release');
    console.log(key,'continuous direct touch and opposite keys passed');
  }
  await p.pads([[stick,.85,.52,1],[a1,.5,.5,2]]);
  await check(()=>p.inputs.some(v=>v&16),'held move and action');
  await p.orient('side');
  await idle(p,'rotate');
  await p.touch('End');
  await p.touch('Start',await p.pos(cv,.22,.62));
  await wait(80);await p.orient('phone');await idle(p,'back');
  await p.touch('End');
  await p.touch('Start',await p.pos(a0));
  await p.waitForSelector(a0+'.sp-down');
  await p.touch('Cancel');await idle(p,'cancel');
  await p.hold(a1);await p.waitForSelector(a1+'.sp-down');await p.hold(a1,true);
  await idle(p,'new-touch');

  await q.keyboard.down('ArrowLeft');await q.keyboard.down('Space');
  await check(()=>q.inputs.at(-1)!==neutral,'keyboard');
  await q.evaluate(()=>dispatchEvent(new Event('blur')));
  await idle(q,'blur');
  await q.keyboard.up('Space');await q.keyboard.up('ArrowLeft');
  await q.keyboard.down('ArrowRight');await check(()=>q.inputs.at(-1)!==neutral,'before guide');
  await q.hit('.room-help');await q.waitForSelector('#modal-root > *');
  await idle(q,'guide');await q.keyboard.up('ArrowRight');
  await q.keyboard.press('Escape');await q.waitForSelector('#modal-root > *',{state:'detached'});
  await q.keyboard.down('ArrowUp');await check(()=>q.inputs.at(-1)!==neutral,'resume');
  const syncs=q.synced;
  await q.evaluate(()=>{
    const saved=WebSocket.prototype.send;
    WebSocket.prototype.send=function(){
      WebSocket.prototype.send=saved;this.close(4100,'test');
    };
  });
  await q.waitForSelector('#net-state');
  await q.waitForSelector('#net-state',{state:'hidden'});
  await check(()=>q.synced>syncs,'sync after socket interruption',7000);
  await q.underway();await idle(q,'socket');await q.keyboard.up('ArrowUp');

  for(const [width,height] of [[320,568],[375,667],[568,320],[667,375],[844,390],[390,844]]){
    await p.setViewportSize({width,height});await wait(152);
    await p.snap(key+'-fit-'+width);await fits(p,all);
  }
  await ts.stop();
}
run(async b=>{
  const request=process.argv.slice(2);
  for(const key of request.length?request:games)await probe(b,key);
}).catch(failure);
