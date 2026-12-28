const {run,sleep,assert}=require('./helpers.cjs')
run('hex',async(p,q)=>{
 await p.act('.av-choice button:text-is("5")');await p.waitForFunction(()=>Hub.getState().game.options.size===5)
 for(let round=0;round<3;round++){
 await p.act(round?'.av-end button':'.launch-btn')
 await Promise.all([p,q].map(a=>a.waitForFunction(()=>Hub.getState().game.phase==='playing'&&Hub.getState().game.moves.length===0)))
 await q.waitForSelector('.hxcell')
 let a=p,b=q
 for(let j=0;j<5;j++){
  await a.act('[data-cell="'+(j*5+2)+'"]')
  if(!j&&round===1){
   await b.act('[data-swap]');await Promise.all([a,b].map(c=>c.waitForFunction(()=>Hub.getState().game.swapped)));[a,b]=[b,a]
  }
  if(j===4)break
  await b.waitForFunction(n=>Hub.getState().game.moves.length===n,j*2+1)
  await b.act('[data-cell="'+(j*5)+'"]')
  await a.waitForFunction(n=>Hub.getState().game.moves.length===n,j*2+2)
  if(!round&&j===2){await a.snap('hex');await b.snap('hex')}
 }
 await q.waitForSelector('.av-end button,.av-end .banner');await p.waitForSelector('.av-end button')
 assert.equal((await p.st()).game.winner.id,(await a.st()).you)
 await p.act('[data-prev]');await q.act('[data-prev]')
 assert.equal(await p.locator('.hxsvg polyline').count(),0)
 console.log('hex',round,(await p.st()).game.winner.name)
 }
})
