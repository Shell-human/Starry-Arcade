# 四川麻将（mahjong）

房间标识 `mahjong`。`MahjongGame` 固定 4 人，可补 AI。房主可把 `rounds` 设为 1、4、8，默认 4 盘。`exchange` 默认开，`jingoudiao` 默认关。万、条、筒共 108 张，不吃牌。胡牌者退出本盘，其余人继续，直到三家胡或摸完牌墙。

## 入口与分工

[房间注册](../../../games/__init__.py) → [服务端牌桌](../../../games/desk.py) → [DeskPark 规则与 AI](../../../vendors/desk/engine.cjs)。房间进程保留整盘状态，按需启动共享 Node.js 进程执行规则。分发动作见 [房间消息处理](../../../core/hub.py)，保留 [MIT 许可](../../../static/packs/desk/LICENSE.txt)。

[牌桌](../../../static/js/g_desk.js)和[布局](../../../static/css/desk.css)与掼蛋共用，四川麻将走 `table(true)` 和 `.ds-mj`。`face` 生成 27 种牌面的 SVG。简明数字牌、长按预览、同牌标记和未见牌面板都由 `tile` 输出。[桌游工具](../../../static/js/table_kit.js)和[共用样式](../../../static/css/toolkit.css)负责键盘、实时弹窗和战报。

## 操作与回包

在[浏览器主控](../../../static/js/hub.js)中，`g = Hub.getState().game`，`v = g.desk` 是当前座位的可见信息。提交决策要带最新的 `g.key`。玩家托管用 `desk_auto`，房主补齐座位用 `desk_fill`。

`v.phase` 依次为 `exchange`、`dingque` 和 `play`。关闭换牌时跳过第一步。换牌发 `exchange` 和 `tiles` 数组，必须是同一花色的三张实体 ID。定缺可发 `Hub.sendAction("que",{suit:"wan",key:g.key})`。出牌从 `v.legal.discard` 选 ID，用 `discard` 的 `tile` 字段提交。胡、杠、碰、过以 `legal` 为准，支持一炮多响。

换三张、定缺和抢牌可能多人同时决定。其他座位的动作会增加 `g.serial`，本人的 `g.key` 可能仍可用。结算时 `v.result.deltas` 合计应为零，`v.ledger` 逐笔可核对。续盘保留累计分并更换 `g.deal`。

## 交互和隐私

- 规则内可切换简明数字牌和再次点击打出。触摸设备默认点牌后另按「打出」。长按或侧滑只预览。键盘支持方向键、Home、End。选中牌打出前用金色上移区分，同牌以青色标亮。
- 别人出牌时点手牌查看同牌和未见张数，再点取消。这个标记独立于 `chosen`，轮到本人即清除。牌河可以展开 27 种余张，其他人操作时保留展开状态。
- 种类下标是 `Math.floor(tile.id / 4)`。`4 - v.visible[k]` 是未见张数，包含别人手中的牌。被碰走的弃牌在牌河和亮牌中可能出现两次，不能从 DOM 自行相加。`v.waits[k]` 给出打掉该种后的听牌，`v.waits.now` 给出当前听牌。点听牌行只代选，还要确认打出。
- `v.window` 仅给需要响应的座位。定缺完成前隐藏其他人的缺门，未胡者的暗牌到盘末才公开。禁止读取牌墙推算摸牌顺序。

## 个人结算与语言切换

[牌桌裁判](../../../games/desk.py)按每盘统计每位真人被接受的有效决策。托管、断线代打及原样采纳首个完整推荐合计超过一半时，标记该座位为辅助席。客户端仅在直接采纳时带 `adopted: true`，服务端再核对该手推荐。自行做出相同选择不会被标记。辅助席保留桌面成绩，扣分照常，不授个人胜利和房间加分。房间看 `winner.ids` 和 `winner.assisted`。记录换三张、可自由取舍的打牌与响应。最后四张的必胡、没有碰杠或胡牌选择且只有一种牌可打的回合均跳过。牌局的原始输赢仍看 `v.ledger` 与 `v.result.deltas`。英文角标 C、B、D 分别指万、条、筒。

用 `?lang=en` 查看 Sichuan Mahjong，局中可切回中文。修改[英文词条](../../../static/js/i18n/tables.js)和[英文布局](../../../static/css/en_tables.css)时保持协议字段不变，并复测[个人结算](../../../tests/test_desk_credit.py)。

## 从项目根目录复测

完整对局脚本用 4 个独立浏览器会话连打 4 盘，核对换牌、定缺、听牌图与余张、碰杠胡、桌面牌和结算明细。断线脚本另测两人先后交牌、同牌标记、牌河实时更新、WebSocket 回座和整页刷新。

按[项目说明](../../../README.md)准备 Python 和 Node.js。源码包中的浏览器测试需要 Chrome 和 `playwright-core`。另开一个终端运行 `python3 -B run.py 15929`，然后在项目根目录执行以下命令。

```sh
python3 -B -m unittest discover -s tests -p 'test_extended.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/mahjong
node qa/mahjong_play.cjs
node qa/desk_resume.cjs mahjong
```

安装对应的 Playwright 浏览器后，可给最后一条命令加上 `BROWSER=webkit` 或 `BROWSER=firefox`。完整对局的触摸拖动脚本使用 Chrome 调试协议。

[返回游戏索引](../../README.md)
