<div align="center">

<img src="static/art/star.svg" width="72" height="72" alt="星夜游戏厅 Logo">

# 星夜游戏厅 · Starry Arcade

**开源自托管的中英双语联机网页游戏厅 — 43 款游戏同一网址开房即玩，零数据库，Docker 一键部署。**

<p>
  <a href="README.md">English</a> · <strong>简体中文</strong>
</p>

<p>
  <a href="https://github.com/Shell-human/Starry-Arcade/releases/tag/v4.4.0"><img src="https://img.shields.io/badge/release-v4.4.0-6366f1?style=flat-square" alt="版本 v4.4.0"></a>
  <a href="#43-款游戏全览"><img src="https://img.shields.io/badge/games-43%20%E6%AC%BE-10b981?style=flat-square" alt="43 款游戏"></a>
  <a href="docs/LANGUAGES.md"><img src="https://img.shields.io/badge/i18n-%E4%B8%AD%E6%96%87%20%2F%20EN-0ea5e9?style=flat-square" alt="中英双语"></a>
  <a href="#快速开始"><img src="https://img.shields.io/badge/docker-compose%20ready-2496ed?style=flat-square&logo=docker&logoColor=white" alt="支持 Docker Compose"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-3b82f6?style=flat-square" alt="MIT 协议"></a>
  <a href="https://github.com/Shell-human/Starry-Arcade/stargazers"><img src="https://img.shields.io/github/stars/Shell-human/Starry-Arcade?style=flat-square&color=eab308" alt="GitHub Stars"></a>
</p>

<p>
  <a href="#实机游玩截图">实机截图</a> ·
  <a href="#核心特性">核心特性</a> ·
  <a href="#43-款游戏全览">43 款游戏</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#常见问题">常见问题</a> ·
  <a href="https://github.com/Shell-human/Starry-Arcade/releases">发布下载</a>
</p>

<p>
  <img src="docs/preview/desktop.jpg" width="75%" alt="星夜游戏厅电脑端中文大厅：游戏分类筛选、搜索、开房码与好友邀请界面">
  <img src="docs/preview/phone.jpg" width="24%" alt="星夜游戏厅手机端中文大厅：双列游戏卡片与快捷加入房间">
</p>

</div>

**星夜游戏厅**将 **42 款在线联机网页游戏**与 1 套本机聚会小工具整合进单个轻量级 Python + Node.js 服务中。朋友之间通过手机或电脑访问同一网址即可免注册开房，无需数据库或外部 API 密钥；涵盖棋牌桌游、脑洞派对、聚会推理、实时动作、体育与 3D 跟随视角竞速，支持房间码/二维码邀请、AI 补位、卡片单人试玩练习，以及 **v4.4.0 全新中英同房各自切换语言**。

<details>
<summary>查看英文大厅预览（English Lobby Preview）</summary>
<br>
<p align="center">
  <img src="docs/preview/desktop-en.jpg" width="75%" alt="Starry Arcade 电脑端英文大厅预览">
  <img src="docs/preview/phone-en.jpg" width="24%" alt="Starry Arcade 手机端英文大厅预览">
</p>
</details>

---

## 实机游玩截图

