'use strict';
const {run,seat,wait,assert,out,failure}=require('./play_local.cjs');
const fs=require('node:fs'),path=require('node:path');
const report={groups:0,draws:0,coins:0,dice:0,spins:0,pixels:0,clocks:0,layouts:[]};
const hit=(t,op)=>t.hit('[data-pt="'+op+'"]');
const shown=(t,id)=>t.innerText('#pt-'+id);
const scroll=async(t,selector)=>{
  await t.locator(selector).first().evaluate(e=>e.scrollIntoView({behavior:'instant',block:'start'}));
  await wait(170);
};
async function dice(t){
  const faces=()=>t.locator('.pt-die').evaluateAll(d=>d.map(b=>+b.getAttribute('aria-label').split('·')[1].trim().split(' ')[0]));
  for(const n of [1,3,8]){
    await t.selectOption('#pt-dn',String(n));
    await hit(t,'dice');report.dice++;
    const numbers=await faces();
    assert.equal(numbers.length,n);
    assert(numbers.every(n=>n>=1&&n<=6));
    await t.hit('[data-idx="0"]');
    if(n===1){
      assert.equal(await t.isEnabled('[data-pt=dice]'),false);await hit(t,'unlock');
      continue;
    }
    for(let i=0;i<3;i++){
      await hit(t,'dice');report.dice++;
      const more=await faces();
      assert.equal(more[0],numbers[0]);
      assert((await shown(t,'total')).includes('合计 '+more.reduce((a,b)=>a+b,0)+' 点'));
    }
    await t.snap('kept-'+n);await hit(t,'unlock');
  }
}
async function coin(t){
  let a=0,b=0;
  for(let i=0;i<15;i++){
    await hit(t,'coin');
    if(await shown(t,'coin')==='正面')a++;else b++;
    assert.equal(await shown(t,'counts'),'正面 '+a+' · 反面 '+b);report.coins++;
  }
  assert.equal(await t.locator('#pt-track i').count(),12);
  await hit(t,'clear');
  assert.equal(await shown(t,'counts'),'正面 0 · 反面 0');
}
async function groups(t){
  const line='雪山、花花，鱼,阿乐\n阿乐\n木木\n蓝星\n橙子\n霜\n谷雨\n立夏';
  await t.fill('#pt-names',line);
  await t.check('#pt-norepeat');
  const pile=new Set();
  for(let i=0;i<11;i++){
    await hit(t,'pick');report.draws++;
    const result=await shown(t,'gout');
    const title=result.split(' · ')[0];
    assert(!pile.has(title));pile.add(title);
    if(i===10)assert(result.includes('抽完'));
  }
  for(const n of [3,7,10]){
    await t.fill('#pt-gn',String(n));await hit(t,'group');
    const lines=await t.locator('#pt-members article>span').allTextContents();
    const sets=lines.map(s=>s.split('、'));
    const lens=sets.map(x=>x.length);
    assert.equal(new Set(sets.flat()).size,11);
    assert.equal(sets.length,n);
    assert(Math.max(...lens)-Math.min(...lens)<=1);
    report.groups++;
    if(n===3){
      await scroll(t,'.pt-group');await t.snap('groups');
      await t.evaluate(()=>{Hub.copyText=txt=>{window.copy=txt}});
      await hit(t,'copy');assert((await t.evaluate(()=>window.copy)).includes('第 3 组'));
    }
  }
  await hit(t,'to-wheel');
  assert.equal((await t.inputValue('#pt-opts')).split('\n').length,11);
  await wait(400);
}
async function spins(t){
  const turn=async n=>{
    await t.until(()=>document.querySelector('#pt-wout').textContent!=='转动中…');
    const label=await shown(t,'wout'),num=Number(label.split('项').at(-1));
    assert(num>=1&&num<=n);
    const id=await t.locator('#pt-wheel').getAttribute('aria-label');
    assert.equal(id,'顶部指针选中第 '+num+' 项');
    if(n>12)assert((await t.innerText('#pt-list .winner')).includes('选项'+num));
    report.spins++;return num;
  };
  await t.fill('#pt-opts','选项1\n选项2\n选项3');
  await scroll(t,'.pt-spin');
  const start=await t.pos('#pt-wheel',.9,.5),to=await t.pos('#pt-wheel',.5,.92);
  if(t.phone){
    const img=()=>t.locator('#pt-wheel').evaluate(c=>c.toDataURL());
    const before=await img();await t.drag(start,to,()=>{},true);await wait(45);
    assert.equal((await img())===before,true);
  }
  await t.check('#pt-unique');
  await t.drag(start,to);
  const seq=new Set([await turn(3)]);
  for(let i=0;i<2;i++){
    await hit(t,'spin');
    const n=await turn(3);
    assert(!seq.has(n));seq.add(n);
  }
  assert(await t.isDisabled('#pt-spin-btn'));await hit(t,'new');
  assert(await t.isEnabled('#pt-spin-btn'));
  await t.fill('#pt-opts',Array.from({length:49},(_,i)=>'选项'+(i+1)).join('\n'));
  assert(await t.isDisabled('#pt-spin-btn'));
  for(const count of [2,7,12,18,48]){
    await t.fill('#pt-opts',Array.from({length:count},(_,i)=>'选项'+(i+1)).join('\n'));
    await hit(t,'spin');const id=await turn(count);
    // The selected sector is physically at the top, dimmed on the canvas.
    // Check it against the other sectors, independent of the text label.
    const p=await t.locator('#pt-wheel').evaluate((cv,n)=>{
      const c=cv.getContext('2d'),r=cv.width/2;
      return Array.from({length:n},(_,i)=>{
        const a=2*Math.PI*i/n;
        const [r1,g,b]=c.getImageData(Math.round(r+r*.81*Math.sin(a)),Math.round(r-r*.81*Math.cos(a)),1,1).data;
        return r1+g+b;
      });
    },count);
    assert(p[0]<Math.min(...p.slice(1)),'pointer misalignment '+id+' '+p);
    report.pixels+=count;
    if(count===48||count===7){await scroll(t,'.pt-spin');await t.snap('wheel-'+count)}
  }
}
async function clock(t,full){
  await t.hit('[data-sec="15"]');
  await hit(t,'clock');
  await wait(1270);
  await hit(t,'clock');
  assert.equal(await shown(t,'clock-status'),'已暂停');
  const value=await shown(t,'time');assert.notEqual(value,'00:15');
  await wait(410);assert.equal(await shown(t,'time'),value);
  await hit(t,'clock');await scroll(t,'.pt-time');await t.snap('timer');
  if(full){
    await t.until(()=>document.querySelector('#pt-time').textContent==='00:00',null,15500);
    assert.equal(await shown(t,'clock-status'),'时间到');
    assert.equal(await t.innerText('[data-pt=clock]'),'再计一次');
    report.clocks++;
  }
  await hit(t,'restart');assert.equal(await shown(t,'time'),'00:15');await hit(t,'clock');
}
async function present(t){
  if(await t.isVisible('.pt-wrap nav')){
    await t.hit('[data-page="3"]');
    assert.equal(await t.evaluate(()=>document.activeElement.tagName),'SECTION');
  }
  await t.fill('#pt-seconds','0');
  await t.hit('#pt-custom button');
  assert.equal(await t.getAttribute('#pt-seconds','aria-invalid'),'true');
  assert.equal(await shown(t,'time'),'01:00');
  await t.fill('#pt-seconds','5999');
  await t.hit('#pt-custom button');
  assert.equal(await shown(t,'time'),'99:59');
  await t.fill('#pt-seconds','65');
  await hit(t,'present');
  await t.waitForSelector('.pt-screen');
  assert.equal(await t.innerText('.pt-screen output'),'01:05');
  await wait(220);
  await t.snap('screen');
  const fits=await t.locator('.pt-screen').evaluate(box=>{
    const button=box.querySelector('[data-pt=clock]').getBoundingClientRect();
    return box.scrollWidth<=box.clientWidth+1&&box.scrollHeight<=box.clientHeight+1&&button.bottom<=innerHeight;
  });
  assert(fits,'timer presentation should fit '+t.device);
  const op=key=>t.hit('.pt-screen [data-pt="'+key+'"]');
  if(t.device==='desktop')await t.keyboard.press('Space');
  else await op('clock');
  assert(await t.isDisabled('#pt-seconds'));
  assert.equal(await t.innerText('.pt-screen [role=status]'),'计时中');
  await op('clock');
  assert.equal(await t.innerText('.pt-screen [role=status]'),'已暂停');
  await op('restart');
  await t.hit('.pt-screen .sheet-x');
  assert.equal(await shown(t,'clock-status'),'就绪');
  await t.fill('#pt-seconds','2');
  await t.press('#pt-seconds','Enter');
  assert.equal(await shown(t,'time'),'00:02');
  if(t.device==='small'){
    await hit(t,'clock');
    await hit(t,'present');
    await t.until(()=>document.querySelector('.pt-screen output')?.textContent==='00:00');
    assert.equal(await t.innerText('.pt-screen [role=status]'),'时间到');
    await t.snap('elapsed');
    await t.hit('.pt-screen .sheet-x');
    assert.equal(await t.innerText('.pt-wrap nav [data-page="4"]'),'00:00');
  }
  await t.hit('[data-sec="60"]');
  assert.equal(await shown(t,'time'),'01:00');
}
async function main(b){
  for(const profile of ['phone','desktop','narrow','small','side','tablet']){
    const fast=!['desktop','phone'].includes(profile);
    const t=await seat(b,profile,0,{reduce:profile!=='phone'});
    if(profile==='narrow')await t.setViewportSize({width:568,height:320});
    if(profile==='small')await t.setViewportSize({width:320,height:568});
    await t.open('tools');await t.waitForSelector('#pt-turn');
    await t.snap('layout');await t.snap('full',true);
    report.layouts.push(profile);
    await present(t);
    if(!process.env.SCREEN_ONLY&&(!fast||profile==='small')){
      await dice(t);await coin(t);await groups(t);await spins(t);await clock(t,profile==='phone');
    }
    await hit(t,'home');await t.waitForSelector('[data-game=tools]');
    await t.dispose();
    console.log(profile,report);
  }
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(report,null,2));
}
run(main).catch(failure);
