/* Shared sheets for the room. The stage is never cloned or re-mounted for a sheet. */
window.RoomUI=(()=>{
  'use strict';
  const $=s=>document.querySelector(s);
  const {icon,art,keyFor,seats,name}=Lounge, H=Hub, esc=H.esc, state=H.getState;
  const root=$('#modal-root');
  // When a held control disappears on the final frame, browsers may deliver a
  // tap to the result button under that finger. A fresh press, keyboard click
  // or assistive activation should work immediately, even on a fast rematch.
  let press=null;
  window.addEventListener('pointerdown',e=>{
    if(!e.isPrimary)return;
    const stage=e.target.closest?.('#game-stage');
    press=stage?{stage,game:stage.dataset.game,phase:stage.dataset.phase}:null;
  },true);
  window.addEventListener('click',e=>{
    if(!press||!e.isTrusted||!e.detail)return;
    const {stage,game,phase}=press;
    press=null;
    if(!stage.isConnected||stage.dataset.game!==game||stage.dataset.phase!==phase){
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);
  let restore=null, onExit=null, unread=0, ping=-1, knownChat=new Set();
  const stored=(key)=>{try{return localStorage.getItem(key)}catch{return null}};
  const persist=(key,v)=>{try{localStorage.setItem(key,v)}catch{}};
  const osMotion=matchMedia('(prefers-reduced-motion:reduce)');
  let simple=stored('hall_motion')==='1';
  const reduced=()=>osMotion.matches||simple;
  const smooth=()=>reduced()?'auto':'smooth';
  function motion(){
    document.documentElement.classList.toggle('reduced',simple);
    window.dispatchEvent(new Event('hall-motion'));
  }
  motion();
  osMotion.addEventListener?.('change',motion);
  window.addEventListener('storage',e=>{
    if(e.key==='hall_motion'){simple=e.newValue==='1';motion()}
  });
  function toggleMotion(e){
    simple=e.checked;persist('hall_motion',simple?'1':'0');motion();
  }
  function close(focus=true){
    const finish=onExit;
    onExit=null;
    finish?.();
    $('#app').inert=false;
    root.replaceChildren();
    if(focus&&restore?.isConnected)restore.focus({preventScroll:true});
    restore=null;
  }
  function open(kind,title,content,exit=null){
    $('#toast').style.display='none';
    const previous=restore||document.activeElement;
    close(false);
    restore=previous;
    onExit=exit;
    root.innerHTML=`<div class="modal-bg"><section class="modal ${kind}" role="dialog" aria-modal="true" aria-label="${esc(title)}" tabindex="-1">
      <button class="sheet-x" type="button" aria-label="关闭" onclick="Hub.closeModal()">${icon('close')}</button>
      ${content}</section></div>`;
    root.firstChild.onclick=e=>{if(e.target===e.currentTarget)H.closeModal()};
    const dialog=root.querySelector('.modal');
    dialog.focus({preventScroll:true});
    $('#app').inert=true;
    return dialog;
  }
  // Also covers rulebooks opened from a game's own controls.
  document.addEventListener('keydown',e=>{
    if(e.key!=='Tab'||!root.firstElementChild)return;
    const elems=[...root.querySelectorAll('button,input,a[href],textarea,select,[tabindex="0"]')]
      .filter(el=>el.tabIndex>=0&&!el.matches(':disabled')&&!el.closest('[inert]')&&el.offsetWidth&&el.offsetHeight);
    const active=document.activeElement;
    if(elems.length&&(!elems.includes(active)||(e.shiftKey?elems[0]:elems.at(-1))===active)){
      e.preventDefault();
      (e.shiftKey?elems.at(-1):elems[0]).focus();
    }
  });
  function soundPrefs(){
    return `<div class="sound-prefs">
      <div><label for="hall-volume">游戏音效</label><output for="hall-volume" id="hall-level"></output>${H.soundButton()}</div>
      <input type="range" min="1" max="100" id="hall-volume" aria-label="游戏音量" value="${HallSound.volume}">
      ${['pitparty','webracing'].includes(H.getState()?.game_id)?`<label class="motion-choice"><input id="hall-engine" type="checkbox" ${HallSound.road?'checked':''} onchange="HallSound.setEngine(this.checked)">赛车引擎声</label>`:''}
      <label class="motion-choice"><input type="checkbox" ${simple?'checked':''} onchange="RoomUI.toggleMotion(this)">减少装饰动画</label>
    </div>`
  }
  function updateSound(){
    if(!$('#hall-level'))return;
    $('#hall-level').textContent=HallSound.muted?'已静音':HallSound.volume+'%';
    $('#hall-volume').value=HallSound.volume;
    if($('#hall-engine'))$('#hall-engine').checked=HallSound.road;
  }
  function bindSound(){
    updateSound();
    $('#hall-volume').oninput=e=>{
      const percent=+e.target.value;
      if(HallSound.muted)HallSound.toggle();
      $('#toast').style.display='none';
      HallSound.setVolume(percent);
    };
    $('#hall-volume').onchange=()=>H.sfx('stoneLight');
  }
  window.addEventListener('hall-sound-setting',updateSound);
  function preferences(){
    open('preferences','声音与显示',`<h3>声音与显示</h3>${ArcadeLang.setting()}${soundPrefs()}
      <p class="sheet-note">设置保存在这台设备上。对局中可以随时点喇叭静音。</p>
      <button class="teal" onclick="Hub.closeModal()">完成</button>`);
    bindSound();
  }
  function tool(s,txt,action,extra=''){
    return `<button class="room-tool" onclick="${action}" ${extra}>${icon(s)}<span>${txt}</span></button>`;
  }
  function more(){
    const s=state();
    if(!s)return;
    const host=s.host_id===s.you, lobby=s.game.phase==='lobby';
    open('room-options','房间选项',`
      <h3>${name(keyFor(s))} <span class="sheet-code">${esc(s.code)}</span></h3>
      <div class="sheet-tools">
        ${tool('qr','邀请好友','RoomUI.invite()')}
        ${tool('guide','怎么玩',"Lounge.showGuide('"+keyFor(s)+"')")}
        ${tool('group','玩家与聊天','RoomUI.drawer()')}
        ${tool('time','我的对局','RoomUI.rounds()','data-open-rounds')}
        ${host?tool('swap','换游戏','Hub.openSwitchModal()'):''}
        ${s.ballot?tool('vote','下局投票','Ballot.open()','data-vote-link'):''}
        ${host&&!lobby?tool('home','回准备区',"Hub.closeModal();Hub.sendAction('back_to_lobby')"):''}
        ${!host&&lobby?tool('door','离开并让座','RoomUI.leaveSeat()'):''}
        ${document.fullscreenEnabled?tool('fullscreen',document.fullscreenElement?'退出全屏':'全屏游戏','RoomUI.fullscreen()'):''}
      </div>
      ${ArcadeLang.setting(s)}${soundPrefs()}
      <div class="sheet-bottom"><span data-ping></span><button class="sm sec" onclick="Hub.leaveRoom()">返回大厅</button></div>
      <p class="sheet-note">回大厅保留座位。输入房间码或打开原邀请，可以回到之前的房间。</p>`);
    bindSound();updatePing(ping);
  }
  async function rounds(){
    if(!state())return;
    const sheet=open('round-book','我的对局',
      '<div data-records><h3>我的对局</h3><p class="sheet-note" role="status">正在准备本房记录…</p></div>',
      ()=>window.showMyRounds?.close?.());
    try{
      const present=await HallAssets.extra('rounds');
      if(sheet.isConnected)present(sheet);
    }catch{
      if(!sheet.isConnected)return;
      sheet.querySelector('[data-records]').innerHTML='<h3>我的对局</h3><p class="sheet-note">加载中断，座位仍在保留。</p><button class="teal" onclick="RoomUI.rounds()">重试</button>';
    }
  }
  async function fullscreen(){
    close();
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{H.toast('当前浏览器不支持切换全屏')}
  }
  function updatePing(ms=-1){
    ping=ms;
    for(const el of document.querySelectorAll('[data-ping]')){
      const value=ms<0?'连接中':Math.round(ms)+' ms';
      el.innerHTML=icon('signal')+' '+value;
      el.classList.toggle('weak',ms<0||ms>=280);
      el.title='往返延迟 '+value;
    }
  }
  function inviteStatus(){
    const title=$('.invite-title'),s=state();
    if(!title||!s)return;
    const active=!['lobby','ended'].includes(s.game.phase);
    const availability=s.players.length>=s.max_players?'已满座':active&&!s.allow_midgame_join?'对局中，暂不能加入':active?'可以中途加入':'等待入座';
    const label=name(keyFor(s))+' · '+s.players.length+' / '+s.max_players+' 人 · '+availability;
    if(label!==title.textContent)title.textContent=label;
  }
  async function invite(){
    const s=state();
    if(!s)return;
    const key=keyFor(s),title=name(key);
    const url=location.origin+'/?join='+s.code;
    const box=open('invite-card','邀请好友',`
      <h3>邀请好友</h3>
      <p class="invite-title" role="status"></p>
      <div id="invite-qr" role="img" aria-label="加入房间的二维码">正在生成…</div>
      <div class="invite-code">房间码 <strong>${esc(s.code)}</strong></div>
      <p class="invite-note">用相机扫码，或将链接发给朋友</p>
      <textarea readonly rows="2" spellcheck="false" aria-label="邀请链接" onclick="this.select()">${esc(url)}</textarea>
      <div class="row"><button class="teal" onclick="Hub.copyInvite()">${icon('copy')} 复制链接</button>
        <button class="sec" id="make-ticket" disabled>${icon('ticket')} 邀请卡</button>
        ${navigator.share&&window.isSecureContext?'<button class="sec" id="invite-share">分享</button>':''}
      </div>`);
    inviteStatus();
    if($('#invite-share'))$('#invite-share').onclick=()=>navigator.share({title:ArcadeLang.en?'Play '+ArcadeLang.t(title):'一起玩'+title,url}).catch(e=>{if(e.name!=='AbortError')H.toast('可以改用复制链接')});
    const qrEl=box.querySelector('#invite-qr'),create=box.querySelector('#make-ticket');
    try{
      const encoder=await HallAssets.extra('qrcode');
      if(!qrEl.isConnected)return;
      const qr=encoder(0,'Q');
      qr.addData(url,'Byte');qr.make();
      qrEl.innerHTML=qr.createSvgTag(7,28);
      create.disabled=false;
      create.onclick=async()=>{
        create.disabled=true;create.textContent='制作中…';
        try{
          const build=await HallAssets.extra('ticket');
          if(!box.isConnected)return;
          // Only public lobby information is passed to the canvas.
          const png=await build(key,s.code,qr);
          if(!box.isConnected)return;
          const modal=open('ticket-view','保存邀请卡',`<h3>保存邀请卡</h3>
            <img class="invite-image" alt="${esc(title)}邀请卡，房间码 ${esc(s.code)}">
            <div class="ticket-actions"><p class="sheet-note">长按图片也能保存。卡片含入房二维码，请发给想邀请的朋友。</p>
              <a class="save-ticket" download>保存图片</a>
              <button class="sec" onclick="RoomUI.invite()">返回邀请页</button>
            </div>`);
          const link=modal.querySelector('a');
          link.href=modal.querySelector('img').src=png;
          link.download=ArcadeLang.en?'Starry-'+key+'-invite.png':'星夜-'+title+'-邀请卡.png';
        }catch{
          if(box.isConnected){
            create.disabled=false;create.textContent='重新制作';
            H.toast('邀请卡制作中断，可以重试或复制链接');
          }
        }
      };
    }catch{
      if(!qrEl.isConnected)return;
      qrEl.textContent='二维码加载中断';
      create.disabled=false;create.textContent='重试二维码';create.onclick=invite;
    }
  }
  function reset(){
    unread=0;ping=-1;knownChat.clear();
    $('#toast').style.display='none';
  }
  function updateBadge(){
    const tag=$('#room-unread');
    if(!tag)return;
    tag.hidden=unread===0;
    tag.textContent=unread>9?'9+':String(unread);
    tag.parentElement.setAttribute('aria-label','玩家与聊天'+(unread?'，'+unread+' 条新消息':''));
  }
  function drawer(){
    const node=$('#room-side');
    if(!node||!state())return;
    const home=$('.room-grid');
    const dialog=open('chat-drawer','玩家与聊天','<h3>玩家与聊天</h3>',()=>{
      if(home.isConnected)home.append(node);
    });
    dialog.append(node);
    unread=0;
    updateBadge();
    const box=$('#chat-box');
    box.scrollTop=box.scrollHeight;
  }
  function member(pid){
    const s=state(), person=s?.players.find(p=>p.id===pid);
    if(!person||s.host_id!==s.you||pid===s.you)return;
    open('seat-ops','玩家管理',`<h3>管理座位</h3>
      <div class="member-details"><i style="background:${esc(person.color)}"></i><b>${esc(person.name)}</b>${person.is_ai?'AI':person.connected?'在线':'离线'}</div>
      ${s.game.phase==='lobby'&&!person.is_ai&&person.connected?`<button class="teal" onclick="RoomUI.passHost('${person.id}')">转交房主</button>`:''}
      <button class="sec danger-soft" onclick="RoomUI.remove('${person.id}')">移出房间</button>`);
  }
  function passHost(pid){
    const person=state()?.players.find(p=>p.id===pid);
    if(!person||!confirm('将房主权限交给 '+person.name+'？你会留在原座位。'))return;
    close();H.sendAction('pass_host',{pid});
  }
  function remove(pid){
    if(!state())return;
    close();H.sendAction('kick',{pid});
  }
  function leaveSeat(){
    if(!state()||!confirm('离开这个房间并释放座位？如需回来，可以用房间码重新加入。'))return;
    close();H.sendAction('leave_seat');
  }
  function chat(box,entries,initial){
    let pending=0;
    const atEnd=!box.dataset.last||box.scrollHeight-box.scrollTop-box.clientHeight<32;
    const near=box.getBoundingClientRect();
    const inView=near.width&&near.bottom>0&&near.top<innerHeight;
    if(!initial&&(!inView||!atEnd||document.hidden)){
      const me=state()?.players.find(p=>p.id===state()?.you);
      for(const m of entries){
        if(!knownChat.has(m.id)&&m.kind==='chat'&&(m.color!==me?.color||m.sender!==me?.name))pending++;
      }
    }
    unread+=pending;
    knownChat=new Set(entries.map(m=>m.id));
    updateBadge();
    box.dataset.last=entries.at(-1)?.id||'';
    const nodes=new Map([...box.children].map(el=>[el.dataset.mid,el]));
    const anchor=[...nodes.values()].find(n=>knownChat.has(n.dataset.mid));
    const prior=anchor?.getBoundingClientRect().top;
    for(const [id,el] of nodes)if(!knownChat.has(id))el.remove();
    for(const m of entries){
      if(nodes.has(m.id))continue;
      const line=document.createElement('div');
      const sys=m.kind==='sys';
      if(!sys)line.dataset.i18nSkip='';
      else line.dataset.logGame=m.game_id||state()?.game_id||'';
      line.className='chat-line'+(sys?' sys':'');line.dataset.mid=m.id;
      const d=new Date(m.ts*1000);
      const hm=[d.getHours(),d.getMinutes()].map(v=>String(v).padStart(2,'0')).join(':');
      line.innerHTML=sys?'• '+esc(m.text):`<span><b style="color:${esc(m.color)}">${esc(m.sender)}</b><time>${hm}</time></span>${esc(m.text)}`;
      box.appendChild(line);
      if(sys)ArcadeLang.refresh(line);
    }
    ArcadeLang.historyPacks(box);
    if(atEnd)box.scrollTop=box.scrollHeight;
    else if(anchor)box.scrollTop+=anchor.getBoundingClientRect().top-prior;
    if(!box.dataset.listen){
      box.dataset.listen='1';
      box.addEventListener('scroll',()=>{
        if(unread&&box.scrollHeight-box.scrollTop-box.clientHeight<30&&box.getBoundingClientRect().bottom>0&&box.getBoundingClientRect().top<innerHeight){
          unread=0;updateBadge();
        }
      },{passive:true});
    }
  }
  return {open,close,reset,more,rounds,fullscreen,preferences,invite,inviteStatus,drawer,updatePing,updateBadge,member,
    passHost,remove,leaveSeat,chat,toggleMotion,smooth,reduced,get latency(){return ping}};
})();
