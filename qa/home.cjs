const {page,assert,chromium}=require('./helpers.cjs');
(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 for(let w of [1360,390,320,820,1024,660]){
 const p=await page(b,w<800)
 await p.setViewportSize({width:w,height:w===1360?980:844})
 await p.waitForSelector('.game-tile')
 assert.equal(await p.locator('.launch').count(),43)
 await p.evaluate(()=>Hub.prepareGames())
 assert.deepEqual(await p.evaluate(()=>Lounge.all().filter(g=>!g.client_only&&!GameRenderers[g.id]).map(g=>g.key)),[])
 console.log(w,'43 entries, all renderers ready')
 await p.act('[data-cat=fresh]');assert.equal(await p.locator('.launch').count(),16)
 await p.evaluate(()=>document.fonts.ready)
 await p.waitForTimeout(400)
 await p.snap('fresh-'+w)
 if(w===1360||w===390)await p.snap('all-'+w,true)
 if(w===1360)await p.screenshot({path:'qa-results/library.jpg',quality:85,clip:{x:32,y:300,width:1290,height:635}})
 await p.close()
 }
 }finally{await b.close()}
})()
