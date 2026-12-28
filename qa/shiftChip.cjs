const {run,sleep,assert}=require('./helpers.cjs')
run('poker',async(p,q)=>{
 await q.setViewportSize({width:812,height:375})
 await p.act('.launch-btn')
 await q.waitForSelector('.hp-desk')
 const a=(await p.st()).game.classic.poker.turn===(await p.st()).you?p:q
 await a.act('[data-hp="call"]')
 await q.waitForSelector('.hp-flying',{state:'attached'})
 await q.setViewportSize({width:320,height:690})
 await sleep(80)
 const x=await q.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,...Array.from(document.querySelectorAll('body *')).filter(el=>el.getBoundingClientRect().right>innerWidth+2).map(el=>[el.getAttribute('class'),el.getBoundingClientRect().right]).slice(-4)])
 console.log(x)
 assert.equal(x[0],0)
})
