# 第三方项目与组件源码

启动大厅后，可从页脚进入[开源项目与许可](static/sources.html)，查看每项改动及许可原文。在代码仓库中也可以直接沿下表查找。

本仓库的原创代码采用根目录下的 [MIT 协议](LICENSE)。下表所列的第三方开源组件与改编部分**不适用** MIT 重新授权，继续保留各自原作者的版权声明与原许可证（含 MIT、Apache-2.0、GPL-2.0、GPL-3.0、AGPL-3.0）。

| 大厅中使用的位置 | 上游项目 | 许可原文 | 源码或适配入口 |
| --- | --- | --- | --- |
| 桌游规则和电脑对手 | [DeskPark](https://github.com/solitern/DeskPark) | [MIT](static/packs/desk/LICENSE.txt) | [TypeScript 适配](vendors/desk/bridge.ts) |
| 暗号截听 | [decrypto-the-game](https://github.com/ZinkLu/decrypto-the-game) | [MIT](static/packs/partyplus/LICENSE.txt) | [两队规则](games/partyplus.py) |
| 真假答案、分屏卡丁车 | [doot-games](https://github.com/virgilvox/doot-games) | [MIT](static/packs/partyplus/LICENSE.txt) | [改动和构建](vendors/partyplus/README.md) |
| 桌面飞车 | [webracing](https://github.com/markclausing/webracing) | [MIT](static/packs/sports/webracing/LICENSE) | [比赛模拟](static/packs/sports/webracing/src/game/sim.js) |
| 街机网球 | [webtennis](https://github.com/markclausing/webtennis) | [MIT](static/packs/sports/webtennis/LICENSE) | [击球与移动](static/packs/sports/webtennis/src/game/sim.js) |
| 像素足球 | [websoccer](https://github.com/markclausing/websoccer) | [MIT](static/packs/sports/websoccer/LICENSE) | [传球与射门](static/packs/sports/websoccer/src/game/sim.js) |
| 六贯棋 | [playhex](https://github.com/playhex/playhex) | [AGPL-3.0](static/packs/arena/hex-LICENSE.txt) | [组件源码](static/packs/arena/sources.zip) 中的 `vendors/hex` |
| 无人机前线 | [battledrones](https://github.com/simonw/battledrones) | [Apache-2.0](static/packs/arena/drones-LICENSE.txt) | [组件源码](static/packs/arena/sources.zip) 中的 `vendors/drones` |
| 3D 台球 | [billiards](https://github.com/tailuge/billiards) | [GPL-3.0](static/packs/arena/pool-LICENSE.txt) | [组件源码](static/packs/arena/sources.zip) 中的 `vendors/pool` |
| 冰泡对决 | [frozen-bubble-sdl3](https://github.com/dchau360/frozen-bubble-sdl3) | [GPL-2.0](static/packs/arena/ice-COPYING.txt) | [消除逻辑](games/ice_room.py) 及组件源码中的 `vendors/bubble` |
| 三维渲染与向量运算 | [Three.js](https://github.com/mrdoob/three.js) | [MIT](static/packs/arena/three-LICENSE.txt) | 卡丁车与竞技组件各自的依赖锁 |
| 邀请二维码 | [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) | [MIT](static/packs/qr/LICENSE.txt) | [浏览器实现](static/packs/qr/qrcode.js) |

## 如何找到对应版本

- [桌游说明](vendors/desk/README.md) 记录引擎提交和本地改动，保留引擎源代码、适配入口和重建所需的依赖锁。
- [聚会与赛车说明](vendors/partyplus/README.md) 记录两个上游提交、中文题库和联机改动。
- [竞技组件源码](static/packs/arena/sources.zip) 由当前网页直接提供。包内的 `README.txt` 列出四项上游提交、适配范围和构建命令。它是当前发布的一部分。修改后按[维护指南](docs/DEPLOY.md) 更新，再用 `python notices.py --check` 检查一致性。
- 体育游戏的模拟代码和渲染代码直接位于 `static/packs/sports`。服务端的 [referee.mjs](vendors/sports/referee.mjs) 与浏览器共享模拟逻辑。

Python 服务运行时使用 aiohttp。部署脚本使用 Python 和 Node.js 官方基础镜像。开发测试工具和构建工具分别在根目录和各组件目录的 `package.json` 中列出，开发依赖无需随运行实例提供。
