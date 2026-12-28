# UNO（uno）

2 至 10 人。房主能添加 AI，单人入口自动补一名。牌桌不公开别人的手牌、质疑判定依据或下一张牌。服务端用实体牌的 `id` 判断是否合法，同色同点的两张牌不能共用一个 ID。

## 规则入口

- [UnoGame](../../../games/uno.py) 管回合、牌堆、质疑、罚摸、喊牌和积分赛。房主管理准备区设置，`set_options` 的 `goal` 选 0、250 或 500，`challenge`、`stack`、`bot` 都选 0 或 1。默认是单局、直接罚摸、轻松 AI。
- `stack=1` 允许用另一张 +2 累加。后手不接时摸足累计张数并跳过，不能用 +4 顶替。若最后一张牌触发罚摸，要先把牌发给下家再结算。
- `challenge=1` 时，下家可以质疑 +4。质疑成立由上家摸 4 张，下家仍可出牌。质疑失败由下家摸 6 张并跳过。判断有没有原色牌只在服务器上完成。
- `bot=1` 选择对抗 AI。`choose_move` 只拿自己的手牌和公开信息。它考虑抢回合、连出、下家的剩牌数、最近跳过或指定的颜色，轮到自己时会抓漏喊。轻松模式从普通合法牌里随机选。

## 浏览器交互

[入口注册](../../../core/assets.py) 把 [渲染器](../../../static/js/g_uno_plus.js) 和 [样式](../../../static/css/uno_plus.css) 分别放入 `uno.js` 和 `uno.css`。查看 `Hub.getState().game` 的 `cur_pid`、`hand`、`playable_ids`。`play` 发送 `card_id`，换色再带 `color`（R、Y、G、B）。发送操作时包含当前 `round_id` 和 `step`，旧回合的操作会被拒绝。摸牌后只允许打出 `drawn_card_id` 或 `pass`。还剩两张就能 `call_uno`，`catch_uno` 要附玩家 ID `target`。

短按出牌，长按左右滑动查看大图，松开不会出牌。玩法面板能开启二次确认。手牌超过 8 张、部分牌可出时，点提示区临时只看可出牌。已摸新牌和累计罚摸时优先显示对应操作。键盘左右方向键和 Home、End 在可出牌间移动。`fanPlan` 按实际手牌区宽高分行，超长手牌保留纵向滚动。发牌动画用独立图层，不能让飞行的牌背改变滚动高度或点中区域。

单局赢家得 10 分。积分赛按其他人剩牌的牌值加分，未达目标时续局保留累计分。结算支持保存匿名战报。房间菜单里的「我的对局」只记本座位已完成的单局。

## 从项目根目录验证

准备浏览器依赖后，让本地服务监听 `127.0.0.1:15929`。规则测试不需要预先启动服务。

```sh
python -m unittest discover -s tests -p 'test_uno_bot.py'
python -m unittest discover -s tests -p 'test_card_upgrades.py'
python -m unittest discover -s tests -p 'test_cards_boards.py'
python qa/uno_trials.py --rounds 80
node qa/uno_hand.cjs
node qa/uno_play.cjs
node qa/uno_bot.cjs
```

[手牌专项](../../../qa/uno_hand.cjs) 用固定的 7 至 42 张手牌逐点核对触摸、鼠标、键盘和转屏。设 `PROBE=1` 测每张牌。它不代替[真实双座对局](../../../qa/uno_play.cjs)，后者设 `FULL=1` 追加满桌检查。[人机对局](../../../qa/uno_bot.cjs) 在三款屏幕下带刷新实测。另有[加速规则对战](../../../qa/uno_trials.py) 和 [AI 单元测试](../../../tests/test_uno_bot.py)。

[返回游戏索引](../../README.md)
