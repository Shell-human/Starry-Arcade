# 词语拆弹（bombparty）

2–10 人，支持 AI。准备区用 `set_options` 切换 `mode=contains` 含指定字或 `chain` 首尾接龙。`lives` 为 1–5，默认三颗心。`strict` 限内置词典，`four` 限四字，`blitz` 加快倒计时，`kit` 为每人配一次换字和一次续时。

## 源码与资源

[bombparty.py](../../../games/bombparty.py) 处理动作、计分和按座位生成的 `view(pid)`。[g_party.js](../../../static/js/g_party.js) 在 `GameRenderers.bombparty` 注册界面。样式见 [party.css](../../../static/css/party.css)。词典和候选字索引见[共用词库](../../../core/wordbanks.py)。

## 动作与状态

读 `Hub.getState().game`。所有限时操作带 `match_id` 和 `seq`。轮到 `cur_pid` 时用 `submit` 提交 `word`，中文房限 2–8 个汉字，英文房限 2–12 个英文字母。四字挑战要求恰好四个汉字或字母。同局不能重复。严格接龙无词可接时自动换字。有效词加一分，`trail` 保存最近六词，`records` 保存最近 60 词。

默认 12 秒，闪电局 7 秒，每次成功缩短 0.35 秒，分别至少 6 秒和 3.5 秒。`reroll` 换字并更新序号，截止时间不变。`extend` 增加 3 秒，保留当前输入。超时扣一心，最后存活且接对过词的玩家另得 10 分。

自由组词局仅在 `can_challenge` 为真时可发 `challenge`。词典外的上一词需要至少两名合资格真人且严格过半票才会撤销。撤词后扣原作者一心并重新出字，当前接词人仍有机会作答。

## 改动时注意

服务端以 `deadline` 判定到期。前端 `bpClock` 用 `Hub.now()` 驱动外圈、引信和最后两秒提示，重连不可重置计时。刷新票数和续时时不要替换中文输入框。接词记录打开期间同步增减，轮到本人时自动关闭。词典校验以服务端为准。

## Word Bomb · 双语界面

English rooms accept 2–12 ASCII letters, or exactly four in the four-letter variant. The case-insensitive server dictionary and indexes live in [english_words.py](../../../games/english_words.py). AI seats use the same dictionary as players. The last surviving seat must have at least one accepted word to win.

房间 `content_lang` 在创建时确定，切换界面不更换题库。有电脑席时 `dictionary_locked` 为真，所有人共用内置词典。电脑会在真人答对至少两词后随局势加快而有机会超时。仅剩一人且还没答对过词时，进入 `last_chance`。最后一颗心用尽仍未接对词，`no_contest` 为真，不记胜负。 译文见 [party.js](../../../static/js/i18n/party.js)，英文布局见 [en_party.css](../../../static/css/en_party.css)。

## 复测

1. 三人自由局，一人造词，另一人打开接词记录。两票质疑成立时核对旧词从记录消失，原作者扣心，当前玩家不被跳过。
2. 四字接龙开启词典、闪电和道具。输入中续时、换字，跨越旧截止时间后再等超时。检查横竖屏能看到倒计时、输入框和道具。

在项目根运行规则测试。另开终端按[项目说明](../../../README.md)启动本机服务，浏览器用例需要 Chrome、Node.js 和 `playwright-core`。以下命令假设服务由 `python3 -B run.py 15929` 启动。

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_fuse.py'
python3 -B -m unittest discover -s tests -p 'test_round_modes.py'
python3 -B -m unittest discover -s tests -p 'test_party_hub.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/bombparty
PYTHON=python3 node qa/bomb_play.cjs
node qa/social_resume.cjs bombparty
```

中英联机和切换回归见 [party_locale.cjs](../../../qa/party_locale.cjs)，按上面的本机环境运行 `node qa/party_locale.cjs`。

[返回游戏索引](../../README.md)
