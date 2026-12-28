# 魔法出包（magic）

建房用 `magic`，2–5 人，可加 AI。房主只能调整席位，没有额外规则开关。每人 6 点生命、5 枚魔法石，能看见对手的牌面，自己的牌面朝外。1 至 8 号石分别有 1 至 8 枚。2 人局公开移除 12 枚，3 人局移除 6 枚。

## 从哪里改

[房间注册](../../../games/__init__.py) → [MagicGame](../../../games/desk.py) → [DeskPark 规则和 AI](../../../vendors/desk/engine.cjs)。由 [房间消息处理](../../../core/hub.py) 分发操作，Python 持有整局状态，首次开局按需启动共享 Node 进程。保留 [MIT 许可](../../../static/packs/desk/LICENSE.txt)。

[按需加载入口](../../../static/js/g_market.js) → [三款桌游共用的视图](../../../static/packs/desk/extra.js)、[法术图形及概率](../../../static/js/spell_kit.js)、[棋桌通用样式](../../../static/css/desk.css)、[法术卡和浮层样式](../../../static/css/market.css)。`spells()` 画出八个按钮，`SpellKit.symbol` 绘制独立的矢量符号。`impact` 只预告命中后的受影响座位。2 人局的闪电只扣对方一次。已满血和没有秘石时，不高亮无收益的目标。检查 5 人座位换行，不能用覆盖全桌的选择器定位法术数字。

## 操作与回包

下文 `g = Hub.getState().game`，`v = g.desk` 是本座位视图。通过 [浏览器通信模块](../../../static/js/hub.js) 提交回合动作时须携带本座位当前的 `g.key`。轮到本人时在界面选择咒语再确认，例如 `Hub.sendAction("cast",{spell:8,key:g.key})`。命中后可继续喊不小于 `v.chainMin` 的编号，最多连用五次。至少成功一次才能用 `stop` 停手补牌。猜错消耗生命并结束回合。检查 `v.events` 的 `cast`、`fail` 和 `end` 来区分命中、反噬与补石。

## 易错点与隐私

自己座位的 `rack` 在对局中为 `null`，显示占位石要读 `rackCount`。对手的 `secrets` 也不应出现。`odds` 只根据可见石头和未知数量推算，不能用完整手牌修正概率。石盘里的「连击试算」用可见的 `odds[].unknown`、补石前失败的 `excluded` 和自己的 `rackCount` 做无放回估计。同号必须至少有两枚，第二枚不能小于第一枚。「两枚都有」是两枚同时可用的概率，「若首发命中，再中」以第一枚存在为条件。它们不考虑击倒对手导致的提前结算，也不用其他玩家的猜测。

数字键 1–8 预选，回车确认，Esc 清除。关闭石盘只改变本机选项。轮到自己、换局和断线时会撤下实时面板，重连不会自动提交。

结算 `result.points` 已包含 `secretPoints`。同时登上第 8 层比较本轮前进层数，相同则并列。

## 个人结算与语言切换

[牌桌裁判](../../../games/desk.py)按每盘统计每位真人被接受的有效决策。托管、断线代打及原样采纳首个完整推荐合计超过一半时，标记该座位为辅助席。客户端仅在直接采纳时带 `adopted: true`，服务端再核对该手推荐。自行做出相同选择不会被标记。辅助席保留桌面成绩，扣分照常，不授个人胜利和房间加分。房间看 `winner.ids` 和 `winner.assisted`。本人选择咒语并确认属于手动。只展开石盘查看概率、用键盘选号都不计辅助。连击五次后的强制停手不改变比例。终局层数与秘石奖励仍按桌面规则计算。

用 `?lang=en` 查看 Spell Clash，局中可切回中文。修改[英文词条](../../../static/js/i18n/tables.js)和[英文布局](../../../static/css/en_tables.css)时保持协议字段不变，并复测[个人结算](../../../tests/test_desk_credit.py)。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p 'test_extended.py'
node qa/spell_pairs.cjs
# 先按项目说明启动本机 15929 端口的测试服务
node qa/market_live.cjs magic
node qa/magic_play.cjs
```

[test_extended.py](../../../tests/test_extended.py) 应全部通过。其中 `test_full_switch` 核对房间切换、人数与 AI 注册、开局和各席位状态序列化。[组合枚举](../../../qa/spell_pairs.cjs) 覆盖同号、异号、排除和伤害预告。[实时面板](../../../qa/market_live.cjs) 检查断线与轮转。[多人对局](../../../qa/magic_play.cjs) 覆盖 2、5、3 人桌。手动复测还可按下面步骤进行。

1. 开两个独立会话，各看一方牌架。本人只能见问号，对方应看到数字。使用 8 号后若命中，低编号应禁用。
2. 在连击中刷新重连，核对生命、`castThisTurn` 与最低可喊数字。托管完成本轮，原座次点下一轮，确认层数保留、生命和手牌重置。

[返回游戏索引](../../README.md)
