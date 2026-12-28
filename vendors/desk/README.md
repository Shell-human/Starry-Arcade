# 牌桌规则与电脑对手

上游为 [solitern / DeskPark 引擎](https://github.com/solitern/DeskPark/tree/f194993c8cc8d33b587d3807f6d2faed1543a53e/packages/engine/src)。本目录保留使用的 TypeScript 模块、[MIT 许可](../../static/packs/desk/LICENSE.txt)和本地适配。未使用的教练模型、训练数据、初始用户界面与相关导出已省略。

[Python 房间适配](../../games/desk.py) 管理座次、计时和对局状态。[bridge.ts](bridge.ts) 通过标准输入输出处理规则、可见信息和电脑决策。每行一次 JSON 请求或响应。修改视图时检查旁观者、行动方和对手各自能看到什么。

| 游戏 | 规则目录 | 本地适配要点 |
| --- | --- | --- |
| 斗地主、掼蛋 | `doudizhu`、`guandan` | 浏览器用同源牌型判断，服务端再次校验 |
| 四川麻将 | `sichuan`、`mahjong` | 从事件结果提取公开牌面，区分补杠与之前的同类杠 |
| 国际象棋 | `chess` | 合法着法、特殊规则与电脑走子 |
| 魔法出包 | `spellstones` | 按座位记录叫空的符石，实际补牌后清除，开新轮清空出招记录 |
| 卡旦岛 | `hexisle` | 交易、地形与坐标 |
| 宝石商会 | `gemguild` | 购牌、预留与资源 |
| 德州扑克 | `texas/bot` | 仅用于电脑对手，牌桌结算由大厅处理 |

在本目录运行以下命令重建。项目根目录的 `python qa/rebuild.py` 可以在临时目录完成构建并比对现有文件。

```sh
npm ci --ignore-scripts
npm run build
```

生成 `engine.cjs`、`../../static/packs/desk/landlord.js`、`patterns.js` 和 `geometry.js`。这些文件均随项目提供。修改对应的源文件后再生成，避免手改构建结果。
