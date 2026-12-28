# 星夜游戏厅 · Starry Arcade 4.4.0

[English README](README.en.md) · [部署与维护](docs/DEPLOY.md) · [中英切换](docs/LANGUAGES.md)

一个朋友之间开房即玩的中英双语游戏厅。43 个入口中有 42 个支持联机，另有一套本机聚会小工具。手机和电脑用同一网址。每款游戏都可以先点卡片上的书本试一手，再决定是否开房。

[桌面飞车](docs/games/webracing/README.md) 和 [分屏卡丁车](docs/games/pitparty/README.md) 采用车后跟随视角。按住油门起步，自己控制方向。电脑用方向键或 WASD，手机可同时操作方向和踏板。旧版升级后，请刷新已打开的页面。

用首页的地球按钮切换中英文。手机在对局中点「更多」，电脑也可直接点房间顶栏的语言按钮。每人可选不同界面。词库和题目按建房时的语言确定，换游戏、换房主、重新连接都不会改变全房共用的答案。想换题库，就先切换语言再建新房。

- [逐款说明和人数表](docs/README.md) 按名称和代码标识收录 43 篇 README，含玩法、实现文件、消息、测试和双端检查清单。
- [音效与静音](docs/SOUND.md) 介绍 69 种程序合成音效、触发条件和浏览器测试。
- [组件与许可](static/sources.html) 列出上游项目和本地修改。启动后从大厅页脚进入，可下载四款竞技游戏的[组件源码](static/packs/arena/sources.zip)。

<p align="center">
  <img src="docs/preview/desktop.jpg" width="78%" alt="电脑端的游戏分类、搜索、开房和邀请">
  <img src="docs/preview/phone.jpg" width="20%" alt="手机端的双列游戏卡片与快捷加入">
</p>

## 用 Docker 启动

安装带 Compose v2 的 Docker，解压后进入含 `compose.yaml` 的目录。首次构建会下载 Python、Node 基础镜像和 Python 依赖。

```sh
docker compose up --build -d
docker compose ps
```

