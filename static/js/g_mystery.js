/* The public stage never contains the local role, action, vote or notes.
 * A private sheet is destroyed on blur, phase change, timeout and exit. */
window.Mystery=(()=>{
  'use strict';
  const keys=['avalon','werewolf','undercover'];
  const H=Hub, esc=H.esc, me=s=>s.players.find(p=>p.is_me);
  const $=q=>document.querySelector(q);
  const stages={night_guard:'守卫',night_wolf:'狼人',night_witch:'女巫',night_seer:'预言家'};
  const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const code=p=>String(p.n).padStart(2,'0');
  const member=(s,id)=>s.players.find(p=>p.id===id);
  const person=(s,id,own=false)=>{
    const p=member(s,id);
    return p?`<bdi data-i18n-skip>${code(p)} · ${esc(p.name)}</bdi>${own&&p.is_me?'（我）':''}`:'—';
  };
  const dot=(text,extra='')=>`<span class="my-tag ${extra}">${text}</span>`;
  const pill=(cmd,name,cls='sec',attrs='')=>`<button type="button" data-my="${cmd}" class="${cls}" ${attrs}>${name}</button>`;
  const room=()=>H.getState()?.game?.classic;
  const header=(title,hint='')=>`<h3>${title}</h3>${hint?`<p class="my-soft">${hint}</p>`:''}`;
  const row=buttons=>`<div class="my-line">${buttons}</div>`;
  const small=(text)=>`<div class="my-sub">${text}</div>`;
  let s=null,root=null,epoch='',crew=[],memory={},clock=0,pick=null;
  function send(op,packet={},at=s){
    if(!at||at.stamp!==room()?.stamp||at.epoch!==room()?.epoch)return H.toast('阶段已更新');
    H.sendAction(op,{stamp:at.stamp,epoch:at.epoch,...packet});
  }
  function hide(){
    if($('.my-sheet'))H.closeModal();
  }
  function protect(){
    if($('.my-private'))H.closeModal();
  }
  function cleanup(){
    hide();clearTimeout(clock);
    root=s=null;pick=null;crew=[];memory={};epoch='';
  }
  function sheet(kind,title,content,privateView=false){
    const pane=RoomUI.open('my-sheet my-'+kind+(privateView?' my-private':''),title,content,()=>{
      clearTimeout(clock);
      pick=null;
    });
    if(privateView){
      // Use the deadline, so a backgrounded timer never grants extra time.
      const until=Date.now()+30000;
      pane.insertAdjacentHTML('beforeend',`<div class="my-expiry">
        <span role="timer" aria-live="off"><b>30</b> 秒后收起</span>
        <span>离开窗口立即收起</span></div>`);
      const meter=pane.querySelector('.my-expiry');
      const tick=()=>{
        if(!pane.isConnected)return;
        const left=until-Date.now();
        if(left<=0)return protect();
        meter.querySelector('b').textContent=Math.ceil(left/1000);
        meter.classList.toggle('my-last-five',left<=5000);
        meter.style.setProperty('--remaining',left/30000);
        clock=setTimeout(tick,Math.min(left,1000));
      };
      tick();
    }
    pane.addEventListener('click',dispatch);
    return pane;
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)protect()});
  window.addEventListener('blur',protect);
  window.addEventListener('pagehide',protect);
  function confirmAction(op,packet,title,note,button='确定',theme='teal'){
    const state=s;
    const panel=sheet('check','确认选择',header(title,note)+row(pill('cancel','再想想')+pill('ok',button,theme)),true);
    panel.querySelector('[data-my=ok]').onclick=()=>{hide();send(op,packet,state)};
  }

  // Wide, uncropped silhouettes. Colour and architecture distinguish the scenes.
  const scenes=new Map();
  function panorama(game,day){
    const code=game==='werewolf'&&day?'village-day':game;
    if(!scenes.has(code))scenes.set(code,drawScene(game,day));
    return scenes.get(code);
  }
  function drawScene(game,day){
    const castle=game==='avalon',city=game==='undercover';
    const colors=castle?['#205f72','#a4d4ce','#34506c','#132947','#ffedb5']:
      city?['#693660','#f1a677','#7c4c68','#262044','#ffdf8f']:
      day?['#4a7797','#ffc67e','#537789','#163047','#fff4c4']:
      ['#202346','#7173ab','#393c6c','#111a3c','#f8ead4'];
    const [a,b,c,d,e]=colors, id='my-'+game;
    const hills=`<path d="M0 108L85 45 124 72 160 54 228 82 300 33 382 83 420 57 514 93 588 54 640 82V176H0" fill="${c}"/>
      <path d="M0 113L99 92 192 113 250 91 301 104 345 86 391 102 453 79 524 107 615 72 640 91V176H0" fill="${d}" opacity=".62"/>`;
    const keep=`<g fill="${d}">
      <path d="M323 143L370 107H419V86H449V68H491V92H530V110L624 138V176H322Z"/>
      ${[94,64,78,48,72,87].map((y,i)=>{
        const x=397+i*24,w=i===3?25:16;
        return `<path d="M${x} 119V${y}h-4l${w/2+4}-${w+5} ${w/2+4} ${w+5}h-4V119Z"/>
          <path stroke="${d}" stroke-width="1.5" d="M${x+w/2} ${y-w-3}v-10"/>
          <path fill="${i%2?'#ff9f8e':e}" d="M${x+w/2} ${y-w-14}l12 3 -12 3Z"/>
          <rect x="${x+w/2-1.5}" y="${y+5}" rx="1.5" width="3" height="8" fill="${e}"/>`
      }).join('')}</g>`;
    const buildings=seq(22,i=>{
      const y=41+(i*31%68);
      return `<g transform="translate(${30*i},${y})"><path fill="${i%2?c:d}" d="M0 150V0H8V-5H23V0H33V150"/>
        ${seq(10,j=>`<rect x="${4+j%3*8}" y="${10+Math.floor(j/3)*14}" width="4" height="7" fill="${e}" opacity="${(j+i)%3?.8:.1}"/>`)}</g>`;
    });
    const trees=seq(36,i=>{
      const x=i*20-15,y=(i*37%35)+91-(i>28?25:0),k=.61+(i*5%7)/13;
      return `<path transform="translate(${x} ${y})scale(${k})" d="M0 0L-10 21H-5L-16 35H-9L-23 52H-6V68H6V52H23L9 35H16L5 21H10Z" fill="${d}"/>`;
    });
    return `<svg viewBox="0 0 640 168" class="my-art" aria-hidden="true" preserveAspectRatio="xMaxYMid slice">
      <defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
      <rect width="640" height="168" fill="url(#${id})"/>
      ${seq(68,i=>`<circle cx="${(41+i*123.11)%630}" cy="${(i*101.3+5)%105}" r="${i%3?.85:1.3}" fill="white" opacity=".72"/>`)}
      <g fill="${e}"><circle cx="529" cy="67" r="57" opacity=".09"/><circle cx="529" cy="67" r="42" opacity=".16"/><circle cx="529" cy="67" r="32"/></g>
      ${city?buildings:hills+(castle?keep:'')+trees}
      <path d="M0 110Q180 136 273 122T650 139V172H0" fill="${d}"/>
      ${city?`<path d="M200 138H640M366 120V76M576 120V76M230 116Q321 114 366 73Q462 149 576 73Q620 105 680 108" stroke="${e}" stroke-width="3" fill="none"/>`:''}
    </svg>`;
  }
  const crest={
    avalon:'M13 17L32 8L51 17V30Q51 44 32 56Q13 44 13 30Z M22 28L26 36H38L42 28L37 31L32 23L27 31Z M26 41H38',
    werewolf:'M12 13L13 33L23 46L32 54L41 46L51 33L52 13L40 20L32 17L24 20Z M20 29L27 33M44 29L37 33M28 41H36L32 45Z',
    undercover:'M8 32Q32 5 56 32Q32 59 8 32ZM32 22A10 10 0 1 0 32.1 22ZM32 30A2 2 0 1 0 32.1 30Z'
  };
  function emblem(k,privateCard=false){
    const seal=privateCard?`<circle cx="32" cy="32" r="38" fill="#101934" stroke-width="1.7"/>
      <circle cx="32" cy="32" r="34" stroke-dasharray=".4 4" stroke-width="1.4"/>
      ${seq(4,i=>`<path transform="rotate(${i*90} 32 32)" d="M32-12 36-6 32 0 28-6Z" stroke-width="1" fill="currentColor"/>`)}
      <g stroke-width="1.8"><path d="M-71 32H-20M84 32H135M-51 26H-27M91 26H115" opacity=".6"/>
      <path d="M-67 26l6 6-6 6-6-6ZM131 26l6 6-6 6-6-6Z"/></g>`:'';
    return `<svg viewBox="${privateCard?'-13 -13 90 90':'0 0 64 64'}" class="my-crest" fill="none"
      aria-hidden="true" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
      ${seal}<path d="${crest[k]}"/></svg>`;
  }
  const privateHint={
    梅林:'你知道部分邪恶成员。暗中引导队伍，藏好身份。',
    派西维尔:'保护梅林。注意分辨梅林与莫甘娜。',
    忠臣:'观察表决和任务记录，找出可信的队友。',
    刺客:'三次任务成功后，还有一次刺杀梅林的机会。',
    莫甘娜:'在派西维尔眼中，你和梅林无法区分。',
    莫德雷德:'梅林看不见你的阵营。',
    奥伯伦:'你与其他邪恶成员互不相认。',
    爪牙:'配合队友，设法让三次任务失败。'
  };
  function peek(){
    if($('.my-private'))return hide();
    if(!s||s.phase==='ended')return;
    const p=me(s),a=s.avalon,ww=s.game==='werewolf',uc=s.game==='undercover';
    const secret=uc?p.word||'空白牌':p.role;
    let body='',actions='';
    if(a){
      body=`<b>${p.alignment==='evil'?'邪恶阵营':'正义阵营'}</b><p>${privateHint[p.role]}</p>`
       +a.knowledge.map(k=>`<p>${esc(k.name)} · ${esc(k.note)}</p>`).join('')
       +a.lady_results.map(k=>`<p>查验 ${esc(k.name)} · ${k.alignment==='evil'?'邪恶':'正义'}</p>`).join('');
      if(s.phase==='quest'&&p.in_proposal&&!p.has_quest_voted){
        actions=secretPick('提交任务票',[
          ['success','任务成功',{success:true}],
          ...(p.alignment==='evil'?[['fail','任务失败',{success:false}]]:[])
        ],'quest');
      }else if(s.phase==='assassinate'){
        if(a.my_role_key==='assassin')actions=targetPick('刺杀梅林','assassinate',p=>!p.is_me);
        else body+='<p>等待刺客选出梅林。</p>';
      }
    }else if(ww){
      body=`<p>${esc(p.role_desc)}</p>`;
      const others=s.players.filter(q=>q.teammate);
      if(others.length)body+=`<p>同伴 · ${others.map(q=>person(s,q.id)).join('、')}</p>`;
      if(s.checks?.length)body+=`<div class="my-checks">${[...s.checks].reverse().map(r=>`<p>第 ${r.day} 夜 · ${esc(r.target)}　${r.is_wolf?'狼人':'好人'}</p>`).join('')}</div>`;
      if(stages[s.phase]){
        if(!p.alive||p.role!==stages[s.phase])body+='<p>请闭眼等待。</p>';
        else if(s.phase==='night_guard'){
          if(s.last_guard)body+=`<p>上次守护 ${person(s,s.last_guard)}，不能连守。</p>`;
          actions=targetPick('选择守护对象','night_act',q=>q.alive&&q.id!==s.last_guard);
        }else if(s.phase==='night_wolf'){
          actions=targetPick('选择袭击目标','night_act',q=>q.alive&&!q.is_me&&!q.teammate)
            +'<p class="my-soft">同伴都选好后行动。平票时从最高票中随机选取。</p><div class="my-pack">'+pack()+'</div>';
        }else if(s.phase==='night_witch'){
          const w=s.witch;
          body+=`<p>今晚被袭击 · <b>${esc(w.tonight_target||'无人')}</b></p>
            <p>解药 ${+w.save} 瓶 · 毒药 ${+w.poison} 瓶</p>`;
          if(!w.can_save&&w.save&&w.tonight_target)body+='<p>只有第一晚能自救。</p>';
          const actionsList=[['pass','不用药',{choice:'pass'}]];
          if(w.can_save)actionsList.unshift(['save','使用解药',{choice:'save'}]);
          if(w.poison)actionsList.push(...s.players.filter(q=>q.alive&&!q.is_me).map(q=>[q.id,'毒 '+person(s,q.id),{choice:'poison',target:q.id}]));
          actions=secretPick('选择今晚的行动',actionsList,'night_act');
        }else actions=targetPick('选择查验对象','night_act',q=>q.alive&&!q.is_me);
      }
    }else if(uc){
      body=p.word?'<p>别念出原词，用一句话描述它。</p>':'<p>你属于卧底方。根据其他人的描述隐藏身份，被投出局后可以反猜一次平民词。</p>';
    }
    if(!p.ready&&['reveal','role'].includes(s.phase))actions=row(pill('ready','我已记住，收起','gold'));
    if(!actions)actions=row(pill('cancel','收好卡片','teal'));
    sheet('identity','查看手牌',`<div class="my-face" data-scene="${s.game}">
      ${emblem(s.game,true)}<span>第 ${code(p)} 席 · 仅自己可见</span>
      <h3 ${uc&&p.word?'data-i18n-skip':''}>${esc(secret)}</h3>${body}</div>${actions}`,true);
  }

  function pack(){
    return Object.entries(s.pack||{}).map(([id,target])=>`<p>${person(s,id)} → ${person(s,target)}</p>`).join('');
  }
  function secretPick(label,items,op){
    // Attach data to the list, never to the public DOM.
    pick={op,items,at:s,chosen:-1};
    return `<div class="my-choices"><b>${label}</b><div class="my-options">
      ${items.map(([id,text],i)=>pill('select',text,'sec',`data-seat="${id}" data-index="${i}" aria-pressed="false"`)).join('')}
      </div><div class="my-commit">${row(pill('cancel','取消')+pill('commit','确认选择','teal','disabled'))}</div></div>`;
  }
  function targetPick(label,op,test,options=[]){
    return secretPick(label,[...s.players.filter(test).map(p=>[p.id,person(s,p.id,true),{target:p.id}]),...options],op);
  }
  function choose(title,make){
    hide();
    const body=make(), state=pick;
    sheet('choose',title,header(title)+body,true);
    pick=state;
  }
  function vote(){
    const eligible=p=>p.alive&&!p.is_me&&(!s.runoff.length||s.runoff.includes(p.id));
    const current=Object.hasOwn(s,'my_vote')?small('当前 · '+(s.my_vote?person(s,s.my_vote):'弃票')):'';
    choose(s.game==='undercover'?'投票揪卧底':'投票放逐',()=>current+targetPick(
      s.runoff.length?'平票加赛 · 只能选最高票的候选人':'选定后请确认，揭晓前可以改票','vote',eligible,
      s.game==='werewolf'?[['skip','弃票',{target:null}]]:[]));
  }
  function notebook(){
    sheet('notes','私人标记',header('私人标记','点选或取消。仅本页可见，刷新或退出房间时清空。')+
      `<div class="my-pads">${s.players.filter(p=>!p.is_me).map(p=>
       `<div><span class="${p.alive?'':'gone'}">${person(s,p.id)}</span>
       ${['可信','存疑','留意'].map((s,i)=>pill('mark',s,'sec',`data-tag="${i}" data-seat="${p.id}" aria-pressed="${memory[p.id]===i}"`)).join('')}</div>`).join('')}</div>`
       +row(pill('cancel','收起','teal')),true);
  }
  // Only completed public team votes and aggregated quest results.
  function chronicle(){
    const a=s.avalon;
    return [...a.decisions].reverse().map(d=>{
      const q=d.approved?a.quest_results[d.quest-1]:null;
      const suffix=q?` · ${q.success?'成功':'失败'} · ${q.fails} 张失败票`:'';
      return `<article class="my-event"><div>
        <b>任务 ${d.quest} · ${d.approved?'通过':'否决'}${suffix}</b><span>${d.yes.length} 赞成 / ${s.players.length-d.yes.length} 反对</span>
        </div><p>队长 ${person(s,s.players[d.captain-1].id)}</p>
        <div class="my-flags">${s.players.map(p=>`<span class="${d.yes.includes(p.n)?'pro':'con'} ${d.crew.includes(p.n)?'sent':''}">
          <bdi data-i18n-skip>${code(p)} ${esc(p.name)}</bdi> ${d.yes.includes(p.n)?'赞成':'反对'}</span>`).join('')}</div></article>`;
    }).join('');
  }
  function statements(arr){
    return arr?.length?`<div class="my-clues">${arr.map(c=>`<p><bdi>${esc(c.name)}</bdi><span data-i18n-skip>${esc(c.text)}</span></p>`).join('')}</div>`:'';
  }
  function summary(a){
    return a.again?'平票加赛':a.tied?'平票，无人出局':a.tally.length?esc(a.tally[0].name)+' 出局':'无人出局';
  }
  function ballotBook(){
    return [...s.ballots].reverse().map(a=>`<article class="my-event">
      <div><b>${a.round} · ${a.revote?'加赛 · ':''}${summary(a)}</b><span>${a.dawn&&!a.revote?(a.dawn.length?'昨夜离场 · '+a.dawn.map(esc).join('、'):'平安夜'):''}</span></div>
      <div class="my-flags">${a.tally.map(item=>dot(esc(item.name)+' '+item.count+' 票')).join('')}${a.skip?dot('弃票 '+a.skip):''}</div>
      ${statements(a.clues)}</article>`).join('');
  }
  function record(){
    const book=s.avalon?chronicle():ballotBook();
    const prompt=s.avalon?'金边标出入队玩家。只展示已揭晓的组队表决。':'只展示结算后的总票数，最多保留 24 次。';
    sheet('records','本局记录',header('本局记录',prompt)+
      (s.game==='undercover'&&s.clues.length?`<article class="my-event"><b>本轮描述</b>${statements(s.clues)}</article>`:'')+
      book+`<div class="my-log"><b>最新动态</b>${[...s.log].reverse().map(v=>`<p>${esc(v)}</p>`).join('')}</div>`);
  }
  const accent={avalon:'#ffda87',werewolf:'#c4bdff',undercover:'#ffada4'};
  const titles={village:'好人阵营获胜',pack:'狼人阵营获胜',evil:'邪恶阵营获胜',good:'正义阵营获胜',civilian:'平民方获胜',spy:'卧底方获胜'};
  function winning(t,p){
    if(t.avalon)return p.alignment===t.winner_key;
    if(t.game==='werewolf')return (p.role==='狼人')===(t.winner_key==='pack');
    return (p.role==='平民')===(t.winner_key==='civilian');
  }
  function victory(){
    const t=s,a=t.avalon;
    const detail=a?`${a.quest_results.filter(q=>q.success).length} 次成功 · ${a.quest_results.filter(q=>!q.success).length} 次失败`:
      t.game==='undercover'?t.winner.split('！').at(-1):`${t.alive_count} 人留在场上`;
    const frame=a?`${a.decisions.length} 次组队`:t.game==='werewolf'?`第 ${t.day} 天`:`第 ${t.last_ballot?.round||t.round} 轮`;
    HallPrints.open({key:t.game,accent:accent[t.game],info:()=>({label:'身份揭晓',frame,detail,result:titles[t.winner_key]}),
      draw:(ctx,w,h,names)=>{
        const cols=t.players.length>8?2:1;
        const step=Math.min(62,Math.floor(h/Math.ceil(t.players.length/cols)));
        const width=w/cols-8,top=(h-step*Math.ceil(t.players.length/cols))*.5;
        const {text,block,spark}=HallPrints;
        t.players.forEach((p,i)=>{
          const x=i%cols*(width+8)+4,y=top+Math.floor(i/cols)*step,mid=y+step*.5;
          const win=winning(t,p);
          block(ctx,x,y+3,width,step-6,10,win?'#12403f':'#182640',win?'#4c9381':'#223a5e');
          if(win)spark(ctx,x+17,mid,8,'#ffe5aa');
          const compact=cols===2&&window.ArcadeLang?.en;
          text(ctx,names?p.name:code(p)+' 号玩家',x+31,mid,cols===1?18:compact?14:15,600,'#edf6ff','left',width-(cols===1?175:compact?137:114));
          text(ctx,p.role,x+width-13,mid,cols===1?18:compact?13:15,730,win?'#95fad2':'#c0cedb','right',cols===1?130:compact?90:73);
        });
      }});
  }
  function verdict(){
    const why=s.avalon?esc(s.avalon.win_reason):s.game==='undercover'?esc(s.winner):'本局身份全部揭晓';
    return `<div class="my-verdict"><h3>${titles[s.winner_key]}</h3>${small(why)}
      ${row(pill('print','保存战报','gold')+(s.is_host?pill('again','再来一局','teal')+pill('lobby','回准备区'):''))}
      <div class="my-faces">${s.players.map(p=>`<div class="${winning(s,p)?'won':''}">
        <bdi>${person(s,p.id,true)}</bdi><b>${esc(p.role)}</b>${p.word?`<small data-i18n-skip>${esc(p.word)}</small>`:''}
      </div>`).join('')}</div></div>`;
  }
  function missions(a){
    const positives=a.quest_results.filter(q=>q.success).length;
    return `<div class="my-path"><div><b>正义 ${positives}</b><span>五局三胜</span><b>邪恶 ${a.quest_results.length-positives}</b></div>
      <div class="my-medals">${a.team_sizes.map((n,i)=>{
        const q=a.quest_results[i],live=s.phase!=='ended'&&!q&&i===a.quest_idx;
        return `<div class="${q?q.success?'success':'fail':live?'current':''}">
          <b>${q?q.success?'✓':'×':i+1}</b><small>${n} 人${i===3&&s.players.length>=7?' · 双败':''}</small>
        </div>`;
      }).join('')}</div></div>`;
  }
  function heading(){
    const p=me(s),a=s.avalon,ph=s.phase;
    const day=ph==='day_vote'||ph==='hunter'||ph==='ended';
    let title,detail;
    if(a){
      title=ph==='ended'?'终局':ph==='assassinate'?'梅林的命运':ph==='lady'?'湖中仙女':`任务 ${a.quest_idx+1}`;
      detail=ph==='ended'?`${a.decisions.length} 次组队`:a.reject_count?`连续否决 ${a.reject_count} / 5`:
        ph==='assassinate'?'刺客行动':`正义 ${s.players.length-a.evil_count} 人 · 邪恶 ${a.evil_count} 人`;
    }else if(s.game==='werewolf'){
      title=ph==='hunter'?'猎人回合':`第 ${s.day} ${day?'天':'夜'}`;
      detail=ph==='ended'?titles[s.winner_key]:stages[ph]?stages[ph]+'请睁眼':
        ph==='role'?'查看身份，准备入夜':ph==='hunter'?'猎人可以开枪':s.dawn.length?'昨夜离场 · '+s.dawn.map(esc).join('、'):'平安夜';
    }else{
      title=ph==='last_guess'?'空白牌反猜':`第 ${ph==='ended'?s.last_ballot?.round||s.round:s.round} 轮`;
      detail=`在场 ${s.alive_count} / ${s.players.length} 人 · ${s.settings.blank==='on'?'有空白牌':'经典双词'}`;
    }
    return `<div class="my-banner">${panorama(s.game,day)}<div><b>${title}</b><span>${detail}</span></div></div>
      ${a?missions(a):''}
      <nav class="my-nav">${ph!=='ended'?pill('peek',emblem(s.game)+(s.game==='undercover'?'看词':'身份卡'),'my-view')+pill('notes','标记'):''}
      ${pill('record','记录')}</nav>`;
  }

  function seats(select=false){
    const a=s.avalon, ph=s.phase;
    const waiting=ph==='role'||ph==='reveal';
    return `<div class="my-seats ${select?'selectable':''}">
      ${s.players.map(p=>{
        const selected=crew.includes(p.id);
        const tag=select?selected?'已选':'':p.id===s.speaker?'发言':p.id===s.up_next?.[0]?'下一位':
          p.is_lady_holder&&ph==='lady'?'仙女':
          waiting&&p.ready?'就绪':a&&ph==='vote'&&p.has_voted?'已投':
          a&&ph==='quest'&&p.has_quest_voted?'已交':p.in_proposal?'出发':!p.alive?p.role||'出局':p.is_leader?'队长':'';
        const body=`<i>${code(p)}</i><bdi>${esc(p.name)}${p.is_me?' · 我':''}</bdi>${tag?`<small>${tag}</small>`:''}`;
        const cls=[p.is_me?'self':'',!p.alive?'gone':'',p.id===s.speaker||p.in_proposal||selected?'focus':'',p.is_leader?'leader':''].join(' ');
        return select?pill('team',body,cls,`aria-pressed="${selected}" data-seat="${p.id}"`):`<div class="${cls}">${body}</div>`;
      }).join('')}</div>`;
  }
  function progress(n,total,what){
    return `<div class="my-progress"><span><i style="width:${100*n/total}%"></i></span>${what} ${n} / ${total}</div>`;
  }
  const next=(label,op)=>s.is_host?`<div class="my-push">${pill(op,label,'sm sec')}</div>`:'';
  function ballot(){
    const v=Object.hasOwn(s,'my_vote');
    return `<h3>${s.runoff.length?'平票加赛':s.game==='undercover'?'投票揪卧底':'投票放逐'}</h3>
      ${progress(s.votes_count,s.alive_count,'已投')}
      ${s.runoff.length?small('候选人 · '+s.runoff.map(id=>person(s,id)).join('、')):''}
      ${me(s).alive?row(pill('vote',v?'已投票 · 查看或改票':'选择投票对象','teal')):small('你已出局，可以继续观战')}
      ${next('提前结算投票','force')}`;
  }
  function arthur(p,a){
    const captain=s.players.find(p=>p.is_leader),ph=s.phase;
    const special=a.fails_needed===2&&ph!=='assassinate'?small('需要两张失败票才会失败'):'';
    const last=a.reject_count===4?'<p class="my-caution">再次否决，邪恶方直接获胜</p>':'';
    switch(ph){
      case 'propose':
        if(!p.is_leader)return `<h3>队长正在组队</h3>${small(person(s,captain.id)+' 选出 '+a.team_size+' 名队员')}${special}${last}`;
        return `<h3>你是队长 · 选 ${a.team_size} 人</h3>${special}${last}
          ${row(pill('propose',`提交队伍　${crew.length} / ${a.team_size}`,'gold',crew.length!==a.team_size?'disabled':''))}
          ${seats(true)}`;
      case 'vote':
        return `<h3>表决队伍</h3><div class="my-crew">${a.proposal.map(id=>dot(person(s,id,true))).join('')}</div>
          ${special}${last}${progress(s.players.filter(q=>q.has_voted).length,s.players.length,'已投')}
          ${p.has_voted?small('已表决，等待其他人'):row(pill('yes','赞成','teal')+pill('no','反对','danger'))}`;
      case 'quest':
        return `<h3>执行任务</h3>${special}
          ${progress(s.players.filter(q=>q.has_quest_voted).length,a.team_size,'已交')}
          ${p.in_proposal&&!p.has_quest_voted?row(pill('peek','打开任务票','gold')):small(p.in_proposal?'已交票，等待其他队员':'请等待队员提交任务票')}`;
      case 'lady':
        return `<h3>查验一名玩家</h3>${a.lady_holder===p.id?row(pill('lady','选择查验对象','teal')):small(person(s,a.lady_holder)+' 正在查验')}`;
      case 'assassinate':
        return `<h3>三次任务成功</h3>${small('刺客若能找出梅林，邪恶方将逆转')}${row(pill('peek','查看我的行动','gold'))}`;
    }
  }
  function actionPanel(){
    const ph=s.phase,p=me(s),a=s.avalon;
    if(ph==='ended')return verdict();
    if(ph==='role'||ph==='reveal'){
      const num=s.players.filter(q=>q.ready).length;
      return `<h3>${!p.ready?'查看你的身份':num===s.players.length?'全员就绪':'等待其他人确认'}</h3>
        ${progress(num,s.players.length,'已确认')}
        ${!p.ready?row(pill('peek','查看并确认','teal')):''}
        ${s.is_host?(a?next('直接组队','force'):row(pill('begin','天黑请闭眼',num===s.players.length?'gold':'sec'))):''}`;
    }
    if(a)return arthur(p,a);
    if(stages[ph]){
      return `<h3>天黑请闭眼</h3>${small('通过身份卡查看今晚的行动')}
        ${row(pill('peek','查看我的行动','gold'))}${next('跳过此阶段','force')}`;
    }
    if(ph==='hunter'){
      return `<h3>${person(s,s.hunter_id,true)} 是猎人</h3>${s.hunter_id===p.id?row(pill('hunter','选择行动','gold')):small('等待猎人行动')}`;
    }
    if(ph==='vote'||ph==='day_vote')return ballot();
    if(ph==='last_guess'){
      const mine=s.guesser===p.id;
      return `<h3>${mine?'猜出平民词，逆转获胜':person(s,s.guesser)+' 正在猜词'}</h3>${small('空白牌只有一次反猜机会')}
       ${mine?`<input id="my-answer" autocomplete="off" maxlength="12" placeholder="输入平民词" aria-label="反猜平民词">${row(pill('guess','确认猜词','gold'))}`:''}
       ${mine||s.is_host?row(pill('waive','跳过反猜','sm sec')):''}`;
    }
    const mine=s.speaker===p.id,last=!s.up_next.length;
    return `<div class="my-cue">发言 ${s.spoken+1} / ${s.alive_count}</div><h3>${mine?'轮到你描述了':person(s,s.speaker)+' 正在发言'}</h3>
      ${mine?'<textarea id="cl-clue" rows="1" autocomplete="off" maxlength="48" aria-label="文字描述" placeholder="可以口述，或写一句公开描述"></textarea>':''}
      ${!last?small('下一位 · '+person(s,s.up_next[0],true)):''}
      ${mine||s.is_host?row(pill('next',mine?(last?'说完了 · 去投票':'说完了 · 下一位'):'跳过此人',mine?'teal':'sec')+
        (s.is_host&&!last?pill('to_vote','直接投票','sm sec'):'')):''}`;
  }
  function recap(){
    const a=s.avalon;
    let text;
    if(a){
      const d=a.decisions.at(-1);
      if(!d)return '';
      const q=d.approved&&a.quest_results[d.quest-1];
      text=q?`任务 ${q.quest} ${q.success?'成功':'失败'} · ${q.fails} 张失败票`:
        `组队${d.approved?'通过':'否决'} · ${d.yes.length} 赞成 / ${s.players.length-d.yes.length} 反对`;
    }else if(s.last_ballot)text=`第 ${s.last_ballot.round} 轮 · ${summary(s.last_ballot)}`;
    return text?pill('record',text+'　›','my-recap'):'';
  }
  function dispatch(e){
    const el=e.target.closest('[data-my]');
    if(!el||!s||el.disabled)return;
    const cmd=el.dataset.my;
    const id=el.dataset.seat;
    switch(cmd){
      case 'peek':return peek();
      case 'notes':return notebook();
      case 'record':return record();
      case 'print':return victory();
      case 'cancel':return hide();
      case 'ready':hide();return send('ready');
      case 'again':return send('start_game');
      case 'lobby':return send('back_to_lobby');
      case 'vote':return vote();
      case 'select':{
        if(!pick)return;
        pick.chosen=+el.dataset.index;
        const pane=el.closest('.my-choices');
        pane.querySelectorAll('[data-my=select]').forEach(b=>b.setAttribute('aria-pressed',b===el));
        const button=pane.querySelector('[data-my=commit]');
        button.disabled=false;
        button.textContent='确认 · '+el.textContent.trim();
        return;
      }
      case 'commit':{
        if(!pick||pick.chosen<0)return;
        const {op,at,chosen,items}=pick;
        hide();return send(op,items[chosen][2],at);
      }
      case 'mark':{
        const v=Number(el.dataset.tag);
        if(memory[id]===v)delete memory[id];else memory[id]=v;
        el.parentElement.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',memory[id]===+b.dataset.tag));
        return;
      }
      case 'team':{
        const n=s.avalon.team_size;
        if(crew.includes(id))crew=crew.filter(x=>x!==id);
        else if(crew.length<n)crew.push(id);
        else return H.toast('队伍已满，先取消一名队员');
        repaint(false);
        root?.querySelector(`[data-seat="${id}"]`)?.focus({preventScroll:true});
        return;
      }
      case 'propose':return confirmAction('propose',{team:crew.slice()},'提交这支队伍？',crew.map(id=>person(s,id,true)).join('、'),'提交','gold');
      case 'yes':
      case 'no':return confirmAction('vote',{approve:cmd==='yes'},cmd==='yes'?'赞成这支队伍？':'反对这支队伍？','表决提交后不能修改，所有人投完后公布。',cmd==='yes'?'赞成':'反对',cmd==='yes'?'teal':'danger');
      case 'lady':return choose('湖中仙女',()=>targetPick('选择查验对象','lady',p=>!p.is_me&&!s.avalon.lady_past.includes(p.id)));
      case 'hunter':return choose('猎人行动',()=>targetPick('开枪带走一人，或放弃开枪','hunter_shot',p=>p.alive,[['skip','不开枪',{target:null}]]));
      case 'begin':return s.players.every(p=>p.ready)?send('begin_night'):
        confirmAction('begin_night',{},'直接进入第一夜？','还有人没确认身份，入夜后仍可查看。','开始');
      case 'force':return confirmAction(s.avalon?'force_propose':s.game==='undercover'?'force_vote':'force_next',{},
        el.textContent+'？','尚未行动的玩家会被跳过。','继续');
      case 'next':{
        const clue=$('#cl-clue')?.value.trim()||'';
        const data={clue,speaker:s.speaker,round:s.round};
        if(s.speaker!==s.me_id)return confirmAction('next_speaker',data,'跳过发言？',person(s,s.speaker)+' 会被跳过。','跳过');
        return send('next_speaker',data);
      }
      case 'to_vote':return confirmAction('to_vote',{},'直接投票？','剩余玩家的发言会被跳过。','去投票');
      case 'guess':{
        const word=$('#my-answer')?.value.trim();
        if(!word)return H.toast('先写一个词');
        return confirmAction('guess_word',{word},'反猜平民词？',`只有一次机会。你猜的是「${esc(word)}」。`,'确认');
      }
      case 'waive':return confirmAction('waive_guess',{},'跳过反猜？','空白牌将失去这次机会。','跳过');
    }
  }
  function repaint(changed){
    const el=root;
    const ph=s.phase;
    const select=ph==='propose'&&me(s).is_leader;
    const view=`<section class="my-board ${ph==='ended'?'ended':''}" data-game="${s.game}">
      <div class="my-top">${heading()}</div>
      <div class="my-actions">${actionPanel()}</div>
      ${ph!=='ended'&&!select?`<div class="my-members">${seats()}</div>`:''}
      ${ph!=='ended'?`<div class="my-bottom">${recap()}${statements(s.clues)}</div>`:''}
    </section>`;
    if(el._mystery===view&&el.querySelector('.my-board'))return;
    const input=changed?null:el.querySelector('#cl-clue,#my-answer');
    const focus=!changed&&el.contains(document.activeElement)?document.activeElement:null;
    el.innerHTML=el._mystery=view;
    const board=el.querySelector('.my-board');
    board.addEventListener('click',dispatch);
    if(input&&el.querySelector('#'+input.id))el.querySelector('#'+input.id).replaceWith(input);
    if(focus?.isConnected)focus.focus({preventScroll:true});
    const entry=el.querySelector('input,textarea');
    if(entry?.tagName==='TEXTAREA'){
      entry.oninput=()=>{
        entry.style.height='auto';
        entry.style.height=Math.min(118,entry.scrollHeight+2)+'px';
      };
      entry.oninput();
    }
    if(entry)entry.onkeydown=e=>{
      if(!e.isComposing&&e.key==='Enter'&&e.keyCode!==229){
        e.preventDefault();
        el.querySelector('[data-my=next],[data-my=guess]')?.click();
      }
    };
    if(changed){
      if(el.getBoundingClientRect().top<0)el.scrollIntoView({block:'start',behavior:'instant'});
      if(!RoomUI.reduced()){
        board.querySelector('.my-actions').animate?.([{opacity:.78,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:220,easing:'ease-out'});
        if(ph==='ended')TableKit.burst(board.querySelector('h3'),true);
      }
    }
  }
  function render(el,incoming,restored=false){
    if(restored)protect();
    const key=incoming.stamp+'/'+incoming.epoch+'/'+incoming.phase;
    const changed=key!==epoch;
    if(s?.stamp!==incoming.stamp||s?.me_id!==incoming.me_id||root!==el)cleanup();
    if(changed){hide();crew=[]}
    epoch=key;
    s={...incoming,players:incoming.players.map((p,i)=>({...p,n:i+1}))};
    root=el;
    repaint(changed);
    if($('.my-pack'))$('.my-pack').innerHTML=pack();
  }
  return {keys,render,cleanup,peek};
})();
