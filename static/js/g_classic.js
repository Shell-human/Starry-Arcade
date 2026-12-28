/* Shared presets and public-only audio for the six classic party games. */
(function () {
  const H = window.Hub;
  const esc = H.esc;

  const tieOption=['tie','最高票相同',[['skip','无人出局','平票不放逐任何人。'],['revote','加投一轮','所有在场玩家只能改投并列最高票的人。一轮后仍平票就无人出局。']]];
  const options = {
    werewolf:[tieOption],
    undercover: [
      ['pack','词库',[['classic','日常词语','熟悉的事物，适合第一次玩。'],['close','进阶近义词','词义很接近，找出细微差别。'],['food','吃喝专场','从早餐到宵夜，谁拿到了不同的那份？'],['places','在路上','商店、景点和户外场所，想想那里有什么。']]],
      ['blank','卧底身份',[['off','经典双词','平民拿到同一个词，卧底的词略有不同。'],['on','加入空白牌','一名卧底不拿词，首轮不会第一个发言。被投出局时有一次猜平民词的机会，猜中则卧底方获胜。']]],
      tieOption,
    ],
    heart: [
      ['mode','玩法',[['classic','自由换卡','每次中招就翻开旧卡、换一张新卡。'],['three','三次挑战','有人中招三次即结算，中招最少的人获胜。开局后不再接收新玩家。']]],
      ['pack','题库',[['all','混合题库','说话和动作都可能中招。'],['voice','只听声音','语音局也能判断，不用开摄像头。'],['motion','只看动作','开视频或面对面玩，留意小动作。']]],
      ['redraw','换卡机会',[['off','中招才换','每次中招后自动换一张新题卡。'],['once','每人一次','每人有一次盲换机会。不计中招次数，也不翻开旧牌。']]],
    ],
    truth: [
      ['mode','玩法',[['classic','经典抽题','每个人轮流被抽到，可以换题或改选另一类。'],['sync','默契挑战','主角秘密二选一，其他人猜主角的答案。选完一起揭晓。']]],
      ['deck','内容',[['mix','好友混合','真心话和表演都有，可依意愿换题。'],['warm','轻松破冰','轻松聊天和语言小游戏，初次见面也能玩。'],['voice','语音专场','保留全部真心话，挑战仅靠声音就能完成。']]],
    ],
    score: [
      ['order','排名规则',[['high','高分优先','分数越高，名次越靠前。'],['low','低分优先','分数越低，名次越靠前，适合罚分制游戏。']]],
      ['balance','分数校验',[['free','自由记分','可单独加减、两人转分，或一次录入多人分数。'],['even','总和为零','适合输赢相抵的牌局。提交时检查所有人的分数变化之和为零。']]],
    ],
  };
  function settingsPanel(S) {
    return options[S.game].filter(([k])=>k!=='deck'||S.settings?.mode!=='sync').map(([k,label,menu]) => {
      const value = S.settings?.[k] || menu[0][0];
      return `<div class="cl-preset"><b>${label}</b><div class="row">
        ${menu.map(([key,text])=>`<button class="sm ${value===key?'teal':'sec'}" aria-pressed="${value===key}"
          ${S.is_host?'':'disabled'} data-preset="${k}" data-option="${key}" onclick="Hub.sendAction('set_options',{${k}:'${key}'})">${text}</button>`).join('')}
        </div><div class="muted">${menu.find(([id])=>id===value)?.[2]||''}</div></div>`;
    }).join('');
  }

  // Keep audio separate from local visual changes. Secret cards, private
  // actions (including every night role) and individual ballots stay silent.
  let priorPublic=null, lastScoreAt=-Infinity, recovering=false;
  function resetAudio(){
    priorPublic=null;
    lastScoreAt=-Infinity;
  }
  function publicAudio(S){
    if(S.phase==='lobby'||S.phase==='ended'){resetAudio();return}
    const before=priorPublic;
    const phase=S.phase.startsWith('night_')?'night':S.phase;
    const now=priorPublic={
      code:S.code, game:S.game, phase, round:S.round, speaker:S.speaker,
      hit:S.last_hit && S.last_hit.id+'/'+S.last_hit.count,
      question:S.card, revealed:!!S.sync?.result,
      points:S.game==='score'?new Map(S.players.map(p=>[p.id,p.score])):null
    };
    if(!before || before.code!==now.code || before.game!==now.game || document.hidden)return;
    const changed=phase!==before.phase;
    switch(now.game){
      case 'avalon': {
        if(!changed)return;
        const sound={vote:'vote',quest:'stamp',lady:'magic',assassinate:'bell',
          propose:before.phase==='quest'?'reveal':before.phase==='vote'?'flip':'turn'}[phase];
        if(sound)H.sfx(sound);
        break;
      }
      case 'werewolf':
        if(changed && phase==='night')H.sfx('night');
        if(changed && phase==='day_vote')H.sfx('day');
        if(changed && phase==='hunter')H.sfx('bell');
        break;
      case 'undercover':
        if(changed)H.sfx(phase==='vote'?'vote':'reveal');
        else if(now.speaker && now.speaker!==before.speaker)H.sfx('turn');
        break;
      case 'truth':
        if(now.round!==before.round)H.sfx('roll');
        else if(now.revealed && !before.revealed)H.sfx('reveal');
        else if(now.question && before.question!==now.question)H.sfx('flip');
        break;
      case 'heart':
        if(now.hit && now.hit!==before.hit)H.sfx('flip');
        break;
      case 'score':
        if(now.round!==before.round)H.sfx('bell');
        else if(S.players.some(p=>before.points.has(p.id)&&before.points.get(p.id)!==p.score)){
          const time=performance.now();
          if(time-lastScoreAt>=160){H.sfx('score');lastScoreAt=time}
        }
        break;
    }
  }

  function cleanup() {
    recovering=false;
    resetAudio();
    Mystery.cleanup();
    FriendTable.cleanup();
  }

  function act(action, data = {}) {
    H.sendAction(action, data);
  }

  function renderClassic(el, hubState, isHost) {
    const S = hubState.game?.classic;
    if (!S) {
      el.innerHTML = `<div class="center muted">加载中...</div>`;
      return;
    }
    const restored=recovering;
    recovering=false;
    publicAudio(S);
    if(Mystery.keys.includes(S.game)){
      if(S.phase!=='lobby')return Mystery.render(el,S,restored);
      Mystery.cleanup();
    }
    if(S.phase==='lobby') {
      FriendTable.cleanup();
      let extra = options[S.game]?settingsPanel(S):'';
      if (S.game === 'avalon') {
        const st = S.avalon.settings;
        const opts = [
          ['percival', '派西维尔'],
          ['morgana', '莫甘娜'],
          ['mordred', '莫德雷德（梅林看不见）'],
          ['oberon', '奥伯伦（邪恶互不相认）'],
          ['lady', '湖中仙女'],
        ];
        extra = `<div class="muted" style="margin-bottom:6px">角色配置${S.is_host ? '（房主可调）' : ''} · 梅林+刺客必带${S.avalon.evil_count ? ` · 本局邪恶 ${S.avalon.evil_count} 人` : ''}</div>` +
          opts.map(([k, lbl]) => `
            <label class="cl-chk">
              <input type="checkbox" id="avSet_${k}" ${st[k] ? 'checked' : ''} ${S.is_host ? '' : 'disabled'} onchange="GameRenderers._avSave()">
              <span>${lbl}</span>
            </label>`).join('');
      } else if (S.game === 'werewolf') {
        extra += S.lineup ? `<div class="row" style="margin-top:12px">${S.lineup.map(p =>
          `<span class="badge">${esc(p.role)} × ${p.count}</span>`).join('')}</div>` :
          '<div class="muted">满 6 人自动配角，7 人加入守卫，8 人加入猎人。</div>';
      }
      el.innerHTML = H.renderLobbyPanel(esc(S.game_name), `需 ${S.min}–${S.max} 人 · 发房间链接给朋友一起玩`, extra, isHost, hubState);
      return;
    }

    FriendTable.render(el,S,restored);
  }

  // Register six classic party games natively
  for (const gid of ['avalon', 'werewolf', 'undercover', 'heart', 'truth', 'score']) {
    window.GameRenderers[gid] = { render: renderClassic, cleanup, onReconnect(){resetAudio();recovering=true} };
  }

  // Helper actions
  window.GameRenderers._clToggleSecret = () => Mystery.peek();
  window.GameRenderers._avSave = () => {
    const settings = {};
    ['percival', 'morgana', 'mordred', 'oberon', 'lady'].forEach((k) => {
      const el = document.getElementById('avSet_' + k);
      if (el) settings[k] = el.checked;
    });
    const a=H.getState()?.game.classic.avalon;
    if(a?.evil_count && 1+['morgana','mordred','oberon'].filter(k=>settings[k]).length>a.evil_count){
      for(const [k,value] of Object.entries(a.settings)){
        const input=document.getElementById('avSet_'+k);
        if(input)input.checked=value;
      }
      return H.toast('邪恶阵营只有 '+a.evil_count+' 个位置，先取消一名特殊角色');
    }
    act('av_settings', { settings });
  };
})();
