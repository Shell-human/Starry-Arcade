# 谁是卧底（undercover）

4–15 人，无 AI，发词后锁定席位。`set_options` 可以选 `pack` 为日常 `classic`、近义词 `close`、吃喝 `food`、在路上 `places`。四至七人一名卧底，八人起两名。`blank=on` 将其中一名改为空白牌。`tie=revote` 开启一次平票加投，默认 `skip`。

## 源码与资源

[房间适配器](../../../games/classic_party.py) 对接 [规则引擎](../../../games/_classic_engine.py)，[g_classic.js](../../../static/js/g_classic.js) 负责准备区和公共音效。局内见 [g_mystery.js](../../../static/js/g_mystery.js) 和 [mystery.css](../../../static/css/mystery.css)。

## 动作与状态

读 `Hub.getState().game.classic`。局内动作经 `Hub.sendAction` 携带当前 `stamp` 和 `epoch`，分别标记本局和阶段。

`uc_action` 处理操作。`describe` 阶段从 `players` 读取自己的 `word`，`speaker` 为当前发言人 ID。`next_speaker` 携带实时 `speaker`、`round`、`clue`。只有发言人能写描述，最多 48 字，去掉空白后不能含本人原词。房主可代为空交，或 `to_vote` 提前收尾。

切到 `vote` 后存活者发 `vote` 指定其他存活座位 `target`，房主可 `force_vote`。加投时只能选 `runoff` 中并列最高者。平票未淘汰也会增加轮次并清空 `clues`。空白牌出局时转 `last_guess`，本人可用 `guess_word` 传 `word` 猜平民词，一次猜中卧底立即获胜。本人或房主可 `waive_guess`。

卧底全出局平民胜。存活卧底不少于平民则卧底胜。同房重开避开上一组词。

## 改动时注意

`speaking_order` 在空白模式避开让空白牌首位发言。主持操作必须核对当前发言人和轮次。未收齐时只展示进度和 `my_vote`，结算只显示票数分布。被淘汰者可公开身份，其他人的词到整局结束才揭晓。本人词卡和笔记在 30 秒到期、切后台、断线恢复或换阶段时收起。

## Undercover · 双语界面

English word pairs live in WORD_PACKS in [english_friends.py](../../../games/english_friends.py). A blank card may make a final guess. Spelling comparisons ignore case, spacing and punctuation. Other players never receive your word before the reveal.

房间 `content_lang` 在创建时确定，切换界面不更换题库。四套主题词库按房间语言抽取。英文发言防泄题和空白牌反猜统一忽略大小写、空格和标点。描述里的独立词算泄题，单词的一部分不算。例如密词是 ice 时，可以用 nice 描述，不能写 I-C-E。 译文见 [party.js](../../../static/js/i18n/party.js)，英文布局见 [en_party.css](../../../static/css/en_party.css)。

## 复测

1. 四人局试直说原词、合法描述、改票、平票和房主提前投票。核查对手视图没有他人的词和个人票。
2. 八人跑空白模式，核查首位发言、加投候选，分别让空白牌反猜成功和失败。手机旋转、刷新和桌面回座后都不能直接显示词卡。

在项目根运行规则测试。另开终端按[项目说明](../../../README.md)启动本机服务，浏览器用例需要 Chrome、Node.js 和 `playwright-core`。以下命令假设服务由 `python3 -B run.py 15929` 启动。`EXPIRE=1` 会验证一次 30 秒自动收起。

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_mystery.py'
python3 -B -m unittest discover -s tests -p 'test_social_rounds.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/undercover
EXPIRE=1 node qa/mystery_play.cjs uc uc8
node qa/social_resume.cjs undercover
```

[返回游戏索引](../../README.md)
