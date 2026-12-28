# 你画我猜（draw_guess）

2–12 人，可中途加入，无 AI。每个人轮流当画手。房主在准备区发 `set_options`，`rounds` 每人 1–5 轮，默认两轮。`draw_time` 默认 75 秒，服务端限制 30–180 秒。开启 `blind` 隐藏字数和首字。自定义词按逗号或换行分隔，`custom_only` 至少需要三个不同的词。

## 源码与资源

[draw_guess.py](../../../games/draw_guess.py) 处理规则和座位视图。[g_party.js](../../../static/js/g_party.js) 组织回合，[ink.js](../../../static/js/ink.js) 负责矢量画板、双指手势和图片导出。界面见 [ink.css](../../../static/css/ink.css) 与 [party.css](../../../static/css/party.css)。题目见[共用词库](../../../core/wordbanks.py)。

## 动作与状态

读 `Hub.getState().game`，每次提交带当前 `turn`。`choosing` 阶段只有画手能看 `word_choices`，通过 `choose_word` 传 `word`，18 秒后自动取首词。`drawing` 用 `guess` 提交 `text`，聊天也会检查猜词。全员猜中或倒计时结束转 `reveal`，约 4.5 秒后轮换。房主可 `skip_turn`。

`Hub.sendRaw` 发送 `strokes`，同一笔的线段共享 `gid`。接收端按 `rev` 合并 `draw_strokes`，版本跳号时发 `draw_sync`。每批最多 40 段，每页最多 6000 段。`draw_undo`、`draw_redo`、`draw_clear` 使用整板更新。终局 `album` 只列索引，按 `turn` 请求 `draw_album` 取原图笔迹。服务端压缩存放原图，超过 4 MiB 时从最旧的一张开始移除。

猜中得 10 分加剩余秒数乘 0.8 后取整，首位与盲猜各加 10 分。每有一人猜中，画手得 12 分，盲猜得 18 分。全员零分时 `winner.ids` 为空，并列第一时包含全部获胜者。获胜者每人另得 10 分房间积分。

## 改动时注意

揭晓前只有画手和已猜中者能看到 `word`。自定义词表仅向准备区的房主返回。断线回座仅在同一 `turn` 恢复未提交的猜词，换人后必须清空。

双指起手时先在预览层缓存轻微移动，确认是单指绘制才向其他人广播。鼠标悬停显示实际笔宽，`[` 与 `]` 调粗细，`B/L/R/O/E/H/F` 切换画笔、直线、矩形、椭圆、橡皮、平移和填充。快捷键应避开聊天输入框与弹窗。

## Draw & Guess · 双语界面

English rooms use the DRAW deck in [english_words.py](../../../games/english_words.py). Capitalization, spaces and punctuation do not affect English guesses. Custom-only play needs three distinct prompts after normalization. A guess on an empty canvas gives the artist no points.

房间 `content_lang` 在创建时确定，切换界面不更换题库。房主限用自定义词时，英文房按忽略大小写、空格和标点后的结果去重。画手没有留下有效笔画时，不获得画手奖励。下载画册时，原词通过 `verbatimResult` 输出。 译文见 [party.js](../../../static/js/i18n/party.js)，英文布局见 [en_party.css](../../../static/css/en_party.css)。

## 复测

1. 三人分别用鼠标、手机竖屏、横屏作画。缩放前第一指先动 5 像素，松手后核对画布像素不变。画形状后清屏、撤销，再刷新猜词端比图。
2. 专属词盲猜局只让一人先猜中，核对其他玩家仍看不到答案。两人全中后画手应得 36 分。另测无人答中和多人同分。

在项目根运行规则测试。另开终端按[项目说明](../../../README.md)启动本机服务，浏览器用例需要 Chrome、Node.js 和 `playwright-core`。以下命令假设服务由 `python3 -B run.py 15929` 启动。

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_studio.py'
python3 -B -m unittest discover -s tests -p 'test_round_modes.py'
python3 -B -m unittest discover -s tests -p 'test_party_hub.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/draw_guess
node qa/ink_play.cjs draw_guess
node qa/social_resume.cjs draw_guess
```

中英联机和切换回归见 [party_locale.cjs](../../../qa/party_locale.cjs)，按上面的本机环境运行 `node qa/party_locale.cjs`。

[返回游戏索引](../../README.md)