以下均为 **星夜游戏厅 v4.4.0** 浏览器实机运行画面（以英文界面截取，房内可随时一键切换中英文），无需安装客户端或插件。

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/webracing/README.md"><img src="docs/preview/game-webracing.jpg" width="100%" alt="桌面飞车网页联机车后跟随视角迷你赛道竞速截图"></a><br>
      <strong><a href="docs/games/webracing/README.md">桌面飞车</a></strong><br>
      <sub>车后跟随视角迷你赛道漂移竞速</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/pitparty/README.md"><img src="docs/preview/game-pitparty.jpg" width="100%" alt="分屏卡丁车 3D 联机漂移蓄能道具赛截图"></a><br>
      <strong><a href="docs/games/pitparty/README.md">分屏卡丁车</a></strong><br>
      <sub>3D 卡丁车漂移蓄能、道具与双端踏板操控</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/billiards/README.md"><img src="docs/preview/game-billiards.jpg" width="100%" alt="3D 台球 Three.js 网页联机瞄准与加塞截图"></a><br>
      <strong><a href="docs/games/billiards/README.md">3D 台球</a></strong><br>
      <sub>Three.js 3D 台球，支持杆法加塞与球杆视角</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/artillery/README.md"><img src="docs/preview/game-artillery.jpg" width="100%" alt="弹弹堂借风抛射与地形破坏回合制炮战截图"></a><br>
      <strong><a href="docs/games/artillery/README.md">弹弹堂</a></strong><br>
      <sub>借风抛射、多弹种与可破坏地形炮战</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/bomberman/README.md"><img src="docs/preview/game-bomberman.jpg" width="100%" alt="泡泡堂多人实时炸弹对战霓虹地图截图"></a><br>
      <strong><a href="docs/games/bomberman/README.md">泡泡堂</a></strong><br>
      <sub>九张地图最多 6 人实时技能炸弹对战</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/codenames/README.md"><img src="docs/preview/game-codenames.jpg" width="100%" alt="行动代号中英双语词库团队猜词棋盘截图"></a><br>
      <strong><a href="docs/games/codenames/README.md">行动代号</a></strong><br>
      <sub>中英双语 5×5 词板团队联想猜词对决</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/island/README.md"><img src="docs/preview/game-island.jpg" width="100%" alt="卡旦岛六边形资源拓荒与交易策略桌游截图"></a><br>
      <strong><a href="docs/games/island/README.md">卡旦岛</a></strong><br>
      <sub>六边形地图资源交易、修路建村拓荒</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/gems/README.md"><img src="docs/preview/game-gems.jpg" width="100%" alt="宝石商会宝石筹码构筑与贵族卡桌游截图"></a><br>
      <strong><a href="docs/games/gems/README.md">宝石商会</a></strong><br>
      <sub>宝石筹码构筑、预留卡牌与贵族竞争</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/poker/README.md"><img src="docs/preview/game-poker.jpg" width="100%" alt="德州扑克多人网页牌桌与自动涨盲截图"></a><br>
      <strong><a href="docs/games/poker/README.md">德州扑克</a></strong><br>
      <sub>2–9 人围桌博弈，支持自动涨盲与人机</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="docs/games/mahjong/README.md"><img src="docs/preview/game-mahjong.jpg" width="100%" alt="四川麻将四人换三张定缺血战到底截图"></a><br>
      <strong><a href="docs/games/mahjong/README.md">四川麻将</a></strong><br>
      <sub>四人换三张、定缺与血战到底计分</sub>
    </td>
  </tr>
</table>

---

## 核心特性

- **43 款游戏一站式大厅** — 包含 17 款棋牌益智、7 款脑洞派对、12 款实时动作/体育/3D 竞速、6 款聚会推理与记分板，以及 1 套本机聚会小工具（骰子、硬币、转盘、随机分组与计时器）。
- **真正的中英同房双语（v4.4.0）** — 点击首页地球图标、房间顶栏按钮（手机竖屏收进「更多」）或访问 `?lang=zh` / `?lang=en` 随时切换。**同房每人可选不同界面语言**，词库与题目按建房时的语言统一锁定，换游戏、换房主、断线回座均不串题。
- **免注册跨端即玩与单人试玩** — 手机与电脑共用同一网址，支持房间码、分享链接与二维码邀请，自动保存最近 24 小时内最多 6 个房间的回座凭据；每款游戏点卡片上的**书本图标**均可先单人试一手再开房。
- **车后跟随视角竞速与双端操控** — [桌面飞车](docs/games/webracing/README.md) 与 [分屏卡丁车](docs/games/pitparty/README.md) 采用车后跟随视角，电脑用方向键或 WASD，手机支持方向与油门踏板同时多点触控。
- **AI 补位与「辅助局」公平计分** — 25 款游戏支持 AI 补位与单人开局；7 款棋牌与合作扫雷自动统计托管/采纳提示比例，超过半数有效决策时个人战绩标记为「辅助局」，保留牌桌结果与队友结算但不计个人胜场。
- **零数据库与 69 种合成音效** — 房间、座位与战绩全在进程内存中运行，无需数据库、注册账号或云端密钥；全部 **69 种音效**由浏览器 Web Audio API 程序实时合成（见 [docs/SOUND.md](docs/SOUND.md)），Docker 容器默认启用 `read_only` 与 `cap_drop: ALL` 安全加固。

