# 波长（wavelength）

2–12 人，无 AI。合作 `mode=coop` 可选 4、7、10 轮，默认 7 轮。开启 `risk` 后全队一局可押一次双倍。对抗 `mode=versus` 需红蓝每队至少两人，成员用 `join_team` 换队，房主可选 `target_score` 为 6、10、14 分并开启 `intercept` 左右竞猜。

## 源码与资源

[wavelength.py](../../../games/wavelength.py) 处理动作、计分和按座位生成的 `view(pid)`。[g_party.js](../../../static/js/g_party.js) 在 `GameRenderers.wavelength` 注册界面。样式见 [party.css](../../../static/css/party.css)。两端的主题词见[共用词库](../../../core/wordbanks.py)。

## 动作与状态

读 `Hub.getState().game`，局内操作附 `match_id` 和 `round`。`clue` 阶段出题官看 `left_label`、`right_label` 和秘密靶心，发 `give_clue`，`clue` 最多 32 字。`guess` 时有 `can_guess` 的队友可发 `move_dial`，`value` 必须为 0–100 的整数。确认时发 `lock_guess`，传入 `expected` 对照最后一次同步的 `dial`。队友刚动过指针时应重新确认。

每轮最初的 50 只是起始位置，`tuner` 为空时服务端拒绝锁定和押双倍。队友可点选半圆、拖动滑杆、按加减键或使用方向键。要选正中，可点 50 刻度，或聚焦滑杆按回车或空格。重连保留本轮已选位置，新一轮清空选择。

绝对误差不大于 5、11、17 分别得 4、3、2 分，其余零分。`double:true` 时只在误差不超过 11 时翻倍，其余零分。合作局平均每轮 2 分达标，`coop_goal` 分别为 8、14、20 分，未达标只记完成。左右竞猜给对手 12 秒发 `intercept`，`side` 可为 `left`、`right`、`skip`。正确得一分，命中四分区时无效。揭晓后房主或出题官用 `next_round` 推进。对抗局达到目标分且领先才赢。

## 改动时注意

`target` 从 12–88 中随机取值，揭晓前只有出题官能收到。`shadeDial` 在盖靶心、失焦、断线回座和刷新时重新绘制隐藏状态。短暂断线保留本轮未发出的线索。保证拖针、范围输入框和微调按钮三条路径使用同一个服务端位置。

## Wavelength · 双语界面

The SPECTRA deck in [english_words.py](../../../games/english_words.py) supplies both ends of the dial. Everyone sees the same pair and player-written clue. Only the clue giver gets the target before the reveal. Tap the dial or use the slider to pick before locking. Press Enter on the slider to explicitly choose its current position. Average at least 2 points per round to earn the cooperative badge.

房间 `content_lang` 在创建时确定，切换界面不更换题库。换界面时保留左右端点、线索、指针位置和已经锁定的竞猜。只有出题官能在揭晓前看到靶心。 译文见 [party.js](../../../static/js/i18n/party.js)，英文布局见 [en_party.css](../../../static/css/en_party.css)。

## 复测

1. 分别跑两人、三人合作局，拖到边界，测试双倍成功与失败。核对非出题官所有快照中 `target` 为空。
2. 五人分两队，测试争抢指针、对手猜左右及真实 12 秒超时。回看分数和历史条目，确认迟到的操作不会重复结算。

在项目根运行规则测试。另开终端按[项目说明](../../../README.md)启动本机服务，浏览器用例需要 Chrome、Node.js 和 `playwright-core`。以下命令假设服务由 `python3 -B run.py 15929` 启动。

```sh
python3 -B -m unittest discover -s tests -p 'test_party_language.py'
python3 -B -m unittest discover -s tests -p 'test_wave.py'
python3 -B -m unittest discover -s tests -p 'test_round_modes.py'
export HOST=http://127.0.0.1:15929 OUT=qa-results/wavelength
node qa/wave_play.cjs
node qa/social_resume.cjs wavelength
```

用 `node qa/party_locale.cjs` 复测中英同局、手机点选中线、键盘确认与断线重连。

[返回游戏索引](../../README.md)
