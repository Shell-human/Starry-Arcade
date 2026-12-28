/* Actual clients drawing the same scene, without injecting a board state. */
'use strict';
const {run,table,wait,assert,out,failure}=require('./play_local.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const report={draw_guess:[],gartic:[],pictures:0,gestures:0,restores:0,sampled:0,layout:[]};
const tool=(t,key)=>t.hit('[data-ink="'+key+'"]');
const width=(t,w)=>t.hit('[data-w="'+w+'"]');
async function reload(t){
  const {code,you,game}=await t.state();
  await t.reload();await t.waitForSelector('#room-bar');
  await t.until(you=>Hub.getState()?.you===you&&Hub.getState().game.phase!=='lobby',you);
  assert.equal((await t.state()).code,code);assert.equal((await t.g()).phase,game.phase);
  report.restores++;
}
async function measure(t,tag,targets='.ink-page, .draw-toolbar, #dg-form, #dg-skip, #gt-done'){
  const view=await t.evaluate(targets=>{
    const list=[...document.querySelectorAll(targets)].map(el=>{
      const r=el.getBoundingClientRect();
      return [el.id||el.className,Math.round(r.bottom-innerHeight),Math.round(r.width),Math.round(r.height)];
    });
    return [innerWidth,innerHeight,Math.round(scrollY),...list];
  },targets);
  report.layout.push([tag,...view]);
  if(view[2]>0||view.slice(3).some(line=>line[1]>0))console.log('position',tag,view);
  await t.snap(tag);
}
// Exact pixel checks over the 1,555,200 pixels, independent of CSS scaling.
const digest=(t,sel='.draw-cv')=>t.locator(sel).evaluate(cv=>{
  const d=new Uint32Array(cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data.buffer);
  let a=0,b=0,count=0;
  for(let i=0;i<d.length;i++){
    if(d[i]!==4294967295)count++;
    a=(Math.imul(a,31)+d[i])>>>0;b=(Math.imul(b,91)+(d[i]^i))>>>0;
  }
  return [a,b,count];
});
async function same(rooms){
  for(let i=0;i<12;i++){
    const prints=await Promise.all(rooms.map(t=>digest(t)));
    if(prints.every(a=>a.join()===prints[0].join())){
      report.sampled+=prints.length;return prints[0];
    }
    if(i===11)assert.fail(JSON.stringify(prints));
    await wait(60);
  }
}
async function scene(t,tag,extend,rooms){
  const color=i=>t.hit(t.locator('.swatch').nth(i));
  const spot=(x,y)=>t.pos('.draw-cv',x/100,y/100);
  const trace=async (a,b,c,d,cancel=false,before=async()=>{})=>t.drag(await spot(a,b),await spot(c,d),before,cancel);
  const hit=async (a,b)=>t.at(await spot(a,b));
  const solid=async on=>{
    if((await t.locator('[data-ink=solid]').getAttribute('aria-pressed')==='true')!==on)await tool(t,'solid');
  };
  await measure(t,tag+'-empty');
  const white=await digest(t);assert.equal(white[2],0);
  await tool(t,'oval');await width(t,7);await color(5);await solid(true);
  await trace(12,9,30,33);
  await tool(t,'rect');await color(8);await trace(1,71,99,98);
  const blue=await digest(t);assert(blue[2]>300000);
  await tool(t,'line');await width(t,14);await color(2);
  await trace(52,18,52,76);
  await tool(t,'pen');await color(3);await width(t,25);
  await trace(32,69,43,82);await trace(43,82,64,82);await trace(64,82,73,69);await trace(32,69,73,69);
  await tool(t,'line');await color(9);await width(t,7);
  await trace(49,24,34,58);await trace(34,58,49,58);await trace(49,58,49,24);
  await trace(55,33,68,61);await trace(68,61,55,61);await trace(55,61,55,33);
  await tool(t,'pen');await width(t,14);await color(0);
  await hit(81,21);await hit(86,21);
  await tool(t,'erase');await width(t,25);await trace(80,21,88,21);
  await tool(t,'pen');await color(9);await width(t,7);
  await trace(15,84,27,84);await trace(74,87,90,86);
  await t.snap(tag+'-scene');report.pictures++;
  const before=rooms?await same(rooms):await digest(t);
  if(extend){
    await tool(t,'oval');await solid(false);await color(11);
    if(t.phone){
      await trace(9,9,71,79,true,async()=>{
        assert.deepEqual(await digest(t),before);
        assert((await digest(t,'.ink-preview'))[2]>0);
      });
      assert.deepEqual(await digest(t),before);
      const [x,y]=await t.pos('.draw-cv');
      const pinch=(what,d)=>t.cd.send('Input.dispatchTouchEvent',{type:'touch'+what,
        touchPoints:d?[-1,1].map((k,i)=>({id:i+1,x:x+d*k,y,radiusX:3,radiusY:3})):[]});
      // The first fingertip often moves a few pixels before the second
      // lands. Those tentative pixels must not leak into the shared canvas.
      await tool(t,'pen');
      await t.touch('Start',[x-24,y]);
      await t.touch('Move',[x-29,y]);
      await pinch('Start',29);await pinch('Move',62);await pinch('End');
      assert((await t.locator('.draw-cv').boundingBox()).width>1.9*(await t.locator('.ink-page').boundingBox()).width);
      await tool(t,'pan');
      const left=await t.locator('.ink-paper').evaluate(el=>el.getBoundingClientRect().left);
      await t.drag([x,y],[x+34,y-17]);
      assert((await t.locator('.ink-paper').evaluate(el=>el.getBoundingClientRect().left))>left+30);
      await t.snap(tag+'-zoom');await tool(t,'zoom');
      assert.deepEqual(await digest(t),before);report.gestures++;
      await tool(t,'oval');
    }else{
      await t.mouse.move(...await spot(50,50));
      await tool(t,'pen');
      await t.keyboard.press('BracketRight');
      assert.equal(await t.locator('[data-w="14"]').getAttribute('aria-pressed'),'true');
      await t.mouse.move(...await spot(50,50));
      await t.waitForSelector('.ink-tip:visible');
      const wide=(await t.locator('.ink-tip').boundingBox()).width;
      await t.keyboard.press('BracketLeft');
      assert((await t.locator('.ink-tip').boundingBox()).width<wide);
      assert.deepEqual(await digest(t),before);
      await t.keyboard.press('KeyR');assert.equal(await t.locator('[data-ink=rect]').getAttribute('aria-pressed'),'true');
      await t.keyboard.press('KeyF');await t.keyboard.press('KeyL');
    }
    await trace(3,7,67,22);
    const after=rooms?await same(rooms):await digest(t);assert.notDeepEqual(before,after);
    if(t.phone)await tool(t,'undo');else await t.keyboard.press('Control+z');
    await t.until(()=>!document.querySelector('[data-ink=redo]').disabled);
    assert.deepEqual(rooms?await same(rooms):await digest(t),before);
    if(t.phone)await tool(t,'redo');else await t.keyboard.press('Control+Shift+z');
    await t.until(()=>document.querySelector('[data-ink=redo]').disabled);
    assert.deepEqual(rooms?await same(rooms):await digest(t),after);
    await tool(t,'undo');await t.until(()=>!document.querySelector('[data-ink=redo]').disabled);
    await tool(t,'clear');await t.until(()=>document.querySelector('[data-ink=clear]').disabled);
    assert.deepEqual(rooms?await same(rooms):await digest(t),white);
    await tool(t,'undo');await t.until(()=>!document.querySelector('[data-ink=clear]').disabled);
    assert.deepEqual(rooms?await same(rooms):await digest(t),before);
    await reload(t);
    assert.deepEqual(rooms?await same(rooms):await digest(t),before);
    await tool(t,'pen');await color(5);await width(t,7);await hit(72,17);
    await t.snap(tag+'-resume');
    return rooms?await same(rooms):await digest(t);
  }
  return before;
}
async function draw(b){
  const ts=await table(b,'draw_guess',['desktop','phone','side'],{2:{reduce:true}});
  const {p,q,sides,all,start,phase,until,lookup,stop}=ts;
  await p.selectOption('select[aria-label="轮数"]','1');
  await until(()=>Hub.getState().game.options.rounds===1);
  await p.fill('#dg-cw','帆船，小船出海，晴天出航');
  await p.check('#dg-only');
  for(let r=1;r<=2;r++){
    if(r===2){
      await q.orient('small');await sides[2].orient('narrow');
      await p.send('back_to_lobby');await phase('lobby');await p.hit('[data-key=blind][data-value=true]');
      await until(()=>Hub.getState().game.options.blind);
    }
    await start();
    const originals=[];
    const row={r,artists:[],album:0};
    for(let j=0;j<sides.length;j++){
      await phase('choosing');
      const t=lookup((await p.g()).drawer_id),others=sides.filter(u=>u!==t);
      assert.equal((await t.g()).word_choices.length,3);
      for(const u of others){
        const g=await u.g();assert.equal(g.word_choices.length,0);assert(!g.options.custom_words);
      }
      await t.snap('choice-'+r);
      const word=(await t.g()).word_choices[0];row.artists.push(t.device);
      await t.hit('[data-role=choice]');await phase('drawing');
      assert.equal((await t.g()).word,word);assert.equal((await others[0].g()).word,'');
      if(r===2)assert.equal((await others[1].g()).hint,'盲猜 · 无提示');
      await measure(others[0],'guess-'+r);
      const ink=await scene(t,'drawing-'+r,r===1,sides);
      originals.push(ink);
      await reload(others[0]);assert.deepEqual(await same(sides),ink);
      const guess=async(u,txt)=>{
        await u.fill('#dg-guess',txt);await u.hit('#dg-form button');
      };
      await guess(others[0],'水上摩托');
      await until(()=>Hub.getState().chat.some(c=>c.text==='水上摩托'));
      await guess(others[1],word);
      await until(()=>Hub.getState().game.guessed.length===1);
      const privateAnswer=await others[1].g();
      assert(privateAnswer.word===word);assert.equal((await others[0].g()).word,'');
      assert.equal((await others[0].g()).album.length,0);
      await others[1].snap('correct-'+r);
      await guess(others[0],word);await phase('reveal');
      await all(u=>u.snap('reveal-'+r+'-'+j));
      assert.deepEqual(await same(sides),ink);
    }
    await phase('ended');await all(t=>t.snap('end-dg-'+r));
    const g=await p.g();
    assert.equal(g.album.length,3);
    assert(g.players.every(u=>u.points>=130));
    for(const t of [q,p]){
      await t.hit('.dg-book');
      for(let k=0;k<originals.length;k++){
        await t.until(()=>!document.querySelector('[data-page=save]').disabled);
        assert.deepEqual(await digest(t,'.ink-gallery canvas'),originals[k]);
        if(!k){
          await t.hit('[data-page=play]');await wait(150);await t.hit('[data-page=play]');
          const data=await digest(t,'.ink-gallery canvas');assert(data[2]&&data[2]<originals[k][2]);
          await t.snap('replay-'+r);await t.hit('[data-page=play]');
          await t.until(()=>document.querySelector('[data-page=play]').textContent==='重播');
          assert.deepEqual(await digest(t,'.ink-gallery canvas'),originals[k]);
        }
        row.album++;
        if(k<2)await t.hit('[data-page=next]');
      }
      await t.hit('[data-page=prev]');
      await t.until(()=>!document.querySelector('[data-page=save]').disabled);
      await print(t,'draw_guess',t.phone?r:2,'[data-page=save]');
    }
    report.draw_guess.push(row);
    console.log('draw_guess',row);
  }
  await stop();
}

async function main(b){
  for(const key of (process.argv.length>2?process.argv.slice(2):['draw_guess','gartic'])){
    if(key==='draw_guess')await draw(b);
    else if(key==='gartic')await relay(b);
  }
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(report,null,2));
  console.log('PASS',report.draw_guess,report.gartic,report.pictures,'pics',report.gestures,'zooms',report.restores,'rejoins',report.sampled,'pixel comparisons');
}
run(main).catch(failure);