---

## 43 款游戏全览

点击任意游戏名称可打开对应维护文档（含规则、消息协议、实现文件与双端测试清单），完整开发索引见 [docs/README.md](docs/README.md)。

### 棋牌益智（17）

| 游戏 | 人数 | AI | 简介 |
| --- | :---: | :---: | --- |
| [**UNO**](docs/games/uno/README.md) | 2–10 | ✓ | 喊牌、质疑，挑战多局积分赛 |
| [**斗地主**](docs/games/doudizhu/README.md) | 3 | ✓ | 记牌器、滑选出牌，打多局积分 |
| [**德州扑克**](docs/games/poker/README.md) | 2–9 | ✓ | 围桌博弈，可选自动涨盲 |
| [**21 点**](docs/games/blackjack/README.md) | 1–7 | — | 要牌或停牌，别超过 21 点 |
| [**扫雷**](docs/games/minesweeper/README.md) | 1–12 | — | 多人合作排雷或限时竞速 |
| [**五子棋**](docs/games/gomoku/README.md) | 2 | ✓ | 横、竖、斜线先连五子 |
| [**中国象棋**](docs/games/xiangqi/README.md) | 2 | ✓ | 楚河汉界对弈，支持逐步复盘 |
| [**四子棋**](docs/games/connect4/README.md) | 2 | ✓ | 选列落子，抢先四子连珠 |
| [**黑白棋**](docs/games/othello/README.md) | 2 | ✓ | 夹住对手，翻转棋子占地盘 |
| [**海战棋**](docs/games/battleship/README.md) | 2 | ✓ | 布下舰队，盲猜对方坐标炮击 |
| [**四川麻将**](docs/games/mahjong/README.md) | 4 | ✓ | 换三张，定缺，血战到底 |
| [**掼蛋**](docs/games/guandan/README.md) | 4 | ✓ | 两两组队升级，争当头游 |
| [**六贯棋**](docs/games/hex/README.md) | 2 | ✓ | 突破封锁，连通同色两边 |
| [**国际象棋**](docs/games/chess/README.md) | 2 | ✓ | 王车易位，完整规则与人机对弈 |
| [**魔法出包**](docs/games/magic/README.md) | 2–5 | ✓ | 观察对手牌面，推理自己的咒语 |
| [**卡旦岛**](docs/games/island/README.md) | 2–4 | ✓ | 修路建村，交换资源拓荒得分 |
| [**宝石商会**](docs/games/gems/README.md) | 2–4 | ✓ | 积累宝石筹码，预留卡牌吸引贵族 |

### 脑洞派对（7）

| 游戏 | 人数 | AI | 简介 |
| --- | :---: | :---: | --- |
| [**你画我猜**](docs/games/draw_guess/README.md) | 2–12 | — | 画出关键词，让好友争分夺秒抢答 |
| [**画画传声筒**](docs/games/gartic/README.md) | 2–12 | — | 传一句画一张，越传越离谱 |
| [**行动代号**](docs/games/codenames/README.md) | 2–12 | — | 听队长线索找队友，避开黑色杀手 |
| [**词语拆弹**](docs/games/bombparty/README.md) | 2–10 | ✓ | 限时接词传炸弹（支持中英文词库） |
| [**波长**](docs/games/wavelength/README.md) | 2–12 | — | 转动刻度指针，猜中队友心中的位置 |
| [**暗号截听**](docs/games/encrypto/README.md) | 4–8 | — | 两队编暗号传密电，截听破解对方频道 |
| [**真假答案**](docs/games/fibfinder/README.md) | 3–12 | — | 编造以假乱真的答案骗过全场 |

### 实时动作与竞速（12）

