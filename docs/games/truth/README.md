# 真心话大冒险（truth）

2–20 人，无 AI，可中途加入。房主在准备区通过 `set_options` 选 `mode=classic` 经典抽题或 `sync` 默契挑战。经典局 `deck` 包含好友混合 `mix`、轻松破冰 `warm` 和语音专场 `voice`。完成一轮后房主可结束本局，结算展示轮数或默契度。

## 源码与资源

[房间适配器](../../../games/classic_party.py) 对接 [规则引擎](../../../games/_classic_engine.py)，[g_classic.js](../../../static/js/g_classic.js) 负责准备区和公共音效。局内见 [g_friends.js](../../../static/js/g_friends.js) 和 [friends.css](../../../static/css/friends.css)。

## 动作与状态

读 `Hub.getState().game.classic`。局内动作经 `Hub.sendAction` 携带当前 `stamp` 和 `epoch`，分别标记本局和阶段。

`other_action` 接收本轮 `round`，初始为 0。房主发 `spin`，服务端从本圈尚未抽过的玩家中选主角，更新 `current`、`drawn` 和轮次。换圈时避开上一个主角。转盘按真实座位号定位，中途加入时座位弹窗同步更新。

经典模式由主角或房主 `draw` 选 `kind=truth` 或 `dare`。`redraw` 可换题或改类型。同轮换题只更新本轮最后一条记录，`memories` 保留最近 24 轮。

默契模式每轮抽人后固定投票名单。主角二选一，朋友猜主角，`answer` 传整数 `choice`，取 0 或 1，揭晓前可改。全员完成后自动 `sync_reveal`。主角与至少一位朋友作答后房主可 `reveal_sync` 提前揭晓。未揭晓就跳过的轮次不计入默契度。`finish_truth` 结束本局。

## 改动时注意

`sync.mine` 只包含本人选择，`sync.result.counts` 只统计朋友。公共记录只给主角答案和汇总人数，不能下发全桌原始选择。`synced/answered` 为累计命中率。揭晓后点“我的结果”私下复盘本轮。私密弹窗约 6.5 秒后收起，失焦、回座或换轮也会关闭。

## 复测

1. 经典局连续抽完整一圈，轮流抽题、换题、改类型。核对指针、座位号、重复抽取限制和历史长度。
2. 默契局打开座位表后中途加入一人。确认座位表立即更新，新人从下一轮开始作答。测试改选、提前揭晓和本人复盘，核对分母排除未答者。房主在 568×320 横屏查看结果时应能直接抽下一位。

在项目根运行规则测试。另开终端按[项目说明](../../../README.md)启动本机服务，浏览器用例需要 Chrome、Node.js 和 `playwright-core`。以下命令假设服务由 `python3 -B run.py 15929` 启动。

```sh
python3 -B -m unittest discover -s tests -p 'test_friend_table.py'
python3 -B -m unittest discover -s tests -p 'test_social_rounds.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/truth
node qa/friends_play.cjs truth
node qa/social_resume.cjs truth
```

[返回游戏索引](../../README.md)
