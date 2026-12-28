# 宝石商会（gems）

建房标识 `gems`，2–4 人，可加 AI。准备区 `target` 支持 15、18、21，默认 15 声望。发展卡提供永久折扣，黄金可以补任意一种颜色。满足贵族条件每回合最多获一次拜访，加 3 声望。有人达标后打完本轮，同分时购卡较少者胜，仍相同可并列。

## 从哪里改

[房间注册](../../../games/__init__.py) → [GemsGame](../../../games/desk.py) → [DeskPark 规则和 AI](../../../vendors/desk/engine.cjs)。由 [房间消息处理](../../../core/hub.py) 分发操作，Python 持有整局状态，首次开局按需启动共享 Node 进程。保留 [MIT 许可](../../../static/packs/desk/LICENSE.txt)。

[按需加载入口](../../../static/js/g_market.js) → [界面与图形](../../../static/packs/desk/extra.js)、[桌面样式](../../../static/css/desk.css)、[商会扩展样式](../../../static/css/market.css)。[费用与配色计算](../../../static/js/gem_plan.js) 在市场包内提前加载。`market()` 画三层市场，`gem()` 与 `shades` 生成宝石切面和数字。改卡片时同时检查预留行、贵族区、库存与折扣栏。

## 操作与回包

下文 `g = Hub.getState().game`，`v = g.desk` 是本座位视图。通过 [浏览器通信模块](../../../static/js/hub.js) 提交回合动作时须携带本座位当前的 `g.key`。在 `v.phase==="play"` 且本人行动时，库存足够可发 `Hub.sendAction("take",{gems:["white","blue","red"],key:g.key})`。也可在某色库存至少四颗时拿两颗同色。持有超过十颗进入 `discard`，此时 `gems` 改为按颜色计数的对象，数量合计应等于 `v.discard`。有多位贵族可选时，用 `noble` 带 `nobleChoices` 中的 ID。

## 易错点与隐私

购买和预留明牌都传 `card` 实体 ID，盲抽预留只传 `level`（1–3）。`v.market[0]` 对应一级，页面从三级往下画，禁止直接用视觉行号提交。每人最多预留三张。盲抽时对手的 `reserved` 对应项及事件中的卡面必须隐藏。折扣 `bonuses` 与消耗品 `tokens` 分开计数，按钮可购状态使用 `v.buys`。

费用明细中的五张风景画与缩略卡共用 `scenery()`。每台浏览器的当前标签页可关注一张卡，用 `sessionStorage` 保存局号、席位和实体卡号，禁用存储时仅在内存中有效。算价只读公开市场与本座位预留，不会发消息。预留同一张明牌保留标记，被其他人拿走、购买或开新局会清除。编号 0 是合法卡片。

`GemPlan.purchasePlan` 枚举可用的异色组合和同色两颗方案，按退回后的缺口排列，再比较需要退回的颗数。`protect` 优先保住目标颜色和黄金。超过十颗时「保留所需」仅试选，仍需确认。贵族进度按永久折扣计算，购买后即使达成多个条件，也只计一次来访。

## 个人结算与语言切换

[牌桌裁判](../../../games/desk.py)按每盘统计每位真人被接受的有效决策。托管、断线代打及原样采纳首个完整推荐合计超过一半时，标记该座位为辅助席。客户端仅在直接采纳时带 `adopted: true`，服务端再核对该手推荐。自行做出相同选择不会被标记。辅助席保留桌面成绩，扣分照常，不授个人胜利和房间加分。房间看 `winner.ids` 和 `winner.assisted`。只有一个贵族可选时的确认和无可操作时的跳过不计入决策。关注、算价和围绕自己选定的卡配色都保留为普通的规划工具。终局的 `v.ranking`、`v.winners` 仍按声望与购卡数计算。

用 `?lang=en` 查看 Gem Market，局中可切回中文。修改[英文词条](../../../static/js/i18n/tables.js)和[英文布局](../../../static/css/en_tables.css)时保持协议字段不变，并复测[个人结算](../../../tests/test_desk_credit.py)。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p 'test_extended.py'
node qa/gem_plan.cjs
# 按项目说明启动本机 15929 端口的测试服务后执行
node qa/market_live.cjs gems
node qa/gem_layout.cjs
node qa/gems_play.cjs
```

[test_extended.py](../../../tests/test_extended.py) 应全部通过。其中 `test_full_switch` 核对房间切换、人数与 AI 注册、开局和各席位状态序列化。[费用测试](../../../qa/gem_plan.cjs) 穷举抽取与退回，[多座位复测](../../../qa/market_live.cjs) 检查关注、失效及回座，[布局测试](../../../qa/gem_layout.cjs) 在九种屏幕上反复选择并检查确认按钮位置，[实战测试](../../../qa/gems_play.cjs) 打完整场 2、4、3 人局。下列场景也可手测。

1. 开两个真人会话，先盲抽一级卡。己方看到卡面，对手只见暗牌。有黄金时应同时补一颗。
2. 取宝石超过上限，按要求退回后再交棒。开启托管，检查 `lastRound` 后每人行动次数相同。四人房在 320 像素宽屏幕上应能看到最右侧卡牌。

[返回游戏索引](../../README.md)
