# 21 点（blackjack）

1–7 人共同对庄家。每人初始 1000 虚拟筹码，单人也能开局。发牌前，可中途入座。已经发牌时，新座位等下一局。

## 从哪里改

- [BlackjackGame](../../../games/blackjack.py) 负责四副牌、下注、发牌、行动顺序和每手独立结算。`hand_value` 处理 A 的 1 点与 11 点切换。`_advance_to_active` 跳过无需继续行动的手牌。
- [21 点渲染](../../../static/js/g_cards.js) 维护庄家、筹码和本人的行动控件。`animate` 比较同一局相邻快照，新牌才飞入，庄家暗牌只翻一次。玩家按住筹码时，别人完成下注只刷新其他座位。分牌后同位置 230 毫秒内的重复点按会被忽略。
- [点数试算与最近十局](../../../static/js/blackjack_math.js) 只使用本座位收到的数据。点自己手牌上方的点数，选一张假想的牌，查看逐张加法和 A 的折算。试算不发送游戏动作。单看点数没有办法推断下一张牌。轮到自己时会收起等待期间打开的试算面板。
- [TableKit](../../../static/js/table_kit.js) 提供内联向量牌面。[专用样式](../../../static/css/blackjack.css) 负责牌桌、横竖屏和详情弹窗。[资源清单](../../../core/assets.py) 要先载入 `blackjack_math` 再载入 `g_cards`。

## 一局流程

1. 开局进入 `betting`，发送 `Hub.sendAction('bet',{amount:50,round_id:g.round_id,step:g.step})`。下注至少 10 且不超过余额。余额低于 100 且尚未下注时可 `rebuy` 补至 1000。
2. 全员下注后发牌。`g = Hub.getState().game`，`cur_pid` 和 `box_idx` 指定玩家与手牌。每次行动都带 `round_id` 和 `step`。`hit` 要牌、`stand` 停牌。两张牌且余额足够时可以 `double`，加倍后只补一张。庄家第二张牌以问号占位，`dealer_value` 只反映明牌。
3. 等值起手可以 `split` 一次。分出的两手各补一张并分别行动。分出的 A 各补一张后停牌。分牌后的 21 点按普通点数结算。庄家满 17 点停牌。获胜的起手 21 点净奖励为初注的 1.5 倍，零头向下取整。
4. 结算后 `history` 只保存本人的最近十局。每条记录含庄家最终亮牌 `up`、本人的 `hands` 和初注 `initial`。牌面用花色序号乘 13 加点数序号编码，花色为黑桃、红心、梅花、方块，点数从 A 到 K。上一局加倍后，重复下注仍沿用原始 `last_bet`。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p 'test_split.py'
python3 -m unittest discover -s tests -p 'test_cards_boards.py'
python3 -m unittest discover -s tests -p 'test_table_rounds.py'
node qa/blackjack_play.cjs
node qa/blackjack_lab.cjs
```

[分牌、结算与暗牌](../../../tests/test_split.py) 覆盖多 A、分 A、两手不同输赢、余额不足、下注前后入座和 350 局固定种子。浏览器测试分别覆盖七人满桌与两人长局。后者会在另一人下注前按住按钮、收到同步后松开，验证点击没有丢失。另核对 28,561 组四张牌的 A 折算、断线回座和触控连点。

[返回游戏索引](../../README.md)
