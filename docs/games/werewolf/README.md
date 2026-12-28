# 狼人杀（werewolf）

6–15 人，无 AI，开局后锁定席位。`ww_setup` 按人数配角色，准备区展示 `lineup`。六人局两狼、预言家、女巫和两名平民，七人加入守卫，八人起有猎人。房主可用 `set_options` 把 `tie` 从默认 `skip` 改为 `revote`。

## 源码与资源

[房间适配器](../../../games/classic_party.py) 对接 [规则引擎](../../../games/_classic_engine.py)，[g_classic.js](../../../static/js/g_classic.js) 负责准备区和公共音效。局内见 [g_mystery.js](../../../static/js/g_mystery.js) 和 [mystery.css](../../../static/css/mystery.css)。

## 动作与状态

读 `Hub.getState().game.classic`。局内动作经 `Hub.sendAction` 携带当前 `stamp` 和 `epoch`，分别标记本局和阶段。

`ww_action` 处理操作。`role` 时各席 `ready`，房主 `begin_night`，存活角色按守卫、狼人、女巫、预言家顺序行动。各夜间技能使用 `night_act`。守卫可自守，禁止连守同一人。狼人用 `target` 选非狼玩家，同票时在最高票中随机。女巫的 `choice` 取 `save`、`poison` 或 `pass`，两瓶药各一次，仅首夜能自救。预言家用 `target` 查验。

白天读 `dawn`。`day_vote` 时 `vote` 传 `target`，空值表示弃票，收齐前可改。若启用加投，首次最高同票后 `runoff` 列出候选，只加投一次。仍同票或全员弃票不放逐。`hunter` 阶段由 `hunter_id` 发 `hunter_shot`，可指定目标或放弃。

`ww_kill` 先判胜负再安排猎人。狼全灭好人胜，神职或平民全灭、狼数不少于其他存活者则狼人胜。终局 `winner_key` 为 `village` 或 `pack`。

## 改动时注意

`wolf_votes` 只给狼方夜间查看，`witch.tonight_target` 仅在女巫行动时可见，预言家的 `checks` 至多 12 条。公共票型只公布汇总。私人身份、行动和笔记使用 `.my-private`，窗口失焦、重连、阶段改变和 30 秒到期都会收起。白天与黑夜背景只由公开阶段决定。

## Werewolf · 双语界面

Role cards and night instructions are localized per viewer. Secret actions, pack choices and Seer checks are still restricted by the server. Switching languages never advances the night.

身份卡和夜间提示跟随当前界面语言。切换语言不能改变行动顺序或提前显示夜间结果。 译文见 [party.js](../../../static/js/i18n/party.js)，英文布局见 [en_party.css](../../../static/css/en_party.css)。

## 复测

1. 六人分别用手机和电脑验身份卡、查验历史、女巫跳过和守夜顺序。打开私人卡片后断线，确认回座仍藏好。
2. 八人测试守卫限制、猎人、平票加投、弃票。分别走到狼队与好人获胜，核对死亡、匿名票型和战报。

在项目根运行规则测试。另开终端按[项目说明](../../../README.md)启动本机服务，浏览器用例需要 Chrome、Node.js 和 `playwright-core`。以下命令假设服务由 `python3 -B run.py 15929` 启动。`EXPIRE=1` 会验证一次 30 秒自动收起。

```sh
python3 -B -m unittest discover -s tests -p 'test_mystery.py'
python3 -B -m unittest discover -s tests -p 'test_social_rounds.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/werewolf
EXPIRE=1 node qa/mystery_play.cjs ww ww8
node qa/social_resume.cjs werewolf
```

[返回游戏索引](../../README.md)
