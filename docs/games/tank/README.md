# 联机坦克大战 · tank

2–6 人，可加入电脑。每局限时 3 分钟，率先达到目标即结束。到时取最高分或最高击毁数，同分可并列，独赢加 10 房间分。房主选择 `arena` 为随机 `random`、松林哨所 `grove`、日落矿场 `mesa`、潮汐码头 `port` 或极光前哨 `frost`，`level` 为 `club` 或 `pro`。

| `mode` | 胜负条件 |
| --- | --- |
| `classic` | 先达到 `target_kills` 指定的击毁数。房间按钮提供 3、7、12，默认 7。 |
| `control` | 独占中心半径 85 的圆环每秒 6 分，击毁得 10 分。多人同时进圈暂停占领计分，60 分获胜。 |
| `core` | 捡起能量核，送到任一亮起的接收站得 20 分。下一轮切换接收站方向。携带者被击毁后掉落。每次击毁得 4 分，60 分获胜。 |

## 装备与操作

- 准备区每人可选一款车。游骑 `scout` 移速最快，先锋 `rover` 装填最快，重锤 `anvil` 可打穿一个木箱并反弹两次。地上道具有护盾、三连发和加速。橙线表示反弹路径，三连发会额外画出两条侧线。
- 红色虚线、圆环和「当心回弹」提醒玩家离开炮口原位。`TankPath.preview` 只用公开地形和炮塔角度，假设炮弹未被其他车辆拦下、发射者原地不动、没有护盾保护。每发单独计算，不预测其他炮弹先打碎的木箱。是否击中由服务器判定，预览不使用其他玩家的位置。
- 电脑用 WASD 或方向键移动，鼠标瞄准，左键或空格连射，R 恢复炮塔随车头转动。手机左摇杆移动，右摇杆瞄准连射，也可点目标开火。顶部“随动”表示炮塔随行驶方向转动，“定向”表示单独瞄准。瞄准后会自动定向，点按钮可恢复随动。
- 手机竖屏可切横图、竖图。窄横屏将双摇杆放在战场两侧，左下显示六席分数，用颜色对应车身。唯一领跑者的分数上沿为金色。

## 源码与同步

1. [裁判](../../../games/tank.py) 的 `TankGame` 以 30 Hz 模拟。地图 20×14 格，每格 40 单位。`in_bush` 表示隐蔽，开炮后短暂显形。`_visible` 按接收者隐藏潜伏敌车的坐标、角度、移动状态和相关事件，包括重连快照。[房间](../../../core/hub.py) 通过 `push_frame` 按玩家分发。
2. [控制与渲染](../../../static/js/g_tank.js) 的 `mount` 将输入换算到 800×560 世界坐标。竖图向右旋转了 90°，转向、触屏坐标和摇杆都要做逆变换。`hull` 和 `angle` 分别表示车身与炮塔方向。示例 `Hub.sendRaw({type:"tk_input",round:Hub.getState().game.round,dx:1,dy:0,aim:1.57,fire:true,held:false})` 表示向右移动、朝下单发。`held` 控制持续射击。回座或复活时释放旧输入。
3. 初始数据取 `game.snap`，后续帧取 `tk_tick.state`。`zone` 和 `core` 只在对应模式存在。[瞄准线](../../../static/js/tank_path.js) 应与服务端的边界穿越、反弹和穿箱逻辑一致。[样式](../../../static/css/tank.css) 管理车库、画布、比分与操作区。

## 参赛判定

车体实际移动或开火成功后才算参赛。转动视角、调整炮塔、自动占点和倒计时结束都不能单独带来胜场。[结算](../../../games/participation.py) 先比较实战成绩，再核对领先者的操作。无人参赛的零分平局不发战绩。

## 复测

从项目根目录执行。浏览器测试使用 Playwright Core 和本机 Chrome，另开终端运行 `python3 run.py 15929`。

```sh
python3 -m unittest discover -s tests -p "test_active_arcade.py"
python3 -m unittest discover -s tests -p 'test_tank_run.py'
python3 qa/tank_paths.py
python3 qa/tank_return.py
python3 qa/tank_trials.py classic,control,core grove,mesa,port,frost 1
node qa/tank_play.cjs sight,hud,bank,zone,core,team
```

[弹道对照](../../../qa/tank_paths.py) 覆盖四图和三车，[电脑对战](../../../qa/tank_trials.py) 复测计分。[浏览器实战](../../../qa/tank_play.cjs) 中 `hud` 检查七种尺寸的六席比分与炮塔切换，`bank` 验证反弹击毁，`zone` 验证争夺停分，`core` 验证隐蔽回座、携带和交付，`team` 验证六人混战、双指和赛后回放。

[返回游戏索引](../../README.md)
