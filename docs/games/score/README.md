# 记分板（score）

2–20 人，无 AI，可中途加入。房主记分，全桌实时查看。`set_options` 的 `order=high` 高分优先，`low` 低分优先。`balance=free` 支持单人增减、两人转分和批量记分，`even` 要求一次提交的总变动为零。允许负分和并列。

## 源码与资源

[房间适配器](../../../games/classic_party.py) 对接 [规则引擎](../../../games/_classic_engine.py)，[g_classic.js](../../../static/js/g_classic.js) 负责准备区和公共音效。局内见 [g_friends.js](../../../static/js/g_friends.js) 和 [friends.css](../../../static/css/friends.css)。

## 动作与状态

读 `Hub.getState().game.classic`。局内动作经 `Hub.sendAction` 携带当前 `stamp` 和 `epoch`，分别标记本局和阶段。

`other_action` 处理房主动作。`add` 携带 `target` 和非零整数 `delta`，绝对值至多 10000。多人记分与两人转分使用 `batch`，`deltas` 按真实座位 ID 映射整数，每人绝对值至多 10000。批量编辑、换局、撤销和重置随操作附带 `version` 以拦截过期表单。

`players[].score` 为总分，`delta` 为本局变化。`next_round` 记下每人的本局增减再重置基准。已完成局最多保留 120 局，最近八局放 `rounds`，更早的放 `archive`。`reset_scores` 清零并回第一局，`undo_score` 最多撤销 50 步。`finish_scores` 按 `order` 结算。

## 改动时注意

`_sync_scores` 保持房间名单和记分板一致。短时间连点时保留原座位按钮，防止加完分排序后点到别人。`ledger` 和 `graph` 在记分、加人时更新已打开的弹窗。点昵称突出曲线，拖动图表或滑块查看历史，移到最右侧跟随最新分数。

`exportTable` 导出带 UTF-8 字节序标记的 CSV。默认使用匿名座位，勾选后才导出昵称。保留昵称转义和公式前缀处理。总分包括历史窗口之前的基数，明细超出窗口时要保留“此前累计”列。

## Scoreboard · 双语界面

A language switch preserves the ledger, totals and undo history. CSV headers and default player labels use the exporting viewer’s interface language. Names remain opt-in, with spreadsheet formula prefixes escaped.

CSV 列名跟随下载者当前界面，导出昵称仍须明确勾选。语言变化不影响计分、撤销、分数校验和历史版本。 译文见 [party.js](../../../static/js/i18n/party.js)，英文布局见 [en_party.css](../../../static/css/en_party.css)。

## 复测

1. 手机在同一坐标连续点七次，另一台电脑开明细，第三台开曲线。核对分数、导出选项、选中玩家和历史局号。中途加人、断线再恢复后检查漏掉的分数。
2. 分别跑“高分优先＋自由记分”和“低分优先＋收支平衡”。后者应拒绝总变动不为零的提交。再测转分、撤销换局、清零再撤销、负分、并列和两种 CSV。

在项目根运行规则测试。另开终端按[项目说明](../../../README.md)启动本机服务，浏览器用例需要 Chrome、Node.js 和 `playwright-core`。以下命令假设服务由 `python3 -B run.py 15929` 启动。

```sh
python3 -B -m unittest discover -s tests -p 'test_friend_table.py'
python3 -B -m unittest discover -s tests -p 'test_social_rounds.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/score
node qa/friends_play.cjs score
node qa/social_resume.cjs score
```

中英联机和切换回归见 [party_locale.cjs](../../../qa/party_locale.cjs)，按上面的本机环境运行 `node qa/party_locale.cjs`。

[返回游戏索引](../../README.md)
