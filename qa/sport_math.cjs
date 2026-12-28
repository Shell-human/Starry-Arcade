'use strict';
// Reproduce the exact input stream both in Node and in the client engine.
// Hash every simulated second, including recovery from a JSON checkpoint.
const {run,host,assert,failure}=require('./play_local.cjs');
async function simulate({root,cases}){
  const {engine,snapshot}=await import(root+'sim.js');
  const out=[];
  for(const [id,options,mask] of cases){
    const r=await engine(id),s=r.create(options);
    let i=0,res=[],sync=[];
    while(i<50*60&&s.phase!=='over'&&s.phase!=='fulltime'){
      r.advance(s,mask===-1?(i%211<182?0:0x01000012):mask);i++;
      if(i%30===0||s.phase==='over'||s.phase==='fulltime'){
        res.push(r.hash(s));
        const tmp=Object.assign(r.create(options),JSON.parse(JSON.stringify(snapshot(s))));
        assertSame(r.hash(s),r.hash(tmp));r.advance(tmp,mask===-1?0:mask);sync.push(r.hash(tmp));
      }
    }
    out.push({res,sync});
  }
  function assertSame(a,b){if(a!==b)throw new Error('checkpoint changed state at '+a+' / '+b)}
  return out;
}
async function play(browser){
  const cases=[];
  const ids=process.argv.slice(2);
  for(let q=0;q<6;q++){
    const common={seed:133729+q*7302493,difficulty:['easy','normal','hard'][q%3]};
    for(const i of [0,1]){
      const track=['neon','desk','studio','garden','breakfast','pool'][q];
      const mode=i?'survival':'collect';
      const mask=[0,0x8f614514,-1,0x01000010][(i+q)%4];
      const humans=mask===0?[]:mask===0x8f614514?[true,true,true,true]:[true];
      if(!ids.length||ids.includes('webracing'))cases.push(['webracing',{...common,track,mode,manual:2,humans},mask]);
      const sides=q%2?[true,false]:[false,false];
      if(!ids.length||ids.includes('webtennis'))cases.push(['webtennis',{...common,humans:sides,mode:i?'rally':'match',court:['hard','clay','grass'][q%3],gamesToWin:3},q%2?-1:0]);
      if(!ids.length||ids.includes('websoccer'))cases.push(['websoccer',{...common,humans:sides,mode:i?'penalties':q%2?'golden':'classic',halfSeconds:30},q%2?-1:0]);
    }
  }
  const p=await browser.newPage();
  await p.goto(host);
  const js=await simulate({root:'../static/packs/sports/',cases});
  const web=await p.evaluate(simulate,{root:'/static/packs/sports/',cases});
  let diffs=0,compared=0;
  for(const [i,{res,sync}] of js.entries()){
    const d=res.findIndex((v,j)=>v!==web[i].res[j]||sync[j]!==web[i].sync[j]);
    if(d>=0||res.length!==web[i].res.length){console.log('differ',cases[i][0],i, cases[i][1].mode,'first second',d+1);diffs++}
    compared+=res.length;
  }
  console.log({cases:js.length,diffs,compared});assert.equal(diffs,0);
}
if(process.env.BROWSER) {
  const which=require('playwright-core')[process.env.BROWSER];
  which.launch({headless:true}).then(async b=>{try{await play(b)}finally{await b.close()}}).catch(failure);
}else run(play).catch(failure);
