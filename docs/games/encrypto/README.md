# 暗号截听（encrypto）

4–8 人，无 AI。晨曦与潮汐每队 2–4 人，准备区可 `swap` 换队，房主可 `shuffle` 重排。每队四个密词，两队交替发报，队内轮换发报者。`fast` 将发报和猜测时限从 90、60 秒改为 45、35 秒。`fresh` 禁止本队复用历史线索。

## 源码与资源

[partyplus.py](../../../games/partyplus.py) 的 `EncryptoGame` 继承 `TimedTable`。界面见 [g_partyplus.js](../../../static/js/g_partyplus.js) 与 [partyplus.css](../../../static/css/partyplus.css)。保留[开源署名与许可](../../../static/packs/partyplus/LICENSE.txt)。

## 动作与状态

读 `Hub.getState().game`。局内动作经 `Hub.sendAction` 携带当前 `serial`，切换阶段后旧序号会失效。

`encode` 时仅发报者能收到本轮 `answer`、`partial` 和 `issues`。按密号顺序写三条不同线索，每条最多 16 字，不能包含本队密词。`clue_draft` 暂存，`signal` 携带 `clues` 正式发报。超时用已保存内容，空位补破折号。

`listen` 阶段发报者以外的队友负责解码，第 3 回合起对手可以截听。`draft` 的 `digits:[0,0,3]` 表示只填了 C 格。可以先选任意格、互换号码、采纳队友草稿，按 1–4 输入、退格撤销。`guess` 只接受三个不同的 1–4 整数，队内首份提交生效。超时只采纳本队现存的最近完整草稿。

`receipt` 保留 14 秒，房主可 `next`。截获两次获胜，误译两次落败。两队同时达标或 16 回合未分胜负，按截获数减误译数比较，可平局。

## 改动时注意

草稿按队隔离，`words` 只含本队，`all_words` 仅在终局提供。未填写的位置必须保留 0，不能因数组压缩把 C 格挪到 A 格。遮挡本队词时一并隐藏发报号码，切换窗口、离开页面、断线回座和 20 秒到期都应重新遮挡。打开房间设置时禁用解码快捷键。

## Code Intercept · 双语界面

The CODES deck in [english_words.py](../../../games/english_words.py) supplies four private words per team. A team with no complete transmission or guess cannot win by waiting for its opponents to time out.

房间 `content_lang` 在创建时确定，切换界面不更换题库。胜方若从未发出完整线索、也没提交过完整猜测，则 `no_contest` 为真。两队全部挂机也不计战绩。有效的完整超时草稿按正常提交处理。英文线索按独立单词检查泄题，标点和大小写不能绕过检查。 译文见 [party.js](../../../static/js/i18n/party.js)，英文布局见 [en_party.css](../../../static/css/en_party.css)。

## 复测

1. 四人局发报后先填 C 格并刷新，另一队不能读取草稿。设置面板按数字应无影响。核对前三回合截听权限，在小屏展开规则后应仍能看到倒计时。
2. 六人局测试同队解码者采纳部分草稿、撤销和不重复线索。八人局跑满 16 回合，核对误译、平局和超时时仅采纳完整草稿。

在项目根运行规则测试。另开终端按[项目说明](../../../README.md)启动本机服务，浏览器用例需要 Chrome、Node.js 和 `playwright-core`。以下命令假设服务由 `python3 -B run.py 15929` 启动。`EXPIRE=1` 会等待一次真实的猜测超时。

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_radio_quiz.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/encrypto
EXPIRE=1 node qa/radio_quiz_play.cjs radio
node qa/social_resume.cjs encrypto
```

[返回游戏索引](../../README.md)
