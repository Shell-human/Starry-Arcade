# 德州扑克（poker）

2–9 人，可补 AI，全程使用虚拟筹码。房主在准备区可发 `Hub.sendAction('poker_settings',{start_chips:1000,sb:5,bb:10,rise:5})`。起始筹码为 100–100000，小盲至少 1 且小于大盲，大盲不超过起始筹码的五分之一。`rise` 取 0、5 或 10，分别代表固定盲注、每 5 手或 10 手涨盲。

## 从哪里改

[房间适配与 AI 调度](../../../games/classic_party.py) 将座位接入 [规则引擎](../../../games/_classic_engine.py)。发牌看 `pk_new_hand`，行动与短码加注看 `pk_action`、`pk_can_raise`，边池与平分看 `pk_showdown`。AI 决策调用 [DeskPark 工作进程](../../../vendors/desk/engine.cjs)，只给行动者自己的底牌和公开信息。

[渲染、手势与筹码动画](../../../static/js/g_poker_plus.js) 和 [桌面及窄屏样式](../../../static/css/poker_plus.css) 独立维护。正面用 [TableKit.paper](../../../static/js/table_kit.js) 的大角标 SVG，背面沿用牌桌的星徽。转屏后旧像素坐标会失效，飞行筹码单独放在 `.hp-flights`，窗口变化时清理。

## 操作与隐私

令 `s = Hub.getState().game.classic`，`pk = s.poker`。用 `pk.turn === s.me_id`、`hand_active` 和 `paused` 判断能否行动。支持 `fold`、`check`、`call`、`allin`。`raise` 的 `amount` 表示本轮要加到的总额，包含已下注部分。用 `pk.result` 判断摊牌，房主用 `next_hand` 续手。未摊牌前其他人的 `hole` 应从消息里省略。旁观加入者等待下一手。

全下、用剩余筹码跟注及可以让牌时弃牌都会在桌内二次确认。键盘 Enter 提交金额，Esc 返回上一步。房主暂停、网络中断或切到后台会收起金额面板和确认框。玩家可在牌型表中开启自动盖牌，翻开底牌前不显示自己的牌型或最佳五张。已公开摊牌的牌面仍对全桌可见。

## 逐步回放

[PokerReview](../../../games/poker_review.py) 只在内存中保留本桌最近 6 手的公开记录。房间适配器在合法行动前暂存出手位置、轮次和下注额，在规则引擎确认后追加。每次发牌冻结当手座位。只有结算后且发到过牌的玩家能在 `pk.reviews` 看到对应索引。客户端用 `Hub.sendRaw({type:'poker_review',tag})` 请求一手，服务端只向该座位回复。未跟注的部分单列退回。没有任何底牌、牌堆、账号标识和聊天内容。超过 512 次行动的极端牌局照常结算，跳过该手回放。

[回放界面](../../../static/js/poker_replay.js) 按发牌顺序公开 0、3、4、5 张公共牌。可以用方向键、时间条、阶段按钮或播放按钮切换。观看上一手时轮到自己，会自动返回实时牌桌。窄横屏的 [布局](../../../static/css/poker_replay.css) 允许用 Tab 进入账本并单独滚动。切游戏或退回准备区后清空。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p 'test_card_upgrades.py'
python3 -m unittest discover -s tests -p 'test_classic_polish.py'
python3 -m unittest discover -s tests -p 'test_poker_review.py'
FULL=1 node qa/poker_play.cjs
node qa/poker_controls.cjs
```

[满桌、涨盲与边池](../../../tests/test_card_upgrades.py) 和 [自动摊牌、短码加注](../../../tests/test_classic_polish.py) 共同覆盖结算。手机与电脑同房补至 9 人，试一次跟注时旋转屏幕，检查桌面没有横向滚动。再试暂停、恢复、不同筹码全下和平分，核对手前手后全桌筹码总和，补码单独计入。

[返回游戏索引](../../README.md)