服务显示 `healthy` 后打开 [本机大厅](http://127.0.0.1:8084/) 或 [English lobby](http://127.0.0.1:8084/?lang=en)。点击卡片上的书本可以先练习。要试联机，用另一个浏览器或隐私窗口加入同一个房间。

默认只允许本机访问。如果需要同一局域网的手机访问，可以在 `compose.yaml` 同层新建 `.env`，写入以下两行，再运行 `docker compose up -d`。这样会监听所有网卡。只希望某个网卡接收连接时，改用那张网卡的局域网地址。已有程序占用 8084 时修改 `HOST_PORT`。

```dotenv
BIND_ADDRESS=0.0.0.0
HOST_PORT=8084
```

用手机访问电脑的局域网地址和对应端口。向朋友分享邀请时，先在手机能访问的地址打开大厅。若连接不上，检查两台设备是否在同一网络、路由器是否开启访客隔离、主机是否允许该端口的入站连接。

```sh
# 查看服务最近的日志
docker compose logs --tail 40 arcade

# 在独立的临时容器里，用中英两种题库分别启动 42 款联机游戏
docker compose run --rm --no-deps arcade python qa/public.py --self-test

# 关闭大厅，内存中的房间和战绩会随之结束
docker compose down
```

可在 [部署与维护](docs/DEPLOY.md) 查看反向代理、升级验证、问题排查和组件重建说明。

## 用 Python 和 Node.js 启动

安装 Python 3.11 或更高版本和 Node.js 22 或更高版本。前端和工作进程已编译，运行时无需 npm 安装依赖。无需数据库、云服务或外部 API 密钥。

在项目根目录打开终端。macOS 与 Linux 可执行下面的命令。

```sh
node --version
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python run.py 15929
```

Windows PowerShell 可以直接使用虚拟环境里的解释器。

```powershell
node --version
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe run.py 15929
```

打开 [本机大厅](http://127.0.0.1:15929/)。用一个普通窗口和一个隐私窗口，分别输入昵称、建房和填写房间码。也可以直接打开 [泡泡堂](http://127.0.0.1:15929/#game-bomberman) 或 [五子棋](http://127.0.0.1:15929/#game-gomoku)。房间码用于邀请，自己的座位凭据留在本机。没有其他玩家时可以在支持的游戏里点「人机开局」或「单人开局」。

## 让其他设备加入

[run.py](run.py) 只监听本机。启用虚拟环境后用 `python server.py` 启动联机版，默认监听所有网卡的 8084 端口。要更换端口，在启动前设置环境变量 `PORT`。同一局域网的其他设备应访问服务器的局域网地址。邀请链接取自打开大厅的地址，若从本机回环地址打开，其他设备无法直接使用这个链接。

- 一个实例同时处理页面、API 和 WebSocket。反向代理要转发 `/`、`/static/`、`/ui/`、`/api/`、`/health` 和 `/ws/`，保留 WebSocket 升级。浏览器按页面协议选择 ws 或 wss。程序本身只提供 HTTP。
- 房间、座位、对局和战绩都在进程内存中。每个部署运行一个服务进程即可。多进程之间不共享房间，重启会结束正在进行的对局。
- `GET /health` 返回运行版本和房间数。实际验收时再开一局使用 Node 的游戏，例如 3D 台球，确认子进程可用。虚拟筹码仅在当前房间内记分。

## 改动前先找对层

| 改动 | 入口 | 重点检查 |
| --- | --- | --- |
| 游戏列表和人数 | [注册表](games/__init__.py)、[基类](games/base.py) | 开局人数、AI 补位、棋类子项目以及各游戏的 README |
| 大厅和按需加载 | [卡片与筛选](static/js/lobby.js)、[客户端](static/js/hub.js)、[资源分组](core/assets.py)、[入口](static/index.html) | 封面图集位置、依赖顺序、首次加载、切换后清理事件和动画 |
| 教学和操作 | [练习框架](static/js/learn/core.js)、[说明](static/js/guide.js) | 练习只在本机进行。核对正式规则，测试横竖屏、触摸、键盘和减少动态效果 |
| 邀请和回座 | [邀请卡](static/js/ticket.js)、[最近座位](static/js/seat_cache.js)、[连接](static/js/room_link.js) | 换游戏后的邀请复核、断线、多个标签页。仅保存最近 24 小时的至多 6 个房间 |
| 联机和投票 | [入口协议](server.py)、[房间](core/hub.py)、[下一局](core/ballot.py) | 在服务端验证房主权限。投票只做建议，最终由房主换游戏 |
| 我的对局 | [计算](core/rounds.py)、[显示](static/js/rounds.js) | 每个座位最多 24 条。离座清除个人战绩。新来者等下一局，原玩家的结算名单保持不变 |

### 一次联机请求

1. 调用 `GET /api/v2/catalog` 获取游戏和各自的 `ui` 依赖。`POST /api/v2/create` 接收形如 `{"game":"board","subgame":"xiangqi","name":"小星","lang":"zh","options":{}}` 的 JSON。其他玩家向 `POST /api/v2/join` 提交 `code` 和 `name`。若预览过邀请，加上 `expected_game`。收到 409 时重新展示最新的房间。
2. 对各自的 `/ws/{code}` 建立 WebSocket，在 7 秒内发送第一帧 `{"type":"hello","pid":"座位ID","token":"该座位的凭据","tag":"24位小写十六进制串","resume":false}`。`pid` 和 `token` 来自响应的 `player_id` 与 `token`。自动重连沿用当前标签并设置 `resume=true`，不要重放尚未确认的操作。不要把凭据放进邀请、日志或截图。
3. 房主发送 `{"type":"action","action":"start_game","data":{}}`。准备区可以用 `set_options` 改设置，用 `add_ai` 补位。具体游戏会检查回合号、动作序号或座位密钥，详见相应游戏的说明。
4. 读取服务端 `type=state` 帧中的 `state.game`，浏览器里对应 `Hub.getState().game`。为不同座位分别生成可见状态。`back_to_lobby` 返回准备区，`switch_game` 携带 `game_id` 和 `options` 换游戏。

## 验证

在启用虚拟环境的项目根目录执行以下命令。第一项会在随机本机端口启动临时实例，检查完自动关闭。第三项会临时使用 18084 端口。

```sh
python qa/public.py --self-test
python -m unittest discover -s tests
python tests/test_all_games.py
```

另开终端让 `python run.py 15929` 保持运行。下面的命令检验主页、游戏目录、所有静态文件和按需加载的脚本样式，再用真实 WebSocket 依次分别在中文房和英文房中切换并启动 42 个联机入口。

```sh
HOST=http://127.0.0.1:15929 python qa/public.py
```

只想检查现有站点的版本和文件时使用 `python qa/public.py --static-only`，并将 `HOST` 设置为该站点根地址。此模式不创建房间。本地目录要与所验收的版本一致。

`qa` 目录还提供浏览器测试。安装 Chrome，并在项目根目录安装可选开发依赖。浏览器自动化只用于自己的本机测试实例。手机尺寸与触屏测试使用浏览器模拟。

```sh
npm ci --ignore-scripts
npm test
npm run test:racing
npm run test:language
npm run test:browser
npm run test:walk
```

浏览器脚本默认访问 `http://127.0.0.1:15929`，可设置 `HOST` 指向本机其他端口。开发时若需检查全部编译产物，可执行 `python qa/rebuild.py`，它在临时目录工作。详见[维护指南](docs/DEPLOY.md)。

新增游戏时同步更新维护索引、对应 README 和[文档完整性测试](tests/test_game_docs.py)。使用组件的原始许可证和版权声明随附在 `static/packs` 中。修改自动生成的脚本时保留构建源文件和依赖锁。


## 双语与辅助局复测

`npm run test:language` 使用本机测试实例，验证中英同房、切换界面、回座、共享题库和战报导出。想遍历全部入口，可以在 macOS 或 Linux 上运行 `UI_LANG=en SWITCH_LANG=1 STRICT_LANG=1 node qa/walk.cjs`。参见[语言与计分说明](docs/LANGUAGES.md)。

`npm test` 包括网球站桩、足球断线和裁判回放。棋牌托管和合作扫雷的测试在 Python 测试集中。明确接受提示或由电脑代打的有效决策超过一半时，个人战绩会显示「辅助局」。队友按实际参与情况结算。

## 赛车复测

启用前面的开发依赖后，运行 `npm run test:racing`。测试会比较按住油门、主动转向和松开输入三种情况，并检查摄像机方向。所有模拟都在本机运行。测试里的驾驶脚本只用于复现输入，浏览器和裁判都不会加载它们。

另开终端运行 `python run.py 15929`，再用 `node qa/chase_view.cjs` 复测桌面飞车的六条正逆赛道，用 `node qa/kart_controls.cjs` 检查卡丁车视角和转向。两款游戏的 README 还列出了完整对局、重连和触屏测试。

## 项目来源

[第三方项目清单](THIRD_PARTY.md) 汇总原作者、组件许可和对应源码的位置。各组件保留自身的版权声明和许可。项目没有为整套代码和美术指定统一的开源许可证。
