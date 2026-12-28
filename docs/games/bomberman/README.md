# 泡泡堂 · bomberman

2–6 人，可加电脑。房主选模式、地图、技能开关和缩圈时间。电脑用 WASD 或方向键移动，空格放弹，E 发动技能。手机可推摇杆或在地图上滑动，右手点技能和水弹。

[放弹练习](../../../static/js/learn/arcade.js) 先让玩家选退路，走到星标才引爆。点「提示」会从当前位置找出能绕到星标的相邻格。走进死角时水弹仍挡住出口，点「重来」再试。实战中的引信会正常倒计时。

## 三种玩法

| `mode` | 获胜条件 |
| --- | --- |
| `classic` 生存战 | 最后存活者获胜。所有玩家同时出局则平局。 |
| `relay` 组队救援 | 4 人或 6 人分为两队。中弹后会困在泡里 5 秒。队友接触即可救人，对手接触会淘汰被困者。仅剩一队能行动时该队获胜。 |
| `stars` 抢星赛 | 拾星得 1 分，击倒对手得 2 分，出局后 2.2 秒复活。先到 8 分或 75 秒结束时领先者获胜，可以并列。 |

生存战和救援战在 `close` 指定的 45、70 或 100 秒后螺旋缩圈。抢星赛不缩圈。每位赢家加 10 房间分。

`arena` 可选 `random`、`grove`、`ice`、`dune`、`port`、`night`、`petal`、`honey`、`koi` 或 `orbit`。随机模式洗牌后逐张取出，九张用完再重洗。石柱位置固定，木箱重新随机。地图缩略图读取 `game.terrains`。修改 [地图表和裁判](../../../games/bomberman.py) 的 `ARENAS` 时，也更新 [主题与地图绘制](../../../static/js/g_bubble.js) 的 `bmThemes` 与 `waterWall`。

## 技能与道具

`skills` 默认开启。玩家在准备区用 `Hub.sendAction("pick_skill",{value:"pitch"})` 选技。炸箱、拾道具和拾星各获 1 经验，击倒或救人获 2 经验。到 2、6 经验时升级，每级减少 2 秒冷却，正在冷却的技能也会即时减时。

| 技能 | 效果 | 初始冷却 |
| --- | --- | --- |
| `guard` 护盾 | 挡水柱 1 秒，每级延长 0.25 秒。不能穿过水弹或挡缩圈。 | 13 秒 |
| `rush` 疾跑 | 加速至 1.52 倍，持续 1.6 秒，每级延长 0.35 秒。 | 8 秒 |
| `remote` 遥爆 | 引爆自己最早放下的水弹。没有水弹时不消耗。 | 11 秒 |
| `pulse` 强压 | 下一颗水弹的射程多两格。放下时开始冷却。 | 14 秒 |
| `pitch` 投掷 | 按技能预瞄，朝面向的空地放弹，再按技能可取消。投距随等级为 3、4、5 格，成功投出才开始冷却。 | 12 秒 |

第一只木箱一定掉道具，后续箱子随机掉落。水柱退去后才可拾取，道具分别增加水弹容量、火力和速度。关技能仍可用道具。

## 源码与边界

- [BombermanGame](../../../games/bomberman.py) 以 30 Hz 推进 13×11 战场。开局和回座先读 `game.snap`，随后处理 `bm_tick.state`。客户端取本局的 `game.round` 发送 `Hub.sendRaw({type:"bm_input",round:g.round,dx:1,dy:0,bomb:true,skill:false})`。停手发零向量，失联时清输入，丢失松手包后约 0.8 秒停止移动。
- 水弹占一整格。`_box_blocked` 计算半径 0.28 格的角色碰撞，`_walk` 的分步移动和转角辅助也要经过它。仅站在落弹格内的玩家持有 `pass_bombs`。圆心移出原格立刻失去通行权，原本只与边缘相贴的角色只能往外退。触碰水弹被挡时帧内 `blocked` 给出行列。
- `_landing` 同时用于投掷预览、电脑选点和实际落弹。墙、箱、水弹、玩家身体都会截短投距。`target` 为 `[行,列]` 或 `null`，相邻格被占时不能投。落点即时生效，水迹属于画面效果。
- `_fuses` 已把连锁提前量计入引信。`_step` 先处理整条连锁，再结算伤害。同一时刻被炸毁的木箱仍挡住该次连锁的其他水柱。
- [界面与特效](../../../static/js/g_bubble.js) 配合 [布局](../../../static/css/bubble.css) 和 [公共输入、回放](../../../static/js/g_arcade.js)。结束可本地回看最近约 8 秒或保存战报。刷新后录像从回座时重新积累。

## 参赛判定

实际走动、成功放弹或发动技能就算参赛。站在安全区等待缩圈不能直接获得胜场。接力赛仍按阵营决胜，获胜队中只有参赛者能拿到房间奖励。[结算](../../../games/participation.py) 不会把挂机玩家的名次转给对手。可用 `node qa/water_play.cjs relay` 复测一名队员全程未操作的情况。

## 复测

从项目根运行。浏览器测试用 Playwright Core 驱动本机 Chrome，先在另一终端运行 `python3 run.py 15929`。

```sh
python3 -m unittest discover -s tests -p "test_active_arcade.py"
python3 -m unittest discover -s tests -p 'test_bubble_rounds.py'
python3 -m unittest discover -s tests -p 'test_water_modes.py'
python3 qa/bubble_trials.py classic,relay,stars 1
node qa/arcade_focus.cjs bomberman hints
node qa/water_play.cjs all
```

[实战脚本](../../../qa/water_play.cjs) 可单独传 `classic`、`block`、`pitch`、`relay`、`stars`。其中 `block` 让对手把出口堵死，再开疾跑验证无法穿过。`pitch` 在手机和电脑上取消、瞄准、回座、投弹和重开。

[返回游戏索引](../../README.md)
