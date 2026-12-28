# 部署、更新与调试

[返回快速启动](../README.md) · [游戏索引](README.md) · [组件许可](../THIRD_PARTY.md)

## 选择启动方式

| 场景 | 启动命令 | 访问地址 |
| --- | --- | --- |
| 本机体验 | `python run.py` | [127.0.0.1 端口 15929](http://127.0.0.1:15929/) |
| 容器 | `docker compose up --build -d` | 默认 [127.0.0.1 端口 8084](http://127.0.0.1:8084/) |
| 直接提供联机服务 | `python server.py` | 所有网卡，默认端口 8084，用环境变量 `PORT` 修改 |

源码直接运行需要 Python 3.11+、Node.js 22+ 和 `pip install -r requirements.txt`。安装依赖建议使用专用虚拟环境。服务启动后无需远程数据库、注册账户、下载字体或调用模型。程序用内存记录房间，浏览器在本机保存音量、收藏、最近的座位等偏好。房间内的虚拟筹码只用于计分。

### 运行确认

1. 先打开 `/health` 检查 `ok` 和 `version`，再到 `/api/v2/catalog` 看游戏目录。
2. 打开两个互相独立的浏览器会话。第一人建房，第二人用房间码加入。进入五子棋互下一手，刷新并检查是否回到自己的座位。
3. 在同一房间换到 3D 台球，开局并击球。这个步骤还能检查 Node 子进程。
4. 在手机横竖屏间切换。浏览器通常要在第一次手势操作后才能播放音效。

可以让项目在独立的临时实例中运行联机检查。本机执行 `python qa/public.py --self-test`。Docker 用户执行以下命令，不需要在宿主机另装 Python 或 npm。

```sh
docker compose run --rm --no-deps arcade python qa/public.py --self-test
```

此命令使用同一镜像内部的随机回环端口，分别创建中文房间和英文房间、补足玩家、切换并开局，结束时销毁临时实例。运行中的服务可以单独检查页面和文件，以下命令不会创建房间。

```sh
docker compose exec -T -e HOST=http://127.0.0.1:8084 arcade python qa/public.py --static-only
```

### 放到域名或已有反向代理后面

服务使用网站根路径，浏览器会自动从页面协议选择 WebSocket 协议。所有静态请求、API 和长连接都要指向同一个实例。若容器与代理在同一台主机，可保留默认回环绑定。下列 Nginx 片段供已有站点参考，放在对应的 `server` 内，替换实际端口。

```nginx
location / {
    proxy_pass http://127.0.0.1:8084;
    proxy_set_header Host $host;
    proxy_http_version 1.1;
    proxy_read_timeout 90s;
}

location /ws/ {
    proxy_pass http://127.0.0.1:8084;
    proxy_set_header Host $host;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 90s;
}
```

公共站点建议在前置代理配置 HTTPS。不要缓存房间 API 和 WebSocket。邀请链接只含房间信息，座位凭据由浏览器持有。公开问题报告或截图前移除房间码、座位凭据以及真实昵称。

### 更新

1. 在单独的目录解压新版本，或在干净的 Git 工作区切换版本。保留部署者自己的端口配置。
2. 提前运行 `docker compose build` 和临时实例检查。直接运行源码时在新的虚拟环境安装依赖并检查。
3. 玩家结束本轮后再执行 `docker compose up -d` 或重启当前 Python 服务。对局没有跨重启的持久化。
4. 复查健康接口、双人加入与 Node 裁判。回退时用原版本代码与对应镜像一起启动，前端和服务端需要来自同一次发布。

## 故障定位

| 现象 | 优先检查 |
| --- | --- |
| 手机扫完码打不开 | 电脑打开的地址若为 `127.0.0.1` 或 `localhost`，复制到手机会指向手机本机。先让服务监听可访问的网卡，再用局域网地址生成邀请 |
| 大厅能打开，房间一直重连 | 确认代理保留 `/ws/` 的 HTTP 升级，负载均衡没有把同一房间分给不同进程 |
| 五子棋可玩，台球或卡丁车开局失败 | 用启动服务的同一用户执行 `node --version`，检查 Node 在 PATH 中、工作进程文件齐全、允许创建子进程 |
| 连接正常但没有声音 | 先点按一次游戏，检查大厅音量、静音按钮、标签页和设备输出。部分设备在后台会暂停音频 |
| 校验报告文件哈希不同 | 确认部署和验证使用同一版本，检查静态缓存以及 Windows 的自动换行转换。仓库已提供 `.gitattributes` 统一为 LF |
| 程序重启后看不到之前的房间 | 房间仅存在于当前进程内存中，需要重新开房 |

## 修改与重建

通常只改 `games`、`core` 或 `static/js` 的业务逻辑。项目已提供所有运行产物，无需先构建才能启动。根目录的 npm 依赖只用于质量检查。

- 修改 [牌桌规则](../vendors/desk/README.md) 或[卡丁车](../vendors/partyplus/README.md) 时，在对应的 `vendors` 子目录使用 `npm ci --ignore-scripts` 和 `npm run build`。
- 修改[竞技组件](../static/packs/arena/sources.zip)中的上游代码时，先解压到项目以外的空目录，在其中执行 `npm ci --ignore-scripts` 和 `npm run build`。将生成的 `vendors/drones.cjs`、`vendors/pool.cjs`、`static/packs/arena/hex.js` 放回项目相同路径。回到根目录执行 `python notices.py --inputs 解压目录`，将新源码同步到网页可下载的组件包。
- 仅修改本项目提供的竞技组件适配文件时，运行 `python notices.py` 同步当前代码。以仓库根目录的两个 `vendors/*-worker.ts` 为准。检查命令为 `python notices.py --check`。
- 在项目根运行 `python qa/rebuild.py`，它会在临时目录中安装三份锁定的构建依赖，并逐字节比对 10 个输出。在 npm 缓存已备齐的机器上可以加 `--offline`。
- 执行 `python -m unittest discover -s tests` 和 `python tests/test_all_games.py`。后者会短暂使用本机 18084 端口。浏览器用例、控制方式和人数见[逐款游戏说明](README.md)。

### 桌面与移动浏览器回归

一个终端启用虚拟环境并运行 `python run.py`。另一个终端也进入本目录，启用同一个环境并执行 `npm ci --ignore-scripts`。默认使用电脑已安装的 Chrome，触屏和移动视口由浏览器模拟。

```sh
npm test
npm run test:browser
npm run test:walk
```

若需跨引擎验证，可用 `npx --no-install playwright-core install firefox webkit` 安装可选浏览器。在 macOS 或 Linux 执行 `BROWSER=webkit node qa/walk.cjs`。PowerShell 可以先运行 `$env:BROWSER = "webkit"` 再执行 `node qa/walk.cjs`。少数依赖多点触控协议的专门脚本只支持 Chromium。测试截图写到 `qa-results`。
