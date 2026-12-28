const {chromium,assert}=require('./helpers.cjs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'}),host=process.env.HOST||'http://127.0.0.1:15929'
 try{
  assert.equal(new URL(host).hostname, '127.0.0.1');
  const errors=[]
  for(const [w,t] of [[375,true],[1366,false]]){
   const p=await b.newPage({viewport:{width:w,height:824},isMobile:t,hasTouch:t})
   p.on('pageerror',e=>errors.push(e.message))
   for(const key of ['new','uno','poker','doudizhu','xiangqi']){
    await p.goto('about:blank')
    const r=await p.goto(host+'/#'+(key==='new'?key:'game-'+key));assert.equal(r.status(),200)
    await p.waitForSelector('.launch')
    if(key==='new')assert.equal(await p.locator('.launch').count(),16)
    else{
     assert.equal(await p.locator('.launch').count(),43)
     assert.equal(await p.locator('.revised').count(),4)
     assert.equal(await p.evaluate(()=>document.activeElement.dataset.game),key)
     assert(await p.locator('[data-game="'+key+'"]').evaluate(el=>{let r=el.getBoundingClientRect();return r.width>0&&r.top>=0&&r.bottom<=innerHeight}))
    }
    console.log(w,key,'OK')
   }
   await p.close()
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
