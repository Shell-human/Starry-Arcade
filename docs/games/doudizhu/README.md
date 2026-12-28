# 斗地主（doudizhu）

房间标识 `doudizhu`。`LandlordGame` 固定 3 人，支持 AI。准备区 `baseScore` 可选 1、5、10，`rounds` 可选 **1、3、6、10**，默认底分 1、共 3 局。

## 入口与分工

[房间注册](../../../games/__init__.py) → [服务端牌桌](../../../games/desk.py) → [DeskPark 规则与 AI](../../../vendors/desk/engine.cjs)。房间进程保留整盘状态，按需启动共享 Node.js 进程执行规则。分发动作见 [房间消息处理](../../../core/hub.py)，保留 [MIT 许可](../../../static/packs/desk/LICENSE.txt)。

[牌桌](../../../static/js/g_tables.js)和[布局](../../../static/css/tables.css)管理对手区、底牌、记牌器和手牌。[牌型模块](../../../static/packs/desk/landlord.js)预览牌型并比较大小。SVG 扑克、提示匹配、键盘连选、战报及实时记录由[桌游工具](../../../static/js/table_kit.js)和[共用样式](../../../static/css/toolkit.css)提供。

## 操作与回包

在[浏览器主控](../../../static/js/hub.js)中，`g = Hub.getState().game`，`v = g.desk` 是当前座位的可见信息。提交决策要带最新的 `g.key`。玩家托管用 `desk_auto`，房主补齐座位用 `desk_fill`。

每人 17 张。`v.phase === "bidding"` 且 `v.active` 时可用 `Hub.sendAction("bid",{score:3,key:g.key})`。0 表示不叫，非零叫分要大于 `currentBid`。叫 3 分直接定地主，全员不叫会重发并增加 `redeals`。`v.bottom` 在叫分结束前隐藏，确定地主后才亮三张底牌，地主有 20 张。`v.landlord` 是座号，`g.landlord` 是玩家 ID。

出牌发 `play` 和 `cards` 实体 ID 数组。跟牌可发 `pass`。炸弹、王炸、春天或反春会翻倍。用 `result.multiplier` 核对最终倍率，`result.deltas` 合计为零，地主承担两份。`g.continuing` 为真时保留座位进入下一局。

## 交互和隐私

- 手机横滑跨行选牌，回滑缩选，长按看大图。键盘用方向键和 Home、End 移动，Shift 连选或回缩，Esc 清空。排序和局内刷新按实体牌号保留选择。对手出牌且本方手牌未变时，保留 `.ld-hand` 节点，避免滑到一半失去指针捕获。
- 点选后使用「提示」会保留已选实体牌。同点数可以替换，提交时只发真实牌号。选中牌在记牌器青色标亮，上手打出的点数有金线。
- 点记牌器数字展开实时明细。每个普通点数按 4 张、每种王按 1 张减去本方 `hand` 和公开 `played`。叫分时场外含底牌，不能额外再减一次 `bottom`。`g.plays` 仅含最近 16 次公开出牌和不出。其他人余牌在结算由 `revealed` 公开。

## 个人结算与语言切换

[牌桌裁判](../../../games/desk.py)按每盘统计每位真人被接受的有效决策。托管、断线代打及原样采纳首个完整推荐合计超过一半时，标记该座位为辅助席。客户端仅在直接采纳时带 `adopted: true`，服务端再核对该手推荐。自行做出相同选择不会被标记。辅助席保留桌面成绩，扣分照常，不授个人胜利和房间加分。房间看 `winner.ids` 和 `winner.assisted`。叫分、主动不出与自己组牌均属正常决策。手动选牌后查可用牌型，或从多条建议中自行选另一手，都按手动操作。无牌能压时的不出、自由领出最后一张牌不计入决策。农民中只有一人全程托管时，同伴仍按实际成绩结算。

用 `?lang=en` 查看 Dou Dizhu，局中可切回中文。修改[英文词条](../../../static/js/i18n/tables.js)和[英文布局](../../../static/css/en_tables.css)时保持协议字段不变，并复测[个人结算](../../../tests/test_desk_credit.py)。

## 从项目根目录复测

完整对局脚本用 3 个独立浏览器会话打 3 局，逐手核对记牌与公开记录，并验证续局和战报。断线脚本另测记牌明细、横竖双排焦点、对手不出时保持拖选、WebSocket 回座和整页刷新。规则测试覆盖飞机、四带二、叫分与数据隔离。

按[项目说明](../../../README.md)准备 Python 和 Node.js。源码包中的浏览器测试需要 Chrome 和 `playwright-core`。另开一个终端运行 `python3 -B run.py 15929`，然后在项目根目录执行以下命令。

```sh
python3 -B -m unittest discover -s tests -p 'test_extended.py'
python3 -B -m unittest discover -s tests -p 'test_cards_boards.py'
python3 -B -m unittest discover -s tests -p 'test_table_rounds.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/doudizhu
node qa/landlord_play.cjs
node qa/desk_resume.cjs doudizhu
```

安装对应的 Playwright 浏览器后，可给最后一条命令加上 `BROWSER=webkit` 或 `BROWSER=firefox`。完整对局的触摸拖动脚本使用 Chrome 调试协议。

[返回游戏索引](../../README.md)
