const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
global.window={};
require('../static/js/sound_bank.js');
const bank=window.HallSoundBank,clips=new Map();
for(const id of bank.types){
  const pcm=bank.render(id);
  assert(pcm.length>100&&pcm.length<=bank.rate*.85,id);
  let peak=0,energy=0;
  for(const v of pcm){assert(Number.isFinite(v));peak=Math.max(peak,Math.abs(v));energy+=v*v}
  assert(peak>.07&&peak<.86&&energy>.1,id);
  clips.set(id,pcm);
}
assert.equal(bank.render('missing'),null);
assert.equal(bank.render('constructor'),null);
assert.notDeepEqual(clips.get('stoneLight'),clips.get('stoneDark'));
for(const f of [...fs.readdirSync('static/js').filter(f=>f.endsWith('.js')).map(f=>'static/js/'+f),'static/packs/desk/extra.js']){
  for(const [,id] of fs.readFileSync(f,'utf8').matchAll(/(?:\bsfx|\bcue|sound\.play)\(\s*['"](\w+)['"]/g))assert(clips.has(id),f+' '+id);
}
console.log('PASS',clips.size,'PCM effects. All finite, bounded, non-silent. Static cue IDs valid.');
if(process.argv[2]){
  // A short alternating black/white stone preview. No game server needed.
  const data=[];
  for(const [i,gap] of [.31,.43,.22,.37,.25,.34].entries()){
    const a=clips.get(i%2?'stoneLight':'stoneDark');
    const frames=Buffer.alloc(2*(a.length+Math.round(gap*bank.rate)));
    for(let j=0;j<a.length;j++)frames.writeInt16LE(Math.round(26000*a[j]),2*j);
    data.push(frames);
  }
  const pcm=Buffer.concat(data),h=Buffer.alloc(44);
  h.write('RIFF');h.writeUInt32LE(pcm.length+36,4);h.write('WAVEfmt ',8);
  h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);
  h.writeUInt32LE(bank.rate,24);h.writeUInt32LE(bank.rate*2,28);
  h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(pcm.length,40);
  fs.writeFileSync(process.argv[2],Buffer.concat([h,pcm]));
}
// Model a mobile audio interruption and synthetic clock. Verify that a fresh
// gesture can resume sound but hidden, stale, or cancelled cues do not replay.
(async()=>{
 let bus,started=0,stopped=0,now=0;
 class MockContext{
   constructor(){bus=this;this.state='running';this.currentTime=0;this.sampleRate=48000}
   createGain(){return {connect(){},gain:{setValueAtTime(){},cancelScheduledValues(){},linearRampToValueAtTime(){}}}}
   createDynamicsCompressor(){return {threshold:{},knee:{},ratio:{},attack:{},release:{},connect(){}}}
   createBufferSource(){return {playbackRate:{},connect(){},start(){this.playing=true;if(this.buffer.length>1)started++},
      stop(){assert(this.playing);stopped++}}}
   createBuffer(_,length){return {length,getChannelData(){return new Float32Array(length)}}}
   resume(){return Promise.resolve().then(()=>this.state='running')}
 }
 const handlers={};
 const scope={window:{AudioContext:MockContext,HallSoundBank:bank,addEventListener(){},dispatchEvent(){}},Event,
   document:{hidden:false,addEventListener(n,f){handlers[n]=f}},performance:{now:()=>now}};
 vm.runInNewContext(fs.readFileSync('static/js/sound.js','utf8'),scope);
 const sound=scope.window.HallSound;
 const tap=()=>handlers.pointerdown({isTrusted:true});
 const flush=()=>new Promise(r=>setImmediate(r));
 sound.play('stoneDark');assert.equal(started,0);
 tap();sound.play('stoneDark');sound.play('stoneDark');assert.equal(started,1);
 bus.state='interrupted';now+=1000;tap();sound.play('stoneLight');now+=30;await flush();assert.equal(started,2);
 bus.state='suspended';now+=1000;tap();sound.play('stoneDark');now+=400;await flush();assert.equal(started,2);
 bus.state='interrupted';tap();sound.play('stoneDark');sound.toggle();await flush();
 assert.equal(stopped,2);assert.equal(started,2);
 sound.toggle();assert.equal(started,3);
 scope.document.hidden=true;handlers.visibilitychange();sound.play('wood');assert.equal(started,3);
 console.log('PASS gesture unlock, throttling, interrupted resume, stale resume, mute and hidden tab');
})().catch(e=>{console.error(e);process.exitCode=1});

