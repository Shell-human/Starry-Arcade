# 弹弹堂炮战 · artillery

2–6 人，可加电脑。每车 100 生命，每回合有 70 体力移动。个人战最后存活者胜。组队战为 2 对 2 或 3 对 3，开局交替排列双方车手，允许自伤和误伤。打完 16 轮按阵营剩余生命总和、给对手造成的伤害依次比较。玩家能在准备区点自己的名字换队，房主可调整电脑。

## 战场与瞄准

| `mode` | 地形与环境 |
| --- | --- |
| `classic` 暮色山谷 | 重力 260，每次换手重掷风力。 |
| `lunar` 月面陨坑 | 重力 150，无风。 |
| `aurora` 极光雪岭 | 虚线上方反向风，强度是地面风的 1.25 倍。 |
| `tide` 潮汐港湾 | 每轮轮完，水面上升 17，最高到世界坐标 y=156。车轮没入水下的车扣 16 生命。 |

房主设置 `match` 为 `solo` 或 `team`。`seconds` 可选每回合 25 秒、45 秒或 0 不限时。`level` 是电脑难度，支持 `easy`、`club`、`pro`。

- 电脑可在战场拖动瞄准，A/D 移动、W/S 调角，1 至 4 切换弹药，按住空格蓄力，松开发射，Esc 取消。手机可拖动或调节滑杆，点加减微调，长按连续调整。直接发射沿用当前力度。
- `guide=full` 显示落点和爆炸范围。血条斜纹为预计损失，含地形塌陷，单独结算的涨潮伤害不计入预估。注意误伤提示优先显示。`guide=short` 只显示开头一段轨迹，不显示预估伤害。
- 普通弹 32 伤害，不限次数。三叉散弹三发库存，每次分为 −7°、原角度和 +7° 三枚，各 20 伤害。超级核弹一发，伤害 55。穿地弹两发，伤害 30，累计穿过 31 世界单位的土层后爆炸。爆炸边缘伤害随距离衰减。

## 源码与同步

1. [房间与计分](../../../games/artillery.py) 控制行动次序、超时、地形破坏和涨潮。只有当前玩家能用 `Hub.sendAction("move",{round:g.round,turn:g.turn,dx:16})` 或 `Hub.sendAction("fire",{round:g.round,turn:g.turn,angle:48,power:60,ammo:"triple"})`。`g` 指 `Hub.getState().game`。服务器接收 0–180°、10–100 力度，界面常规调节范围为 5–175° 和 15–100。
2. [服务器弹道](../../../games/salvo.py) 和 [浏览器瞄准线](../../../static/js/art_path.js) 在 800×440 世界中按 50 Hz 模拟。三叉弹先用同一发射前地形预计算三条轨迹，然后按到达先后依次结算。`forecast` 只复制炮车所在列的接地高度，逐次更新伤害与坠落。
3. [交互与复盘](../../../static/js/g_artillery.js) 匹配 `round` 和 `shot_seq`。`game.flight` 带 `before` 快照、弹道、命中和时长，先播放飞行，最后才显示结算。客户端只保留最近五炮用于回放，不保存私人库存。刷新后可回看服务端仍附带的最后一炮。
4. [场景](../../../static/js/art_scene.js) 合成[程序化地形](../../../static/js/art_terrain.js)、[高清炮车与名牌](../../../static/js/art_units.js) 和 [极光](../../../static/art/salvo/aurora.webp)、[港湾](../../../static/art/salvo/tide.webp) 等 WebP 背景。弹药图标使用 [SVG](../../../static/art/salvo/triple.svg)。[布局](../../../static/css/artillery.css) 负责手机横竖屏。改分辨率时保留世界坐标和画布坐标之间的换算。

## 初始瞄准与参赛判定

开局炮口斜向前方 45°，普通战场初始力度 44%，月面为 30%。起始角度和力度不追踪敌人。请根据高差、风向和弹道线自行修正。换弹或等到超时不会计为参赛，实际移动或发射才会。涨潮淘汰其余玩家时，[结算](../../../games/participation.py) 仍会核对幸存者是否参赛。组队胜利只奖励参与者。

## 复测

以下命令从项目根执行。浏览器脚本使用 Playwright Core 和本机 Chrome，先在另一终端启动 `python3 run.py 15929`。

```sh
python3 -m unittest discover -s tests -p "test_active_arcade.py"
python3 -m unittest discover -s tests -p 'test_salvo.py'
python3 qa/salvo_paths.py 20
node qa/salvo_play.cjs aurora tide lunar classic timing
```

[物理对照](../../../qa/salvo_paths.py) 对比弹道、直击、地形坍塌和伤害。[实战脚本](../../../qa/salvo_play.cjs) 分别验证极光回座、潮汐蓄力、月面短瞄准组队、山谷人机组队和超时取消。检查落地前没有提前跳出获胜横幅。

[返回游戏索引](../../README.md)
