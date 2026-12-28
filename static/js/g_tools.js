/* Local only. Names, options, results and timers never leave the tab. */
(()=>{
  'use strict';
  const H=Hub,E=H.esc;
  const tau=2*Math.PI, mod=n=>(n%tau+tau)%tau;
  const n2=v=>String(v).padStart(2,'0');
  const draw=(n)=>{
    const buf=new Uint32Array(1);
    const span=2**32-(2**32%n);
    do{crypto.getRandomValues(buf)}while(buf[0]>=span);
    return buf[0]%n;
  };
  function shuffle(arr){
    const a=arr.slice();
    for(let i=a.length-1;i>0;i--){const j=draw(i+1);[a[i],a[j]]=[a[j],a[i]]}
    return a;
  }
  const recipes={
    '吃什么':['火锅','烧烤','寿司','披萨','家常菜','面馆','轻食','炒饭'],
    '去哪玩':['看电影','逛公园','去海边','咖啡馆','密室','打球','玩桌游'],
    '谁先来':['左边的人','右边的人','生日最近','穿浅色衣服','睡得最晚','最早到场'],
  };
  const tr=value=>window.ArcadeLang?.t(value,'party')??value;
  const preset=key=>recipes[key].map(tr);
  const btn=(id,title,cls='sec',attrs='')=>`<button type="button" data-pt="${id}" class="${cls}" ${attrs}>${title}</button>`;
  const check=(id,title)=>`<label class="pt-check"><input type="checkbox" id="pt-${id}">${title}</label>`;
  const row=html=>`<div class="pt-row">${html}</div>`;
  const names=(id)=>document.getElementById(id).value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const $=sel=>document.querySelector(sel);
  const el=id=>document.getElementById('pt-'+id);
  function motion(node,frames,duration,delay=0){
    if(!RoomUI.reduced())node.animate?.(frames,{duration,delay,easing:'cubic-bezier(.15,.63,.23,1)'});
  }
  function pop(id,text){
    const box=el(id);
    box.textContent=text;
    if(!RoomUI.reduced())box.animate?.([{opacity:.6,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:200});
  }
  let close=null;
  GameRenderers.closeTools=()=>{close?.();close=null};
  GameRenderers.openTools=()=>{
    GameRenderers.closeTools();
    let recipe='吃什么';
    document.title=tr('聚会小工具 · 星夜游戏厅');
    window.scrollTo(0,0);
    $('#app').innerHTML=`<main class="hub-wrap pt-wrap">
      <div class="room-bar">${btn('home','‹ 返回大厅','sm sec')}<strong>聚会小工具</strong><small>仅本机</small><div class="pt-controls">${window.ArcadeLang?.control?.()||''}${H.soundButton()}</div></div>
      <nav aria-label="定位工具">${['骰子','硬币','转盘','分组','计时'].map((t,i)=>btn('go',t,'sm sec',`data-page="${i}"`)).join('')}</nav>
      <div class="pt-grid">
        <section class="pt-quick pt-roll">
          <header><h3>掷骰子</h3><select id="pt-dn" aria-label="骰子数量">
            ${Array.from({length:8},(_,i)=>`<option value="${i+1}" ${i===2?'selected':''}>${i+1} 颗</option>`).join('')}</select></header>
          <div id="pt-dout" class="pt-dice"></div>
          <div id="pt-total" aria-live="polite">点骰子保留点数</div>
          ${row(btn('dice','掷骰子','teal')+btn('unlock','全解锁','sm sec','hidden'))}
          <small id="pt-rolls">每颗六面 · 最多八颗</small>
        </section>
        <section class="pt-quick pt-toss">
          <header><h3>抛硬币</h3>${btn('clear','清零','sm sec')}</header>
          <div class="pt-flip"><div id="pt-coin" aria-hidden="true"><span>?</span></div></div>
          ${row(btn('coin','抛一下','gold'))}
          <div id="pt-counts" aria-live="polite">正面 0 · 反面 0</div>
          <div id="pt-track" role="group" aria-label="最近十二次结果"></div>
        </section>
        <section class="pt-spin">
          <header><h3>幸运转盘</h3>${check('unique','不重复')}</header>
          <div id="pt-turn">
            <canvas id="pt-wheel" width="1040" height="1040" aria-label="幸运转盘，顶部指针指向结果" role="img"></canvas>
            <svg viewBox="0 0 60 68" aria-hidden="true" class="pt-marker"><path d="M7 9Q6 5 13 5H47Q54 5 53 9L35 59Q30 67 25 59Z" fill="#ffca65" stroke="#763713" stroke-width="4"/><path d="M12 10H48L30 52Z" fill="#fff1b1"/><circle cx="30" cy="18" r="6" fill="#c17b21"/></svg>
          </div>
          <div id="pt-wout" aria-live="polite">可以拨动转盘</div>
          ${row(btn('spin','转动转盘','gold','id="pt-spin-btn"')+btn('new','重新入池','sm sec','hidden'))}
          <div class="pt-recipes">${Object.keys(recipes).map(k=>btn('recipe',k,'sm sec',`data-recipe="${k}"`)).join('')}</div>
          <textarea id="pt-opts" rows="4" maxlength="3600" aria-label="转盘选项" placeholder="每行一个选项，最多 48 项">${preset(recipe).join('\n')}</textarea>
          <small id="pt-info"></small>
          <div id="pt-list" role="region" aria-label="转盘选项" tabindex="0"></div>
          <small id="pt-wlog"></small>
        </section>
        <section class="pt-group">
          <header><h3>抽签与分组</h3><small id="pt-size">0 人</small></header>
          <textarea id="pt-names" rows="5" maxlength="6000" aria-label="参与名单" placeholder="每行一个名字&#10;也可以粘贴逗号或顿号分隔的名单"></textarea>
          <div class="pt-distribute"><label>分成 <input id="pt-gn" type="number" inputmode="numeric" value="2" min="1" max="10" aria-label="组数"> 组</label>
          ${btn('group','随机分组','teal')}</div>
          ${row(btn('pick','抽一个人')+check('norepeat','抽签不重复')+btn('reset','重置抽签','sm sec'))}
          <div id="pt-gout" aria-live="polite"></div>
          <div id="pt-members"></div>
          ${row(btn('to-wheel','名单转到转盘','sm sec')+btn('copy','复制结果','sm sec','hidden'))}
        </section>
        <section class="pt-time">
          <header><h3>回合计时</h3><small id="pt-clock-status" aria-live="polite">就绪</small>${btn('present','大字模式','sm sec')}</header>
          <div class="pt-clockface"><svg viewBox="0 0 136 136" aria-hidden="true">
           <circle cx="68" cy="68" r="61" pathLength="100"/><circle id="pt-run" cx="68" cy="68" r="61" pathLength="100" stroke-dasharray="100" stroke-dashoffset="0" transform="rotate(-90 68 68)"/>
          </svg><output id="pt-time" role="timer">01:00</output></div>
          <div class="pt-time-values">${[15,30,60,90,180].map(n=>btn('time',n+' 秒','sm sec',`data-sec="${n}" aria-pressed="${n===60}"`)).join('')}</div>
          <form id="pt-custom" novalidate>
            <label>自选 <input id="pt-seconds" type="number" min="1" max="5999" inputmode="numeric" placeholder="1–5999" aria-label="自选计时秒数"> 秒</label>
            <button type="submit" class="sm sec">设定</button>
          </form>
          ${row(btn('clock','开始','teal')+btn('restart','重置','sec'))}
          <small>返回大厅后停止计时</small>
        </section>
      </div>
    </main>`;
    const main=$('.pt-wrap');
    let spinning=false,frame=0,drag=null,angle=0,pool=[],disc=null,last=-1,winners=[],drawn=[];
    let dice=[1,3,6],kept=new Set(),history=[],counts=[0,0],recent=[];
    let picks=[],bag=[],members=[],copy='';
    let total=60000,used=0,started=null,timer=0,presentation=null;
    const cleanup=()=>{
      cancelAnimationFrame(frame);clearTimeout(timer);started=null;
      document.removeEventListener('visibilitychange',tick);
      window.removeEventListener('starry-language',switchLanguage);
    };
    close=cleanup;
    const slots=[...main.querySelectorAll('section')];
    function jump(i){
      slots[i].scrollIntoView({block:'start',behavior:RoomUI.reduced()?'instant':'smooth'});
      // Jump to the section without opening a mobile keyboard for its first input.
      slots[i].tabIndex=-1;
      slots[i].focus({preventScroll:true});
    }
    function changeDice(){
      const n=+el('dn').value;
      dice=Array.from({length:n},(_,i)=>1+i%6);
      kept.clear();history=[];
      el('total').textContent='点骰子保留点数';
      el('rolls').textContent='每颗六面 · 最多八颗';
      paintDice();
    }
    function paintDice(roll=false){
      el('dout').innerHTML=dice.map((v,i)=>{
        const pattern=['','5','19','159','1379','13579','134679'][v];
        const face=[...pattern].map(p=>`<i style="grid-row:${Math.ceil(p/3)};grid-column:${1+(p-1)%3}"></i>`).join('');
        return btn('hold',face,'pt-die',`data-idx="${i}" aria-pressed="${kept.has(i)}" aria-label="第 ${i+1} 颗 · ${v} 点"`);
      }).join('');
      main.querySelector('[data-pt=unlock]').hidden=!kept.size;
      main.querySelector('[data-pt=dice]').disabled=kept.size===dice.length;
      if(roll)el('dout').querySelectorAll('button').forEach((b,i)=>{
        if(kept.has(i))return;
        motion(b,[{transform:'translateY(-9px) rotate(-133deg) scale(.8)'},{transform:'translateY(4px) rotate(12deg)',offset:.65},{transform:'none'}],375,i*25);
      });
    }
    function roll(){
      if(kept.size===dice.length)return;
      dice=dice.map((v,i)=>kept.has(i)?v:1+draw(6));
      history.unshift(dice.reduce((a,b)=>a+b,0));history.length=Math.min(5,history.length);
      paintDice(true);H.sfx('dice');
      pop('total',`合计 ${history[0]} 点${kept.size?' · 保留 '+kept.size+' 颗':''}`);
      el('rolls').textContent='最近 · '+history.join(' / ');
    }
    function coin(clear=false){
      const c=el('coin');
      c.getAnimations?.().forEach(a=>a.cancel());
      if(clear){
        counts=[0,0];recent=[];
        c.querySelector('span').textContent='?';c.classList.remove('back');
      }else{
        const v=draw(2);
        counts[v]++;recent.unshift(v);recent.length=Math.min(12,recent.length);
        H.sfx('coin');
        c.classList.toggle('back',!!v);
        c.querySelector('span').textContent=v?'反面':'正面';
        motion(c,[{transform:'translateY(0) rotateX(0)'},{transform:'translateY(-20px) rotateX(400deg)',offset:.4},{transform:'translateY(2px) rotateX(710deg)',offset:.85},{transform:'none'}],605);
      }
      el('counts').textContent=`正面 ${counts[0]} · 反面 ${counts[1]}`;
      el('track').innerHTML=recent.map(x=>`<i class="${x?'back':''}" title="${x?'反':'正'}"></i>`).join('');
    }

    // Rasterize the stationary wheel once. During a spin the labels and the
    // disc rotate as one object, under a separate fixed pointer.
    const palette=['#148581','#55489e','#b55176','#295ca4','#8652a6','#207361','#b96531','#4b569b'];
    function prepare(){
      const canvas=el('wheel'),n=pool.length;
      disc=document.createElement('canvas');
      disc.dataset.i18nSkip='';
      disc.width=disc.height=canvas.width;
      const c=disc.getContext('2d'),R=disc.width/2;
      c.translate(R,R);c.scale(R/250,R/250);
      const ring=(r,fill,line,width=1)=>{
        c.beginPath();c.arc(0,0,r,0,tau);
        if(fill){c.fillStyle=fill;c.fill()}
        if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
      };
      const metal=c.createLinearGradient(-160,-170,150,177);
      ['#ffdf9f','#cd8441','#ffeda8','#b26224','#fff6dc'].forEach((ink,i)=>metal.addColorStop(i/4,ink));
      ring(248,'#0e1733');ring(244,metal);ring(238,'#38294c','#412137',2);
      ring(222,'#222340',metal,4);
      for(let i=0;i<56;i++){
        c.save();c.rotate(i*tau/56);
        c.translate(230,0);
        ring(3.2,i%2?'#f4b663':'#fff8a9','#9f5734',1.4);
        c.restore();
      }
      if(n>=2&&n<=48){
        pool.forEach((value,i)=>{
          const a0=tau*i/n,a1=tau*(i+1)/n;
          c.beginPath();c.moveTo(0,0);c.arc(0,0,219,a0,a1);c.closePath();
          c.fillStyle=el('unique').checked&&drawn.includes(i)?'#222f47':palette[i%8];
          c.fill();c.lineWidth=1.5;c.strokeStyle='#ffecdd7a';c.stroke();
          c.save();
          c.rotate((a0+a1)/2);
          c.translate(n>12?177:140,0);
          c.textAlign='center';c.textBaseline='middle';
          c.font='bold '+(n>36?15:n>12?18:n<=7?24:22)+'px system-ui,sans-serif';
          c.fillStyle=el('unique').checked&&drawn.includes(i)?'#9ba5bd':'#ffffff';
          c.shadowBlur=3;c.shadowColor='#1c163cbb';
          const chars=Array.from(value);
          const latin=/^[A-Za-zÀ-ÿ0-9 /-]+$/.test(value);
          const label=n>12?String(i+1):latin&&chars.length<=12?value:chars.length>6?chars.slice(0,5).join('')+'…':value;
          c.rotate(Math.PI/2);
          if(latin&&n<=12&&label.includes(' ')){
            const split=label.lastIndexOf(' ');
            c.fillText(label.slice(0,split),0,-13,812/n);
            c.fillText(label.slice(split+1),0,13,690/n);
          }else if(!latin&&n>=6&&n<=12&&chars.length>3){
            const letters=Array.from(label),mid=Math.ceil(letters.length/2);
            c.fillText(letters.slice(0,mid).join(''),0,-13,812/n);
            c.fillText(letters.slice(mid).join(''),0,13,690/n);
          }else c.fillText(label,0,0,n>12?Math.min(65,925/n):Math.min(160,725/n));
          c.restore();
        });
      }
      const shade=c.createRadialGradient(0,0,39,0,0,219);
      shade.addColorStop(0,'#16153a66');shade.addColorStop(.62,'#ffffff12');shade.addColorStop(.97,'#ffffff00');shade.addColorStop(1,'#130b3f55');
      ring(219,shade);ring(42,'#39224366');ring(38,metal,'#70360f',2);
      ring(31,'#273252','#fff1c0',2);
      c.beginPath();
      for(let i=0;i<10;i++){
        const a=(i-2.5)*tau/10,r=i%2?11:21;
        c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
      }
      c.closePath();c.fillStyle=metal;c.fill();
      plot();
    }
    function plot(){
      const c=el('wheel').getContext('2d'),r=disc.width/2;
      c.clearRect(0,0,2*r,2*r);c.save();
      c.translate(r,r);c.rotate(angle);c.drawImage(disc,-r,-r);c.restore();
    }
    function updateList(){
      const n=pool.length,valid=n>=2&&n<=48;
      el('spin-btn').disabled=!valid;
      main.querySelector('[data-pt=new]').hidden=!drawn.length;
      el('info').textContent=!valid?'请输入 2 到 48 项':el('unique').checked?
        '按行抽取 · '+(n-drawn.length)+' / '+n+' 项可抽':'每行一个选项 · 共 '+n+' 项';
      el('list').innerHTML=valid&&(n>12||pool.some(v=>Array.from(v).length>6))?pool.map((v,i)=>
        `<div class="${i===last?'winner':drawn.includes(i)?'removed':''}"><b>${n2(i+1)}</b><span data-i18n-skip>${E(v)}</span></div>`).join(''):'';
      if(last>=0){
        const win=el('list').querySelector('.winner');
        if(win)el('list').scrollTop=win.offsetTop-25;
      }
      el('wlog').innerHTML=winners.length?'最近 · <span data-i18n-skip>'+winners.map(E).join(' / ')+'</span>':'';
      if(el('unique').checked&&drawn.length>=n&&valid){
        el('spin-btn').disabled=true;
        el('info').textContent='本轮抽完了，点“重新入池”再来。';
      }
    }
    function resetWheel(){
      if(spinning)return;
      drag=null;
      el('wheel').setAttribute('aria-label','幸运转盘，顶部指针指向结果');
      pool=names('pt-opts');
      angle=-Math.PI/2-Math.PI/Math.max(2,pool.length);
      last=-1;drawn=[];winners=[];
      el('wout').removeAttribute('data-i18n-skip');
      el('wout').textContent='可以拨动转盘';
      updateList();prepare();
    }
    function spin(force=0){
      if(spinning||el('spin-btn').disabled)return;
      const available=pool.map((_,i)=>i).filter(i=>!drawn.includes(i));
      if(!available.length)return;
      const idx=available[draw(available.length)];
      spinning=true;drag=null;
      for(const control of main.querySelectorAll('.pt-spin button,.pt-spin textarea,.pt-spin input,[data-pt=to-wheel]'))control.disabled=true;
      el('wout').removeAttribute('data-i18n-skip');
      el('wout').textContent='转动中…';
      const from=angle,start=performance.now(),sign=force<0?-1:1;
      const end=mod(-Math.PI/2-(idx+.5)*tau/pool.length);
      const travel=sign*((4+Math.min(3,Math.abs(force)))*tau);
      const target=from+travel+sign*mod((end-from-travel)*sign);
      if(!RoomUI.reduced())H.sfx('roll');
      const step=now=>{
        if(!main.isConnected)return;
        const k=RoomUI.reduced()?1:Math.min(1,(now-start)/2350);
        angle=from+(target-from)*(1-Math.pow(1-k,3));
        plot();
        if(k<1){frame=requestAnimationFrame(step);return}
        angle=end;last=idx;
        if(el('unique').checked)drawn.push(idx);
        winners.unshift(pool[idx]);winners.length=Math.min(4,winners.length);
        spinning=false;
        for(const ctl of main.querySelectorAll('.pt-spin button,.pt-spin textarea,.pt-spin input,[data-pt=to-wheel]'))ctl.disabled=false;
        prepare();updateList();
        el('wheel').setAttribute('aria-label','顶部指针选中第 '+(idx+1)+' 项');
        el('wout').dataset.i18nSkip='';
        pop('wout',(pool.length>12?idx+1+' · ':'')+pool[idx]);
        if(!document.hidden){H.sfx('bell');TableKit.burst(el('wout'),true)}
      };
      step(start);
    }
    const wheel=el('wheel');
    function theta(e){
      const a=wheel.getBoundingClientRect();
      return Math.atan2(e.clientY-a.top-a.height/2,e.clientX-a.left-a.width/2);
    }
    wheel.onpointerdown=e=>{
      if(drag||e.button!==0||spinning||el('spin-btn').disabled)return;
      wheel.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,start:angle,prev:theta(e),distance:0};
    };
    wheel.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      const v=theta(e),delta=mod(v-drag.prev+Math.PI)-Math.PI;
      drag.distance+=delta;drag.prev=v;angle=drag.start+drag.distance;plot();
    };
    wheel.onpointerup=e=>{
      if(drag?.id!==e.pointerId)return;
      const {distance,start}=drag;drag=null;
      if(Math.abs(distance)>.35)spin(distance*.6);
      else{angle=start;plot()}
    };
    wheel.onpointercancel=wheel.onlostpointercapture=e=>{
      if(drag?.id!==e.pointerId)return;
      angle=drag.start;drag=null;plot();
    };
    // Recipes share indexes across languages. A switch must preserve the
    // pointer position, remaining tickets, custom choices and live timer.
    function switchLanguage(){
      document.title=tr('聚会小工具 · 星夜游戏厅');
      display(remaining);
      if(!recipe)return;
      const next=preset(recipe);
      winners=winners.map(v=>next[pool.indexOf(v)]??v);
      pool=next;
      el('opts').value=pool.join('\n');
      prepare();
      if(spinning)return;
      if(last>=0)el('wout').textContent=pool[last];
      updateList();
    }
    window.addEventListener('starry-language',switchLanguage);
    el('opts').oninput=()=>{recipe=null;resetWheel()};
    el('unique').onchange=resetWheel;
    el('dn').onchange=changeDice;

    function result(t){
      pop('gout',copy=t);
      main.querySelector('[data-pt=copy]').hidden=!copy;
      el('members').textContent='';
    }
    function resetBag(){
      bag=[];picks=[];result('');
      members=el('names').value.split(/[\n\r、，,；;]+/).map(v=>v.trim()).filter(Boolean);
      // Equal names need separate, stable labels for a fair draw.
      const counts=new Map(),labels=new Set();
      for(const v of members)counts.set(v,(counts.get(v)||0)+1);
      members=members.map((v,i)=>{
        let name=counts.get(v)>1?v+' ('+(i+1)+')':v;
        while(labels.has(name))name+='·';
        labels.add(name);return name;
      });
      el('size').textContent=members.length+' 人'+(counts.size<members.length?' · 同名按序号区分':'');
    }
    function pick(){
      if(!members.length)return H.toast('先填名字');
      const once=el('norepeat').checked;
      if(!bag.length){bag=shuffle(members);picks=[]}
      const name=once?bag.pop():members[draw(members.length)];
      picks.unshift(name);picks.length=Math.min(picks.length,10);
      H.sfx('pop');
      result('抽中 '+name+(once?' · '+(bag.length?'还剩 '+bag.length+' 人':'本轮抽完，下次重新开始'):''));
      if(picks.length>1)el('members').innerHTML=`<small>最近 · ${picks.map(E).join('、')}</small>`;
    }
    function group(){
      const n=el('gn').valueAsNumber;
      if(members.length<2)return H.toast('至少填两个名字');
      if(!Number.isInteger(n)||n<1||n>Math.min(10,members.length))return H.toast('组数请输入 1 到 '+Math.min(10,members.length)+' 的整数');
      const groups=Array.from({length:n},()=>[]);
      shuffle(members).forEach((name,i)=>groups[i%n].push(name));
      H.sfx('stamp');result(`${members.length} 人 · ${n} 组`);
      el('members').innerHTML=groups.map((g,i)=>`<article><b>第 ${i+1} 组</b><span data-i18n-skip>${g.map(E).join('、')}</span></article>`).join('');
      copy=()=>groups.map((g,i)=>tr(`第 ${i+1} 组`)+'  '+g.join(window.ArcadeLang?.en?', ':'、')).join('\n');
    }
    el('names').oninput=el('norepeat').onchange=resetBag;
    // Recompute from a deadline so the countdown does not slow down in a
    // background tab. Stop all callbacks when the user leaves the tool.
    const clockButton=main.querySelector('[data-pt=clock]');
    const navTime=main.querySelector('nav [data-page="4"]');
    const custom=el('seconds');
    let remaining=total;
    const original=node=>window.ArcadeLang?.source?.(node)??node.textContent;
    const setText=(node,text)=>{if(original(node)!==text)node.textContent=text};
    function display(rem){
      remaining=rem;
      const secs=Math.ceil(rem/1000);
      const live=started!==null;
      setText(el('time'),n2(Math.floor(secs/60))+':'+n2(secs%60));
      el('run').setAttribute('stroke-dashoffset',100*(1-rem/total));
      el('run').classList.toggle('late',secs<=5);
      setText(el('clock-status'),!rem?'时间到':live?'计时中':used?'已暂停':'就绪');
      setText(clockButton,!rem?'再计一次':live?'暂停':used?'继续':'开始');
      setText(navTime,live||used?el('time').textContent:'计时');
      navTime.setAttribute('aria-label','计时 · '+original(el('clock-status'))+' '+el('time').textContent);
      navTime.classList.toggle('pt-running',live||used>0);
      navTime.classList.toggle('pt-late',secs<=5);
      custom.disabled=el('custom').querySelector('button').disabled=live;
      if(presentation){
        setText(presentation.querySelector('output'),el('time').textContent);
        setText(presentation.querySelector('[data-pt=clock]'),original(clockButton));
        setText(presentation.querySelector('[role=status]'),original(el('clock-status')));
        presentation.style.setProperty('--remaining',rem/total);
        presentation.classList.toggle('pt-late',secs<=5);
      }
      for(const b of main.querySelectorAll('[data-sec]')){
        b.disabled=live;b.setAttribute('aria-pressed',+b.dataset.sec*1000===total);
      }
    }
    function tick(){
      clearTimeout(timer);
      if(started===null||!main.isConnected)return;
      const rem=Math.max(0,total-used-Math.max(0,Date.now()-started));
      if(rem<=0){
        started=null;used=total;
        if(!document.hidden){H.sfx('bell');TableKit.burst(presentation?.querySelector('output')||el('time'),true)}
      }else timer=setTimeout(tick,Math.min(220,rem));
      display(rem);
    }
    document.addEventListener('visibilitychange',tick);
    function applyDuration(){
      const n=custom.valueAsNumber;
      if(!Number.isInteger(n)||n<1||n>5999){
        custom.setAttribute('aria-invalid','true');
        H.toast('请输入 1 到 5999 的整数秒数');
        custom.focus();return false;
      }
      restart(n);return true;
    }
    el('custom').onsubmit=e=>{e.preventDefault();if(started===null)applyDuration()};
    custom.oninput=()=>custom.removeAttribute('aria-invalid');
    function finishEditing(){
      return !(custom.value||custom.validity.badInput)||applyDuration();
    }
    function present(){
      if(!finishEditing())return;
      presentation=RoomUI.open('pt-screen','大字计时',
        `<h3>回合计时</h3>
        <output role="timer" aria-live="off"></output>
        <div class="pt-progress" aria-hidden="true"></div><span role="status"></span>
        ${row(btn('clock','开始','teal')+btn('restart','重置','sec'))}`,()=>{presentation=null});
      presentation.querySelector('[data-pt=clock]').onclick=clock;
      presentation.querySelector('[data-pt=restart]').onclick=()=>restart();
      presentation.onkeydown=e=>{
        if(e.code==='Space'&&!e.target.closest('button')){
          e.preventDefault();
          if(!e.repeat)clock();
        }
      };
      display(remaining);
    }
    function clock(){
      if(started!==null){
        used=Math.min(total,used+Math.max(0,Date.now()-started));
        clearTimeout(timer);started=null;display(total-used);
      }else{
        if(!finishEditing())return;
        if(used>=total)used=0;
        started=Date.now();tick();
      }
    }
    function restart(n){
      if(n)total=n*1000;
      custom.value='';
      custom.removeAttribute('aria-invalid');
      clearTimeout(timer);started=null;used=0;display(total);
    }
    main.onclick=e=>{
      const b=e.target.closest('button[data-pt]');
      if(!b||b.disabled)return;
      switch(b.dataset.pt){
        case 'go':return jump(+b.dataset.page);
        case 'home':return H.renderHome();
        case 'hold':{
          const i=+b.dataset.idx;
          if(kept.has(i))kept.delete(i);else kept.add(i);
          paintDice();el('dout').children[i].focus({preventScroll:true});
          el('total').textContent=kept.size===dice.length?'已全锁 · 点骰子解锁':kept.size?'保留 '+kept.size+' 颗':'已全解锁';return;
        }
        case 'unlock':kept.clear();paintDice();pop('total','已全解锁');return;
        case 'dice':return roll();
        case 'coin':return coin();
        case 'clear':return coin(true);
        case 'recipe':recipe=b.dataset.recipe;el('opts').value=preset(recipe).join('\n');return resetWheel();
        case 'spin':return spin();
        case 'new':return resetWheel();
        case 'group':return group();
        case 'pick':return pick();
        case 'reset':return resetBag();
        case 'copy':if(copy)H.copyText(typeof copy==='function'?copy():tr(copy),tr('结果'));return;
        case 'to-wheel':
          if(members.length<2||members.length>48)return H.toast('名单转盘需要 2 到 48 人');
          recipe=null;el('opts').value=members.join('\n');resetWheel();jump(2);return;
        case 'present':return present();
        case 'clock':return clock();
        case 'restart':return restart();
        case 'time':return restart(+b.dataset.sec);
      }
    };
    paintDice();resetBag();resetWheel();restart();
  };
})();
