# 游戏厅音效维护

43 个入口共用一套事件音效。打开房间或聚会工具后点击右上角的喇叭即可开关。浏览器要求先有真实点击、触摸或按键。若从静音恢复，会有一声短提示。切后台或静音会截断正在播放和已排定的声音。静音设置按浏览器保存在 `party_muted`，同源标签页同步，其他玩家各自独立。

## 从哪里改

1. [音色库](../static/js/sound_bank.js) 的 `render(id)` 按需合成单声道 32 kHz PCM。新增音色要同时加 `recipes` 和 `effects` 的峰值上限。避免使用长尾、持续音或外部资源。
2. [播放控制](../static/js/sound.js) 由真实手势创建 AudioContext，按音色缓存 AudioBuffer。播放器有同声限频、并发上限和总线压缩器。播放一次使用新的 BufferSource，正常播放让它自然结束。若要提早截断，只能对已成功调用 `start()` 的源调用 `stop()`。切勿用定时器在用户恢复页面时补放历史事件。
3. [大厅主控](../static/js/hub.js) 对外提供 `Hub.sfx(id)` 和 `Hub.soundButton()`。入房快照和断线补发的快照静默。通常大厅负责开局和胜负，最后一步先响，结算声延后 160 毫秒。发牌类由各自渲染器决定开始时机。修改后同步更新 [入口](../static/index.html) 的脚本版本。桌游模块另有 [动态导入](../static/js/g_desk.js)。
4. 在具体游戏渲染器中比对前后两次公开状态，留意同一游戏重开、换桌和首次进入。选择与瞄准只反馈给操作者。私投、身份和他人暗牌不得通过不同音效泄露。逐帧游戏对连续碰撞、连发和重复包限频。

## 例子

- [五子棋](games/gomoku/README.md) 根据确认后的步数和棋子颜色响一次。点已有棋子、悔棋和拖动复盘不响，自动复盘按步播放。黑白两色共用木盘低频，白子接触声稍高。
- [牌桌](../static/js/g_poker_plus.js) 区分筹码、过牌、弃牌和翻公共牌。[聚会工具](../static/js/g_classic.js) 在开关音效时保留名单和签袋。
- [动作游戏](../static/js/g_arcade.js) 和 [球类](../static/js/g_sports.js) 只针对具体事件发声，不随渲染循环播放。按已有协议运行，服务器不传音频。

## 本机回归

源码包附有 QA 脚本。安装 Chrome、Playwright Core 和项目依赖，在一个终端运行 `python3 run.py 15929`。在另一个终端的项目根目录执行以下命令。

```sh
export HOST=http://127.0.0.1:15929
node qa/sfx_bank.cjs
node qa/sfx_boards.cjs
node qa/sfx_tables.cjs
node qa/sfx_arcade.cjs
node qa/sfx_social.cjs
node qa/entrances.cjs
```

五子棋脚本在浏览器的总线压缩器后采样，检查正常落子有输出、静音后峰值为零。多人场景使用隔离的 Chrome 会话。部分稀有牌型用客户端状态副本验证。浏览器触屏模拟覆盖事件和页面尺寸，实体设备还应检查来电中断恢复、系统静音和蓝牙耳机切换。
