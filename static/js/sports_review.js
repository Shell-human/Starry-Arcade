/* Replay the command stream the referee confirmed. A three-second local
 * checkpoint bounds seek latency. No predicted frames or network recording. */
window.SportReplay=(()=>{
  'use strict';
  const copy=v=>typeof structuredClone==='function'?structuredClone(v):JSON.parse(JSON.stringify(v));
  const light=s=>{const {track,...data}=s;return copy(data)};
  const pad=n=>String(n).padStart(2,'0');
  function clock(t){const sec=Math.max(0,Math.floor(t));return Math.floor(sec/60)+':'+pad(sec%60)}
  const frames=30;
  class Film {
    constructor(match){
      this.id=match.id;this.round=match.round;this.me=match.seat;
      this.rules=match.rules;this.graphics=match.graphics;
      this.reset(match.state,match.frame);
    }
    // A player refreshing mid-round can opt in to recovering the earlier
    // commands. Yield periodically so loading a long game never locks the UI.
    static async recover(id,g,me,rules,graphics,runs,alive){
      const state=rules.create(g.params);
      const f=new Film({id,round:g.round,seat:me,rules,graphics,state,frame:0});
      let count=0,budget=performance.now();
      for(let i=0;i<runs.length;i+=2){
        const end=runs[i],cmd=runs[i+1];
        if(!Number.isInteger(end)||end<=count||end>g.result.n||!Number.isInteger(cmd))return;
        while(count<end){
          const events=[];
          rules.advance(state,cmd,2,e=>events.push(e));
          f.append(state,++count,cmd,events);
          if(!(count%32)&&performance.now()-budget>7){
            await new Promise(done=>setTimeout(done,0));
            if(!alive())return;
            budget=performance.now();
          }
        }
      }
      if(count!==g.result.n||rules.hash(state)!==rules.hash(g.result.last))return;
      f.seal(g.result);
      return f;
    }
    reset(state,n){
      this.track=state.track;this.first=n;this.n=n;this.keys=[light(state)];
      this.cmd=[];this.moments=[];this.tail=null;this.cursor=-1;this.cached=null;
    }
    append(s,n,command,events=[]){
      if(n!==this.n+1){this.reset(s,n);return}
      this.cmd.push(command);this.n=n;
      if((n-this.first)%90===0)this.keys.push(light(s));
      for(const e of events){
        let title;
        if(this.id==='webracing'){
          if(e.type==='finish')title=e.place===1?'夺冠冲线':e.seat===this.me?'我的冲线':'';
          else if(e.type==='lap'&&e.seat===this.me&&e.lap<s.config.laps)title='第 '+e.lap+' 圈';
          else if(e.type==='eliminate')title='末位淘汰';
          else if(e.type==='token'&&e.seat===this.me&&e.total%5===0)title=e.total+' 颗星';
        }else if(this.id==='websoccer'){
          if(e.type==='goal')title=e.team===this.me?'我方进球':'对方进球';
          if(e.type==='save')title=e.team===this.me?'我方扑救':'对方扑救';
          if(e.type==='pkGoal')title=e.team===this.me?'罚进点球':'对手罚进';
          if(e.type==='pkSave')title=e.team===this.me?'扑出点球':'对手扑救';
          if(e.type==='pkMiss')title=e.why==='out'?'点球偏出':'点球超时';
        }else if(e.type==='valid'&&(e.goal||e.count%10===0)){
          title=(e.goal?'达标 · ':'连拍 ')+e.count+' 拍';
        }else if(e.type==='chain'&&e.rally>=3){
          title='回合 · '+e.rally+' 拍';
        }else if(e.type==='point'){
          title=(e.winner===this.me?'我方':'对方')+' · '+(e.rally>=4?e.rally+' 拍':e.why||'得分');
        }
        if(title){
          this.moments.push({n,title});
          if(this.moments.length>100)this.moments.shift();
        }
      }
    }
    seal(result){
      const offset=this.n-result.n+result.cmd.length;
      if(offset>=0&&offset<result.cmd.length){
        const s=this.position(this.n);
        for(let i=offset;i<result.cmd.length;i++){
          const events=[];
          this.rules.advance(s,result.cmd[i],2,e=>events.push(e));
          this.append(s,this.n+1,result.cmd[i],events);
        }
      }
      if(this.n!==result.n)this.reset({...result.last,track:this.track},result.n);
      this.tail=light(result.last);this.cursor=-1;
    }
    position(n){
      n=Math.max(this.first,Math.min(this.n,Math.round(n)));
      const k=Math.floor((n-this.first)/90),base=this.first+k*90;
      if(this.tail&&n===this.n){
        this.cursor=n;this.cached=copy(this.tail);
      }else if(!this.cached||this.cursor>n||this.cursor<base){
        this.cached=copy(this.keys[k]);this.cursor=base;
      }
      if(this.track)this.cached.track=this.track;
      while(this.cursor<n)this.rules.advance(this.cached,this.cmd[this.cursor++-this.first]);
      return this.cached;
    }
  }
  const raceMode={classic:'竞速',collect:'集星',survival:'淘汰'};
  const courts={hard:'硬地',grass:'草地',clay:'红土'};
  const modes={classic:'常规赛',golden:'金球赛',penalties:'点球决胜',rally:'连续对拉',match:'比赛'};
  function describe(id,g,s){
    if(id==='webracing')return (s.track?.name||'桌面')+' · '+(g.params.direction==='reverse'?'逆向':'')+raceMode[g.params.mode||'classic'];
    if(id==='webtennis')return (courts[g.params.court]||'硬地')+' · '+(modes[g.params.mode]||'网球赛');
    return (modes[g.params.mode]||'常规赛')+(g.params.mode==='golden'?' · '+g.params.limit+' 秒':g.params.mode==='classic'?' · 半场 '+g.params.halfSeconds+' 秒':'');
  }
  function data(id,g){
    const r=g.result,stats=r.stats,s=r.last;
    if(id==='webracing')return stats.map((a,i)=>{
      const car=s.cars[i],marks=g.params.mode==='collect'?['收集',(car.stars||0)+' 星']:
        g.params.mode==='survival'?['存活',clock(((car.outAt||s.tick)-180)/60)]:
        ['单圈',r.best[i]?(r.best[i]/60).toFixed(2)+' 秒':'—'];
      return [marks,['加速次数',a.boosts+' 次'],['尾流',(a.towed/30).toFixed(1)+' 秒'],['碰撞',a.bumps+' 次'],['救援次数',a.falls+' 次']];
    });
    if(id==='websoccer'){
      const total=stats[0].control+stats[1].control,blue=Math.round(100*stats[0].control/(total||1));
      if(g.params.mode==='penalties')return stats.map((a,i)=>[['主罚次数',s.shoot?.attempts?.[i]||0],['罚进',r.scores[i]],['扑救',a.pkSaves]]);
      return stats.map((a,i)=>[['控球',total?(i?100-blue:blue)+'%':'—'],['射门次数',a.shots],['传球成功',a.received+'/'+a.passes],['滑铲次数',a.slides],['铲断',a.tackles],['扑救',a.saves+a.pkSaves]]);
    }
    if(r.duet)return stats.map((a,i)=>[['有效回球',r.scores[i]],['挑高次数',a.lobs],['发球次数',a.serves],['击球次数',a.hits],['目标',g.params.goal+' 拍'],['最佳连拍',r.bestRun+' 拍']]);
    return stats.map(a=>[['得分',a.points],['击球次数',a.hits],['挑高次数',a.lobs],['发球直得',a.aces],['发球失误数',a.faults],['最长回合',a.longest+' 拍']]);
  }
  function report({el,S,host,film,meta,credit,recover}){
    const H=Hub,g=S.game,r=g.result,id=S.game_id;
    const cv=()=>el.querySelector('.sp-film canvas');
    const banner=H.renderEndedBanner(g.winner,host);
    if(!r?.last||!r.stats){
      el.innerHTML=banner;
      return {stop(){}};
    }
    const race=id==='webracing',tennis=id==='webtennis';
    const me=g.seats.findIndex(a=>a.id===S.you);
    const name=(i,n=true)=>n?g.seats[i]?.name||('电脑 · '+meta.teams[i]):meta.teams[i];
    const shoot=!!r.pk&&g.params.mode!=='penalties';
    const ui=v=>window.ArcadeLang?.t(String(v),'arcade')??v;
    const classic=race&&(g.params.mode||'classic')==='classic';
    const score=i=>{
      if(classic&&!r.last.cars[i].crossing)return '未冲线';
      if(!race&&r.entered?.[i]===false)return '未参赛';
      if(race&&(r.noContest||r.last.cars[i].entered===false))return '未参赛';
      if(race)return '第 '+r.scores[i]+' 名';
      if(shoot)return r.scores[i]+'（点 '+r.pk[i]+'）';
      return r.scores[i]+(tennis?(g.params.mode==='rally'?' 拍':' 局'):' 球');
    };
    const value=data(id,g),place=r.scores.map((_,i)=>i);
    if(race)place.sort((a,b)=>r.scores[a]-r.scores[b]);
    const full={...r.last,track:film?.track};
    const title=describe(id,g,full),duration=clock(r.last.tick/60);
    const moments=film?.moments||[];
    const gallery=film&&film.n>film.first+1;
    const html=`<div class="sp-result" data-game="${id}">
       <div class="sp-film" ${film?'':'hidden'}><canvas aria-label="比赛回放"></canvas>
         <div class="ax-replay" ${gallery?'':'hidden'}>
          <button class="sec" data-play>回放</button>
          <input type="range" min="0" max="1" step="1" value="1" aria-label="比赛进度">
          <output></output><button class="sec" data-rate aria-label="半速回放" aria-pressed="false">1×</button>
         </div>
         ${gallery?`<div class="sp-clips">
          <button class="sec" data-clip="-1" aria-pressed="true">最后 8 秒</button>
          <button class="sec" data-clip="-2">${film.first?'重连后':'整场'}</button>
          ${moments.map((m,j)=>`<button class="sec" data-clip="${j}">${clock(m.n/frames)} ${H.esc(m.title)}</button>`).reverse().join('')}
         </div>`:''}
       </div>
       <div class="sp-table"><div class="sp-caption"><strong>${title}</strong><small>${duration}</small></div>
        ${place.map(i=>`<section class="sp-card" style="--hue:${meta.colors[i]}">
          <header><b>${r.winner===i?'★ ':''}<bdi${g.seats[i]?' translate="no"':''}>${H.esc(name(i))}</bdi>${i===me?' · 我':''}</b><strong>${score(i)}</strong></header>
          <dl>${value[i].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
        </section>`).join('')}
        ${(!film||film.first)&&me>=0&&r.n?'<button data-sp-recover class="teal">载入整场回放</button>':''}
        <button data-sp-print class="sec">保存战报</button>
       </div></div>`;
    el.innerHTML=banner+html+credit;
    const q=s=>el.querySelector(s);
    const again=q('.result-line button');
    const reload=q('[data-sp-recover]');
    if(reload)reload.onclick=()=>{
      if(!reload.disabled){
        reload.disabled=true;reload.textContent='正在载入…';
        recover(()=>{reload.disabled=false;reload.textContent='重新载入整场回放'});
      }
    };
    if(again){again.disabled=true;setTimeout(()=>{if(again.isConnected)again.disabled=false},620)}
    let raf=0,playing=false,slow=false,now=0,first=0,last=0,fid=0,ro=null,renderer=null,state=full;
    const toggle=q('[data-play]'),slider=q('.sp-film input'),rate=q('[data-rate]'),label=q('.sp-film output');
    const ready=()=>cv()?.isConnected;
    function display(cut=false){
      if(!film||!ready())return;
      const canvas=cv();
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const d=Math.min(2,Math.max(1.35,devicePixelRatio||1));
      if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
        canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);cut=true;
      }
      if(cut&&renderer?.reset)renderer.reset();
      state=film.position(fid);
      renderer.draw(state,{seat:me,replay:true,reduced:RoomUI.reduced(),cut});
      label.textContent=clock(fid/frames);
    }
    function seek(t,cut=false){
      const n=first+Math.round(t*(last-first));
      slider.value=String(Math.round(t*Number(slider.max)));
      if(n!==fid||cut){fid=n;display(cut)}
    }
    function pause(){
      cancelAnimationFrame(raf);playing=false;
      toggle.textContent=fid>=last?'回放':'继续';toggle.setAttribute('aria-pressed','false');
    }
    function play(){
      if(playing){pause();return}
      if(fid>=last)seek(0,true);
      playing=true;toggle.textContent='暂停';toggle.setAttribute('aria-pressed','true');
      let progress=fid,prior=fid;
      now=performance.now();
      const step=t=>{
        if(!ready()){pause();return}
        progress+=(t-now)*frames*(slow?.0005:.001);now=t;
        if(progress>=last){seek(1);pause();return}
        if(Math.floor(progress)!==prior){
          prior=Math.floor(progress);seek((prior-first)/(last-first));
        }
        raf=requestAnimationFrame(step);
      };
      raf=requestAnimationFrame(step);
    }
    function pick(j,autostart=false){
      pause();
      const moment=moments[j];
      last=moment?Math.min(film.n,moment.n+27):film.n;
      first=j===-2?film.first:Math.max(film.first,last-8*frames);
      slider.max=String(Math.max(1,Math.ceil((last-first)*1000/frames)));
      el.querySelectorAll('[data-clip]').forEach(e=>e.setAttribute('aria-pressed',+e.dataset.clip===j));
      seek(1,true);pause();
      if(autostart)play();
    }
    const redraw=()=>display(true);
    if(film){
      renderer=new film.graphics.Renderer(cv());
      window.addEventListener('starry-language',redraw);
      ro=new ResizeObserver(()=>display(true));ro.observe(cv());
      pick(-1);
      toggle.onclick=play;
      slider.oninput=()=>{pause();seek(+slider.value/+slider.max,true);pause()};
      rate.onclick=()=>{slow=!slow;rate.textContent=slow?'½×':'1×';rate.setAttribute('aria-pressed',slow)};
      el.querySelectorAll('[data-clip]').forEach(b=>b.onclick=()=>pick(+b.dataset.clip,true));
    }
    q('[data-sp-print]').onclick=()=>{
      pause();
      const when=film?clock(fid/frames):duration;
      const canvas=film?cv():null;
      const label=r.noContest?(race?'无人参赛':'未实际参赛 · 本局不计分'):classic&&r.winner<0?'无人完赛':
        r.duet?(r.cleared?'协作达标':'挑战结束'):r.winner<0?'双方战平':r.scores.length>2?'率先完赛':'获胜';
      const result=n=>{
        if(r.winner<0)return ui(label);
        const team=ui(meta.teams[r.winner]);
        const player=n?g.seats[r.winner]?.name||ui('电脑')+' · '+team:team;
        return player+' '+ui(race?'取得第一名':label);
      };
      HallPrints.open({key:id,accent:meta.colors[Math.max(0,me)],
        info:n=>({label:title,frame:when+' / '+duration,result:result(n),
          detail:r.duet?'最佳连拍 '+r.bestRun+' 拍 · 目标 '+g.params.goal+' 拍':race?(g.params.mode==='collect'?'累计收集星星':'桌面飞车 · '+title):'终场 '+r.scores.join(' 比 ')+(shoot?' · 点球 '+r.pk.join(' 比 '):'')}),
        draw:(c,w,h,n)=>{
          const {text,block}=HallPrints,wide=canvas&&(!tennis||canvas.width>canvas.height);
          if(canvas){
            const width=wide?w:226,height=wide?235:h;
            const d=Math.min(width/canvas.width,height/canvas.height);
            const a=d*canvas.width,b=d*canvas.height;
            c.save();c.beginPath();c.roundRect((width-a)/2,(height-b)/2,a,b,10);c.clip();
            c.drawImage(canvas,(width-a)/2,(height-b)/2,a,b);c.restore();
          }
          const gap=wide?5:12;
          place.forEach((i,j)=>{
            const tw=wide?(race?229:w):canvas?222:w;
            const th=wide?(race?70:70):(h-14)/place.length-gap;
            const x=wide?(race?235*(j%2):0):canvas?240:0;
            const y=wide?245+(race?Math.floor(j/2):j)*76:6+j*(th+gap);
            block(c,x,y,tw,th,10,'#1a2f4e');
            text(c,name(i,n),x+10,y+21,17,750,meta.colors[i],'left',tw-90);
            text(c,score(i),x+tw-10,y+21,17,750,'#fff3b0','right',76);
            if(!wide&&th>=149){
              for(const [k,[a,b]] of value[i].slice(0,5).entries()){
                text(c,a,x+12,y+50+25*k,15,660,'#c4d8ef');
                text(c,''+b,x+tw-12,y+50+25*k,16,820,'#eeffff','right');
              }
            }else text(c,value[i].slice(0,race?2:4).map(([a,b])=>ui(a)+' '+ui(b)).join('  '),x+10,y+49,14,670,'#c5d9eb','left',tw-18);
          });
        }});
    };
    return {stop(){window.removeEventListener('starry-language',redraw);pause();ro?.disconnect();renderer?.dispose?.()}};
  }
  return {Film,report,light,describe,clock};
})();
