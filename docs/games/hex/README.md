# 六贯棋（hex）

建房标识 `hex`，固定 2 人，可补 1 名 AI。房主通过 `set_options` 选 `size` 为 5、7、9、11 或 13，默认 7。首手交换开关 `pie` 取数字 1 或 0，默认开启。电脑陪练难度 `level` 可选 `easy`、`normal`、`hard`，默认 `normal`。每局开局随机决定先后手，红方先走。连通者获胜，房间分加 1。

## 从哪里改

[游戏工厂](../../../games/__init__.py) 注册 [HexGame](../../../games/arena.py)。[Match 基类](../../../games/arena_base.py) 管理房间座位、选项与结算。[前端](../../../static/js/g_arena.js) 使用 SVG 多边形和 [样式](../../../static/css/arena.css) 绘盘。[浏览器连线模块](../../../static/packs/arena/hex.js) 由 [按需资源清单](../../../core/assets.py) 随本游戏加载，保留 [授权声明](../../../static/packs/arena/hex-LICENSE.txt) 和 [配套源码](../../../static/packs/arena/sources.zip)。

## 操作与回包

用 `g = Hub.getState().game` 读局面。格号为零基行号乘 `g.n` 加列号。七路中心是 `Hub.sendAction("place",{cell:24,rid:g.rid,ply:g.moves.length,swapped:g.swapped})`。交换、认输也需带当前局号、手数和交换状态。一维 `grid` 用 0、1、2 表示空、红、蓝，`moves` 记录格号与颜色。首手后蓝方可发 `swap`，只对调 `seats`、`labels` 和机器人标志，棋子原地保留，仍由蓝方走。

## 双端操作与断线恢复

目标是用共边相邻的棋子连接自己颜色的两条边。按格号计算，红方需要连通第 1 行与末行，蓝方需要连通首列与末列。[上手练习](../../../static/js/learn/boards.js) 里的红边在上下两侧。实战时狭长手机会自动旋转棋盘，红方改为横向、蓝方改为纵向。看双方名字旁的箭头和棋盘下方的目标提示确认方向，也可按手数旁的 ↻ 手动旋转。各自的屏幕方向互不影响，格号、交换规则与连线判定保持不变。

长按移动可用放大镜辨认格子。方向键按屏幕方向移动，Enter 选定，开启二次确认时再确认，Esc 取消。可切换手数显示。断线不会自动提交预选格，回座后先读新座号与交换状态。终局支持复盘和保存匿名棋盘图。

## 易错点与隐私

座号与格子颜色相差 1。交换后用 `g.seats.indexOf(S.you)` 重算本人座号，不能照搬房间玩家顺序。例如红方 `turn=0` 的棋子写作 1。相邻格包括上下左右、右上与左下，不能把另一条对角线加入近邻。服务端 `route()` 以空格代价 1、己方棋子代价 0 查找通路，AI 同时考虑两方路径。前端 `pathForReview` 只画线。局面和落子顺序公开，复盘滑杆只更新本地进度，不能发送真实落子。新局的 `rid` 改变时应清除复盘位置，避免显示上局的步数。

## 从项目根目录复测

```sh
python3 -m unittest discover -s tests -p 'test_hex_practice.py'
python3 -m unittest discover -s tests -p 'test_extended.py'
```

[test_extended.py](../../../tests/test_extended.py) 应全部通过。其中 `test_hex_validation` 覆盖越界、非数值和同一人连续落子。

1. 双人开五路，第一手点中心，后手选择交换。原红方应执蓝行动，步数仍为 1，交换按钮消失。
2. 再开五路关闭交换，双方按格号 0、4、5、9、10、14、15、19、20 依次落子。应红方贯通，`path` 含五格。回放到第八手应无胜线，拖回末手胜线恢复。
3. 让红方使用 390 × 844 的竖屏，蓝方使用桌面浏览器。红方应看到左右的红边，蓝方看到左右的蓝边。红方点 ↻ 后提示应改为连通上下，蓝方提示和双方手数都保持不变。

浏览器实测需要 Chrome 和 `playwright-core`。另开一个终端运行 `python3 run.py 15929`，再在项目根目录执行以下命令。[回座测试](../../../qa/board_recovery.cjs) 默认用 Chromium，安装相应浏览器后也可将环境变量 `BROWSER` 设为 `webkit` 或 `firefox`。测试只连接本机，截图默认写入 `qa-results`。

```sh
node qa/learn.cjs hex
node qa/hex_play.cjs
node qa/board_recovery.cjs hex
```

[返回游戏索引](../../README.md)
