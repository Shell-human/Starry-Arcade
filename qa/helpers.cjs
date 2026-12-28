const {chromium}=require('playwright-core'),assert=require('assert').strict
const host=process.env.HOST||'http://127.0.0.1:15929';
assert.equal(new URL(host).hostname, '127.0.0.1', 'Use a loopback test server');
const errors=[]
async function page(b,phone){
 const p=await b.newPage({viewport:phone?{width:390,height:844}:{width:1360,height:900},isMobile:phone,hasTouch:phone})
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR:',e.stack)})
 p.on('console',e=>{if(e.type()==='error'&&!e.text().includes('404'))console.log(e.text().slice(0,155))})
 await p.goto(host)
 await p.waitForSelector('#home-name')
 p.phone=phone
 p.setDefaultTimeout(7000)
 p.act=async(sel,opts={})=>phone?p.tap(sel,opts):p.click(sel,opts)
 p.st=()=>p.evaluate(()=>Hub.getState())
 p.snap=async(name,fullPage=false)=>{assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow');await p.screenshot({path:'qa-results/'+name+(phone?'-m':'-d')+'.jpg',quality:85,fullPage})}
 return p
}
async function run(game,fn,n=2){
 const b=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']})
 const ps=[]
 try{
 for(let i=0;i<n;i++){
  const p=await page(b,i%2===1);ps.push(p)
  await p.fill('#home-name',['千山','露珠','秋池','豆丁'][i])
  if(i===0){
   await p.act('[data-game="'+game+'"]')
   if(await p.locator('#m-name').count())await p.act('#modal-root button[type=submit]')
  }else{
   await p.fill('#home-code',(await ps[0].st()).code)
   await p.act('.join-bar button')
  }
  await p.waitForSelector('.lobby-hero')
 }
 await ps[0].waitForFunction(n=>Hub.getState().players.length===n,n)
 await fn(...ps)
 assert.deepEqual(errors,[])
 }catch(e){await Promise.allSettled(ps.map((p,i)=>p.screenshot({path:'qa-results/'+game+'-err'+i+'.jpg'})));throw e}finally{await b.close()}
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
module.exports={run,page,sleep,assert,chromium}