| 游戏 | 人数 | AI | 简介 |
| --- | :---: | :---: | --- |
| [**俄罗斯方块**](docs/games/tetris/README.md) | 1–8 | ✓ | 连消对战，竞速挖穿底部石层 |
| [**泡泡堂**](docs/games/bomberman/README.md) | 2–6 | ✓ | 九张地图，拾取技能放弹封路 |
| [**贪吃蛇**](docs/games/snake/README.md) | 2–8 | ✓ | 加速冲刺截击，争夺运送珍珠 |
| [**坦克大战**](docs/games/tank/README.md) | 2–6 | ✓ | 任选战车，体验抢点与护送模式 |
| [**弹弹堂**](docs/games/artillery/README.md) | 2–6 | ✓ | 借风抛射炮击，躲避不断上涨的潮水 |
| [**桌面飞车**](docs/games/webracing/README.md) | 1–4 | — | 车后视角迷你赛道弯道漂移与集星 |
| [**无人机前线**](docs/games/drones/README.md) | 1–4 | ✓ | 穿越战争迷雾，空地协同实时对抗 |
| [**3D 台球**](docs/games/billiards/README.md) | 1–2 | ✓ | Three.js 3D 台球，瞄准走位练杆法 |
| [**街机网球**](docs/games/webtennis/README.md) | 1–2 | — | 预判落点跑位，蓄力打出弧线球 |
| [**像素足球**](docs/games/websoccer/README.md) | 1–2 | — | 传切直塞、射门与点球大战 |
| [**冰泡对决**](docs/games/icepop/README.md) | 1–20 | ✓ | 反弹连消泡泡，最多 20 人同场救星星 |
| [**分屏卡丁车**](docs/games/pitparty/README.md) | 1–4 | ✓ | 3D 赛道漂移蓄能、道具攻防冲线 |

### 聚会推理与工具（7）

| 游戏 | 人数 | AI | 简介 |
| --- | :---: | :---: | --- |
| [**阿瓦隆**](docs/games/avalon/README.md) | 5–10 | — | 组队出任务，推理阵营掩护梅林 |
| [**狼人杀**](docs/games/werewolf/README.md) | 6–15 | — | 夜晚神职行动，白天发言投票找狼 |
| [**谁是卧底**](docs/games/undercover/README.md) | 4–15 | — | 描述手中词语，从发言里揪出卧底 |
| [**害你在心口难开**](docs/games/heart/README.md) | 3–15 | — | 引导对手踩雷，当心触发自己的禁忌 |
| [**真心话大冒险**](docs/games/truth/README.md) | 2–20 | — | 抽题挑战与匿名默契投票 |
| [**记分板**](docs/games/score/README.md) | 2–20 | — | 多人分局记分，支持高分或低分获胜 |
| [**聚会小工具**](docs/games/tools/README.md) | 本机 | — | 骰子、抛硬币、大转盘、分组与计时器 |

---

## 快速开始

### Docker Compose 启动（推荐）

