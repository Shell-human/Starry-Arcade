/* One output per page. Unlock only from a real browser interaction. */
window.HallSound = (() => {
  'use strict';
  const bank=window.HallSoundBank;
  const key='party_muted';
  const levelKey='hall_volume';
  const roadKey='hall_engine';
  let road=true, motor=null;
  try{road=localStorage.getItem(roadKey)!=='0'}catch{}
  let volume=.79;
  const cache=new Map(),active=new Set(),last=new Map();
  const cooldown={move:48,select:48,click:52,boom:128,shoot:82,skid:180,boost:175,ricochet:94,
    bubble:66,turn:220,bell:260,score:120,win:520,end:400,start:300,die:180,roll:180,deal:190};
  const varied=new Set(['stoneDark','stoneLight','wood','tile','chips','kick','racket','bounce','cue',
    'draw','card','pop','bubble','impact','shoot','boom','pencil','ricochet','click','drop','select']);
  let ctx=null,master=null,muted=false,serial=0,lastGesture=-Infinity;
  try{muted=localStorage.getItem(key)==='1'}catch{}
  try{
    const saved=Number(localStorage.getItem(levelKey));
    if(saved>=1&&saved<=100)volume=saved/100;
  }catch{}
  function unlock(){
    if(muted||document.hidden||!bank)return;
    lastGesture=performance.now();
    try {
      let prime=false;
      if(!ctx||ctx.state==='closed'){
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio)return;
        const audio=new Audio();
        const bus=audio.createGain(),limit=audio.createDynamicsCompressor();
        bus.gain.value=volume;
        limit.threshold.value=-10;limit.knee.value=5;limit.ratio.value=7;
        limit.attack.value=.002;limit.release.value=.083;
        bus.connect(limit);limit.connect(audio.destination);
        ctx=audio;master=bus;prime=true;
      }
      if(ctx.state!=='running'){
        const promise=ctx.resume();
        if(promise)promise.catch(()=>{});
        prime=true;
      }
      if(prime){
        // A single silent frame also primes the output on touch-only WebKit.
        const src=ctx.createBufferSource();
        src.buffer=ctx.createBuffer(1,1,ctx.sampleRate);
        src.connect(master);src.onended=()=>src.disconnect();src.start();
      }
    }catch{
      // A blocked audio device must never block a move. Retry on the next tap.
      if(!master)ctx=null;
    }
  }
  function buffer(id){
    if(cache.has(id))return cache.get(id);
    const pcm=bank.render(id);
    if(!pcm)return null;
    const b=ctx.createBuffer(1,pcm.length,bank.rate);
    b.getChannelData(0).set(pcm);
    cache.set(id,b);
    return b;
  }
  function play(id){
    if(!ctx||muted||document.hidden||!master)return;
    const now=performance.now();
    if(ctx.state!=='running'){
      // Never enqueue a backlog of network events during device interruptions.
      if((ctx.state==='suspended'||ctx.state==='interrupted') && now-lastGesture<135){
        const session=serial;
        const current=ctx;
        try{
          Promise.resolve(current.resume()).then(()=>{
            if(ctx===current&&current.state==='running'&&serial===session&&performance.now()-now<145)play(id);
          }).catch(()=>{});
        }catch{}
      }
      return;
    }
    const gap=cooldown[id]||40;
    if(now-(last.get(id)??-Infinity)<gap)return;
    const important=id==='win'||id==='end'||id==='enable';
    if(active.size>=(important?10:8))return;
    try{
      const b=buffer(id);
      if(!b)return;
      const src=ctx.createBufferSource();
      src.buffer=b;
      if(varied.has(id))src.playbackRate.value=.976+Math.random()*.048;
      src.connect(master);
      src.onended=()=>{active.delete(src);src.disconnect()};
      // Let the final move land before the result. Mute cancels scheduled
      // sources through the same path as an effect already playing.
      const offset=(id==='win'||id==='end') ? .16 : 0;
      src.start(ctx.currentTime+offset);
      active.add(src);
      last.set(id,now);
    }catch{
      // Rendering a frame is independent of whether audio hardware is present.
    }
  }
  function stopMotor(){
    const a=motor;motor=null;
    if(!a)return;
    clearTimeout(a.timer);
    try{
      const t=a.source.context.currentTime;
      a.gain.gain.cancelScheduledValues(t);
      a.gain.gain.setTargetAtTime(0,t,.012);
      a.source.stop(t+.07);
    }catch{}
  }
  function setEngine(enabled,persist=true){
    road=!!enabled;
    if(!road)stopMotor();
    if(persist)try{localStorage.setItem(roadKey,road?'1':'0')}catch{}
    window.dispatchEvent(new Event('hall-sound-setting'));
  }
  // A small loop of damped exhaust pulses and filtered tyre noise. Keep it on
  // the same gain bus and let it expire if the race stops sending samples.
  function engine(speed,boost=false,surface=false){
    if(!road||muted||document.hidden||!master||ctx?.state!=='running'||!Number.isFinite(speed)){
      stopMotor();return;
    }
    try{
      if(!motor){
        const gain=ctx.createGain(),source=ctx.createBufferSource();
        const length=24000,buf=ctx.createBuffer(1,length,24000),a=buf.getChannelData(0);
        let noise=0,low=0,seed=17;
        for(let i=0;i<length;i++){
          seed=(Math.imul(1664525,seed)+1013904223)>>>0;
          const noiseIn=seed/2147483648-1;
          noise+=.22*(noiseIn-noise);low+=.042*(noise-low);
          const p=i/length,frame=36*p,cycle=frame%1;
          const impact=Math.sin(cycle*Math.PI*4)*Math.exp(-cycle*4.2)*(1+.09*Math.sin(18*Math.PI*p));
          const wind=(noise-low)*(.2+.25*cycle)*Math.min(1,i/160,(length-i)/160);
          a[i]=impact*.72+wind;
        }
        gain.gain.value=0;
        source.buffer=buf;source.loop=true;source.connect(gain);gain.connect(master);
        source.onended=()=>{source.disconnect();gain.disconnect()};
        source.start();motor={source,gain};
      }
      clearTimeout(motor.timer);
      const p=Math.min(1,Math.abs(speed)),now=ctx.currentTime;
      const pitch=.74+p*1.7-(p>.45?.16:0)-(p>.76?.12:0)+(boost?.10:0);
      const level=.032+.086*p+(boost?.029:0)+(surface?.018:0);
      motor.source.playbackRate.setTargetAtTime(pitch,now,.095);
      motor.gain.gain.setTargetAtTime(level,now,.055);
      motor.timer=setTimeout(stopMotor,490);
    }catch{stopMotor()}
  }
  function silence(){
    stopMotor();
    serial++;last.clear();
    if(!ctx||!master||ctx.state==='closed')return;
    const t=ctx.currentTime;
    // Cancel tails, including effects with more than one impact in the buffer.
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value,t);
    master.gain.linearRampToValueAtTime(0,t+.007);
    for(const src of active){
      try{src.stop(t+.008)}catch{}
    }
    active.clear();
    if(!muted)master.gain.linearRampToValueAtTime(volume,t+.012);
  }
  function change(value,persist=true){
    if(muted===value)return;
    muted=value;
    if(persist)try{localStorage.setItem(key,muted?'1':'0')}catch{}
    if(muted)silence();
    else if(master&&ctx.state!=='closed'){
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(volume,ctx.currentTime);
    }
    window.dispatchEvent(new Event('hall-sound-setting'));
  }
  function toggle(){
    change(!muted);
    if(!muted){unlock();play('enable');}
  }
  function setVolume(percent,persist=true){
    if(!Number.isFinite(percent))return;
    const target=Math.max(1,Math.min(100,Math.round(percent)));
    volume=target/100;
    if(persist)try{localStorage.setItem(levelKey,String(target))}catch{}
    if(master&&ctx.state!=='closed'&&!muted){
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value,ctx.currentTime);
      master.gain.linearRampToValueAtTime(volume,ctx.currentTime+.015);
    }
    window.dispatchEvent(new Event('hall-sound-setting'));
  }
  function gesture(e){
    if(e.isTrusted && (!ctx||ctx.state!=='running'))unlock();
  }
  for(const name of ['pointerdown','pointerup','touchend','keydown','click']){
    document.addEventListener(name,gesture,{capture:true,passive:true});
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();});
  window.addEventListener('pagehide',silence);
  window.addEventListener('storage',event=>{
    if(event.key===roadKey)setEngine(event.newValue!=='0',false);
    if(event.key===key)change(event.newValue==='1',false);
    if(event.key===levelKey)setVolume(event.newValue==null?79:Number(event.newValue),false);
  });
  return {play,toggle,silence,setVolume,engine,stopMotor,setEngine,get road(){return road},get volume(){return Math.round(volume*100)},get muted(){return muted},get available(){
    return !!(bank&&(window.AudioContext||window.webkitAudioContext));
  }};
})();
