# 害你在心口难开（heart）

3–15 人，无 AI。准备区 `set_options` 的 `mode=classic` 为自由局，可中途加入。`three` 固定名单，有人中招三次即结算。题库 `pack` 为混合 `all`、仅声音 `voice`、仅动作 `motion`。`redraw=once` 允许每人一次盲换。玩家自行判定，页面不采集声音或视频。

## 源码与资源

[房间适配器](../../../games/classic_party.py) 对接 [规则引擎](../../../games/_classic_engine.py)，[g_classic.js](../../../static/js/g_classic.js) 负责准备区和公共音效。局内见 [g_friends.js](../../../static/js/g_friends.js) 和 [friends.css](../../../static/css/friends.css)。

## 动作与状态

读 `Hub.getState().game.classic`。局内动作经 `Hub.sendAction` 携带当前 `stamp` 和 `epoch`，分别标记本局和阶段。

`heart_deal` 避开全桌正在用的题卡，优先避开最近 12 张。`heart_action` 处理局内动作。`playing` 时本人只能看朋友的卡。点朋友的卡发 `remind`，带目标 `target` 和对方 `revision`。每人每张牌限提醒一次。被提醒者可用 `dismiss` 忽略，或发 `hit` 自认中招，带本人 `revision` 和当前 `score`。

中招后旧卡进入 `last_hit` 与 `hits`，本人加一次，未结束则换新卡。`swap` 盲换不公开旧卡，也不记中招。换卡后清空该张牌的提醒。自由局房主发 `finish_scores` 结算，中招最少者胜，允许并列。

## 改动时注意

本人视图在终局前不能出现自己的 `card`。`reminders` 只给被提醒者。离开窗口、断线回座或刷新后盖住其他题卡，手动翻开后才恢复可读内容。朋友中途换卡时关闭旧提醒确认框。打开中招回顾时同步追加新事件，只保留已揭开的最近 36 次记录。

## Forbidden Actions · 双语界面

English action and speech cards live in HEART_PACKS in [english_friends.py](../../../games/english_friends.py). You see other players’ cards. Your own stays secret until revealed. A language switch leaves cards and private nudges unchanged.

房间 `content_lang` 在创建时确定，切换界面不更换题库。英文动作和口头任务独立组牌。切换界面不换牌、不翻牌，私人提醒仅对收件人可见。 译文见 [party.js](../../../static/js/i18n/party.js)，英文布局见 [en_party.css](../../../static/css/en_party.css)。

## 复测

1. 自由局中途加入一人，检查所有视图只见其他人的卡。打开回顾后让朋友中招，核对新记录及时出现。
2. 三次挑战局在对方开着提醒弹窗时盲换，旧弹窗应消失。逐个验证私下提醒、忽略、盖牌、刷新和第三次中招后的排名。

在项目根运行规则测试。另开终端按[项目说明](../../../README.md)启动本机服务，浏览器用例需要 Chrome、Node.js 和 `playwright-core`。以下命令假设服务由 `python3 -B run.py 15929` 启动。

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_friend_table.py'
python3 -B -m unittest discover -s tests -p 'test_social_rounds.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/heart
node qa/friends_play.cjs heart
node qa/social_resume.cjs heart
```

[返回游戏索引](../../README.md)
