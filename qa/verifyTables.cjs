const {run,sleep,assert}=require('./helpers.cjs')
const out='qa-results/screens/'
run('uno',async(p,q)=>{
 for(const page of [p,q]){
  page.on('dialog',d=>d.accept())
  page.on('websocket',sock=>sock.on('framereceived',({payload})=>{if(JSON.parse(payload).type==='error')throw Error('Room operation failed')}))
 }
 let same=(await q.st()).code
 for(const [key,n,sel,items] of [['uno',10,'.unp-board','.unp-seat'],['poker',9,'.hp-desk','.hp-seat']]){
  if(key==='poker'){
    await p.act('button:has-text("换游戏")')
    await p.act('.sw-item:has-text("德州扑克")')
    await p.waitForSelector('#hp-rise')
    await p.selectOption('#hp-rise','5')
    await p.act('.hp-form button')
    await q.waitForFunction(()=>Hub.getState().game.classic.poker.settings.rise===5)
  }
  while((await p.st()).players.length<n){
    const before=(await p.st()).players.length
    await p.act('.lobby-actions button:has-text("添加 AI")')
    await p.waitForFunction(before=>Hub.getState().players.length>before,before)
  }
  assert.equal((await p.st()).code,same)
  await p.act('.launch-btn')
  await Promise.all([p,q].map(a=>a.waitForSelector(sel)))
  await sleep(1100)
  for(const [name,page,width,height] of [['desktop',p,1366,860],['phone',q,375,812],['tiny',q,320,700],['wide',q,812,375],['tablet',q,834,1024]]) {
   await page.setViewportSize({width,height})
   await sleep(280)
   const view=await page.evaluate(({items,sel})=>{
    const b=document.querySelector('#game-stage').getBoundingClientRect()
    const boxes=Array.from(document.querySelectorAll(items),el=>el.getBoundingClientRect())
    const reports=boxes.filter(a=>a.width&&(a.left<0||a.right>innerWidth+1)).length
    return {vw:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,n:boxes.length,clipped:reports,width:Math.round(b.width)}
   },{items,sel})
   console.log(key,name,view)
   assert.equal(view.overflow,0)
   assert.equal(view.n,key==='poker'?n:n-1)
   assert.equal(view.clipped,0)
   await page.locator('#game-stage').screenshot({path:out+key+'-'+name+'.png'})
  }
 }
 await p.act('button:text-is("准备区")')
 await q.waitForSelector('.lobby-hero')
 console.log('PASS two clients, same room, full seats, back to lobby')
})
