const {run,sleep,assert}=require('./helpers.cjs');
run('poker',async(p,q)=>{
 while((await p.st()).players.length<9){
  const n=(await p.st()).players.length
  await p.act('.lobby-actions button:has-text("添加 AI")')
  await p.waitForFunction(n=>Hub.getState().players.length>n,n)
 }
 await q.setViewportSize({width:812,height:375})
 await p.act('.launch-btn')
 await q.waitForSelector('.hp-desk')
 for (let i=0;i<9;i++){
   await q.setViewportSize(i%2===0?{width:320,height:690}:{width:812,height:375})
   await sleep(52)
   const check = await q.evaluate(()=>({
    x:document.documentElement.scrollWidth-innerWidth,
    out:Array.from(document.querySelectorAll('body *')).filter(el=>el.getBoundingClientRect().right>innerWidth+2).map(el=>[el.getAttribute('class'),Math.round(el.getBoundingClientRect().right)]).slice(-5)
   }))
   console.log(i,check)
   assert.equal(check.x,0)
 }
})
