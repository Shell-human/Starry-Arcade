'use strict';
// Inspect the real sound sources produced by matches. No speakers or audio capture required.
const {run,table,wait,assert,failure}=require('./play_local.cjs');
async function play(b){
  for(const key of process.argv.slice(2).length?process.argv.slice(2):['pitparty']){
    const ts=await table(b,key,['phone']),{p}=ts;
    await p.evaluate(()=>{
      window.motors=[];
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...a){
        if(this.loop){
          const o={node:this,ended:false,stopped:0};
          motors.push(o);
          this.addEventListener('ended',()=>o.ended=true);
          const stop=this.stop;
          this.stop=function(...z){o.stopped++;stop.apply(this,z)};
        }
        return start.apply(this,a);
      }
    });
    await ts.start();
    await p.keyboard.down('w');
    await p.until(()=>motors.length>0,null,15000);
    // Sample after rolling away, while still on the starting straight.
    await p.until(()=>motors[0].node.playbackRate.value>1.18,null,3500);
    await p.keyboard.up('w');
    const info=await p.evaluate(()=>{
      const src=motors[0].node;
      let total=0,peak=0;
      const buffer=src.buffer.getChannelData(0);
      for(const v of buffer){total+=v*v;peak=Math.max(Math.abs(v),peak)}
      RoomUI.preferences();
      return {total,peak,rate:src.playbackRate.value,count:motors.length};
    });
    assert(info.total>10&&info.peak<1&&info.rate>1&&info.count===1);
    await p.hit('#hall-engine');await p.until(()=>!HallSound.road&&motors.every(o=>o.ended));
    await wait(350);assert.equal(await p.evaluate(()=>motors.length),1);
    await p.hit('#hall-engine');await p.hit('.sheet-x');
    await p.until(()=>motors.length===2&&HallSound.road);
    await p.evaluate(()=>RoomUI.preferences());
    await p.hit('.sound-prefs button');await p.until(()=>HallSound.muted&&motors.every(o=>o.ended));
    await wait(400);assert.equal(await p.evaluate(()=>motors.length),2);
    await p.hit('.sound-prefs button');await p.hit('.sheet-x');
    await p.until(()=>!HallSound.muted&&motors.length===3);
    await p.send('back_to_lobby');await ts.phase('lobby');
    await p.until(()=>motors.every(o=>o.ended&&o.stopped===1));
    await wait(700);assert.equal(await p.evaluate(()=>motors.length),3);
    console.log('engine',key,info,'mute/off/restart/dispose ok');await ts.stop();
  }
}
run(play,{args:['--disable-webgl']}).catch(failure);
