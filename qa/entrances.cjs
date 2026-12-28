const {page,assert,chromium,run}=require('./helpers.cjs')
async function toolsTest(){
 const b=await chromium.launch({channel:'chrome'})
 try {
  for(const touch of [false,true]){
   const p=await page(b,touch)
   await p.act('[data-game=tools]')
   await p.act('.pt-quick button:has-text("掷骰子")')
   await p.waitForFunction(()=>/\d/.test(document.getElementById('pt-total').textContent))
   await p.act('.pt-quick button:has-text("抛一下")')
   await p.waitForFunction(()=>/[正反]/.test(document.getElementById('pt-counts').textContent))
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
   await p.close()
  }
 }finally{await b.close()}
}
toolsTest().then(()=>run('uno',async(p,q)=>{
 const keys=await p.evaluate(()=>Lounge.all().filter(g=>!g.client_only).map(g=>g.key))
 assert.equal(keys.length,42)
 const code=(await p.st()).code
 for(const key of keys){
  if(key!=='uno')await p.evaluate(k=>Hub.doSwitch(k),key)
  for(const a of [p,q]){
   await a.waitForFunction(k=>Lounge.keyFor(Hub.getState())===k && document.querySelector('.lobby-hero'),key)
   assert.equal((await a.st()).code,code)
   const dx=await a.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   assert.equal(dx,0,key)
  }
  console.log(key,'OK')
 }
 console.log('PASS 42 lobbies + local tools, 2 layouts')
}))
