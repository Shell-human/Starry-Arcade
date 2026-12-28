const {run,assert,sleep}=require('./helpers.cjs')
run('blackjack',async(p,q)=>{
 for(let i=0;i<4;i++){
  await q.setViewportSize({width:[320,375,812,390][i],height:i===2?375:810})
  await p.act(i?'button:has-text("再来一局")':'.launch-btn')
  for(const a of [p,q]) await a.act('.chip-50')
  for(let turn=0;turn<6;turn++){
   const room=await p.st()
   if(room.game.phase==='ended')break
   if(room.game.phase!=='playing'){await sleep(90);continue}
   const a=room.you===room.game.cur_pid?p:q
   await a.waitForSelector('.cloth .pcard.back')
   const double=i%2===0&&await a.locator('.table-ctrl button:has-text("加倍")').count()
   await a.act(double?'.table-ctrl button:has-text("加倍")':'.table-ctrl button:has-text("停牌")')
   await p.waitForFunction(t=>Hub.getState().game.cur_pid!==t,room.game.cur_pid)
  }
  for(const a of [p,q]){
   await a.waitForFunction(()=>Hub.getState().game.phase==='ended')
   assert.equal(await a.locator('.cloth .back').count(),0)
   assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
   assert((await a.st()).game.players.every(pl=>pl.result))
  }
  console.log('round',i+1,'OK')
 }
 await q.screenshot({path:'qa-results/bj-checked.jpg'})
})
