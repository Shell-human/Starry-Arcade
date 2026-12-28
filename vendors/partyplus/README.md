# 大厅适配说明

生产只需本目录的 race.cjs，配合 PATH 内的 Node.js 22 或更高版本、games/partyplus.py、static/packs/partyplus/ 的客户端与许可证、static/js/g_kart.js 和 static/css/kart.css。原始文件、构建脚本和 node_modules 仅用于开发。前后端独立打包，无在线导入、音乐文件或额外远程服务。

- [ZinkLu/decrypto-the-game](https://github.com/ZinkLu/decrypto-the-game/tree/9f990f173de3945e5ec232ffc4ac9d3cb20bd26e) 采用 MIT 许可。Python 端根据 session_api.go、round_api.go 移植两队轮换、首两回合免截听、双方同时判定、16 回合上限、同分平局。保留译码草稿、限时与历史记录。中文词库、控制台界面独立编写。沿用大厅房间与刷新重连，未引入原项目语音、模型调用、后台持久化和媒体文件。无付费 AI 依赖。
- [Doot](https://github.com/virgilvox/doot-games/tree/cce1b3b2c0035f19b67c8b94a4eec0e6e15b30d4) 采用 MIT 许可。Fib Finder 移植 quip、fibvote 与双轨计分逻辑。问答内容重新编写，加入中文标点归一化、重复答案拦截和超时补位。房间服务器保管答案。
- Pit Party 从相同提交选取原始 TypeScript 赛道、物理、碰撞、道具、AI、角色和程序化建模渲染逻辑。本地维护 sim 下的操控、碰撞和电脑车手，engine 下的追车镜头、车手、赛道与粒子效果。采用原版模拟器加本地无网络 Node 子进程，以 60 Hz 仿真、20 Hz 快照，替代主机浏览器和公用 CLASP 中继。单房间 1–4 台车，一局一条赛道、1–3 圈。真人手动起步并负责转向，可在当局单独开启持续供油，支持分屏、全屏和检查点复位。没有导入任何 MP3 或其他外部素材文件。引擎及 Three.js 许可在前后端包头保留，游戏准备区另有许可链接。
- Three.js 0.184.0 采用 MIT 许可。打包工具为 esbuild 0.27.3。本目录执行 `npm ci --ignore-scripts` 安装锁定的开发依赖，再执行 `node build.cjs` 可重建产物。替换 Web 包后核对 g_kart.js 中的动态导入版本号。

暗号截听和真假答案在本进程内管理。卡丁车由 Python 管理输入和时钟，比赛时才启动子进程，最多同时六场。每个实例仅使用标准输入输出，限制 V8 老生代为 48 MiB。比赛结束、退出准备、切换游戏或所有人断开超过 25 秒均清理。只有冲线者取得名次。未冲线的车手在战报中单独标记，按进度排列，不获得名次或房间分。

七条赛道的控制输入由 `worker.ts` 送入同一个模拟器。真人按左方向键时发送 `s=-1`，裁判只在这一处换算为正偏航。松开方向即回中。电脑只控制开局分配给自己的车辆，起步会给静止的车手留出空间。输入中断时真人车滑行至停，回座后需重新给油。个人计时只跑一圈，固定地形，不放道具箱。分段计时由裁判记录，影子车保存在本机。途中丢失输入或中途回座的轨迹不会覆盖个人最佳。旧版计时与新纪录分别保存。

WebGL2 与 Canvas 共用 `virgilvox/pit-party/engine/chase.ts` 的追车镜头。浏览器不支持 WebGL2 或比赛中失去图形上下文时，`road.ts` 会用相同赛道和快照继续透视绘制。保留两条渲染路径和工厂、矿场、霓虹赛道的程序化贴图。

在这里执行 `N=4 PACE=pro MODES=left,right,backLeft,backRight,reverse,reset,lost,release,counter,cpu,idle,straight,pedal,trial,rejoin,race,drift,lap node ../../qa/test_kart_engine.cjs` 可复测 504 个场景。只踩油门、保持静止和输入中断的测试预期未冲线。测试用驾驶策略只放在 `qa/kart_driver.cjs`，均不导入比赛引擎和客户端。构建产物与源文件需成对更新。