// Cross-check all revealed pages and a timed hand-in against the author.
async function relay(b){
  const {p,q,all,start,sides,phase,until,stop}=await table(b,'gartic',['desktop','phone','side'],{2:{reduce:true}});
  const captions=['太阳照着帆船出海','海上有一艘小红船','蓝天和海浪下的小船'];
  for(let r=1;r<=2;r++){
    if(r===2){
      await p.send('back_to_lobby');await phase('lobby');
      await q.orient('small');await sides[2].orient('narrow');
      await q.setViewportSize({width:320,height:568});
      await sides[2].setViewportSize({width:568,height:320});
    }
    const n=r===1?3:5;
    await p.hit('[data-key=steps][data-value="'+n+'"]');
    await p.selectOption('select[aria-label="每轮绘画时间"]','40');
    await until(n=>Hub.getState().game.options.steps===n&&Hub.getState().game.options.step_time===40,n);
    await start();
    const stats={r,steps:n,reveal:0,automatic:false,restoredImages:0};
    const originals=new Map();
    for(let s=1;s<=n;s++){
      if(s%2===1){
        await phase(s===1?'write':'guess');
        if(s===1){
          await p.hit('button:has-text("换个灵感")');
          assert((await p.inputValue('#gt-txt')).length>0);
        }else{
          await all(async t=>{
            const prm=(await t.g()).prompt_item;
            assert.deepEqual(Object.keys(prm).sort(),['content','kind']);
            assert(prm.content.includes('data:image/'));
            await t.until(()=>document.querySelector('.gt-source img')?.naturalWidth>0);
            if(s===3){
              await t.hit('.gt-source');
              await t.until(()=>document.querySelector('.gt-preview img')?.naturalWidth>0);
              assert(await t.locator('.gt-preview img').evaluate(el=>el.src===document.querySelector('.gt-source img').src));
              await t.hit('.gt-preview .sheet-x');
            }
          });
        }
        await all(async(t,i)=>{
          await measure(t,'gt-'+n+'-'+s,'.gt-source,.gt-write button[type=submit]');
          if(s===1&&r===2)await t.fill('#gt-txt',captions[i].repeat(10).slice(0,80));
          else await t.fill('#gt-txt',captions[i]);
        });
        await p.hit('.gt-write button[type=submit]');
        await until(()=>Hub.getState().game.submitted_count===1);
        assert(!(await q.g()).submitted);
        await p.snap('submit-'+n);
        if(r===1||s>1)assert.equal(await q.inputValue('#gt-txt'),captions[1]);
        await q.press('#gt-txt','Enter');
        await sides[2].hit('.gt-write button[type=submit]');
      }else{
        await phase('draw');
        const time=Date.now();
        await all(async t=>{
          const g=await t.g();
          assert(!g.all_chains&&!g.show_items&&!g.prompt_item.pid);
          assert.equal(g.step,s);
          assert.equal(await t.locator('#gt-auto').isChecked(),t!==q||r===1);
          if(s===2&&r===2){
            await t.hit('#gt-hint');
            assert.equal(await t.locator('.ink-prompt p').textContent(),g.prompt_item.content);
            await t.hit('.ink-prompt .teal');
          }
          await scene(t,'relay-'+n+'-'+s,s===2&&r===1);
          const seat=await t.evaluate(()=>Hub.getState().you);
          originals.set(s+':'+seat,await t.evaluate(()=>Ink.picture(document.querySelector('#gt-cv'))));
          assert(await t.evaluate(()=>!!sessionStorage.hall_paper));
        });
        if(r===1)await q.hit('#gt-auto');
        assert.equal(await q.locator('#gt-auto').isChecked(),false);
        await q.hit('#gt-done');
        await q.until(()=>Hub.getState().game.submitted);
        assert.equal(await q.evaluate(()=>!!sessionStorage.hall_paper),false);
        await p.hit('#gt-done');
        if(r===1&&process.env.FAST!=='1'){
          await until(()=>Hub.getState().game.submitted_count===2);
          await until(()=>Hub.getState().game.phase==='guess',null,42000);
          stats.automatic=Date.now()-time;
          assert(stats.automatic>=36500&&stats.automatic<39990);
        }else await sides[2].hit('#gt-done');
        await until(()=>Hub.getState().game.phase==='guess');
        assert(!(await sides[2].evaluate(()=>!!sessionStorage.hall_paper)));
      }
    }
    await phase('showcase');
    assert.equal(await q.locator('#gt-next').count(),0);
    for(let k=0;k<n*sides.length;k++){
      const j=Math.floor(k/n),m=k%n;
      await until(([j,m])=>{
        const g=Hub.getState().game;return g.show_chain===j&&g.show_items.length===m+1;
      },[j,m]);
      if(m)await until(()=>document.querySelector('.gt-film img')?.naturalWidth>0);
      if(j===0){
        await wait(290);
        await all(t=>measure(t,'show-'+n+'-'+m,'.gt-show footer'));
      }
      if(k===n){
        await p.hit('#gt-prev');
        await until(n=>Hub.getState().game.show_chain===0&&Hub.getState().game.show_items.length===n,n);
        await p.hit('#gt-next');await until(()=>Hub.getState().game.show_chain===1);
      }
      await p.hit('#gt-next');stats.reveal++;
    }
    await phase('ended');
    const g=await p.g();
    assert.equal(g.all_chains.length,3);
    for(const c of g.all_chains){
      assert.equal(c.items.length,n);
      assert(c.items.filter(e=>e.kind==='draw').every(e=>e.has_image&&e.content===''));
    }
    await all(async(t,i)=>{
      await t.hit('[data-story="'+i+'"]');
      await t.until(n=>document.querySelectorAll('.gt-fullbook .gt-loaded img').length===Math.floor(n/2),n);
      for(const [page,item] of g.all_chains[i].items.entries()){
        if(item.kind!=='draw')continue;
        const img=t.locator('.gt-fullbook [data-gt-photo="'+page+'"] img');
        const source=await img.evaluate(el=>el.src);
        assert(source.length>4200&&source.length<600000);
        assert(source===originals.get((page+1)+':'+item.pid),'photo differs from its submitted canvas');
        stats.restoredImages++;
      }
      await t.snap('end-gt-'+n,true);await t.hit('#gt-save');
      await t.until(()=>document.querySelector('.ink-export img')?.naturalWidth===1000);
      const input=t.locator('.ink-export input'),url=()=>t.locator('.ink-export img').evaluate(im=>im.src.length);
      const initial=await url();
      assert.equal(await input.isChecked(),false);
      await wait(240);await t.snap('strip-'+n);
      await t.hit(input);assert.notEqual(initial,await url());
      await t.hit(input);assert.equal(initial,await url());
      if(!i){
        const [d]=await Promise.all([t.waitForEvent('download'),t.hit('.ink-export .save-print')]);
        await d.saveAs(path.join(out,'relay-'+n+'.png'));
      }
      await t.hit('.ink-export .sheet-x');
    });
    report.gartic.push(stats);console.log('gartic',stats);
  }
  await stop();
}