安装带 Compose v2 的 Docker，克隆仓库或解压 [Release 发布包](https://github.com/Shell-human/Starry-Arcade/releases) 后，在含 [compose.yaml](compose.yaml) 的目录执行：

```sh
docker compose up --build -d
docker compose ps
```

服务显示 `healthy` 后打开 [http://127.0.0.1:8084/](http://127.0.0.1:8084/)（或 [English lobby](http://127.0.0.1:8084/?lang=en)）。点击卡片上的**书本图标**可先练习，再开一个隐私窗口输入房间码即可体验联机。

> [!TIP]
> **局域网与手机访问**
>
> 默认仅绑定本机 `127.0.0.1`。如需让同一局域网的手机或好友加入，在 `compose.yaml` 同层新建 `.env` 并重新运行 `docker compose up -d`：
> ```dotenv
> BIND_ADDRESS=0.0.0.0
> HOST_PORT=8084
> ```
> 向朋友分享邀请链接或二维码前，请先用电脑的**局域网地址**打开大厅（`127.0.0.1` 生成的链接会指向手机本机）。

```sh
# 查看服务最近日志
docker compose logs --tail 40 arcade

# 在临时容器内用中英双语题库分别自检 42 款联机游戏
docker compose run --rm --no-deps arcade python qa/public.py --self-test

# 关闭大厅（内存中的房间和战绩会随之结束）
docker compose down
```

### Python + Node.js 直接运行

需要 **Python 3.11+** 和 **Node.js 22+**。前端脚本与游戏工作进程已预编译，运行时**无需 `npm install`**，也无需数据库或外部 API 密钥。

**macOS / Linux**

```sh
node --version
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python run.py 15929
```

**Windows PowerShell**

```powershell
node --version
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe run.py 15929
```

启动后打开 [http://127.0.0.1:15929/](http://127.0.0.1:15929/)，也可直达指定游戏，如 [泡泡堂](http://127.0.0.1:15929/#game-bomberman) 或 [五子棋](http://127.0.0.1:15929/#game-gomoku)。

### 局域网联机与反向代理

- [run.py](run.py) 仅监听本机；需局域网设备直接访问时，在虚拟环境中执行 `python server.py`（默认监听所有网卡的 `8084` 端口，可用环境变量 `PORT` 覆盖）。
- 每个部署运行**单个进程**即可（房间、座位与战绩均在内存中）。置于 Nginx / Caddy / Traefik 后面时转发根路径 `/` 并保留 `/ws/` 的 WebSocket `Upgrade` 请求头。
- 验收部署可检查 `GET /health` 并开一局 3D 台球确认 Node.js 子进程可用。完整 Nginx 配置、升级步骤与排障见 [部署与维护指南](docs/DEPLOY.md)。

---

## 中英双语与辅助局

- **同房混语联机**：通过首页地球按钮、房间顶栏（手机竖屏点「更多」）或 `?lang=zh` / `?lang=en` 随时切换界面语言。每台设备独立记忆界面偏好（`starry.lang`），题库与词库由**建房时的语言**确定，换游戏、换房主和断线回座均沿用原题库。旧版升级至 4.4.0 后请刷新已打开的浏览器页面。
- **「辅助局」计分规则**：在斗地主、掼蛋、四川麻将、国际象棋、魔法出包、卡旦岛、宝石商会和合作扫雷中，若某座位托管、断线代打或明确采纳提示的有效决策超过一半，牌桌结果与队友奖励照常保留，该座位在「我的对局」与纪念票中标记为「辅助局」且不计个人胜场与正向加分。详见 [语言与计分说明](docs/LANGUAGES.md)。

---

## 架构与测试

在启用虚拟环境的项目根目录执行核心自检与单元测试：

```sh
python qa/public.py --self-test
python -m unittest discover -s tests
python tests/test_all_games.py
python notices.py --check
```

<details>
<summary><strong>代码分层入口与 API v2 / WebSocket 联机协议</strong></summary>
<br>

| 模块 | 核心入口 | 重点检查 |
| --- | --- | --- |
| 游戏注册与人数 | [games/\_\_init\_\_.py](games/__init__.py)、[games/base.py](games/base.py) | 开局人数、AI 补位、`board` 棋类子项目及各游戏 README |
| 大厅与按需加载 | [lobby.js](static/js/lobby.js)、[hub.js](static/js/hub.js)、[assets.py](core/assets.py)、[index.html](static/index.html) | 封面图集坐标、依赖顺序、首次加载与切游清理 |
| 双语本地化 | [lang.js](static/js/i18n/lang.js)、[english_words.py](games/english_words.py)、[LANGUAGES.md](docs/LANGUAGES.md) | 按需加载 `en-*.js/css`，协议键稳定，玩家输入保留原文 |
| 教学与练习 | [learn/core.js](static/js/learn/core.js)、[guide.js](static/js/guide.js) | 本机单人练习，核对正式规则、横竖屏、触控与减少动态效果 |
| 邀请与回座 | [ticket.js](static/js/ticket.js)、[seat_cache.js](static/js/seat_cache.js)、[room_link.js](static/js/room_link.js) | 换游戏复核、断线重连、多标签页（24 小时内最多 6 房） |
| 联机、投票与结算 | [server.py](server.py)、[hub.py](core/hub.py)、[ballot.py](core/ballot.py)、[rounds.py](core/rounds.py)、[participation.py](games/participation.py) | 服务端验房主权限、下一局投票、每座最多 24 条战绩与辅助局判定 |

1. 调用 `GET /api/v2/catalog` 获取游戏与 `ui` 依赖；向 `POST /api/v2/create` 提交形如 `{"game":"board","subgame":"xiangqi","name":"小星","lang":"zh","options":{}}` 的 JSON（仅 `lang="en"` 启用英文题库，其余默认 `zh`）；其他玩家向 `POST /api/v2/join` 提交 `code` 和 `name`（预览过邀请需附 `expected_game`，遇 `409` 刷新房间）。
2. 连接 `/ws/{code}` 并在 7 秒内发送 `{"type":"hello","pid":"...","token":"...","tag":"24位小写十六进制串","resume":false}`（自动重连复用 `tag` 并设 `resume:true`）。切勿将座位 `token` 暴露到邀请、日志或截图中。
3. 房主发送 `{"type":"action","action":"start_game","data":{}}`（准备区支持 `set_options` 与 `add_ai`）。客户端读取服务端按座位生成的 `type=state` 帧（`Hub.getState().game`），用 `back_to_lobby` 与 `switch_game` 切换游戏。

</details>

<details>
<summary><strong>浏览器、双语与赛车回归测试套件</strong></summary>
<br>

另开终端保持 `python run.py 15929` 运行后可执行全量联机检查：

```sh
HOST=http://127.0.0.1:15929 python qa/public.py
HOST=http://127.0.0.1:15929 python qa/public.py --static-only
```

安装 Chrome 与可选 Node 开发依赖（`npm ci --ignore-scripts`）后执行：

```sh
npm test                # 音效、座位缓存、规则与网球/足球物理测试
npm run test:racing     # 赛车油门、转向、追车视角与卡丁车引擎校验
npm run test:language   # 中英同房、界面切换、回座、共享题库与战报导出
npm run test:browser    # 房间壳层与牌桌结算浏览器回归
npm run test:walk       # 全入口桌面与移动视口遍历
```

- 全量双语冷启动与实时切换遍历（macOS / Linux）：`UI_LANG=en SWITCH_LANG=1 STRICT_LANG=1 node qa/walk.cjs`
- 桌面飞车与卡丁车视角复测（需运行 `python run.py 15929`）：`node qa/chase_view.cjs` 与 `node qa/kart_controls.cjs`
- 编译产物逐字节复现比对：`python qa/rebuild.py`（详见 [部署与维护](docs/DEPLOY.md)）
- 新增游戏时同步更新 [docs/README.md](docs/README.md)、对应游戏 README 与 [tests/test_game_docs.py](tests/test_game_docs.py)。

</details>

---

## 常见问题

**需要数据库、Redis 或注册账号吗？**<br>
不需要。房间、座位和战绩全部保存在进程内存中，浏览器仅在本地缓存音量、语言偏好和最近 24 小时的回座凭据，无外部账号或追踪脚本。

**中文玩家和英文玩家可以进同一个房间一起玩吗？**<br>
可以。`v4.4.0` 支持同房每人随时切换各自界面语言，词库与题库按建房时的语言统一锁定，昵称、聊天、画作和玩家线索均保留原文。

**为什么手机扫码打不开邀请链接？**<br>
如果在电脑上通过 `127.0.0.1` 或 `localhost` 打开大厅，生成的链接会指向手机本机。请改用局域网 IP 或域名打开大厅后再分享邀请（并确保 Docker `.env` 已配置 `BIND_ADDRESS=0.0.0.0` 或直接运行 `python server.py`）。

**音效文件在哪里？为什么有时没有声音？**<br>
全部 **69 种音效**均由浏览器 Web Audio API 程序实时合成（见 [docs/SOUND.md](docs/SOUND.md)），无需下载外部音频文件。移动端或现代浏览器通常需要在游戏页面点击一次后解锁音频输出。

---

## 项目来源与许可

- **原创代码** — 本仓库的原创代码采用 **[MIT 协议](LICENSE)** 开源（`Copyright (c) 2026 Shell-human`）。
- **第三方组件** — 随附于 `static/packs` 与 `vendors` 中的第三方开源组件与改编代码——包括 **MIT**、**Apache-2.0**（`battledrones`）、**GPL-2.0**（`frozen-bubble-sdl3`）、**GPL-3.0**（`billiards`）与 **AGPL-3.0**（`playhex`）——**不适用** MIT 重新授权，继续保留各自原作者的版权声明与原许可证。
- **详细清单** — 请查阅 [THIRD_PARTY.md](THIRD_PARTY.md)、[static/sources.html](static/sources.html)（含四款竞技游戏的完整[组件源码包](static/packs/arena/sources.zip)）及 [docs/SOUND.md](docs/SOUND.md)。
