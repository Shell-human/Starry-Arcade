# 掼蛋（guandan）

房间标识 `guandan`。`GuandanGame` 固定 4 人，可补 AI。座位 0 和 2 一队，1 和 3 一队。两副牌每人 27 张。准备区 `startLevel` 可选 2、8、12（Q），默认 2。`tribute` 默认开启进贡和还贡。

## 入口与分工

[房间注册](../../../games/__init__.py) → [服务端牌桌](../../../games/desk.py) → [DeskPark 规则与 AI](../../../vendors/desk/engine.cjs)。房间进程保留整盘状态，按需启动共享 Node.js 进程执行规则。分发动作见 [房间消息处理](../../../core/hub.py)，保留 [MIT 许可](../../../static/packs/desk/LICENSE.txt)。

[牌桌](../../../static/js/g_desk.js)和[布局](../../../static/css/desk.css)与四川麻将共用，掼蛋走 `table(false)` 和 `.ds-gd`。SVG 扑克、键盘连选、提示匹配和实时记录由[桌游工具](../../../static/js/table_kit.js)及[共用样式](../../../static/css/toolkit.css)提供。[浏览器牌型模块](../../../static/packs/desk/patterns.js)的 `resolveGd` 用于预览，提交后由服务端重判。

## 操作与回包

在[浏览器主控](../../../static/js/hub.js)中，`g = Hub.getState().game`，`v = g.desk` 是当前座位的可见信息。提交决策要带最新的 `g.key`。玩家托管用 `desk_auto`，房主补齐座位用 `desk_fill`。

在 `v.phase === "playing"` 且 `v.active`、`v.lastPlay` 为空时，可用 `Hub.sendAction("play",{cards:[v.hand[0].id],key:g.key})` 领出单张。跟牌需压过 `v.lastPlay.pattern` 或发 `pass`。`v.moves` 为提示候选，上限 80 个，手动选牌仍可组成其他合法组合。

引擎自动进贡。还贡阶段 `tribute` 用 `return` 提交单个 `card` ID，优先选 10 或以下的非王牌。进贡方合有两张大王可抗贡。头游搭档为二游、三游、末游时分别升 3、2、1 级。己方主打 A 时头游且搭档非末游才赢得整场。

## 交互和隐私

- 小王、大王的 `rank` 为 16、17。牌型强度 `main === 15` 指本级牌，顺子等连张的 `main` 指最高自然点数。低顺 A 按 1 看。红桃级牌是逢人配，可代替王以外的牌。
- 按花色重排、滑选与回缩都按实体 ID。两副牌会出现完全相同的牌面，`matchMoves` 只在点数和花色均相同时替换副本，保留玩家实际点中的那一张。不能只按点数替换，否则可能破坏同花顺或替错逢人配。
- 等待时能预选牌型。长按放大，跨排滑动可回缩。键盘用方向键、Home、End 移动，按住 Shift 连选。手牌不变时保留 `#ds-hand`，其他人操作不应打断拖选。关闭记录弹窗也不应清空预选。
- 桌上有人只剩一两张时，己方用青色、对方用橙色标出张数。出完牌后下方只留出牌记录。对手可见信息来自 `handCounts`、已出牌及公开贡牌。最近 16 手 `g.plays` 仅记公开出牌与不出，`revealed` 在盘末才有值。

## 个人结算与语言切换

[牌桌裁判](../../../games/desk.py)按每盘统计每位真人被接受的有效决策。托管、断线代打及原样采纳首个完整推荐合计超过一半时，标记该座位为辅助席。客户端仅在直接采纳时带 `adopted: true`，服务端再核对该手推荐。自行做出相同选择不会被标记。辅助席保留桌面成绩，扣分照常，不授个人胜利和房间加分。房间看 `winner.ids` 和 `winner.assisted`。先选手牌再找提示、切换到其他合法牌型都按手动操作。无牌能压时的不出、自由领出最后一张牌不计入决策。队伍照常升级，搭档各自核算。打开记录滚动到旧出牌时，实时更新应先完成英文排版再保持滚动位置。

用 `?lang=en` 查看 Guandan，局中可切回中文。修改[英文词条](../../../static/js/i18n/tables.js)和[英文布局](../../../static/css/en_tables.css)时保持协议字段不变，并复测[个人结算](../../../tests/test_desk_credit.py)。

## 从项目根目录复测

完整对局脚本用 4 个独立浏览器会话连打 3 盘，检查总牌数、牌型、同牌提示、出牌记录、计分和升级。进贡、抗贡和炸弹随发牌出现，未触发时可重跑。断线脚本另测重复副本、对手不出时保持拖选、焦点、WebSocket 回座和整页刷新。

按[项目说明](../../../README.md)准备 Python 和 Node.js。源码包中的浏览器测试需要 Chrome 和 `playwright-core`。另开一个终端运行 `python3 -B run.py 15929`，然后在项目根目录执行以下命令。

```sh
python3 -B -m unittest discover -s tests -p 'test_extended.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/guandan
node qa/guandan_play.cjs
node qa/desk_resume.cjs guandan
```

安装对应的 Playwright 浏览器后，可给最后一条命令加上 `BROWSER=webkit` 或 `BROWSER=firefox`。完整对局的触摸拖动脚本使用 Chrome 调试协议。

[返回游戏索引](../../README.md)
