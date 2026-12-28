/* Social choices travel separately from game states so tally updates cannot
 * move a board, interrupt an animation, or lose a reader's place in a replay. */
window.Ballot = (() => {
  'use strict';
  const { art, name, keyFor, icon, fits, matches, seats } = Lounge;
  const find = (sel) => document.querySelector(sel);
  const voters = (state) => state.players.filter((p) => !p.is_ai).length;
  const summary = (poll) => {
    const sorted = Object.entries(poll?.tally || {}).sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((n, [, v]) => n + v, 0);
    const [key, lead] = sorted[0] || [];
    const ties = sorted.filter(([, n]) => n === lead).length;
    return {
      total,
      leading: ties > 1 ? ties + ' 款并列 ' + lead + ' 票' : key ? name(key) + ' ' + lead + ' 票' : '',
    };
  };
  function badges(poll) {
    for (const label of document.querySelectorAll('[data-tally]')) {
      const n = poll?.tally[label.dataset.tally] || 0;
      label.hidden = !n;
      label.textContent = n ? n + ' 票' : '';
    }
  }
  function updateLink() {
    const state = Hub.getState();
    const { total, leading } = summary(state?.ballot);
    const el = find('.next-vote span');
    if (el) el.textContent = leading ? '下局 · ' + leading : '下局投票';
    for (const btn of document.querySelectorAll('.room-more,.room-swap,[data-vote-link]')) {
      btn.classList.toggle('has-votes', !!total);
    }
  }
  function choose(key) {
    const s = Hub.getState();
    if (!s?.ballot) return;
    Hub.sendAction('vote_next', { from: keyFor(s), round: s.ballot.round, key });
  }
  function open() {
    const s = Hub.getState();
    if (!s?.ballot) {
      Hub.closeModal();
      Hub.toast('准备区或结算时，需有两位真人入座');
      return;
    }
    const panel = RoomUI.open(
      'vote-modal',
      '下局投票',
      `
      <h3>下局投票 <small class="vote-count"></small></h3>
      <p>一人一票，可以改选。点票数看排名，房主决定是否切换。</p>
      <div class="vote-find">
        <input id="vote-query" type="search" aria-label="搜索候选游戏或拼音首字母" placeholder="名称或首字母">
        <select id="vote-cat" aria-label="投票分类"><option value="all">所有分类</option>
          ${Lounge.groups.map((k) => `<option value="${k}">${Lounge.cats[k]}</option>`).join('')}
        </select>
      </div>
      <div class="vote-progress" aria-live="polite"><button class="vote-rank" title="按票数重新排列全部候选"></button><b></b></div>
      <div class="vote-list" role="group" aria-label="候选游戏"></div>
      <footer><button class="sec vote-reset">撤回</button>
        <button class="teal vote-done"></button>
      </footer>`,
    );
    panel.oninput = () => draw(panel, true);
    find('.vote-rank').onclick = () => {
      find('#vote-query').value = '';
      find('#vote-cat').value = 'all';
      draw(panel, true);
    };
    find('.vote-reset').onclick = () => choose('');
    find('.vote-done').onclick = () => {
      const current = Hub.getState();
      if (current?.host_id === current?.you) Hub.openSwitchModal();
      else Hub.closeModal();
    };
    find('.vote-list').onclick = (e) => {
      const item = e.target.closest('button[data-pick]');
      const poll = Hub.getState()?.ballot;
      if (item && poll) choose(poll.mine === item.dataset.pick ? '' : item.dataset.pick);
    };
    draw(panel, true);
  }
  function draw(panel, filter = false) {
    const s = Hub.getState(),
      poll = s?.ballot;
    if (!poll) {
      Hub.closeModal();
      return;
    }
    const count = voters(s),
      here = keyFor(s);
    const host = s.you === s.host_id;
    const { total, leading } = summary(poll);
    find('.vote-count').textContent = total + ' / ' + count + ' 人已投';
    const rank = find('.vote-rank');
    rank.disabled = !leading;
    rank.innerHTML = leading ? icon('top') + ' ' + leading : '还没有人投票';
    find('.vote-progress b').textContent = poll.mine ? '我选了' + name(poll.mine) : '点一款投票';
    const undo = find('.vote-reset');
    undo.disabled = !poll.mine;
    undo.textContent = poll.mine ? '撤回我的票' : '尚未投票';
    find('.vote-done').innerHTML = host ? '去换游戏 ' + icon('arrow') : '完成';
    const grid = find('.vote-list');
    if (filter || grid.dataset.for !== here + count) {
      grid.dataset.for = here + count;
      const old = find('.vote-list :focus')?.dataset.pick;
      const cat = find('#vote-cat').value,
        word = find('#vote-query').value;
      const choices = Lounge.all().filter(
        (g) =>
          !g.client_only &&
          g.key !== here &&
          fits(g, count) &&
          (cat === 'all' || cat === g.cat) &&
          matches(g, word),
      );
      // Rank once when opening or filtering, then patch counts in place.
      choices.sort((a, b) => (poll.tally[b.key] || 0) - (poll.tally[a.key] || 0));
      grid.innerHTML =
        choices
          .map(
            (g) => `<button data-pick="${g.key}" aria-pressed="false">
        ${art(g.key)}<span>${name(g.key)}<small>${count < g.min ? '可补 ' + (g.min - count) + ' AI' : seats(g)}</small></span>
        <strong data-tally="${g.key}" hidden></strong>${icon('check')}</button>`,
          )
          .join('') || '<p class="empty-state">没找到合适的游戏，试试其他名称或分类。</p>';
      if (filter) grid.scrollTop = 0;
      if (old) grid.querySelector(`[data-pick="${old}"]`)?.focus({ preventScroll: true });
    }
    for (const el of grid.querySelectorAll('[data-pick]')) {
      el.setAttribute('aria-pressed', String(el.dataset.pick === poll.mine));
    }
    badges(poll);
  }
  function refresh() {
    updateLink();
    const panel = find('.vote-modal');
    if (panel) draw(panel);
    else if (find('.switcher')) badges(Hub.getState()?.ballot);
  }
  return { open, refresh, badges, updateLink };
})();
