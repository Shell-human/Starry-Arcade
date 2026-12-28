# 卡旦岛（island）

建房用 `island`，2–4 人，可补 AI。房主在准备区选 `target` 为 8、10 或 12 分，默认 10 分。`friendly` 默认关，开启后有其他合法位置时，强盗避开仅有 2 分的对手。开局先正序、再逆序各放村庄和相邻道路。第二个村庄会领取周围资源。

## 从哪里改

[房间注册](../../../games/__init__.py) → [IslandGame](../../../games/desk.py) → [DeskPark 规则和 AI](../../../vendors/desk/engine.cjs)。由 [房间消息处理](../../../core/hub.py) 分发操作，Python 持有整局状态，首次开局按需启动共享 Node 进程。保留 [MIT 许可](../../../static/packs/desk/LICENSE.txt)。

[按需加载入口](../../../static/js/g_market.js) → [界面与图形](../../../static/packs/desk/extra.js)、[桌面样式](../../../static/css/desk.css)。[六边形几何](../../../static/packs/desk/geometry.js) 提供顶点、边和地块中心。`map()` 用内联 SVG 画地貌、港口和道路，点击目标绑定引擎索引。

## 操作与回包

下文 `g = Hub.getState().game`，`v = g.desk` 是本座位视图。通过 [浏览器通信模块](../../../static/js/hub.js) 提交回合动作时须携带本座位当前的 `g.key`。在 `setup` 阶段，从 `v.spots.settle` 取合法顶点，可发 `Hub.sendAction("settle",{at:v.spots.settle[0],key:g.key})`。收到新状态后改用 `road` 和 `spots.road` 的边号。常规回合 `roll` 掷骰，`main` 阶段可建设、购卡、交易，最后 `end`。掷出 7 时先处理超额手牌的 `discard`，再用 `robber` 指定 `hex` 及有需要时的 `victim`。

## 易错点与隐私

不要把边号、地块号和顶点号混用。报价 `offer` 的 `give`、`want` 是资源数量表，其他人用 `accept` 或 `reject` 回应。服务端从首次报价计时，12 秒自动取消。多个回应者可能同时操作，保留各自的决定键。其他玩家只能看资源总数 `cards` 和发展卡数 `devCount`，不可下发其 `hand`、`devs` 或隐藏胜点。

## 产出与骰点记录

[产出试算](../../../static/js/island_harvest.js) 用公开地图、银行库存和 `HEX_VERTS` 计算 11 个骰点下的资源分配。[面板样式](../../../static/css/market.css) 在横屏时把柱状图和结果放在左右两侧。选择「产出」可点柱子或用方向键切换点数。先选一个合法位置就能切换到建村或升级后的试算，这一步只改预览建筑，银行库存保持不变，不会落子。

同一点数命中多块地时，收获机会只能计算一次，预期张数则累加每座建筑的收益。强盗地块停产。某种库存不够时，只有一人需要就给他剩余库存，多人都需要则都拿不到该种资源。7 点只涉及弃牌和移动强盗。

引擎的 `events` 只留最近 24 条。`IslandGame._update()` 每次根据事件序号去重，整局只存 11 个数字和一个游标。`v.rolls[0]` 对应 2 点，`v.rolls[10]` 对应 12 点。回座读取同一份统计，再来一局才重置。柱状图是本局历史，概率只按两颗六面骰计算。

## 个人结算与语言切换

[牌桌裁判](../../../games/desk.py)按每盘统计每位真人被接受的有效决策。托管、断线代打及原样采纳首个完整推荐合计超过一半时，标记该座位为辅助席。客户端仅在直接采纳时带 `adopted: true`，服务端再核对该手推荐。自行做出相同选择不会被标记。辅助席保留桌面成绩，扣分照常，不授个人胜利和房间加分。房间看 `winner.ids` 和 `winner.assisted`。掷骰与结束回合不计入决策数。只反复按这两个按钮不能抵消电脑代选的选址、建造或交易。终局仍保留 `v.winner` 和各玩家的 `vpTotal`，以便复盘地图和查看胜利点。

用 `?lang=en` 查看 Island Settlers，局中可切回中文。修改[英文词条](../../../static/js/i18n/tables.js)和[英文布局](../../../static/css/en_tables.css)时保持协议字段不变，并复测[个人结算](../../../tests/test_desk_credit.py)。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p 'test_extended.py'
python3 -m unittest discover -s tests -p 'test_island_rolls.py'
python3 -m unittest discover -s tests -p 'test_trade_timer.py'
node qa/island_harvest.cjs
# 按项目说明启动本机 15929 端口的测试服务后执行
node qa/market_live.cjs island
node qa/island_play.cjs
```

[test_extended.py](../../../tests/test_extended.py) 应全部通过。其中 `test_full_switch` 核对房间切换、人数与 AI 注册、开局和各席位状态序列化。[资源分配边界](../../../qa/island_harvest.cjs)、[骰点记录](../../../tests/test_island_rolls.py)、[试算面板](../../../qa/market_live.cjs) 和 [多人完整牌局](../../../qa/island_play.cjs) 分别覆盖库存短缺、统计重置、旋屏、选址和逐次实掷与预期分配的对比。还可手动复查下面场景。

1. 两个真人席位各完成两轮选址，确认第二轮顺序颠倒。点击非相邻白点或重复位置，不应增加道路。
2. 发起一份交易后让对方等待 12 秒，确认 `trade` 清空且发起者可继续。手动获胜应加 10 房间分。另开一局全程托管至达标，若代打席获胜则不加房间分，两局终局地图均可展开。

[返回游戏索引](../../README.md)
