# 画画传声筒（gartic）

2–12 人，无 AI，开局后固定座位顺序。房主用 `set_options` 设 `steps` 为 3、5 或默认的 0，自动档取人数并限制在 3–6 步。写句和猜句各 40 秒，`step_time` 控制作画，默认 60 秒，范围 40–120 秒。回放全部画册后结束，无排名。

## 源码与资源

[gartic.py](../../../games/gartic.py) 处理规则和座位视图。[g_party.js](../../../static/js/g_party.js) 组织回合，[ink.js](../../../static/js/ink.js) 负责矢量画板、双指手势和图片导出。界面见 [ink.css](../../../static/css/ink.css) 与 [party.css](../../../static/css/party.css)。题目见[共用词库](../../../core/wordbanks.py)。

## 动作与状态

每人开一册。先 `write`，再交替 `draw`、`guess`。服务端 `_chain_idx_for` 用座位序号减步骤后取模。内部步号从 0 起，客户端 `game.step` 从 1 起。发 `Hub.sendAction("submit",{book:g.book,step:g.step,content})`，其中 `g` 是当前 `game`。句子最多 80 字，绘画是 JPEG 或 PNG 数据地址，含前缀最多 600000 字符。

`prompt_item` 只给尚未提交的接棒者，只含上一步。收齐或超时换步。`showcase` 时房主用 `next_reveal`、`prev_reveal` 同步翻页，带 `book` 和当前 `page:[册号,页号]`，两者均从 0 起。最后一页再前进转 `ended`。

放映的 `show_items` 仅有已揭晓前缀，终局才有 `all_chains`。绘画页用 `has_image` 标识，`content` 留空。`storyPhotos` 按需发 `Hub.sendRaw({type:"gartic_picture",book,chain,page})`，只向请求者返回当前可看的图。补图后可放大、导出长图。

## 改动时注意

`sessionStorage.hall_paper` 暂存本标签页的文字或矢量草稿，按本册、座位和步骤隔离，按服务端截止时间失效。交卷后清理。勾选自动交画且已有笔迹时，在最后约 1.85 秒尝试提交。缓存和丢图重试要检查 `book`，切勿把整册原图塞回每次房间快照。

## Sketch Relay · 双语界面

The shared prompt suggestions and timeout text use the room language. A submitted phrase is passed on verbatim, even when it happens to match a translated button. Edit the STARTERS deck in [english_words.py](../../../games/english_words.py).

房间 `content_lang` 在创建时确定，切换界面不更换题库。英文灵感、超时补句和占位提示随房间语言。切换界面不会改写原句，也不应清空输入和画板上的草稿。导出长图按英文单词换行，玩家文字通过 `HallPrints.verbatim` 原样保留。 译文见 [party.js](../../../static/js/i18n/party.js)，英文布局见 [en_party.css](../../../static/css/en_party.css)。

## 复测

1. 三人分别跑三步和五步接力。写句、绘画时各刷新一次，检查双指放大无误笔，已交卷页不再返回上一棒。
2. 放映时前后翻页，丢弃一次图片回复后重试。核对画作像素、长图导出和越页请求被拒。

在项目根运行规则测试。另开终端按[项目说明](../../../README.md)启动本机服务，浏览器用例需要 Chrome、Node.js 和 `playwright-core`。以下命令假设服务由 `python3 -B run.py 15929` 启动。默认会等待一次真实倒计时。

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_studio.py'
python3 -B -m unittest discover -s tests -p 'test_round_modes.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/gartic
node qa/ink_play.cjs gartic
node qa/social_resume.cjs gartic
```

中英联机和切换回归见 [party_locale.cjs](../../../qa/party_locale.cjs)，按上面的本机环境运行 `node qa/party_locale.cjs`。

[返回游戏索引](../../README.md)
